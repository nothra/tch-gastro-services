import { and, desc, eq, inArray, notExists, sql, type SQL } from "drizzle-orm";
import { db } from "./index";
import { runAtomic, type SqlExecutor } from "./atomic";
import {
  JETZT,
  offeneVeranstaltungGesperrt,
  wert,
  zeileOffenerVeranstaltung,
} from "./schreibschutz";
import type { TeilnehmerData } from "./teilnehmer";
import type { EreignisAkteur } from "./veranstaltung-ereignis";
import {
  catalogItems,
  teilnehmer,
  veranstaltung,
  veranstaltungEreignis,
  veranstaltungZeile,
  verzehrPosition,
  type Kasse,
  type Veranstaltung,
  type VeranstaltungEreignisArt,
  type VeranstaltungStatus,
  type VeranstaltungZeile,
} from "./schema";

// Data-Layer für veranstaltung/veranstaltung_zeile (ADR-023). Die Schreibsperre liegt in
// `db/schreibschutz.ts`; die Walk-in-Anlage schreibt von hier auch `teilnehmer` (ADR-066 D1/D2).
// Bewusst rollen-neutral – der RBAC-Guard sitzt in der jeweiligen Action.

const THEKE_BEZEICHNUNG = "Stehende Theke";

// `catalogId` ist Pflichtfeld ohne Default (#346, ADR-050-Nachtrag zu D3): der Spalten-DEFAULT
// in der DB fängt nur die Theke und bestehende Zeilen ab – eine datierte Veranstaltung wird
// immer mit einem bewusst gewählten Katalog angelegt, und der Compiler meldet jede Aufrufstelle,
// die das vergisst (dieselbe Begründung wie ADR-050 D4 für die Katalog-Data-Layer).
export type VeranstaltungData = {
  bezeichnung: string;
  datum: Date;
  kasse: Kasse;
  catalogId: string;
};

export async function createVeranstaltung(data: VeranstaltungData): Promise<Veranstaltung> {
  const [created] = await db.insert(veranstaltung).values(data).returning();
  return created;
}

// Neueste zuerst, bei gleichem Datum die zuletzt angelegte – geteilt von beiden Listen, damit
// Übersicht und Startseite dieselbe Reihenfolge zeigen (spec-374 AK2.2).
const NEUESTE_ZUERST = [desc(veranstaltung.datum), desc(veranstaltung.createdAt)] as const;

// Nur datierte Veranstaltungen, neueste zuerst – für die Veranstalter-Übersicht. Die stehende
// Theke wird nicht mitgelistet (sie wird über getThekeForKasse/Token angesteuert).
export function listVeranstaltungen(): Promise<Veranstaltung[]> {
  return db
    .select()
    .from(veranstaltung)
    .where(eq(veranstaltung.typ, "veranstaltung"))
    .orderBy(...NEUESTE_ZUERST);
}

// Nur offene datierte Veranstaltungen – für den Schnellzugriff auf der Startseite (ADR-057 D3).
// Gefiltert wird in der DB, nicht nach dem Laden aller Veranstaltungen.
export function listOffeneVeranstaltungen(): Promise<Veranstaltung[]> {
  return db
    .select()
    .from(veranstaltung)
    .where(and(eq(veranstaltung.typ, "veranstaltung"), eq(veranstaltung.status, "offen")))
    .orderBy(...NEUESTE_ZUERST);
}

export async function getVeranstaltung(id: string): Promise<Veranstaltung | undefined> {
  const [row] = await db.select().from(veranstaltung).where(eq(veranstaltung.id, id)).limit(1);
  return row;
}

// Lädt eine Veranstaltung über ihren öffentlichen Zugangs-Token (F7, #54, ADR-034 D2).
// Indizierte `unique`-Selektion; Miss ⇒ `undefined` (die öffentliche Route antwortet dann
// neutral mit `notFound()`). Bewusst KEINE constant-time-Sonderbehandlung: anders als beim
// Login (User-Enumeration, lib/credentials) ist ein 256-bit-Zufallstoken kein Enumerationsvektor.
export async function getVeranstaltungByToken(token: string): Promise<Veranstaltung | undefined> {
  const [row] = await db
    .select()
    .from(veranstaltung)
    .where(eq(veranstaltung.token, token))
    .limit(1);
  return row;
}

