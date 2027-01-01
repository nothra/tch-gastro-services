"use server";

import { revalidatePath } from "next/cache";
import { requireAnyRole, requireRole } from "@/lib/authz";
import { isUniqueViolation } from "@/lib/db-errors";
import { firstIssueMessage } from "@/lib/form-errors";
import { formatCents } from "@/lib/money";
import { selfServiceVerzehrRateLimiter } from "@/lib/rate-limit";
import { getTeilnehmer, getTeilnehmerByIds } from "@/db/teilnehmer";
import { getCatalogById, getCatalogItem } from "@/db/catalog";
import { istUnbestaetigtesDuplikat } from "@/app/verwaltung/teilnehmer/duplikatPruefung";
import { teilnehmerSchema } from "@/app/verwaltung/teilnehmer/schema";
import {
  KASSEN,
  veranstaltungStatus,
  type Kasse,
  type Teilnehmer,
  type Veranstaltung,
  type VeranstaltungZeile,
} from "@/db/schema";
import {
  addZeilen,
  createTeilnehmerMitZeile,
  createVeranstaltung,
  deleteVeranstaltung,
  ensureThekeForKasse,
  getVeranstaltung,
  getVeranstaltungByToken,
  getZeile,
  getZeileByTeilnehmer,
  listZeilen,
  removeZeile,
  setErhalten,
  setVeranstaltungCatalog,
  updateVeranstaltungMeta,
} from "@/db/veranstaltung";
import { abschliessenVeranstaltung, wiedereroeffnenVeranstaltung } from "@/db/veranstaltung-status";
import { adjustMenge, getPosition, listPositionen } from "@/db/verzehr";
import {
  createAuslage,
  listAuslagen,
  removeAuslage,
  setAuslageStatus,
  updateAuslage,
} from "@/db/auslage";
import type { VerzehrActionState } from "@/app/_verzehr/types";
import { kassierTagessummen, kassierZeilen } from "./kassierSummen";
import {
  entfernenSperreMeldung,
  entfernenSperren,
  hatVerzehr,
  istGesperrt,
  loeschSperreMeldung,
  loeschSperren,
} from "./loeschSperren";
import { VERANSTALTUNG_LISTE_PATH } from "./pfade";
import {
  auslageSchema,
  auslageStatusSchema,
  kassiereSchema,
  katalogWechselSchema,
  veranstaltungMetaSchema,
  veranstaltungSchema,
  verzehrAdjustSchema,
  zeilenAnlageSchema,
} from "./schema";

const detailPath = (id: string) => `${VERANSTALTUNG_LISTE_PATH}/${id}`;
const verzehrPath = (id: string) => `${detailPath(id)}/verzehr`;
const auslagenPath = (id: string) => `${detailPath(id)}/auslagen`;
const kassierenPath = (id: string) => `${detailPath(id)}/kassieren`;
const thekePath = (token: string) => `/theke/${token}`;
const THEKE_VERWALTUNG_PATH = "/verwaltung/theke";

const NOT_FOUND = "Veranstaltung nicht gefunden.";
const NOT_OFFEN = "Die Veranstaltung ist abgeschlossen und schreibgeschützt.";
const ZEILE_NOT_FOUND = "Teilnehmerzeile nicht gefunden.";
const ITEM_NOT_FOUND = "Artikel nicht gefunden.";
const TEILNEHMER_NOT_IN_VERANSTALTUNG = "Teilnehmer gehört nicht zu dieser Veranstaltung.";
const TEILNEHMER_NICHT_GEFUNDEN = "Teilnehmer nicht gefunden.";
const AUSLAGE_NOT_FOUND = "Auslage nicht gefunden.";
const TOO_MANY_REQUESTS = "Zu viele Anfragen – bitte kurz warten.";
const CATALOG_NOT_FOUND = "Katalog nicht gefunden.";
const CATALOG_INACTIVE = "Der Katalog ist nicht aktiv.";
const VERZEHR_BEREITS_ERFASST =
  "Katalogwechsel nicht möglich: für diese Veranstaltung ist bereits Verzehr erfasst.";
const KEINE_VERANSTALTUNG = "Keine Veranstaltung angegeben.";
const THEKE_NICHT_AENDERBAR = "Die stehende Theke kann nicht bearbeitet oder gelöscht werden.";

export type VeranstaltungFormState = {
  ok?: boolean;
  error?: string;
  // Nur `kassiereZeileAction`: der soeben gespeicherte Betrag für die Rückmeldung (ADR-055 D2);
  // `null` heißt „Kassieren zurückgenommen".
  erhaltenCents?: number | null;
  // Nur `kassiereZeileAction`: ein anderes Gerät hat den Betrag inzwischen geändert; gespeichert ist
  // jetzt `aktuellCents` (ADR-069 D3). Steht immer zusammen mit `error`.
  konflikt?: { aktuellCents: number | null };
  // Nur `createWalkInAction`: die überstimmbare Duplikat-Warnung, gebunden an diesen Namen
  // (ADR-022, spec-404 AK4.3, spec-416).
  duplikatName?: string;
};

// Jede Ablehnung der Mehrfach-Anlage stellt klar, dass kein Teilerfolg entstanden ist (#369 FS2).
const NIEMAND_ANGELEGT = "Es wurde niemand hinzugefügt.";
const TEILNEHMER_UNBEKANNT = `${TEILNEHMER_NICHT_GEFUNDEN} ${NIEMAND_ANGELEGT}`;
// Im Rennen nach dem Vor-Check meldet nur der Unique-Index, WER inzwischen erfasst ist, sagt es
// aber nicht – die Meldung kann deshalb keinen Namen nennen.
const GLEICHZEITIG_ERFASST = `Bereits erfasst: jemand aus der Auswahl wurde gerade auf einem anderen Gerät erfasst. ${NIEMAND_ANGELEGT}`;

// Nennt die abgelehnten Teilnehmer einer Mehrfach-Anlage beim Namen (#369 FS2).
function nichtsAngelegt(grund: string, personen: readonly Teilnehmer[]): string {
  const namen = personen.map((person) => person.name).join(", ");
  return `${grund}: ${namen}. ${NIEMAND_ANGELEGT}`;
}

