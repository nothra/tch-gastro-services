import { afterEach, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";
import { db } from "./index";
import { catalogItems, teilnehmer, veranstaltung } from "./schema";
import { STANDARD_CATALOG_ID, createItem, setItemActive } from "./catalog";
import { createTeilnehmer } from "./teilnehmer";
import { createVeranstaltung } from "./veranstaltung";
import { zeileAnlegen } from "./veranstaltung.fixtures";
import { adjustMenge, getPosition, listPositionen } from "./verzehr";

// Integrationstests gegen eine echte, migrierte Postgres-DB (analog veranstaltung.test.ts).
// Voraussetzung: `pnpm db:up` + `pnpm db:migrate` (DATABASE_URL gesetzt). Lokal ohne
// DATABASE_URL übersprungen, in CI immer ausgeführt (#357). Nicht-destruktiv:
// nur selbst angelegte Zeilen abgeräumt (verzehr_position via ON DELETE CASCADE der Zeile).
const hasDb = Boolean(process.env.DATABASE_URL);

const TEST_PREFIX = "__test__";
const createdVeranstaltungen: string[] = [];
const createdTeilnehmer: string[] = [];
const createdItems: string[] = [];

async function trackVeranstaltung() {
  const row = await createVeranstaltung({
    bezeichnung: `${TEST_PREFIX}Verzehr`,
    datum: new Date("2026-07-13"),
    kasse: "montagsrunde",
    // #346: `catalogId` ist Pflicht in `VeranstaltungData`. Diese Datei prüft die
    // Verzehr-Mechanik, nicht die Katalogwahl – sie legt ihre Artikel im Standard-Katalog an
    // (siehe `createItem`-Aufrufe unten), also gehört die Veranstaltung in denselben.
    catalogId: STANDARD_CATALOG_ID,
  });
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

// Eigenes Namensfenster für Katalogartikel (#347) – siehe Begründung in db/veranstaltung.test.ts:
// (catalog_id, name, size) ist unique, die DB-Testdateien laufen parallel gegen dieselbe DB.
const ITEM_PREFIX = `${TEST_PREFIX}verzehr-`;

async function trackItem(
  name: string,
  priceCents: number,
  category: "getraenk" | "kaffee" | "essen",
  size = "",
) {
  const row = await createItem(STANDARD_CATALOG_ID, {
    name: `${ITEM_PREFIX}${name}`,
    size,
    priceCents,
    category,
    sortOrder: 0,
  });
  createdItems.push(row.id);
  return row;
}

describe.skipIf(!hasDb)("verzehr data-layer (integration)", () => {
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
  });

  async function setup() {
    const v = await trackVeranstaltung();
    const person = await trackTeilnehmer("Anna");
    const zeile = await zeileAnlegen(v.id, person);
    return { v, zeile };
  }

  it("should_createPositionWithMenge1_when_firstIncrement", async () => {
    const { zeile } = await setup();
    const item = await trackItem("Cola", 250, "getraenk");

    const row = await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);

    expect(row?.menge).toBe(1);
  });

  it("should_accumulateMenge_when_incrementedRepeatedly", async () => {
    const { zeile } = await setup();
    const item = await trackItem("Bier", 300, "getraenk");

    await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);
    await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);
    const row = await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);

    expect(row?.menge).toBe(3);
  });

  it("should_createZeroMenge_when_firstCallIsNegativeDelta", async () => {
    // FS1: Erste Operation mit delta=-1 (noch keine Zeile existiert).
    // INSERT-Pfad: menge = GREATEST(0, delta) = GREATEST(0, -1) = 0.
    // Würde GREATEST aus dem INSERT-Values entfernt, entstünde menge=-1 → DB-CHECK-Verletzung
    // oder, ohne CHECK, ein negativer Wert. Dieses Test sichert den INSERT-Branch ab.
    const { zeile } = await setup();
    const item = await trackItem("Saft", 200, "getraenk");

    const row = await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, -1);

    expect(row?.menge).toBe(0);
  });

  it("should_clampAtZero_when_decrementedBelowZero", async () => {
    const { zeile } = await setup();
    const item = await trackItem("Wasser", 150, "getraenk");

    await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);
    const row = await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, -1);
    const stillZero = await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, -1);

    expect(row?.menge).toBe(0);
    expect(stillZero?.menge).toBe(0);
  });

  it("should_keepBothChanges_when_separatePositions", async () => {
    const { v, zeile } = await setup();
    const cola = await trackItem("Cola", 250, "getraenk");
    const kaffee = await trackItem("Kaffee", 100, "kaffee");

    await adjustMenge(zeile.id, zeile.veranstaltungId, cola.id, 1);
    await adjustMenge(zeile.id, zeile.veranstaltungId, kaffee.id, 1);

    const positionen = await listPositionen(v.id);
    expect(positionen.find((p) => p.catalogItemId === cola.id)?.menge).toBe(1);
    expect(positionen.find((p) => p.catalogItemId === kaffee.id)?.menge).toBe(1);
  });

  it("should_joinPriceAndCategory_when_listingPositionen", async () => {
    const { v, zeile } = await setup();
    const essen = await trackItem("Schnitzel", 890, "essen");
    await adjustMenge(zeile.id, zeile.veranstaltungId, essen.id, 2);

    const positionen = await listPositionen(v.id);
    const eintrag = positionen.find((p) => p.catalogItemId === essen.id);

    expect(eintrag).toMatchObject({
      zeileId: zeile.id,
      menge: 2,
      priceCents: 890,
      category: "essen",
    });
    expect(eintrag?.name).toContain("Schnitzel");
  });

  it("should_onlyReturnPositionsOfGivenVeranstaltung_when_listing", async () => {
    const { v, zeile } = await setup();
    const item = await trackItem("Cola", 250, "getraenk");
    await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);

    const fremde = await trackVeranstaltung();
    const positionen = await listPositionen(fremde.id);

    expect(positionen.some((p) => p.zeileId === zeile.id)).toBe(false);
    expect((await listPositionen(v.id)).some((p) => p.zeileId === zeile.id)).toBe(true);
  });

  it("should_reportActiveTrue_when_catalogItemIsActive", async () => {
    const { v, zeile } = await setup();
    const item = await trackItem("Cola", 250, "getraenk");
    await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);

    const positionen = await listPositionen(v.id);

    expect(positionen.find((p) => p.catalogItemId === item.id)?.active).toBe(true);
  });

  it("should_reportActiveFalse_when_catalogItemSoftDeletedAfterConsumption", async () => {
    // ADR-026 D1: der Join bleibt ohne active-Filter (Preisauflösung gelingt immer), aber
    // das Read-Model macht den Soft-Delete-Status explizit sichtbar.
    const { v, zeile } = await setup();
    const item = await trackItem("Bier", 300, "getraenk");
    await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);

    await setItemActive(item.id, STANDARD_CATALOG_ID, false);
    const positionen = await listPositionen(v.id);

    expect(positionen.find((p) => p.catalogItemId === item.id)?.active).toBe(false);
  });

  it("should_joinSize_when_listingPositionen", async () => {
    const { v, zeile } = await setup();
    const item = await trackItem("Cola", 250, "getraenk", "0,5 l");
    await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);

    const positionen = await listPositionen(v.id);

    expect(positionen.find((p) => p.catalogItemId === item.id)?.size).toBe("0,5 l");
  });

  it("should_returnUndefined_when_noPositionExistsForZeileAndItem", async () => {
    const { zeile } = await setup();
    const item = await trackItem("Cola", 250, "getraenk");

    const result = await getPosition(zeile.id, item.id);

    expect(result).toBeUndefined();
  });

  it("should_returnPosition_when_positionExistsForZeileAndItem", async () => {
    const { zeile } = await setup();
    const item = await trackItem("Cola", 250, "getraenk");
    await adjustMenge(zeile.id, zeile.veranstaltungId, item.id, 1);

    const result = await getPosition(zeile.id, item.id);

    expect(result).toMatchObject({ zeileId: zeile.id, catalogItemId: item.id, menge: 1 });
  });
});