export async function getThekeForKasse(kasse: Kasse): Promise<Veranstaltung | undefined> {
  const [row] = await db
    .select()
    .from(veranstaltung)
    .where(and(eq(veranstaltung.typ, "theke"), eq(veranstaltung.kasse, kasse)))
    .limit(1);
  return row;
}

// Wechselt die Preisliste einer Veranstaltung (F4, #346, spec-346 AK3). Guarded UPDATE
// (`WHERE status = 'offen'`, Kern-Kurzregel „guarded UPDATE"): eine abgeschlossene Veranstaltung
// bleibt unveränderlich (AK5, ADR-033 D2) und eine unbekannte Id trifft keine Zeile – beides
// liefert `undefined` statt eines stillen Erfolgs (FS4), den die Action auswertet. Die fachlichen
// Vorbedingungen (Zielkatalog aktiv, noch kein Verzehr erfasst) prüft die Action: die Data-Layer
// bleibt rollen- und regel-neutral wie der Rest dieser Datei.
export async function setVeranstaltungCatalog(
  veranstaltungId: string,
  catalogId: string,
): Promise<Veranstaltung | undefined> {
  const [updated] = await db
    .update(veranstaltung)
    .set({ catalogId, updatedAt: new Date() })
    .where(and(eq(veranstaltung.id, veranstaltungId), eq(veranstaltung.status, "offen")))
    .returning();
  return updated;
}

// Die guarded WHERE-Bedingung, die Bearbeiten und Löschen teilen (#352): genau diese Zeile, nur
// wenn sie eine datierte Veranstaltung (nicht die Theke, AK10) im Status `offen` (AK3) ist. Als
// gemeinsamer Ausdruck, damit die beiden Schreibwege nicht auseinanderlaufen.
function datierteOffeneVeranstaltung(veranstaltungId: string) {
  return and(
    eq(veranstaltung.id, veranstaltungId),
    eq(veranstaltung.typ, "veranstaltung"),
    eq(veranstaltung.status, "offen"),
  );
}

// Die nachträglich änderbaren Metadaten einer datierten Veranstaltung (#352). Bewusst OHNE
// `catalogId`: der Katalogwechsel bleibt der eigene Weg aus #346 mit eigener Verzehr-Sperre.
export type VeranstaltungMetaData = {
  bezeichnung: string;
  datum: Date;
  kasse: Kasse;
};

// Ändert die Metadaten einer datierten Veranstaltung (#352 AK1). Guarded UPDATE nach dem Muster
// von `setVeranstaltungCatalog`, mit einer zusätzlichen Bedingung: `typ = 'veranstaltung'` hält
// die stehende Theke außerhalb (AK10) – sie ist ein dauerhafter Sondervorgang ohne Datum
// (spec-51), den ein gesetztes `datum` zur Pseudo-Veranstaltung machen würde. Unbekannte Id,
// falscher Typ und abgeschlossener Status liefern alle `undefined` statt eines stillen Erfolgs
// (FS4), den die Action auswertet. Die Data-Layer bleibt rollen- und regel-neutral.
export async function updateVeranstaltungMeta(
  veranstaltungId: string,
  data: VeranstaltungMetaData,
): Promise<Veranstaltung | undefined> {
  const [updated] = await db
    .update(veranstaltung)
    .set({ ...data, updatedAt: new Date() })
    .where(datierteOffeneVeranstaltung(veranstaltungId))
    .returning();
  return updated;
}