// Serverseitige Durchsetzung der Katalogwahl (#346 FS1/AK6): eine Katalog-Id aus FormData ist
// client-gesteuert, die Dropdown-Optionsliste also keine Grenze. Ein unbekannter oder
// deaktivierter Katalog wird hier abgelehnt – dieselbe Prüfung für Anlage und Wechsel, damit
// beide Wege nicht auseinanderlaufen. Gibt die Fehlermeldung zurück bzw. `undefined` bei OK
// (Muster von `assertTeilnehmerInVeranstaltung` unten).
async function assertKatalogWaehlbar(catalogId: string): Promise<string | undefined> {
  const katalog = await getCatalogById(catalogId);
  if (!katalog) return CATALOG_NOT_FOUND;
  if (!katalog.active) return CATALOG_INACTIVE;
  return undefined;
}

// Die Regel „Verzehr = `menge > 0`" steht in `hatVerzehr` (./loeschSperren.ts) – Katalogwechsel
// und Löschen teilen sie, zwei Kopien würden lautlos divergieren.
async function hatErfasstenVerzehr(veranstaltungId: string): Promise<boolean> {
  return hatVerzehr(await listPositionen(veranstaltungId));
}

// Gemeinsame Guard-Sequenz für Bearbeiten und Löschen (#352): Existenz (FS4) → Typ (AK10, die
// stehende Theke ist nicht Teil dieses Features) → Status (AK3), erweitert um den Typ-Check
// gegenüber `setVeranstaltungCatalogAction` – die Schwester-Action bleibt bewusst ohne Typ-Check,
// weil er dort den Katalogwechsel für die Theke verbieten würde (#346-Verhaltensänderung außerhalb
// dieses Scopes). Gibt die Fehlermeldung zurück bzw. `undefined` bei OK (Muster von
// `assertKatalogWaehlbar` oben). Sie ist ein Vor-Check: die verbindliche Grenze bleibt die
// guarded WHERE-Bedingung der Data-Layer, deren `undefined` der Aufrufer auswertet.
async function assertVeranstaltungAenderbar(id: string): Promise<string | undefined> {
  const ziel = await getVeranstaltung(id);
  if (!ziel) return NOT_FOUND;
  if (ziel.typ !== "veranstaltung") return THEKE_NICHT_AENDERBAR;
  if (ziel.status !== "offen") return NOT_OFFEN;
  return undefined;
}

// Warum ein Schreibvorgang nichts traf, obwohl der Vor-Check eine offene Veranstaltung sah (#387,
// ADR-066 D6): liest den Stand neu und meldet „abgeschlossen" nur, wenn sie es wirklich ist, sonst
// `sonst` (das Ziel ist weg).
async function ursacheNichtGeschrieben(veranstaltungId: string, sonst: string): Promise<string> {
  return (await schreibsperreMeldung(veranstaltungId)) ?? sonst;
}

// Die Meldung, falls die Veranstaltung weg oder nicht offen ist, sonst `undefined`.
async function schreibsperreMeldung(veranstaltungId: string): Promise<string | undefined> {
  const aktuell = await getVeranstaltung(veranstaltungId);
  if (!aktuell) return NOT_FOUND;
  return aktuell.status === "offen" ? undefined : NOT_OFFEN;
}

// Dasselbe für Anlagen: Sie haben kein Ziel, das weg sein könnte, sondern hängen allein am Status.
// Ist die Veranstaltung beim Nachlesen schon wieder offen, war sie es beim Schreiben nicht.
async function ursacheNichtAngelegt(veranstaltungId: string): Promise<string> {
  return (await getVeranstaltung(veranstaltungId)) ? NOT_OFFEN : NOT_FOUND;
}

export async function createVeranstaltungAction(
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  await requireRole("veranstalter");
  const parsed = veranstaltungSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  const katalogError = await assertKatalogWaehlbar(parsed.data.catalogId);
  if (katalogError) return { error: katalogError };

  await createVeranstaltung(parsed.data);
  revalidatePath(VERANSTALTUNG_LISTE_PATH);
  return { ok: true };
}

// Wechselt die Preisliste einer noch offenen Veranstaltung (F4, #346 AK3). Fail-closed in dieser
// Reihenfolge: Veranstalter-Rolle (AK8) → Veranstaltung existiert & ist offen (AK5) → Zielkatalog
// wählbar (AK6/FS1) → noch kein Verzehr erfasst (AK4) → guarded UPDATE. Die Verzehr-Sperre prüft
// `menge > 0` statt bloßer Zeilen-Existenz: eine auf 0 zurückgesetzte Position (Strich hoch, dann
// wieder runter) ist kein tatsächlicher Verzehr – konsistent mit der `menge > 0`-Filterung in
// `verzehrPositionen`. Sie läuft zum Zeitpunkt der Action, nicht beim Rendern, und greift damit
// auch im Race (FS2).
export async function setVeranstaltungCatalogAction(
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  await requireRole("veranstalter");
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: KEINE_VERANSTALTUNG };

  const parsed = katalogWechselSchema.safeParse({ catalogId: formData.get("catalogId") ?? "" });
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  const ziel = await getVeranstaltung(id);
  if (!ziel) return { error: NOT_FOUND };
  if (ziel.status !== "offen") return { error: NOT_OFFEN };

  const katalogError = await assertKatalogWaehlbar(parsed.data.catalogId);
  if (katalogError) return { error: katalogError };

  if (await hatErfasstenVerzehr(id)) return { error: VERZEHR_BEREITS_ERFASST };

  // Guarded UPDATE (`WHERE status = 'offen'`): `undefined` heißt, dass eine nebenläufige Anfrage
  // die Veranstaltung nach dem Vor-Check oben abgeschlossen hat (TOCTOU) – oder dass die Id
  // inzwischen verschwunden ist (FS4). Beides ist ein Fehler, kein stiller Erfolg.
  const updated = await setVeranstaltungCatalog(id, parsed.data.catalogId);
  if (!updated) return { error: NOT_OFFEN };

  revalidatePath(detailPath(id));
  revalidatePath(verzehrPath(id));
  return { ok: true };
}

