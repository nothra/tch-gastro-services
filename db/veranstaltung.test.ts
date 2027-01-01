import { afterEach, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";
import { db } from "./index";
import { catalog, catalogItems, teilnehmer, veranstaltung } from "./schema";
import { createTeilnehmer } from "./teilnehmer";
import { STANDARD_CATALOG_ID, createItem, updateItem } from "./catalog";
import { adjustMenge, listPositionen } from "./verzehr";
import { createAuslage, listAuslagen } from "./auslage";
import { zeileAnlegen } from "./veranstaltung.fixtures";
import { listEreignisse } from "./veranstaltung-ereignis";
import {
  addZeilen,
  createVeranstaltung,
  deleteVeranstaltung,
  ensureThekeForKasse,
  getThekeForKasse,
  getVeranstaltung,
  getVeranstaltungByToken,
  getZeileByTeilnehmer,
  listOffeneVeranstaltungen,
  listVeranstaltungen,
  listZeilen,
  removeZeile,
  setErhalten,
  setVeranstaltungCatalog,
  updateVeranstaltungMeta,
  type VeranstaltungData,
} from "./veranstaltung";
import { abschliessenVeranstaltung, wiedereroeffnenVeranstaltung } from "./veranstaltung-status";

// Integrationstests gegen eine echte, migrierte Postgres-DB (analog catalog.test.ts).
// Voraussetzung: `pnpm db:up` + `pnpm db:migrate` (DATABASE_URL gesetzt). Lokal ohne
// DATABASE_URL übersprungen, in CI immer ausgeführt (#357). Nicht-destruktiv:
// nur selbst angelegte Zeilen per id abgeräumt (veranstaltung_zeile via ON DELETE CASCADE).
const hasDb = Boolean(process.env.DATABASE_URL);

const TEST_PREFIX = "__test__";
const createdVeranstaltungen: string[] = [];
const createdTeilnehmer: string[] = [];
const createdItems: string[] = [];
const createdCatalogs: string[] = [];

const AKTEUR = { userId: null, name: `${TEST_PREFIX}Vera` };

// Eigenes Namensfenster für Katalogartikel (#347): `catalog_item` trägt eine Unique-Constraint
// auf (catalog_id, name, size), und die DB-Testdateien laufen parallel gegen dieselbe DB. Ohne
// datei-eigenes Präfix kollidieren gleichnamige Artikel verschiedener Dateien im
// Standard-Katalog – reihenfolge-abhängig rot (testing-standards.md: keine
// Test-Reihenfolge-Abhängigkeiten). Teilnehmer-/Veranstaltungsnamen brauchen das nicht: dort
// gibt es keine Unique-Constraint auf dem Namen.
const ITEM_PREFIX = `${TEST_PREFIX}veranstaltung-`;

// Der Default-Parameter ist bewusst nur im Test: ADR-050 D4 verbietet ihn in der
// Data-Layer-Signatur, damit der Compiler in #346 jede Aufrufstelle meldet – dieser Helfer
// reicht `catalogId` seinerseits explizit an `createItem` durch.
async function trackItem(name: string, priceCents: number, catalogId = STANDARD_CATALOG_ID) {
  const item = await createItem(catalogId, {
    name: `${ITEM_PREFIX}${name}`,
    size: "",
    priceCents,
    category: "getraenk",
    sortOrder: 0,
  });
  createdItems.push(item.id);
  return item;
}

// Zweiter Katalog für den D5-Guard unten. Bis #345 gibt es keinen Pflege-Weg – der Test legt
// ihn deshalb direkt auf der Tabelle an (wie in catalog.test.ts).
async function trackCatalog(name: string) {
  const [row] = await db
    .insert(catalog)
    .values({ name: `${TEST_PREFIX}${name}` })
    .returning();
  createdCatalogs.push(row.id);
  return row;
}

function datierte(overrides: Partial<VeranstaltungData> = {}): VeranstaltungData {
  return {
    bezeichnung: `${TEST_PREFIX}Montagsrunde`,
    datum: new Date("2026-07-13"),
    kasse: "montagsrunde",
    catalogId: STANDARD_CATALOG_ID,
    ...overrides,
  };
}

async function trackVeranstaltung(data: VeranstaltungData) {
  const row = await createVeranstaltung(data);
  createdVeranstaltungen.push(row.id);
  return row;
}

async function trackTeilnehmer(name: string) {
  const row = await createTeilnehmer({
    name: `${TEST_PREFIX}${name}`,
    typ: "person",
    mitglied: false,
  });
  createdTeilnehmer.push(row.id);
  return row;
}

describe.skipIf(!hasDb)("veranstaltung data-layer (integration)", () => {
  afterEach(async () => {
    if (createdVeranstaltungen.length > 0) {
      await db
        .delete(veranstaltung)
        .where(inArray(veranstaltung.id, createdVeranstaltungen.splice(0)));
    }
    if (createdTeilnehmer.length > 0) {
      await db.delete(teilnehmer).where(inArray(teilnehmer.id, createdTeilnehmer.splice(0)));
    }
    if (createdItems.length > 0) {
      await db.delete(catalogItems).where(inArray(catalogItems.id, createdItems.splice(0)));
    }
    // Kataloge zuletzt: der Pflicht-FK ohne ON DELETE (ADR-050 D2) verbietet die umgekehrte
    // Reihenfolge.
    if (createdCatalogs.length > 0) {
      await db.delete(catalog).where(inArray(catalog.id, createdCatalogs.splice(0)));
    }
  });

  it("should_createDatierteVeranstaltungOffen_when_created", async () => {
    const row = await trackVeranstaltung(datierte());
    expect(row.typ).toBe("veranstaltung");
    expect(row.status).toBe("offen");
    expect(row.token).toBeTruthy();
  });

  it("should_useGivenCatalog_when_created", async () => {
    // #346 AK1 auf Data-Layer-Ebene: der Katalog kommt aus den Anlage-Daten, nicht aus dem
    // Spalten-Default. Ohne Durchreichen liefe jede Veranstaltung weiter auf 'standard'.
    const eigener = await trackCatalog("AK1-Anlagekatalog");
    const row = await trackVeranstaltung(datierte({ catalogId: eigener.id }));
    expect(row.catalogId).toBe(eigener.id);
  });

  it("should_useStandardCatalog_when_thekeProvisioned", async () => {
    // #346 AK7: die Theke bekommt keine eigene Auswahl – sie fällt auf den Spalten-DEFAULT
    // 'standard' zurück, weil `ensureThekeForKasse` `catalogId` bewusst nicht setzt.
    const theke = await ensureThekeForKasse("vereinskasse");
    createdVeranstaltungen.push(theke.id);
    expect(theke.catalogId).toBe(STANDARD_CATALOG_ID);
  });

  it("should_returnCreatedVeranstaltung_when_getById", async () => {
    const row = await trackVeranstaltung(datierte());
    const found = await getVeranstaltung(row.id);
    expect(found?.id).toBe(row.id);
  });

  it("should_listDatierteButNotTheke_when_listing", async () => {
    const dated = await trackVeranstaltung(datierte());
    const theke = await ensureThekeForKasse("vereinskasse");
    createdVeranstaltungen.push(theke.id);

    const list = await listVeranstaltungen();
    expect(list.some((row) => row.id === dated.id)).toBe(true);
    expect(list.some((row) => row.id === theke.id)).toBe(false);
  });

  it("should_listOnlyOffeneDatierte_when_listingOffene", async () => {
    // spec-374 AK2.1/ADR-057 D3: Filter in der DB – abgeschlossene Veranstaltungen und die
    // stehende Theke (auch offen) gehören nicht auf die Startseite.
    const offen = await trackVeranstaltung(
      datierte({ bezeichnung: `${TEST_PREFIX}Startseite-offen` }),
    );
    const abgeschlossen = await trackVeranstaltung(
      datierte({ bezeichnung: `${TEST_PREFIX}Startseite-abgeschlossen` }),
    );
    await abschliessenVeranstaltung(abgeschlossen.id, AKTEUR);
    const theke = await ensureThekeForKasse("vereinskasse");
    createdVeranstaltungen.push(theke.id);

    const ids = (await listOffeneVeranstaltungen()).map((row) => row.id);

    expect(ids).toContain(offen.id);
    expect(ids).not.toContain(abgeschlossen.id);
    expect(ids).not.toContain(theke.id);
  });

  it("should_sortByDatumDescThenNewestFirst_when_listingOffene", async () => {
    // spec-374 AK2.2: Datum absteigend, bei gleichem Datum die zuletzt angelegte zuerst. Parallel
    // laufende Testdateien legen eigene Zeilen an – deshalb nur die Reihenfolge der eigenen prüfen.
    const aelter = await trackVeranstaltung(datierte({ datum: new Date("2026-07-06") }));
    const gleichesDatumZuerst = await trackVeranstaltung(
      datierte({ datum: new Date("2026-07-13") }),
    );
    const gleichesDatumDanach = await trackVeranstaltung(
      datierte({ datum: new Date("2026-07-13") }),
    );
    const eigene = new Set([aelter.id, gleichesDatumZuerst.id, gleichesDatumDanach.id]);

    const reihenfolge = (await listOffeneVeranstaltungen())
      .map((row) => row.id)
      .filter((id) => eigene.has(id));

    expect(reihenfolge).toEqual([gleichesDatumDanach.id, gleichesDatumZuerst.id, aelter.id]);
  });

  it("should_rejectMissingDatum_when_typVeranstaltung", async () => {
    await expect(
      db
        .insert(veranstaltung)
        .values({
          typ: "veranstaltung",
          bezeichnung: `${TEST_PREFIX}NoDate`,
          kasse: "montagsrunde",
          datum: null,
        })
        .returning(),
    ).rejects.toThrow();
  });

  it("should_rejectInvalidKasse_when_notInSet", async () => {
    await expect(
      db
        .insert(veranstaltung)
        // `kasse` ist auf DB-Ebene `text` (kein TS-Enum) – der ungültige Wert ist für
        // TypeScript ein normaler String, der Fehler kommt ausschließlich aus der
        // Postgres-CHECK `veranstaltung_kasse_gueltig` zur Laufzeit.
        .values({
          bezeichnung: `${TEST_PREFIX}BadKasse`,
          kasse: "sparkasse",
          datum: new Date("2026-07-13"),
        })
        .returning(),
    ).rejects.toThrow();
  });

  it("should_beIdempotent_when_ensureThekeCalledTwice", async () => {
    const first = await ensureThekeForKasse("montagsrunde");
    createdVeranstaltungen.push(first.id);
    const second = await ensureThekeForKasse("montagsrunde");
    expect(second.id).toBe(first.id);
    expect(first.datum).toBeNull();
    expect(first.typ).toBe("theke");
  });

  it("should_returnVeranstaltung_when_getByToken", async () => {
    const row = await trackVeranstaltung(datierte());
    const found = await getVeranstaltungByToken(row.token);
    expect(found?.id).toBe(row.id);
  });

  it("should_returnUndefined_when_tokenUnknown", async () => {
    const found = await getVeranstaltungByToken("__does_not_exist__");
    expect(found).toBeUndefined();
  });

  it("should_findThekeForKasse_when_provisioned", async () => {
    const theke = await ensureThekeForKasse("vereinskasse");
    createdVeranstaltungen.push(theke.id);
    const found = await getThekeForKasse("vereinskasse");
    expect(found?.id).toBe(theke.id);
  });

  it("should_writeZeileVerzehrAndErhalten_when_theke", async () => {
    // spec-387 AK10: die stehende Theke ist offen, der Schreibschutz darf sie nicht treffen.
    const theke = await ensureThekeForKasse("vereinskasse");
    createdVeranstaltungen.push(theke.id);
    const zeile = await zeileAnlegen(theke.id, await trackTeilnehmer("Theo"));
    const item = await trackItem("Theken-Cola", 250);

    expect((await adjustMenge(zeile.id, theke.id, item.id, 1))?.menge).toBe(1);
    expect((await setErhalten(zeile.id, theke.id, 250, null))?.erhaltenCents).toBe(250);
    expect((await removeZeile(zeile.id, theke.id))?.id).toBe(zeile.id);
  });

  it("should_addZeileWithNameSnapshot_when_onePerson", async () => {
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Anna");

    const zeile = await zeileAnlegen(v.id, person);
    expect(zeile.anzeigename).toBe(person.name);
    expect(zeile.teilnehmerId).toBe(person.id);

    const zeilen = await listZeilen(v.id);
    expect(zeilen).toHaveLength(1);
  });

  it("should_keepSnapshot_when_teilnehmerRenamedAfterwards", async () => {
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Bernd");
    const zeile = await zeileAnlegen(v.id, person);

    // Name in den Stammdaten ändern → die Zeile bleibt namenstreu (ADR-022-Vertrag).
    await db
      .update(teilnehmer)
      .set({ name: `${TEST_PREFIX}Geändert` })
      .where(inArray(teilnehmer.id, [person.id]));

    const [refetched] = await listZeilen(v.id);
    expect(refetched.anzeigename).toBe(zeile.anzeigename);
  });

  it("should_keepOrderOfGleichnamige_when_oneIsKassiert", async () => {
    // spec-273 AK1: ohne eindeutiges Zweitkriterium kann Postgres gleichnamige Zeilen nach einem
    // UPDATE vertauschen, und die gerade kassierte Zeile spränge. Ob das passiert, hängt von der
    // physischen Ablage ab – deshalb prüft der Test die festgelegte Ordnung (nach id) an sechs
    // Zeilen statt nur „vorher = nachher" (zufällig richtig: 1 von 720).
    const v = await trackVeranstaltung(datierte());
    const angelegteIds: string[] = [];
    for (let i = 0; i < 6; i++) {
      const person = await trackTeilnehmer("Namensgleich");
      angelegteIds.push((await zeileAnlegen(v.id, person)).id);
    }
    const erwartet = [...angelegteIds].sort();
    const gelisteteIds = async () => (await listZeilen(v.id)).map((zeile) => zeile.id);
    expect(await gelisteteIds()).toEqual(erwartet);

    await setErhalten(angelegteIds[0], v.id, 250, null);

    expect(await gelisteteIds()).toEqual(erwartet);
  });

  it("should_rejectDuplicateTeilnehmer_when_addedTwice", async () => {
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Clara");
    await zeileAnlegen(v.id, person);
    await expect(addZeilen(v.id, [person])).rejects.toThrow();
  });

  it("should_addAllZeilenWithNameSnapshots_when_addZeilen", async () => {
    // #369 AK12 / ADR-053 D3: mehrere Stammteilnehmer in einem Schwung.
    const v = await trackVeranstaltung(datierte());
    const emil = await trackTeilnehmer("Emil");
    const frieda = await trackTeilnehmer("Frieda");

    const angelegt = await addZeilen(v.id, [emil, frieda]);

    expect(angelegt.map((zeile) => zeile.anzeigename).sort()).toEqual(
      [emil.name, frieda.name].sort(),
    );
    const zeilen = await listZeilen(v.id);
    expect(zeilen.map((zeile) => zeile.teilnehmerId).sort()).toEqual([emil.id, frieda.id].sort());
  });

  it("should_addNothingAndThrowUniqueViolation_when_oneTeilnehmerAlreadyErfasst", async () => {
    // ADR-053 D3 / spec-369 FS2: ein einziges Statement ist atomar – eine Dublette lässt den
    // ganzen Schwung scheitern, auch die gültige zweite Auswahl wird NICHT angelegt.
    const v = await trackVeranstaltung(datierte());
    const greta = await trackTeilnehmer("Greta");
    const hans = await trackTeilnehmer("Hans");
    await zeileAnlegen(v.id, greta);

    const fehler = await addZeilen(v.id, [hans, greta]).catch((error: unknown) => error);

    // Die Action erkennt die Dublette am SQLSTATE. Drizzle (≥ 0.44) umhüllt den Treiberfehler in
    // einen `DrizzleQueryError` – der Code liegt deshalb auf `cause`, nicht am Fehler selbst. Der
    // Test hält diese Form fest, weil die Unit-Tests der Action sie nur nachstellen können.
    expect((fehler as { code?: string }).code).toBeUndefined();
    expect((fehler as { cause?: { code?: string } }).cause?.code).toBe("23505");
    const zeilen = await listZeilen(v.id);
    expect(zeilen.map((zeile) => zeile.teilnehmerId)).toEqual([greta.id]);
  });

  it("should_returnEmptyWithoutInsert_when_addZeilenGetsNoTeilnehmer", async () => {
    const v = await trackVeranstaltung(datierte());

    expect(await addZeilen(v.id, [])).toEqual([]);
    expect(await listZeilen(v.id)).toEqual([]);
  });

  it("should_removeZeile_when_removeZeile", async () => {
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Dora");
    const zeile = await zeileAnlegen(v.id, person);

    const removed = await removeZeile(zeile.id, v.id);
    expect(removed?.id).toBe(zeile.id);
    expect(await listZeilen(v.id)).toHaveLength(0);
  });

  it("should_notRemoveZeileOfOtherVeranstaltung_when_veranstaltungIdMismatch", async () => {
    const fremde = await trackVeranstaltung(datierte());
    const eigene = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Emil");
    const zeile = await zeileAnlegen(fremde.id, person);

    // Löschversuch mit der id einer fremden Zeile, aber der eigenen (offenen) Veranstaltung:
    // die Bindung an veranstaltungId muss das verhindern (Schreibschutz nicht umgehbar).
    const removed = await removeZeile(zeile.id, eigene.id);

    expect(removed).toBeUndefined();
    expect(await listZeilen(fremde.id)).toHaveLength(1);
  });

  it("should_findZeile_when_teilnehmerBelongsToVeranstaltung", async () => {
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Frank");
    const zeile = await zeileAnlegen(v.id, person);

    const found = await getZeileByTeilnehmer(v.id, person.id);
    expect(found?.id).toBe(zeile.id);
  });

  it("should_returnUndefined_when_teilnehmerNotInVeranstaltung", async () => {
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Greta");

    const found = await getZeileByTeilnehmer(v.id, person.id);
    expect(found).toBeUndefined();
  });

  it("should_rejectSecondThekeForSameKasse_when_insertedDirectly", async () => {
    const theke = await ensureThekeForKasse("montagsrunde");
    createdVeranstaltungen.push(theke.id);
    await expect(
      db
        .insert(veranstaltung)
        .values({
          typ: "theke",
          bezeichnung: `${TEST_PREFIX}Zweite`,
          kasse: "montagsrunde",
          datum: null,
        })
        .returning(),
    ).rejects.toThrow();
  });

  // --- F8 Kassieren/Abschluss (#55, ADR-033 D2/D3/D4/D6) -------------------------------------

  it("should_setAndResetErhalten_when_setErhalten", async () => {
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Hilde");
    const zeile = await zeileAnlegen(v.id, person);

    const set = await setErhalten(zeile.id, v.id, 1500, null);
    expect(set?.erhaltenCents).toBe(1500);

    // `null` = Erhalten zurücksetzen (noch nicht kassiert) – von „0 kassiert" unterschieden.
    const reset = await setErhalten(zeile.id, v.id, null, 1500);
    expect(reset?.erhaltenCents).toBeNull();
  });

  // spec-502 AK3–AK5, ADR-069 D1: geschrieben wird nur, wenn der bekannte Betrag noch gespeichert ist.
  it.each<[string, number | null, number | null]>([
    ["inzwischen kassiert", 500, null],
    ["inzwischen geändert", 500, 300],
    ["inzwischen entfernt", null, 300],
    ["0 kassiert statt nicht kassiert", 0, null],
    ["nicht kassiert statt 0 kassiert", null, 0],
  ])("should_keepStoredErhalten_when_bekanntDiffers (%s)", async (_name, gespeichert, bekannt) => {
    const v = await trackVeranstaltung(datierte());
    const zeile = await zeileAnlegen(v.id, await trackTeilnehmer("Konrad"));
    await setErhalten(zeile.id, v.id, gespeichert, null);

    expect(await setErhalten(zeile.id, v.id, 800, bekannt)).toBeUndefined();

    const [unveraendert] = await listZeilen(v.id);
    expect(unveraendert.erhaltenCents).toBe(gespeichert);
  });

  it("should_notSetErhaltenOfOtherVeranstaltung_when_veranstaltungIdMismatch", async () => {
    const fremde = await trackVeranstaltung(datierte());
    const eigene = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Ida");
    const zeile = await zeileAnlegen(fremde.id, person);

    // IDOR-Bindung (Codify #51): die veranstaltungId muss zur Zeile passen, sonst kein Schreibzugriff.
    const updated = await setErhalten(zeile.id, eigene.id, 999, null);

    expect(updated).toBeUndefined();
    const [unchanged] = await listZeilen(fremde.id);
    expect(unchanged.erhaltenCents).toBeNull();
  });

  it("should_switchCatalog_when_veranstaltungOffen", async () => {
    // #346 AK3 auf Data-Layer-Ebene. Die fachlichen Vorbedingungen (aktiver Zielkatalog, noch
    // kein Verzehr) prüft die Action – hier zählt nur, dass der guarded UPDATE schreibt.
    const ziel = await trackCatalog("AK3-Zielkatalog");
    const v = await trackVeranstaltung(datierte());

    const updated = await setVeranstaltungCatalog(v.id, ziel.id);

    expect(updated?.catalogId).toBe(ziel.id);
    expect((await getVeranstaltung(v.id))?.catalogId).toBe(ziel.id);
  });

  it("should_returnUndefined_when_switchCatalogOnAbgeschlossen", async () => {
    // #346 AK5: eine abgeschlossene Veranstaltung ist schreibgeschützt. Der guarded UPDATE
    // (`WHERE status = 'offen'`) trifft keine Zeile → `undefined` statt stillem Erfolg.
    const ziel = await trackCatalog("AK5-Zielkatalog");
    const v = await trackVeranstaltung(datierte());
    await abschliessenVeranstaltung(v.id, AKTEUR);

    const updated = await setVeranstaltungCatalog(v.id, ziel.id);

    expect(updated).toBeUndefined();
    expect((await getVeranstaltung(v.id))?.catalogId).toBe(STANDARD_CATALOG_ID);
  });

  it("should_returnUndefined_when_switchCatalogOnUnknownVeranstaltung", async () => {
    // #346 FS4: unbekannte Veranstaltungs-Id meldet No-Match, nicht stillen Erfolg.
    expect(
      await setVeranstaltungCatalog("__does_not_exist__", STANDARD_CATALOG_ID),
    ).toBeUndefined();
  });

  it("should_updateAllThreeMetaFields_when_veranstaltungOffen", async () => {
    // #352 AK1 auf Data-Layer-Ebene: Bezeichnung, Datum und Kasse werden gemeinsam geschrieben.
    const v = await trackVeranstaltung(datierte());

    const updated = await updateVeranstaltungMeta(v.id, {
      bezeichnung: `${TEST_PREFIX}Sommerfest`,
      datum: new Date("2026-08-01"),
      kasse: "vereinskasse",
    });

    expect(updated?.bezeichnung).toBe(`${TEST_PREFIX}Sommerfest`);
    expect(updated?.datum?.toISOString()).toContain("2026-08-01");
    expect(updated?.kasse).toBe("vereinskasse");
    const persisted = await getVeranstaltung(v.id);
    expect(persisted?.bezeichnung).toBe(`${TEST_PREFIX}Sommerfest`);
    expect(persisted?.kasse).toBe("vereinskasse");
  });

  it("should_keepCatalogId_when_metaUpdated", async () => {
    // #352: der Bearbeiten-Weg fasst den Katalog nicht an – er bleibt der eigene Weg aus #346.
    const eigener = await trackCatalog("352-Meta-Katalog");
    const v = await trackVeranstaltung(datierte({ catalogId: eigener.id }));

    const updated = await updateVeranstaltungMeta(v.id, {
      bezeichnung: `${TEST_PREFIX}Umbenannt`,
      datum: new Date("2026-08-02"),
      kasse: "montagsrunde",
    });

    expect(updated?.catalogId).toBe(eigener.id);
  });

  it("should_returnUndefined_when_metaUpdateOnAbgeschlossen", async () => {
    // #352 AK3: eine abgeschlossene Veranstaltung ist schreibgeschützt. Der guarded UPDATE
    // (`WHERE status = 'offen'`) trifft keine Zeile → `undefined` statt stillem Erfolg.
    const v = await trackVeranstaltung(datierte());
    await abschliessenVeranstaltung(v.id, AKTEUR);

    const updated = await updateVeranstaltungMeta(v.id, {
      bezeichnung: `${TEST_PREFIX}Verboten`,
      datum: new Date("2026-08-03"),
      kasse: "vereinskasse",
    });

    expect(updated).toBeUndefined();
    expect((await getVeranstaltung(v.id))?.bezeichnung).toBe(`${TEST_PREFIX}Montagsrunde`);
  });

  it("should_returnUndefined_when_metaUpdateOnTheke", async () => {
    // #352 AK10: die stehende Theke ist kein Ziel dieses Features. Der `typ`-Guard im WHERE
    // ist die Data-Layer-seitige Hälfte – ohne ihn ließe sich die offene Theke umbenennen
    // und würde durch ein gesetztes `datum` zur Pseudo-Veranstaltung.
    const theke = await ensureThekeForKasse("vereinskasse");
    createdVeranstaltungen.push(theke.id);

    const updated = await updateVeranstaltungMeta(theke.id, {
      bezeichnung: `${TEST_PREFIX}Gekaperte Theke`,
      datum: new Date("2026-08-04"),
      kasse: "montagsrunde",
    });

    expect(updated).toBeUndefined();
    const unchanged = await getVeranstaltung(theke.id);
    expect(unchanged?.bezeichnung).toBe("Stehende Theke");
    expect(unchanged?.datum).toBeNull();
  });

  it("should_returnUndefined_when_metaUpdateOnUnknownVeranstaltung", async () => {
    // #352 FS4: unbekannte Id meldet No-Match, nicht stillen Erfolg.
    expect(
      await updateVeranstaltungMeta("__does_not_exist__", {
        bezeichnung: `${TEST_PREFIX}Geist`,
        datum: new Date("2026-08-05"),
        kasse: "montagsrunde",
      }),
    ).toBeUndefined();
  });

  it("should_hardDeleteWithAllChildRows_when_veranstaltungOffen", async () => {
    // #352 AK4/AK7: Hard-Delete inklusive Cascade. Die menge-0-Position ist der realistische
    // Fall (FS1: hochgezählt und wieder runter) – genau der, den die Action noch durchlässt.
    // Geprüft werden ALLE vier Kind-Tabellen, die der Kommentar an `deleteVeranstaltung`
    // zusichert: ohne `onDelete: "cascade"` läuft das DELETE dort nicht in einen sauberen
    // Fehler, sondern in einen rohen FK-Verstoß (23503), den kein Wrapper übersetzt (#345/#353).
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Kim");
    const zeile = await zeileAnlegen(v.id, person);
    const item = await trackItem("Loesch-Cola", 250);
    await adjustMenge(zeile.id, v.id, item.id, 1);
    await adjustMenge(zeile.id, v.id, item.id, -1);
    await createAuslage({
      veranstaltungId: v.id,
      teilnehmerId: person.id,
      kategorie: "sonstiges",
      betragCents: 550,
      zweck: `${TEST_PREFIX}Grillfleisch`,
    });
    // Protokoll-Einträge entstehen nur über Abschluss/Wiedereröffnung – der Umweg ist der
    // einzige Weg, eine offene Veranstaltung MIT `veranstaltung_ereignis`-Zeilen zu erzeugen.
    await abschliessenVeranstaltung(v.id, AKTEUR);
    await wiedereroeffnenVeranstaltung(v.id, AKTEUR);
    // Ausgangslage explizit festhalten: sonst könnte das erwartete `[]` nach dem DELETE auch
    // daher rühren, dass hier nie etwas angelegt wurde – die Assertion wäre leer-grün.
    expect(await listAuslagen(v.id)).toHaveLength(1);
    expect(await listEreignisse(v.id)).toHaveLength(2);

    const removed = await deleteVeranstaltung(v.id);

    expect(removed?.id).toBe(v.id);
    expect(await getVeranstaltung(v.id)).toBeUndefined();
    expect(await listZeilen(v.id)).toEqual([]);
    expect(await listPositionen(v.id)).toEqual([]);
    expect(await listAuslagen(v.id)).toEqual([]);
    expect(await listEreignisse(v.id)).toEqual([]);
  });

  it("should_returnUndefined_when_deleteOnAbgeschlossen", async () => {
    // #352 AK3-Analogon fürs Löschen: abgeschlossen bleibt unantastbar.
    const v = await trackVeranstaltung(datierte());
    await abschliessenVeranstaltung(v.id, AKTEUR);

    const removed = await deleteVeranstaltung(v.id);

    expect(removed).toBeUndefined();
    expect(await getVeranstaltung(v.id)).toBeDefined();
  });

  it("should_returnUndefined_when_deleteOnTheke", async () => {
    // #352 AK10: die stehende Theke lässt sich über diesen Weg nicht entfernen.
    const theke = await ensureThekeForKasse("vereinskasse");
    createdVeranstaltungen.push(theke.id);

    const removed = await deleteVeranstaltung(theke.id);

    expect(removed).toBeUndefined();
    expect(await getVeranstaltung(theke.id)).toBeDefined();
  });

  it("should_returnUndefined_when_deleteOnUnknownVeranstaltung", async () => {
    // #352 FS4: unbekannte Id meldet No-Match, nicht stillen Erfolg.
    expect(await deleteVeranstaltung("__does_not_exist__")).toBeUndefined();
  });

  it("should_freezePriceAndLogEvent_when_abschliessen", async () => {
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Jörg");
    const zeile = await zeileAnlegen(v.id, person);
    const item = await trackItem("Cola", 250);
    await adjustMenge(zeile.id, v.id, item.id, 1);
    await setErhalten(zeile.id, v.id, 250, null);

    const closed = await abschliessenVeranstaltung(v.id, AKTEUR);
    expect(closed?.status).toBe("abgeschlossen");

    // Der Verwalter ändert danach den Katalogpreis – die abgeschlossene Veranstaltung bleibt stabil
    // (Tagessummen fixiert, ADR-033 D2), weil der Preis beim Abschluss eingefroren wurde.
    await updateItem(item.id, STANDARD_CATALOG_ID, {
      name: item.name,
      size: item.size,
      priceCents: 300,
      category: "getraenk",
      sortOrder: item.sortOrder,
    });

    const [position] = await listPositionen(v.id);
    expect(position.priceCents).toBe(250); // eingefrorener Snapshot, nicht der neue Live-Preis 300

    const ereignisse = await listEreignisse(v.id);
    expect(ereignisse).toHaveLength(1);
    expect(ereignisse[0].art).toBe("abgeschlossen");
    expect(ereignisse[0].akteurName).toBe(AKTEUR.name);
  });

  it("should_resolveAndFreezePosition_when_itemBelongsToForeignCatalog", async () => {
    // Regressionsguard für ADR-050 D5: Anzeige-Join (db/verzehr.ts) und Freeze-Subquery (oben)
    // bleiben katalog-frei. Der Artikel liegt hier bewusst NICHT im Standard-Katalog – genau die
    // Konstellation, die #346 erzeugt, sobald Veranstaltungen verschiedene Kataloge nutzen.
    // Käme in einem der beiden Pfade eine `catalog_id`-Bedingung dazu, fiele die Position aus dem
    // Join bzw. der Freeze liefe auf NULL und die abgeschlossene Abrechnung rechnete wieder live.
    const fremder = await trackCatalog("D5-Fremdkatalog");
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Mira");
    const zeile = await zeileAnlegen(v.id, person);
    const item = await trackItem("FremdkatalogBier", 250, fremder.id);
    await adjustMenge(zeile.id, v.id, item.id, 2);
    await setErhalten(zeile.id, v.id, 500, null);

    // (1) Auflösung: der Join findet den Artikel über seine global eindeutige id.
    expect((await listPositionen(v.id)).find((p) => p.catalogItemId === item.id)).toMatchObject({
      menge: 2,
      priceCents: 250,
    });

    // (2) Freeze: Abschluss schreibt den Snapshot, eine spätere Preisänderung bleibt folgenlos.
    await abschliessenVeranstaltung(v.id, AKTEUR);
    await updateItem(item.id, fremder.id, {
      name: item.name,
      size: item.size,
      priceCents: 300,
      category: "getraenk",
      sortOrder: item.sortOrder,
    });

    const position = (await listPositionen(v.id)).find((p) => p.catalogItemId === item.id);
    expect(position?.priceCents).toBe(250); // eingefroren, nicht der neue Live-Preis 300
  });

  it("should_returnUndefined_when_abschliessenAlreadyClosed", async () => {
    const v = await trackVeranstaltung(datierte());
    await abschliessenVeranstaltung(v.id, AKTEUR);

    // Guarded UPDATE (`WHERE status = 'offen'`, ADR-033 D3) → ein Zweit-Abschluss trifft keine Zeile.
    const second = await abschliessenVeranstaltung(v.id, AKTEUR);
    expect(second).toBeUndefined();

    // Der Protokoll-Eintrag hängt am Status-UPDATE (ADR-066 D3): ein abgelehnter Abschluss
    // hinterlässt keinen (spec-387 AK8).
    expect(await listEreignisse(v.id)).toHaveLength(1);
  });

  it("should_resetPriceAndLogEvent_when_wiedereroeffnen", async () => {
    const v = await trackVeranstaltung(datierte());
    const person = await trackTeilnehmer("Klara");
    const zeile = await zeileAnlegen(v.id, person);
    const item = await trackItem("Fanta", 250);
    await adjustMenge(zeile.id, v.id, item.id, 1);
    await setErhalten(zeile.id, v.id, 250, null);
    await abschliessenVeranstaltung(v.id, AKTEUR);
    await updateItem(item.id, STANDARD_CATALOG_ID, {
      name: item.name,
      size: item.size,
      priceCents: 300,
      category: "getraenk",
      sortOrder: item.sortOrder,
    });

    const reopened = await wiedereroeffnenVeranstaltung(v.id, AKTEUR);
    expect(reopened?.status).toBe("offen");

    // Nach Wiederöffnung ist der Snapshot auf NULL zurückgesetzt → Position rechnet wieder live (300).
    const [position] = await listPositionen(v.id);
    expect(position.priceCents).toBe(300);

    const ereignisse = await listEreignisse(v.id);
    expect(ereignisse).toHaveLength(2);
    expect(ereignisse[0].art).toBe("wiedereroeffnet"); // neueste zuerst
  });

  it("should_returnUndefined_when_wiedereroeffnenAlreadyOffen", async () => {
    const v = await trackVeranstaltung(datierte());

    // Guarded UPDATE (`WHERE status = 'abgeschlossen'`, ADR-033 D3) → Wiederöffnen einer bereits
    // offenen Veranstaltung trifft keine Zeile (die Action gatet zusätzlich davor).
    const result = await wiedereroeffnenVeranstaltung(v.id, AKTEUR);
    expect(result).toBeUndefined();

    // Auch hier ohne Protokoll-Eintrag (ADR-066 D4, spec-387 AK12).
    expect(await listEreignisse(v.id)).toEqual([]);
  });
});