// Entfernt eine datierte Veranstaltung endgültig (#352 AK4, Hard-Delete – kein Soft-Delete,
// weil ohne Verzehr/Auslage nichts zu bewahren ist). Zeilen, deren Verzehr-Positionen, Auslagen
// und Protokoll-Einträge verschwinden FK-seitig per `onDelete: "cascade"` (db/schema.ts).
// Dieselbe guarded Bedingung wie beim Meta-UPDATE: die Theke und abgeschlossene Veranstaltungen
// treffen keine Zeile. Die fachliche Verzehr-/Auslagen-Sperre (AK5/AK6) sitzt bewusst NICHT hier,
// sondern in der Action – die Data-Layer bleibt regel-neutral wie der Rest dieser Datei.
export async function deleteVeranstaltung(
  veranstaltungId: string,
): Promise<Veranstaltung | undefined> {
  const [removed] = await db
    .delete(veranstaltung)
    .where(datierteOffeneVeranstaltung(veranstaltungId))
    .returning();
  return removed;
}

// Provisioniert die stehende Theke idempotent (ADR-023 D3): existiert bereits eine für die
// Kasse, wird sie zurückgegeben; sonst neu angelegt. Der Partial-Unique-Index
// `veranstaltung_eine_theke_je_kasse` ist die DB-seitige Idempotenz-Garantie (genau eine
// Theke je Kasse), auch bei nebenläufigem Aufruf. Setzt bewusst KEIN `catalogId` (spec-346 AK7):
// die Theke hat keine eigene Katalogauswahl und bleibt über den Spalten-DEFAULT am
// Standard-Katalog – verhaltensneutral gegenüber dem Stand vor #346.
export async function ensureThekeForKasse(kasse: Kasse): Promise<Veranstaltung> {
  const existing = await getThekeForKasse(kasse);
  if (existing) return existing;
  const [created] = await db
    .insert(veranstaltung)
    .values({ typ: "theke", bezeichnung: THEKE_BEZEICHNUNG, kasse, datum: null })
    .returning();
  return created;
}

// Ein Teilnehmer, wie ihn eine neue Zeile braucht: der Name wird als Snapshot kopiert und bleibt
// danach stabil (ADR-022/ADR-023 D5).
type ZeilenTeilnehmer = { id: string; name: string };

// EIN Multi-Row-INSERT, der nur schreibt, solange die Veranstaltung offen ist (ADR-066 D1).
function zeilenInsert(
  exec: SqlExecutor,
  veranstaltungId: string,
  teilnehmerListe: readonly ZeilenTeilnehmer[],
) {
  const offen = offeneVeranstaltungGesperrt(veranstaltungId).as("offen");
  const personen = sql.join(
    teilnehmerListe.map((person) => sql`(${crypto.randomUUID()}, ${person.id}, ${person.name})`),
    sql`, `,
  );
  return exec
    .insert(veranstaltungZeile)
    .select(
      exec
        .select({
          id: wert(sql`person.zeile_id`, veranstaltungZeile.id),
          veranstaltungId: offen.id,
          teilnehmerId: wert(sql`person.teilnehmer_id`, veranstaltungZeile.teilnehmerId),
          anzeigename: wert(sql`person.name`, veranstaltungZeile.anzeigename),
          erhaltenCents: wert(null, veranstaltungZeile.erhaltenCents),
          createdAt: wert(JETZT, veranstaltungZeile.createdAt),
          updatedAt: wert(JETZT, veranstaltungZeile.updatedAt),
        })
        .from(offen)
        .crossJoin(sql`(values ${personen}) as person(zeile_id, teilnehmer_id, name)`),
    )
    .returning();
}

// Legt eine oder mehrere Zeilen an (#369, ADR-053 D3); leer, wenn die Veranstaltung nicht (mehr)
// offen ist. Bewusst EIN Statement: es ist in PostgreSQL atomar, ohne Transaktionsklammer – deshalb weder
// `db.transaction()` noch `runAtomic`, und der Neon-HTTP-Treiber braucht keinen Sonderfall. Eine
// Dublette (Unique-Index je Veranstaltung und Teilnehmer) lässt den ganzen Schwung scheitern;
// ein stiller Teilerfolg per `onConflictDoNothing` wäre die verwirrendere Variante (FS2).
export async function addZeilen(
  veranstaltungId: string,
  teilnehmerListe: readonly ZeilenTeilnehmer[],
): Promise<VeranstaltungZeile[]> {
  // Eine leere VALUES-Liste ist kein gültiges SQL – ohne Teilnehmer gibt es nichts anzulegen.
  if (teilnehmerListe.length === 0) return [];
  return zeilenInsert(db, veranstaltungId, teilnehmerListe);
}