// Ändert Bezeichnung, Datum und Kasse einer noch offenen, datierten Veranstaltung (#352 AK1).
// Fail-closed in dieser Reihenfolge: Veranstalter-Rolle (AK11) → Pflichtfelder (AK2) →
// Veranstaltung existiert, ist datiert und offen (AK3/AK10/FS4) → guarded UPDATE. Der Katalog
// ist bewusst NICHT Teil der Eingabe: `veranstaltungMetaSchema` streift ein mitgeschicktes
// `catalogId` ab, damit dieser Weg die Verzehr-Sperre des Katalogwechsels (#346 AK4) nicht
// umgeht. Kein Verzehr-Check hier – Metadaten zu korrigieren bleibt auch mit erfasstem Verzehr
// erlaubt (anders als der Katalogwechsel, der die Preis-Grundlage unter den Strichen austauschte);
// dasselbe gilt ausdrücklich auch für `kasse`, obwohl sie – anders als Bezeichnung und
// Datum – ein Geldtopf und kein reines Etikett ist: AK1 nennt sie namentlich als bearbeitbares
// Feld, eine Sperre widerspräche also der Spec (Review-Runde 3, Wichtig-Finding 2; Entscheidung
// des Product Owners, nicht nachträglich am Code korrigiert). Ein Wechsel trotz bereits
// kassiertem Betrag (`erhaltenCents` gesetzt) wird bewusst zugelassen und nicht protokolliert –
// die Kassenzuordnung ist über `kassierSummen.ts` je Veranstaltung, nicht je Zeile ausgewertet,
// ein Audit-Trail für Kassenwechsel ist kein Teil dieser Task (#352).
export async function updateVeranstaltungMetaAction(
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  await requireRole("veranstalter");
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: KEINE_VERANSTALTUNG };

  const parsed = veranstaltungMetaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  const guardError = await assertVeranstaltungAenderbar(id);
  if (guardError) return { error: guardError };

  // `undefined` = der guarded UPDATE traf keine Zeile: eine nebenläufige Anfrage hat die
  // Veranstaltung nach dem Vor-Check abgeschlossen oder gelöscht (TOCTOU, FS3/FS5). Ein Fehler,
  // kein stiller Erfolg (Kern-Kurzregel „guarded UPDATE").
  const updated = await updateVeranstaltungMeta(id, parsed.data);
  if (!updated) return { error: NOT_OFFEN };

  // Jede Route, deren gerenderter Inhalt sich ändert, wird revalidiert – dieselbe Regel, nach der
  // der Katalogwechsel `verzehrPath` und der Statuswechsel `kassierenPath` mitnimmt. Die drei
  // Unterseiten tragen die Bezeichnung in ihrer Überschrift, die Übersicht zusätzlich Datum und
  // Kasse. `/theke/<token>` rendert alle drei geänderten Felder und wiegt am schwersten: sie ist
  // die einzige betroffene Route ohne Auth-Gate und damit full-route-cache-fähig, während
  // `/veranstaltung/**` über den Session-Zugriff ohnehin dynamisch rendert. Den Token liefert die
  // `.returning()`-Zeile des UPDATE – derselbe Präzedenzfall, nach dem `adjustVerzehrByTokenAction`
  // bereits revalidiert (dort kommt der Token allerdings als gebundenes Routen-Argument, nicht
  // aus `.returning()`).
  revalidatePath(detailPath(id));
  revalidatePath(verzehrPath(id));
  revalidatePath(auslagenPath(id));
  revalidatePath(kassierenPath(id));
  revalidatePath(thekePath(updated.token));
  revalidatePath(VERANSTALTUNG_LISTE_PATH);
  return { ok: true };
}

// Entfernt eine noch offene, datierte Veranstaltung endgültig (#352 AK4, Hard-Delete). Fail-closed
// in dieser Reihenfolge: Veranstalter-Rolle (AK11) → Veranstaltung existiert, ist datiert und offen
// (AK3/AK10/FS4) → kein Verzehr erfasst (AK5), nichts kassiert (AK12), keine Auslage erfasst
// (AK6) → guarded DELETE. Teilnehmer-Zeilen ohne Fachdaten sperren NICHT (AK7) – sie verschwinden
// per Cascade. Alle drei Fachsperren laufen zum Zeitpunkt der Action – der Hinweis im Dialog
// (spec-372 AK9) kennt nur den Stand beim Laden der Seite –, und greifen damit auch im Race (FS3).
// Bei Erfolg kein `revalidatePath(detailPath)`: die Detailseite existiert danach nicht mehr (AK9).
//
// Restrisiko (bewusst akzeptiert, Review-Runde 3, Wichtig-Finding 3; Genauigkeit der Begründung
// korrigiert in Security-Review): Die drei Sperren oben sind Vor-Checks, nicht Teil der
// `WHERE`-Bedingung des guarded DELETE selbst – zwischen letzter Prüfung und
// `deleteVeranstaltung` kann ein nebenläufiger, unauthentifizierter Schreiber
// (`adjustVerzehrByTokenAction` über den Theke-Link, kein `requireRole`) noch Verzehr eintragen
// – der Hard-Delete lässt sich dann nicht rückgängig machen. `kassiereZeileAction` ist davon
// AUSGENOMMEN: sie verlangt selbst `requireRole("veranstalter")` und ist nicht über den
// öffentlichen Theke-Link erreichbar, kann die Kassiert-Sperre also nicht im Race unterlaufen.
// Das Fenster ist trotzdem hingenommen und nicht per `NOT EXISTS` im DELETE geschlossen: die
// Vor-Checks laufen unter `neon-http` als eigene Roundtrips (Existenz, danach die drei
// Sperr-Quellen parallel), ein in das DELETE verschachtelter Existenz-Check würde die
// Unumkehrbarkeit nicht aufheben, nur das
// bereits enge Fenster (grobe Schätzung, nicht gemessen: deutlich unter 1 s zwischen
// Löschbestätigung und Ausführung) weiter verkleinern. Ein Treffer setzt außerdem voraus, den
// exakten Lösch-Moment zu kennen – das hat ein externer Angreifer nicht, der Rate-Limiter aus
// ADR-044 begrenzt zusätzlich das Volumen (nicht das Timing). Verweis auf die UPDATE-Konsistenz
// zu #346 trägt hier bewusst NICHT als Begründung – jenes UPDATE ist reversibel, dieses DELETE
// nicht.
export async function deleteVeranstaltungAction(
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  await requireRole("veranstalter");
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: KEINE_VERANSTALTUNG };

  const guardError = await assertVeranstaltungAenderbar(id);
  if (guardError) return { error: guardError };

  // Verzehr, bar kassiertes Geld (auch eine reine Spende, `kassierSummen.ts`) und jede Auslage
  // sperren – sonst verschwänden Fachdaten, darunter die Kassenveränderung, unwiederbringlich im
  // Cascade (AK5/AK6/AK12). Die Regeln stehen in `loeschSperren`, die die Detailseite für den
  // Hinweis beim Öffnen des Dialogs mitbenutzt (spec-372 AK9, ADR-058 D3); hier entscheidet der
  // Stand zum Zeitpunkt der Action (AK11).
  const [zeilen, positionen, auslagen] = await Promise.all([
    listZeilen(id),
    listPositionen(id),
    listAuslagen(id),
  ]);
  const [ersteSperre] = loeschSperren({ zeilen, positionen, auslagen });
  if (ersteSperre) return { error: loeschSperreMeldung(ersteSperre) };

  // `undefined` = der guarded DELETE traf keine Zeile (nebenläufiger Abschluss oder
  // Zweit-Löschung, FS3/FS4) – kein Erfolg für einen Löschvorgang, der nie stattfand.
  const removed = await deleteVeranstaltung(id);
  if (!removed) return { error: NOT_OFFEN };

  // Der geteilte QR-Link überlebt den Hard-Delete: ohne Revalidierung liefert die auth-freie
  // Teilnehmer-Route die gelöschte Veranstaltung weiter aus, und ein Strich darauf läuft in
  // „Veranstaltung nicht gefunden." statt in die 404-Seite. Der Token kommt aus der
  // `.returning()`-Zeile des guarded DELETE, also aus dem tatsächlich entfernten Datensatz.
  // Zur Übersicht navigiert der Client (spec-372 Q7): erst dort kann er den Toast zeigen.
  revalidatePath(thekePath(removed.token));
  revalidatePath(VERANSTALTUNG_LISTE_PATH);
  return { ok: true };
}