// Legt einen Teilnehmer in den Stammdaten an und erfasst ihn sofort (Walk-in, ADR-022) – beides oder
// nichts (spec-387 AK2, ADR-066 D2). `undefined`, wenn die Veranstaltung nicht (mehr) offen ist.
export async function createTeilnehmerMitZeile(
  veranstaltungId: string,
  data: TeilnehmerData,
): Promise<VeranstaltungZeile | undefined> {
  const person = { id: crypto.randomUUID(), name: data.name };
  const offen = offeneVeranstaltungGesperrt(veranstaltungId).as("offen");
  const results = await runAtomic((exec) => [
    // Ohne Statusbedingung, damit die Sperre in jedem Fall bis zum Ende hält: sonst könnte ein
    // Wiederöffnen zwischen den beiden INSERTs nur den zweiten durchlassen.
    exec
      .select({ id: veranstaltung.id })
      .from(veranstaltung)
      .where(eq(veranstaltung.id, veranstaltungId))
      .for("share"),
    exec.insert(teilnehmer).select(
      exec
        .select({
          id: wert(person.id, teilnehmer.id),
          name: wert(person.name, teilnehmer.name),
          typ: wert(data.typ, teilnehmer.typ),
          mitglied: wert(data.mitglied ?? false, teilnehmer.mitglied),
          active: wert(true, teilnehmer.active),
          createdAt: wert(JETZT, teilnehmer.createdAt),
          updatedAt: wert(JETZT, teilnehmer.updatedAt),
        })
        .from(offen),
    ),
    zeilenInsert(exec, veranstaltungId, [person]),
  ]);
  const [zeile] = results[2] as VeranstaltungZeile[]; // Index 2 = Zeilen-INSERT (Reihenfolge oben)
  return zeile;
}

// Löscht eine Zeile. Ohne die Bindung könnte ein manipulierter Request über eine offene
// Veranstaltung eine fremde Zeile (abgeschlossene Veranstaltung oder Theke) löschen.
export async function removeZeile(
  zeileId: string,
  veranstaltungId: string,
): Promise<VeranstaltungZeile | undefined> {
  const [removed] = await db
    .delete(veranstaltungZeile)
    .where(zeileOffenerVeranstaltung(zeileId, veranstaltungId))
    .returning();
  return removed;
}

// Lädt eine Zeile nur, wenn sie zur angegebenen Veranstaltung gehört. Die Bindung an
// veranstaltungId ist der IDOR-Schutz an der Verzehr-Action-Grenze (F5, Codify #51/ADR-025 D6):
// ohne sie könnte ein manipulierter Request über eine offene Veranstaltung eine fremde Zeile
// (andere/abgeschlossene Veranstaltung) bespielen.
export async function getZeile(
  zeileId: string,
  veranstaltungId: string,
): Promise<VeranstaltungZeile | undefined> {
  const [row] = await db
    .select()
    .from(veranstaltungZeile)
    .where(
      and(
        eq(veranstaltungZeile.id, zeileId),
        eq(veranstaltungZeile.veranstaltungId, veranstaltungId),
      ),
    )
    .limit(1);
  return row;
}

export function listZeilen(veranstaltungId: string): Promise<VeranstaltungZeile[]> {
  return db
    .select()
    .from(veranstaltungZeile)
    .where(eq(veranstaltungZeile.veranstaltungId, veranstaltungId))
    .orderBy(veranstaltungZeile.anzeigename);
}