// Prüft die gewählten Teilnehmer VOR dem Insert (#369 FS2): alle existieren, sind aktiv
// (ADR-022 – `getTeilnehmerByIds` selektiert unabhängig von `active`, ein manipulierter Request
// darf keinen soft-gelöschten Teilnehmer erfassen) und sind noch nicht erfasst. Liefert die
// geladenen Personen oder eine Meldung, die die Betroffenen beim Namen nennt. Der Unique-Index
// bleibt die verbindliche Grenze für das Rennen danach; dieser Vor-Check macht nur die Meldung
// sprechend.
async function waehlbareTeilnehmer(
  veranstaltungId: string,
  teilnehmerIds: readonly string[],
): Promise<{ personen: Teilnehmer[] } | { error: string }> {
  const [personen, zeilen] = await Promise.all([
    getTeilnehmerByIds(teilnehmerIds),
    listZeilen(veranstaltungId),
  ]);
  if (personen.length !== teilnehmerIds.length) return { error: TEILNEHMER_UNBEKANNT };

  const inaktive = personen.filter((person) => !person.active);
  if (inaktive.length > 0) return { error: nichtsAngelegt("Nicht mehr wählbar", inaktive) };

  const erfasst = new Set(zeilen.map((zeile) => zeile.teilnehmerId));
  const doppelte = personen.filter((person) => erfasst.has(person.id));
  if (doppelte.length > 0) return { error: nichtsAngelegt("Bereits erfasst", doppelte) };

  return { personen };
}

// Legt die im Dialog „Teilnehmer hinzufügen" gewählten Teilnehmer als Zeilen an (#369 AK12, ADR-053
// D3) – ersetzt die frühere Einzel-Action, der Einzelfall ist eine Liste der Länge 1. Fail-closed
// in dieser Reihenfolge: Rolle (FS4) → Eingabe (Zod, AK14) → Veranstaltung existiert und ist
// `offen` (FS1) → alle Teilnehmer wählbar (FS2) → EIN Multi-Row-INSERT. Alles oder nichts: bei
// jeder Ablehnung wird niemand angelegt. Der Anzeigename-Snapshot kommt serverseitig aus den
// Stammdaten, nicht vom Client (ADR-023 D5).
export async function addZeilenAction(
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  await requireRole("veranstalter");
  const veranstaltungId = String(formData.get("veranstaltungId") ?? "");
  if (!veranstaltungId) return { error: KEINE_VERANSTALTUNG };

  const parsed = zeilenAnlageSchema.safeParse({
    teilnehmerIds: formData.getAll("teilnehmerId").map(String),
  });
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  const ziel = await getVeranstaltung(veranstaltungId);
  if (!ziel) return { error: NOT_FOUND };
  if (ziel.status !== "offen") return { error: NOT_OFFEN };

  const auswahl = await waehlbareTeilnehmer(veranstaltungId, parsed.data.teilnehmerIds);
  // Auch bei Ablehnung neu rendern: die Auswahl im Dialog soll den aktuellen Stand zeigen (FS2).
  if ("error" in auswahl) {
    revalidatePath(detailPath(veranstaltungId));
    return { error: auswahl.error };
  }

  let angelegt: VeranstaltungZeile[];
  try {
    angelegt = await addZeilen(veranstaltungId, auswahl.personen);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    revalidatePath(detailPath(veranstaltungId));
    return { error: GLEICHZEITIG_ERFASST };
  }
  if (angelegt.length === 0) {
    return { error: await ursacheNichtAngelegt(veranstaltungId) };
  }
  revalidatePath(detailPath(veranstaltungId));
  return { ok: true };
}

// „Teilnehmer anlegen" aus der Veranstaltung (ADR-022 Walk-in, spec-404): legt den Teilnehmer an
// und fügt ihn sofort hinzu. Fail-closed: Rolle → Veranstaltung offen → Eingabe (Zod) →
// Duplikat-Warnung wie in der Verwaltung, überstimmbar per `confirmDuplicate` mit dem gewarnten
// Namen (AK4.3, spec-416). Die Veranstaltung wird vor der Warnung geprüft, damit „Trotzdem anlegen"
// nicht in die nächste Ablehnung läuft.
export async function createWalkInAction(
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  await requireRole("veranstalter");
  const veranstaltungId = String(formData.get("veranstaltungId") ?? "");
  if (!veranstaltungId) return { error: KEINE_VERANSTALTUNG };

  const ziel = await getVeranstaltung(veranstaltungId);
  if (!ziel) return { error: NOT_FOUND };
  if (ziel.status !== "offen") return { error: NOT_OFFEN };

  const parsed = teilnehmerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  const { name } = parsed.data;
  if (await istUnbestaetigtesDuplikat(name, formData.get("confirmDuplicate"))) {
    return { duplikatName: name };
  }

  const zeile = await createTeilnehmerMitZeile(veranstaltungId, parsed.data);
  if (!zeile) return { error: await ursacheNichtAngelegt(veranstaltungId) };
  revalidatePath(detailPath(veranstaltungId));
  return { ok: true };
}

// Entfernt eine Teilnehmerzeile einer offenen Veranstaltung – nur solange zu ihr keine Fachdaten
// erfasst sind (spec-423). Fail-closed in dieser Reihenfolge: Rolle → Ids → Veranstaltung existiert
// und ist offen (FS2) → Zeile gehört zu ihr (FS3) → kein Verzehr, nichts kassiert, keine Auslage
// des Teilnehmers (AK7) → DELETE. Die Sperr-Regeln stehen in `entfernenSperren`, die die
// Detailseite für den Hinweis beim Öffnen des Dialogs mitbenutzt (ADR-058 D3); hier entscheidet
// der Stand zum Zeitpunkt der Action (AK8). Seit #369 mit Rückgabe-State: der Dialog zeigt eine
// Ablehnung an und bleibt dafür offen (spec-369 AK20). Der an die veranstaltungId gebundene
// DELETE ist die IDOR-Grenze (Codify #51); trifft er nichts, ist das ein Fehler.
//
// Restrisiko (bewusst akzeptiert, spec-423 OF1, wie bei `deleteVeranstaltungAction`): die Sperren
// sind Vor-Checks, nicht Teil der DELETE-Bedingung. Zwischen Prüfung und DELETE kann der öffentliche
// Theke-Link (`adjustVerzehrByTokenAction`) noch einen Strich auf genau diese Zeile setzen, den der
// Cascade dann mitlöscht. Ein `NOT EXISTS` im DELETE schlösse das Fenster unter READ COMMITTED
// nicht vollständig (ein nebenläufig von 0 auf 1 gezählter Upsert bleibt für den Snapshot des
// DELETE unsichtbar) und brächte eine zweite Kopie der Sperr-Regeln in SQL. Das Fenster ist eng,
// der Verlust höchstens ein einzelner Strich, und Kassiertes/Auslagen setzt nur der Veranstalter.
export async function removeZeileAction(
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  await requireRole("veranstalter");
  const veranstaltungId = String(formData.get("veranstaltungId") ?? "");
  const zeileId = String(formData.get("zeileId") ?? "");
  if (!veranstaltungId || !zeileId) return { error: ZEILE_NOT_FOUND };

  const ziel = await getVeranstaltung(veranstaltungId);
  if (!ziel) return { error: NOT_FOUND };
  if (ziel.status !== "offen") return { error: NOT_OFFEN };

  const [zeile, positionen, auslagen] = await Promise.all([
    getZeile(zeileId, veranstaltungId),
    listPositionen(veranstaltungId),
    listAuslagen(veranstaltungId),
  ]);
  // Auch ohne Treffer neu rendern: war die Zeile schon auf einem anderen Gerät entfernt, fällt
  // sie so aus der Liste, statt veraltet stehen zu bleiben (FS3).
  if (!zeile) {
    revalidatePath(detailPath(veranstaltungId));
    return { error: ZEILE_NOT_FOUND };
  }

  // Bewusst ohne `revalidatePath`: ein Neurendern tauschte den offenen Dialog samt Meldung unter
  // dem Nutzer gegen den Sperrhinweis aus (AK8). Spätestens beim nächsten Laden steht er dort.
  const sperren = entfernenSperren({ zeile, positionen, auslagen });
  if (istGesperrt(sperren)) return { error: entfernenSperreMeldung(zeile.anzeigename, sperren) };

  const removed = await removeZeile(zeileId, veranstaltungId);
  if (!removed) {
    const ursache = await ursacheNichtGeschrieben(veranstaltungId, ZEILE_NOT_FOUND);
    // Nur die schon entfernte Zeile braucht das Neurendern (FS3, wie oben). Bei „abgeschlossen"
    // verschwände damit der offene Dialog samt Meldung.
    if (ursache === ZEILE_NOT_FOUND) revalidatePath(detailPath(veranstaltungId));
    return { error: ursache };
  }
  revalidatePath(detailPath(veranstaltungId));
  return { ok: true };
}

const THEKE_NICHT_ABSCHLIESSBAR = "Die Theke wird nicht abgeschlossen.";
const BEREITS_ABGESCHLOSSEN = "Die Veranstaltung ist bereits abgeschlossen.";
const BEREITS_OFFEN = "Die Veranstaltung ist bereits offen.";
const INVALID_STATUS = "Ungültiger Status.";
const offeneZeilenFehler = (offeneZeilen: number) =>
  `Abschluss nicht möglich: ${offeneZeilen} Zeile(n) noch offen.`;

// Zählt die noch offenen Zeilen (`Verzehr-Gesamt > Erhalten`) einer Veranstaltung mit derselben
// Berechnung wie die Anzeige (ADR-033 D5). Speist Vor-Check und Meldung; ob der Abschluss schreibt,
// entscheidet `alleZeilenBezahlt` in db/veranstaltung-status.ts (ADR-066 D5).
async function offeneZeilenCount(veranstaltungId: string): Promise<number> {
  const [zeilen, positionen] = await Promise.all([
    listZeilen(veranstaltungId),
    listPositionen(veranstaltungId),
  ]);
  return kassierTagessummen(kassierZeilen(zeilen, positionen)).offeneZeilen;
}