// Setzt/löscht den bar kassierten Betrag einer Zeile (F8, #55, ADR-033 D6). `null` = Erhalten
// zurücksetzen (noch nicht kassiert). `undefined`, wenn die Zeile nicht zu dieser Veranstaltung
// gehört oder die Veranstaltung nicht offen ist. Der Zeilenstatus (bezahlt/offen) wird NICHT
// gespeichert – er ist aus erhalten/verzehr abgeleitet (ADR-033 D1).
export async function setErhalten(
  zeileId: string,
  veranstaltungId: string,
  erhaltenCents: number | null,
): Promise<VeranstaltungZeile | undefined> {
  const [updated] = await db
    .update(veranstaltungZeile)
    .set({ erhaltenCents, updatedAt: new Date() })
    .where(zeileOffenerVeranstaltung(zeileId, veranstaltungId))
    .returning();
  return updated;
}

// „Keine Zeile ist offen" als SQL-Bedingung (ADR-066 D5). Zweite Fassung der Regel aus
// app/veranstaltung/kassierSummen.ts, nur für die Schreibentscheidung des Abschlusses; der
// Abgleichtest in db/schreibschutz.test.ts hält beide zusammen. `bigint`, weil Menge × Preis den
// Wertebereich von `int4` überschreiten kann.
function alleZeilenBezahlt(exec: SqlExecutor, veranstaltungId: string) {
  const verzehrGesamt = exec
    .select({
      summe: sql`coalesce(sum(${verzehrPosition.menge}::bigint * coalesce(${verzehrPosition.einzelpreisCents}, ${catalogItems.priceCents})), 0)`,
    })
    .from(verzehrPosition)
    .innerJoin(catalogItems, eq(verzehrPosition.catalogItemId, catalogItems.id))
    .where(eq(verzehrPosition.zeileId, veranstaltungZeile.id));
  return notExists(
    exec
      .select({ id: veranstaltungZeile.id })
      .from(veranstaltungZeile)
      .where(
        and(
          eq(veranstaltungZeile.veranstaltungId, veranstaltungId),
          sql`coalesce(${veranstaltungZeile.erhaltenCents}, 0) < ${verzehrGesamt}`,
        ),
      ),
  );
}

type StatusWechsel = {
  von: VeranstaltungStatus;
  nach: VeranstaltungStatus;
  ereignis: VeranstaltungEreignisArt;
  einzelpreisCents: SQL;
  bedingung?: (exec: SqlExecutor) => SQL;
};

// Das Status-UPDATE; an seinem RETURNING hängen alle Folgen des Wechsels.
function statusUpdate(
  exec: SqlExecutor,
  veranstaltungId: string,
  { von, nach, bedingung }: StatusWechsel,
) {
  return exec.$with("gewechselt").as(
    exec
      .update(veranstaltung)
      .set({ status: nach, updatedAt: new Date() })
      .where(
        and(
          eq(veranstaltung.id, veranstaltungId),
          eq(veranstaltung.status, von),
          bedingung?.(exec),
        ),
      )
      .returning(),
  );
}

type Gewechselt = ReturnType<typeof statusUpdate>;

// Setzt den Preis aller Positionen der gewechselten Veranstaltung (einfrieren bzw. lösen).
function preiseUpdate(exec: SqlExecutor, gewechselt: Gewechselt, einzelpreisCents: SQL) {
  const betroffeneZeilen = exec
    .select({ id: veranstaltungZeile.id })
    .from(veranstaltungZeile)
    .innerJoin(gewechselt, eq(veranstaltungZeile.veranstaltungId, gewechselt.id));
  return exec
    .$with("preise")
    .as(
      exec
        .update(verzehrPosition)
        .set({ einzelpreisCents, updatedAt: new Date() })
        .where(inArray(verzehrPosition.zeileId, betroffeneZeilen))
        .returning({ id: verzehrPosition.id }),
    );
}

function protokollInsert(
  exec: SqlExecutor,
  gewechselt: Gewechselt,
  art: VeranstaltungEreignisArt,
  akteur: EreignisAkteur,
) {
  return exec.$with("protokoll").as(
    exec
      .insert(veranstaltungEreignis)
      .select(
        exec
          .select({
            id: wert(crypto.randomUUID(), veranstaltungEreignis.id),
            veranstaltungId: gewechselt.id,
            art: wert(art, veranstaltungEreignis.art),
            akteurUserId: wert(akteur.userId, veranstaltungEreignis.akteurUserId),
            akteurName: wert(akteur.name, veranstaltungEreignis.akteurName),
            createdAt: wert(JETZT, veranstaltungEreignis.createdAt),
          })
          .from(gewechselt),
      )
      .returning({ id: veranstaltungEreignis.id }),
  );
}