// Warum der Abschluss beim Schreiben abgelehnt wurde (ADR-066 D6, spec-387 AK7/AK8): ein anderes
// Gerät war schneller, oder eine Zeile wurde nach dem Vor-Check wieder offen.
async function ursacheNichtAbgeschlossen(veranstaltungId: string): Promise<string> {
  const aktuell = await getVeranstaltung(veranstaltungId);
  if (!aktuell) return NOT_FOUND;
  if (aktuell.status !== "offen") return BEREITS_ABGESCHLOSSEN;
  // Mindestens 1: beim Schreiben war eine Zeile offen, auch wenn sie inzwischen bezahlt ist.
  return offeneZeilenFehler(Math.max(1, await offeneZeilenCount(veranstaltungId)));
}

// Schließt eine Veranstaltung ab bzw. öffnet sie wieder (F8, #55, ADR-033 D3/D6). Erweitert die
// frühere fire-and-forget-Variante auf einen Rückgabe-State (`useActionState`, Codify #49), damit
// die Abschluss-Ablehnung „N Zeile(n) offen" sichtbar wird. Abschluss ist fail-closed: die Theke
// schließt nie (ADR-023 D4), und solange eine Zeile offen ist, wird abgelehnt. Abschluss/
// Wiederöffnung laufen transaktional (Preis-Snapshot + Status + Protokoll) in der Data-Layer.
export async function setStatusAction(
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  const session = await requireRole("veranstalter");
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id) return { error: KEINE_VERANSTALTUNG };
  if (
    !veranstaltungStatus.enumValues.includes(
      status as (typeof veranstaltungStatus.enumValues)[number],
    )
  ) {
    return { error: INVALID_STATUS };
  }

  const ziel = await getVeranstaltung(id);
  if (!ziel) return { error: NOT_FOUND };

  // Akteur-Snapshot für das Protokoll (ADR-033 D4/D7): id aus der Session, Name display-ready.
  const akteur = { userId: session.user.id || null, name: session.user.name ?? null };

  // Die Prüfungen hier liefern die Meldungen; verbindlich entscheidet die Data-Layer unter Sperre
  // (ADR-066 D3/D4). Ihr `undefined` heißt: der Wechsel wurde abgelehnt, nichts ist geschrieben.
  if (status === "abgeschlossen") {
    if (ziel.typ === "theke") return { error: THEKE_NICHT_ABSCHLIESSBAR };
    if (ziel.status !== "offen") return { error: BEREITS_ABGESCHLOSSEN };
    const offene = await offeneZeilenCount(id);
    if (offene > 0) {
      return { error: offeneZeilenFehler(offene) };
    }
    const closed = await abschliessenVeranstaltung(id, akteur);
    if (!closed) return { error: await ursacheNichtAbgeschlossen(id) };
  } else {
    if (ziel.status !== "abgeschlossen") return { error: BEREITS_OFFEN };
    const reopened = await wiedereroeffnenVeranstaltung(id, akteur);
    if (!reopened) return { error: BEREITS_OFFEN };
  }

  revalidatePath(detailPath(id));
  revalidatePath(kassierenPath(id));
  revalidatePath(VERANSTALTUNG_LISTE_PATH);
  return { ok: true };
}

// Erfasst den bar kassierten Betrag (`Erhalten`) einer Zeile (F8, #55, ADR-033 D6). `veranstaltungId`
// ist serverseitig gebunden (`.bind(null, id)`, analog `adjustVerzehrAction`). Fail-closed:
// Veranstalter-Rolle, offene Veranstaltung, IDOR-Bindung der Zeile (Codify #51). Der Zeilenstatus
// (bezahlt/offen) und die Spende werden NICHT gespeichert – sie sind abgeleitet (ADR-033 D1).
// Hat ein anderes Gerät den Betrag inzwischen geändert, speichert die Data-Layer nichts (ADR-069).
export async function kassiereZeileAction(
  veranstaltungId: string,
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  await requireRole("veranstalter");

  const zeileId = String(formData.get("zeileId") ?? "");
  if (!zeileId) return { error: ZEILE_NOT_FOUND };

  const parsed = kassiereSchema.safeParse({
    erhalten: formData.get("erhalten") ?? "",
    bekannt: formData.get("bekannt"),
  });
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };
  const { erhalten, bekannt } = parsed.data;

  const ziel = await getVeranstaltung(veranstaltungId);
  if (!ziel) return { error: NOT_FOUND };
  if (ziel.status !== "offen") return { error: NOT_OFFEN };

  // IDOR-Bindung (Codify #51): die Zeile muss zu genau dieser Veranstaltung gehören.
  const zeile = await getZeile(zeileId, veranstaltungId);
  if (!zeile) return { error: ZEILE_NOT_FOUND };

  const updated = await setErhalten(zeileId, veranstaltungId, erhalten, bekannt);
  if (!updated) return kassierenAbgelehnt(zeileId, veranstaltungId);

  revalidatePath(kassierenPath(veranstaltungId));
  // Der normalisierte, tatsächlich gespeicherte Wert – nicht die Roheingabe (ADR-055 D2).
  return { ok: true, erhaltenCents: erhalten };
}

// Warum das Kassieren nichts traf (ADR-069 D3): Veranstaltung weg oder zu, Zeile weg, sonst Konflikt
// mit dem frisch gelesenen Betrag. Nur beim Konflikt wird neu gerendert, damit Badge und Summen zum
// Hinweis passen.
async function kassierenAbgelehnt(
  zeileId: string,
  veranstaltungId: string,
): Promise<VeranstaltungFormState> {
  const sperre = await schreibsperreMeldung(veranstaltungId);
  if (sperre) return { error: sperre };
  const zeile = await getZeile(zeileId, veranstaltungId);
  if (!zeile) return { error: ZEILE_NOT_FOUND };

  const aktuellCents = zeile.erhaltenCents;
  revalidatePath(kassierenPath(veranstaltungId));
  return { error: betragGeaendertMeldung(aktuellCents), konflikt: { aktuellCents } };
}

function betragGeaendertMeldung(aktuellCents: number | null): string {
  const aenderung =
    aktuellCents === null ? "entfernt" : `auf ${formatCents(aktuellCents)} geändert`;
  return `Kassieren nicht möglich: Der Betrag wurde inzwischen ${aenderung}.`;
}