// Wechselt den Status mit allen Folgen – oder ändert gar nichts (ADR-066 D3/D4). Zwei Statements:
// (1) Sperre der Veranstaltung. Sie wartet auf laufende Schreibvorgänge und muss ein eigenes
//     Statement sein, weil erst das folgende deren Ergebnis sieht.
// (2) Status-UPDATE; die Preise der Positionen und der Protokoll-Eintrag hängen an dessen RETURNING.
// Gibt `undefined` zurück, wenn der Wechsel nicht zulässig war.
async function wechsleStatus(
  veranstaltungId: string,
  akteur: EreignisAkteur,
  wechsel: StatusWechsel,
): Promise<Veranstaltung | undefined> {
  const results = await runAtomic((exec) => {
    const sperre = exec
      .select({ id: veranstaltung.id })
      .from(veranstaltung)
      .where(eq(veranstaltung.id, veranstaltungId))
      .for("update");
    const gewechselt = statusUpdate(exec, veranstaltungId, wechsel);
    const preise = preiseUpdate(exec, gewechselt, wechsel.einzelpreisCents);
    const protokoll = protokollInsert(exec, gewechselt, wechsel.ereignis, akteur);
    return [sperre, exec.with(gewechselt, preise, protokoll).select().from(gewechselt)];
  });
  const [updated] = results[1] as Veranstaltung[]; // Index 1 = Statuswechsel (Reihenfolge oben)
  return updated;
}

// Schließt eine offene Veranstaltung ab, wenn in diesem Moment alle Zeilen bezahlt sind, und friert
// je Position den aktuellen Katalogpreis ein (ADR-033 D2). `undefined` = abgelehnt, ohne Spuren.
export function abschliessenVeranstaltung(
  veranstaltungId: string,
  akteur: EreignisAkteur,
): Promise<Veranstaltung | undefined> {
  return wechsleStatus(veranstaltungId, akteur, {
    von: "offen",
    nach: "abgeschlossen",
    ereignis: "abgeschlossen",
    einzelpreisCents: sql`(select ${catalogItems.priceCents} from ${catalogItems} where ${catalogItems.id} = ${verzehrPosition.catalogItemId})`,
    bedingung: (exec) => alleZeilenBezahlt(exec, veranstaltungId),
  });
}

// Öffnet eine abgeschlossene Veranstaltung wieder und löst die eingefrorenen Preise, damit
// Korrekturen gegen den Live-Katalog rechnen (ADR-033 D3). `undefined` = abgelehnt, ohne Spuren.
export function wiedereroeffnenVeranstaltung(
  veranstaltungId: string,
  akteur: EreignisAkteur,
): Promise<Veranstaltung | undefined> {
  return wechsleStatus(veranstaltungId, akteur, {
    von: "abgeschlossen",
    nach: "offen",
    ereignis: "wiedereroeffnet",
    einzelpreisCents: sql`null`,
  });
}

// Prüft die Teilnehmer-Zugehörigkeit zur Veranstaltung (ADR-028 D1/D5): eine Auslage ist einem
// Teilnehmer zugeordnet, ohne FK auf die Zeile – die Action prüft stattdessen, dass eine Zeile
// für (veranstaltungId, teilnehmerId) existiert, bevor sie die Zuordnung erlaubt.
export async function getZeileByTeilnehmer(
  veranstaltungId: string,
  teilnehmerId: string,
): Promise<VeranstaltungZeile | undefined> {
  const [row] = await db
    .select()
    .from(veranstaltungZeile)
    .where(
      and(
        eq(veranstaltungZeile.veranstaltungId, veranstaltungId),
        eq(veranstaltungZeile.teilnehmerId, teilnehmerId),
      ),
    )
    .limit(1);
  return row;
}