// Gemeinsamer Kern der Verzehr-Erfassung (ADR-034 D3), von beiden Actions genutzt (DRY):
// Zod-Parse → Status `offen` → IDOR-Bindung → Soft-Delete-Prüfung → atomarer Delta-Upsert →
// autoritative Menge. Erwartet die bereits aufgelöste UND autorisierte Veranstaltung; die
// Auflösung + Autorisierung (Rolle bei F5 bzw. Token bei F7) und das `revalidatePath` (Pfad je
// Aufrufweg) liegen bewusst bei der jeweiligen Action, nicht hier. Fail-closed in der
// ADR-025-D6-Reihenfolge; jeder Guard hat einen eigenen Test (Codify #51).
async function applyVerzehrAdjust(
  ziel: Veranstaltung,
  formData: FormData,
): Promise<VerzehrActionState> {
  const parsed = verzehrAdjustSchema.safeParse({
    zeileId: formData.get("zeileId"),
    catalogItemId: formData.get("catalogItemId"),
    delta: formData.get("delta"),
  });
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };
  const { zeileId, catalogItemId, delta } = parsed.data;

  if (ziel.status !== "offen") return { error: NOT_OFFEN };

  // IDOR-Bindung (Codify #51): die Zeile muss zu genau dieser Veranstaltung gehören.
  const zeile = await getZeile(zeileId, ziel.id);
  if (!zeile) return { error: ZEILE_NOT_FOUND };

  // Soft-Delete-Prüfung nach Laden by id (Codify #51, gelockert durch ADR-026 D2): ein
  // inaktiver Artikel ist nur anpassbar, wenn auf dieser Zeile bereits eine Position dafür
  // existiert (Korrektur eines bereits erfassten Verzehrs) – Neu-Erfassung bleibt blockiert.
  // Katalog-gebundene Abfrage (ADR-050 D4): ein Artikel aus einem fremden Katalog ist kein
  // Treffer und läuft in dieselbe bestehende Meldung wie ein unbekannter (spec-59 FS2).
  // Seit #346 ist die Bindung `veranstaltung.catalogId` statt der Konstante (ADR-050-Nachtrag
  // zu D3) – damit gilt an dieser gemeinsamen Grenze automatisch für F5 die Preisliste DIESER
  // Veranstaltung (AK2/FS3) und für die Theke weiter der Standard-Katalog, den sie über den
  // Spalten-Default trägt (AK7). Der Wert stammt aus der geladenen Zeile, nicht vom Client.
  const item = await getCatalogItem(catalogItemId, ziel.catalogId);
  if (!item) return { error: ITEM_NOT_FOUND };
  if (!item.active) {
    const existing = await getPosition(zeileId, catalogItemId);
    if (!existing) return { error: ITEM_NOT_FOUND };
  }

  const position = await adjustMenge(zeileId, ziel.id, catalogItemId, delta);
  if (!position) return { error: await ursacheNichtGeschrieben(ziel.id, ZEILE_NOT_FOUND) };
  return { ok: true, menge: position.menge };
}

// Erfasst einen Strich (Delta ±1) auf einer (Zeile, Katalogartikel)-Position (F5, ADR-025 D6).
// `veranstaltungId` ist ein serverseitig gebundenes Argument (route-neutral, ADR-025 D5) – der
// Client liefert es nicht. Nur Veranstalter (requireRole). Gibt die autoritative neue Menge
// zurück (ADR-025 D3): schlägt die Action fehl, bleibt der alte, server-gerenderte Wert stehen
// und der Fehler wird sichtbar (FS3).
export async function adjustVerzehrAction(
  veranstaltungId: string,
  _prevState: VerzehrActionState | undefined,
  formData: FormData,
): Promise<VerzehrActionState> {
  await requireRole("veranstalter");

  const ziel = await getVeranstaltung(veranstaltungId);
  if (!ziel) return { error: NOT_FOUND };

  const result = await applyVerzehrAdjust(ziel, formData);
  if (result.ok) revalidatePath(verzehrPath(veranstaltungId));
  return result;
}

// Token-scoped Selbstbedienungs-Erfassung ohne Login (F7, #54, ADR-034 D3): der gültige Token
// einer OFFENEN Veranstaltung IST die Autorisierung – bewusst KEIN requireRole (capability-based).
// Die `veranstaltungId` wird aus dem Token abgeleitet (self-scoping); die IDOR-Bindung in
// `applyVerzehrAdjust` erzwingt, dass Schreibvorgänge diese Veranstaltung nicht verlassen. Ein
// unbekannter Token liefert einen neutralen Fehler (keine Preisgabe fremder Veranstaltungen).
// Als einzige öffentliche Schreib-Grenze ist sie zusätzlich rate-limitiert (#182, ADR-044 D3):
// der Guard steht VOR dem Token-Lookup, damit eine gedrosselte Anfrage gar keinen DB-Zugriff
// auslöst (FS-3) – Schlüssel ist der rohe Token, der laut ADR-034 D2 stabil bleibt.
export async function adjustVerzehrByTokenAction(
  token: string,
  _prevState: VerzehrActionState | undefined,
  formData: FormData,
): Promise<VerzehrActionState> {
  if (!selfServiceVerzehrRateLimiter.tryAcquire(token)) return { error: TOO_MANY_REQUESTS };

  const ziel = await getVeranstaltungByToken(token);
  if (!ziel) return { error: NOT_FOUND };

  const result = await applyVerzehrAdjust(ziel, formData);
  if (result.ok) revalidatePath(thekePath(token));
  return result;
}

// Idempotent (ADR-023 D3) – die DB-Idempotenz garantiert der Partial-Unique-Index.
export async function ensureThekeAction(
  _prevState: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  await requireAnyRole(["verwalter", "veranstalter"]);
  const kasse = String(formData.get("kasse") ?? "");
  if (!KASSEN.includes(kasse as Kasse)) return { error: "Bitte eine gültige Kasse wählen." };

  try {
    await ensureThekeForKasse(kasse as Kasse);
  } catch (error) {
    // Race mit einem parallelen Einrichten: die Theke existiert nun – ebenfalls Erfolg.
    if (!isUniqueViolation(error)) throw error;
  }
  revalidatePath(VERANSTALTUNG_LISTE_PATH);
  revalidatePath(THEKE_VERWALTUNG_PATH);
  return { ok: true };
}

export type AuslageFormState = { ok?: boolean; error?: string };

// Gemeinsame Guard-Sequenz für create/update (ADR-028 D5 Schritt 5): der Teilnehmer muss eine
// Zeile in dieser Veranstaltung haben (IDOR-artige Zuordnungsprüfung) und aktiv sein
// (Soft-Delete-Prüfung nach Laden by id, Codify #51).
async function assertTeilnehmerInVeranstaltung(
  veranstaltungId: string,
  teilnehmerId: string,
): Promise<string | undefined> {
  const zeile = await getZeileByTeilnehmer(veranstaltungId, teilnehmerId);
  if (!zeile) return TEILNEHMER_NOT_IN_VERANSTALTUNG;

  const person = await getTeilnehmer(teilnehmerId);
  if (!person || !person.active) return TEILNEHMER_NICHT_GEFUNDEN;

  return undefined;
}

// Erfasst eine Auslage (F6, #53, ADR-028 D5). `veranstaltungId` ist serverseitig gebunden
// (die Seite curryt sie über `.bind(null, id)`, analog `adjustVerzehrAction`) – der Client
// liefert sie nicht.
export async function createAuslageAction(
  veranstaltungId: string,
  _prevState: AuslageFormState | undefined,
  formData: FormData,
): Promise<AuslageFormState> {
  await requireRole("veranstalter");

  const parsed = auslageSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  const ziel = await getVeranstaltung(veranstaltungId);
  if (!ziel) return { error: NOT_FOUND };
  if (ziel.status !== "offen") return { error: NOT_OFFEN };

  const guardError = await assertTeilnehmerInVeranstaltung(
    veranstaltungId,
    parsed.data.teilnehmerId,
  );
  if (guardError) return { error: guardError };

  const created = await createAuslage({
    veranstaltungId,
    teilnehmerId: parsed.data.teilnehmerId,
    kategorie: parsed.data.kategorie,
    betragCents: parsed.data.betrag,
    zweck: parsed.data.zweck,
  });
  if (!created) return { error: await ursacheNichtAngelegt(veranstaltungId) };

  revalidatePath(auslagenPath(veranstaltungId));
  return { ok: true };
}

// Korrigiert eine bestehende Auslage, solange die Veranstaltung offen ist. `veranstaltungId`
// und `auslageId` sind serverseitig gebunden (`.bind(null, veranstaltungId, auslage.id)`); die
// Data-Layer bindet `veranstaltungId` zusätzlich ins WHERE (IDOR-Schutz, Codify #51).
export async function updateAuslageAction(
  veranstaltungId: string,
  auslageId: string,
  _prevState: AuslageFormState | undefined,
  formData: FormData,
): Promise<AuslageFormState> {
  await requireRole("veranstalter");

  const parsed = auslageSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  const ziel = await getVeranstaltung(veranstaltungId);
  if (!ziel) return { error: NOT_FOUND };
  if (ziel.status !== "offen") return { error: NOT_OFFEN };

  const guardError = await assertTeilnehmerInVeranstaltung(
    veranstaltungId,
    parsed.data.teilnehmerId,
  );
  if (guardError) return { error: guardError };

  const updated = await updateAuslage(auslageId, veranstaltungId, {
    teilnehmerId: parsed.data.teilnehmerId,
    kategorie: parsed.data.kategorie,
    betragCents: parsed.data.betrag,
    zweck: parsed.data.zweck,
  });
  if (!updated) return { error: await ursacheNichtGeschrieben(veranstaltungId, AUSLAGE_NOT_FOUND) };

  revalidatePath(auslagenPath(veranstaltungId));
  return { ok: true };
}

// Liest die beiden Ids einer Auslagen-Mutation und prüft, dass die Veranstaltung noch offen ist.
// Gibt die Ids zurück bzw. die Meldung, mit der die Action abbricht.
async function offeneAuslageAus(
  formData: FormData,
): Promise<{ veranstaltungId: string; id: string } | { error: string }> {
  const veranstaltungId = String(formData.get("veranstaltungId") ?? "");
  const id = String(formData.get("id") ?? "");
  if (!veranstaltungId || !id) return { error: AUSLAGE_NOT_FOUND };

  const ziel = await getVeranstaltung(veranstaltungId);
  if (!ziel) return { error: NOT_FOUND };
  if (ziel.status !== "offen") return { error: NOT_OFFEN };
  return { veranstaltungId, id };
}

// Bestätigt oder nimmt eine Erstattung zurück (ADR-028 D3 – ein Weg, beide Richtungen). Meldet
// einen Zustand statt `void`, damit eine Ablehnung sichtbar wird (spec-372 FS1/FS2, ADR-058 D2).
export async function setAuslageStatusAction(
  _prevState: AuslageFormState | undefined,
  formData: FormData,
): Promise<AuslageFormState> {
  await requireRole("veranstalter");
  const parsed = auslageStatusSchema.safeParse({ status: formData.get("status") });
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  const auslage = await offeneAuslageAus(formData);
  if ("error" in auslage) return auslage;

  const updated = await setAuslageStatus(auslage.id, auslage.veranstaltungId, parsed.data.status);
  if (!updated) {
    return { error: await ursacheNichtGeschrieben(auslage.veranstaltungId, AUSLAGE_NOT_FOUND) };
  }

  revalidatePath(auslagenPath(auslage.veranstaltungId));
  return { ok: true };
}

// Hard-Delete (ADR-028 D2, Leaf-Entität ohne Referenzen/Audit-Bedarf) – nur solange die
// Veranstaltung offen ist. Ist die Auslage schon weg (anderes Gerät), meldet die Action das,
// statt einen Erfolg vorzutäuschen (spec-372 FS1).
export async function removeAuslageAction(
  _prevState: AuslageFormState | undefined,
  formData: FormData,
): Promise<AuslageFormState> {
  await requireRole("veranstalter");
  const auslage = await offeneAuslageAus(formData);
  if ("error" in auslage) return auslage;

  const removed = await removeAuslage(auslage.id, auslage.veranstaltungId);
  if (!removed) {
    return { error: await ursacheNichtGeschrieben(auslage.veranstaltungId, AUSLAGE_NOT_FOUND) };
  }

  revalidatePath(auslagenPath(auslage.veranstaltungId));
  return { ok: true };
}
