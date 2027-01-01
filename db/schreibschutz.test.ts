import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { Pool, type PoolClient } from "pg";
// Ausnahme von der Abhängigkeitsrichtung: der Abgleichtest (ADR-066 D5) braucht beide Fassungen.
import { kassierTagessummen, kassierZeilen } from "@/app/veranstaltung/kassierSummen";
import { db } from "./index";
import {
  catalogItems,
  teilnehmer,
  veranstaltung,
  veranstaltungZeile,
  verzehrPosition,
} from "./schema";
import { STANDARD_CATALOG_ID, createItem } from "./catalog";
import { createTeilnehmer } from "./teilnehmer";
import {
  createAuslage,
  listAuslagen,
  removeAuslage,
  setAuslageStatus,
  updateAuslage,
} from "./auslage";
import { adjustMenge, listPositionen } from "./verzehr";
import { auslageAnlegen, zeileAnlegen } from "./veranstaltung.fixtures";
import { listEreignisse } from "./veranstaltung-ereignis";
import {
  addZeilen,
  createTeilnehmerMitZeile,
  createVeranstaltung,
  getVeranstaltung,
  listZeilen,
  removeZeile,
  setErhalten,
} from "./veranstaltung";
import { abschliessenVeranstaltung, wiedereroeffnenVeranstaltung } from "./veranstaltung-status";

// Schreibschutz abgeschlossener Veranstaltungen bei gleichzeitigen Zugriffen (#387, ADR-066).
// Integrationstests gegen eine echte, migrierte Postgres-DB (analog veranstaltung.test.ts). Die
// Überlappung entsteht über eine zweite Verbindung, die ihre Transaktion offen hält, während die
// Data-Layer-Funktion läuft – nacheinander ausgeführte Aufrufe zeigen die Lücke nicht.
const hasDb = Boolean(process.env.DATABASE_URL);

const PREFIX = "__test__schreibschutz-";
const AKTEUR = { userId: null, name: `${PREFIX}Vera` };
const COLA_CENTS = 250;
const BEZAHLT_CENTS = 2 * COLA_CENTS;
const createdVeranstaltungen: string[] = [];

async function neueVeranstaltung() {
  const row = await createVeranstaltung({
    bezeichnung: `${PREFIX}Montagsrunde`,
    datum: new Date("2026-07-13"),
    kasse: "montagsrunde",
    catalogId: STANDARD_CATALOG_ID,
  });
  createdVeranstaltungen.push(row.id);
  return row;
}

function neuePerson(name: string) {
  return createTeilnehmer({ name: `${PREFIX}${name}`, typ: "person", mitglied: false });
}

function neuerArtikel(name: string, priceCents: number) {
  return createItem(STANDARD_CATALOG_ID, {
    name: `${PREFIX}${name}`,
    size: "",
    priceCents,
    category: "getraenk",
    sortOrder: 0,
  });
}

async function neueZeile(veranstaltungId: string, name: string) {
  return zeileAnlegen(veranstaltungId, await neuePerson(name));
}

// Eine offene Veranstaltung mit einer voll bezahlten Zeile (2 × Cola) und einer Auslage – so
// scheitert ein Abschluss nur an dem, was der jeweilige Test hinzufügt.
async function bezahlteVeranstaltung() {
  const v = await neueVeranstaltung();
  const zeile = await neueZeile(v.id, "Anna");
  const cola = await neuerArtikel("Cola", COLA_CENTS);
  const bier = await neuerArtikel("Bier", 300);
  await db.insert(verzehrPosition).values({ zeileId: zeile.id, catalogItemId: cola.id, menge: 2 });
  await setErhalten(zeile.id, v.id, BEZAHLT_CENTS, null);
  const auslage = await auslageAnlegen({
    veranstaltungId: v.id,
    teilnehmerId: zeile.teilnehmerId,
    kategorie: "sonstiges",
    betragCents: 500,
    zweck: null,
  });
  const weitere = [await neuePerson("Bernd"), await neuePerson("Clara")];
  return { id: v.id, zeile, cola, bier, auslage, weitere };
}

type Fixture = Awaited<ReturnType<typeof bezahlteVeranstaltung>>;

const WALK_IN_NAME = `${PREFIX}Walk-in`;

// Alle Schreibwege unterhalb der Veranstaltung (spec-387 AK1–AK6).
const SCHREIBWEGE: [string, (f: Fixture) => Promise<unknown>][] = [
  ["addZeilen (eine)", (f) => addZeilen(f.id, [f.weitere[0]])],
  ["addZeilen (mehrere)", (f) => addZeilen(f.id, f.weitere)],
  [
    "createTeilnehmerMitZeile",
    (f) => createTeilnehmerMitZeile(f.id, { name: WALK_IN_NAME, typ: "person", mitglied: true }),
  ],
  ["removeZeile", (f) => removeZeile(f.zeile.id, f.id)],
  ["adjustMenge (bestehend, +1)", (f) => adjustMenge(f.zeile.id, f.id, f.cola.id, 1)],
  ["adjustMenge (bestehend, -1)", (f) => adjustMenge(f.zeile.id, f.id, f.cola.id, -1)],
  ["adjustMenge (neue Position)", (f) => adjustMenge(f.zeile.id, f.id, f.bier.id, 1)],
  ["setErhalten (Betrag)", (f) => setErhalten(f.zeile.id, f.id, 9900, BEZAHLT_CENTS)],
  ["setErhalten (zurückgenommen)", (f) => setErhalten(f.zeile.id, f.id, null, BEZAHLT_CENTS)],
  [
    "createAuslage",
    (f) =>
      createAuslage({
        veranstaltungId: f.id,
        teilnehmerId: f.zeile.teilnehmerId,
        kategorie: "essen",
        betragCents: 700,
        zweck: "Brot",
      }),
  ],
  [
    "updateAuslage",
    (f) =>
      updateAuslage(f.auslage.id, f.id, {
        teilnehmerId: f.zeile.teilnehmerId,
        kategorie: "essen",
        betragCents: 700,
        zweck: "Brot",
      }),
  ],
  ["setAuslageStatus", (f) => setAuslageStatus(f.auslage.id, f.id, "erstattet")],
  ["removeAuslage", (f) => removeAuslage(f.auslage.id, f.id)],
];

const hatGeschrieben = (ergebnis: unknown) =>
  Array.isArray(ergebnis) ? ergebnis.length > 0 : ergebnis !== undefined;

// Alles, was ein Schreibweg verändern könnte – inklusive der Stammdaten (AK2).
async function datenstand(veranstaltungId: string) {
  return {
    zeilen: await listZeilen(veranstaltungId),
    positionen: (await listPositionen(veranstaltungId)).sort((a, b) =>
      a.catalogItemId.localeCompare(b.catalogItemId),
    ),
    auslagen: await listAuslagen(veranstaltungId),
    walkIns: await db.select().from(teilnehmer).where(eq(teilnehmer.name, WALK_IN_NAME)),
  };
}

async function eingefrorenePreise(veranstaltungId: string) {
  const rows = await db
    .select({ einzelpreisCents: verzehrPosition.einzelpreisCents })
    .from(verzehrPosition)
    .innerJoin(veranstaltungZeile, eq(verzehrPosition.zeileId, veranstaltungZeile.id))
    .where(eq(veranstaltungZeile.veranstaltungId, veranstaltungId));
  return rows.map((row) => row.einzelpreisCents);
}

const setzePreis = (itemId: string, priceCents: number) =>
  db.update(catalogItems).set({ priceCents }).where(eq(catalogItems.id, itemId));

// Dieselbe Zählung wie `offeneZeilenCount` in der Action (kassierSummen.ts, ADR-033 D5).
async function offeneZeilenNachAnzeige(veranstaltungId: string) {
  return kassierTagessummen(
    kassierZeilen(await listZeilen(veranstaltungId), await listPositionen(veranstaltungId)),
  ).offeneZeilen;
}

describe.skipIf(!hasDb)("Schreibschutz bei gleichzeitigen Zugriffen (integration)", () => {
  let zweitesGeraet: Pool;

  beforeAll(() => {
    zweitesGeraet = new Pool({ connectionString: process.env.DATABASE_URL });
  });

  afterAll(() => zweitesGeraet.end());

  afterEach(async () => {
    if (createdVeranstaltungen.length > 0) {
      await db
        .delete(veranstaltung)
        .where(inArray(veranstaltung.id, createdVeranstaltungen.splice(0)));
    }
    await db.delete(teilnehmer).where(like(teilnehmer.name, `${PREFIX}%`));
    await db.delete(catalogItems).where(like(catalogItems.name, `${PREFIX}%`));
  });

  // Wartet, bis `aufruf` fertig ist oder nachweislich auf eine Sperre von `client` wartet.
  async function wartetAuf(client: PoolClient, aufruf: Promise<unknown>): Promise<boolean> {
    let fertig = false;
    const markiereFertig = () => void (fertig = true);
    aufruf.then(markiereFertig, markiereFertig);
    const { rows } = await client.query("select pg_backend_pid() as pid");
    for (let versuch = 0; versuch < 200 && !fertig; versuch++) {
      const blockiert = await zweitesGeraet.query(
        "select 1 from pg_stat_activity where $1::int = any(pg_blocking_pids(pid))",
        [rows[0].pid],
      );
      if (blockiert.rowCount) return true;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return false;
  }

  // Startet `aufruf`, während das zweite Gerät `vorher` ausgeführt, aber noch nicht bestätigt hat.
  async function ueberlappend<T>(
    vorher: (client: PoolClient) => Promise<unknown>,
    aufruf: () => Promise<T>,
    ende: "commit" | "rollback" = "commit",
  ): Promise<{ ergebnis: T; gewartet: boolean }> {
    const client = await zweitesGeraet.connect();
    try {
      await client.query("begin");
      await vorher(client);
      const laufend = aufruf();
      const gewartet = await wartetAuf(client, laufend);
      await client.query(ende);
      return { ergebnis: await laufend, gewartet };
    } finally {
      // Ohne Wirkung nach commit; gibt die Sperren frei, falls oben etwas geworfen hat.
      await client.query("rollback");
      client.release();
    }
  }

  const setzeStatus = (id: string, status: string) => (client: PoolClient) =>
    client.query("update veranstaltung set status = $2 where id = $1", [id, status]);

  describe.each(SCHREIBWEGE)("%s", (_name, schreiben) => {
    it("should_writeNothing_when_abschlussCommitsDuringWrite", async () => {
      // AK1–AK6, AK9: der Abschluss ist beim Start des Schreibens noch unbestätigt.
      const f = await bezahlteVeranstaltung();
      const vorher = await datenstand(f.id);

      const { ergebnis, gewartet } = await ueberlappend(setzeStatus(f.id, "abgeschlossen"), () =>
        schreiben(f),
      );

      expect(gewartet).toBe(true);
      expect(hatGeschrieben(ergebnis)).toBe(false);
      expect(await datenstand(f.id)).toEqual(vorher);
    });

    it("should_write_when_abschlussRollsBackDuringWrite", async () => {
      const f = await bezahlteVeranstaltung();
      const vorher = await datenstand(f.id);

      const { ergebnis } = await ueberlappend(
        setzeStatus(f.id, "abgeschlossen"),
        () => schreiben(f),
        "rollback",
      );

      expect(hatGeschrieben(ergebnis)).toBe(true);
      expect(await datenstand(f.id)).not.toEqual(vorher);
    });

    it("should_writeNothing_when_alreadyAbgeschlossen", async () => {
      const f = await bezahlteVeranstaltung();
      await abschliessenVeranstaltung(f.id, AKTEUR);
      const vorher = await datenstand(f.id);

      expect(hatGeschrieben(await schreiben(f))).toBe(false);
      expect(await datenstand(f.id)).toEqual(vorher);
    });

    it("should_write_when_wiedereroeffnet", async () => {
      // AK11
      const f = await bezahlteVeranstaltung();
      await abschliessenVeranstaltung(f.id, AKTEUR);
      await wiedereroeffnenVeranstaltung(f.id, AKTEUR);
      const vorher = await datenstand(f.id);

      expect(hatGeschrieben(await schreiben(f))).toBe(true);
      expect(await datenstand(f.id)).not.toEqual(vorher);
    });
  });

  it("should_createTeilnehmerAndZeileWithSnapshot_when_offen", async () => {
    const v = await neueVeranstaltung();

    const zeile = await createTeilnehmerMitZeile(v.id, {
      name: WALK_IN_NAME,
      typ: "familie",
      mitglied: true,
    });

    const [person] = (await datenstand(v.id)).walkIns;
    expect(person).toMatchObject({ typ: "familie", mitglied: true, active: true });
    expect(zeile).toMatchObject({
      veranstaltungId: v.id,
      teilnehmerId: person.id,
      anzeigename: WALK_IN_NAME,
      erhaltenCents: null,
    });
  });

  it("should_notWritePosition_when_zeileBelongsToOtherVeranstaltung", async () => {
    // IDOR-Bindung: eine offene Veranstaltung öffnet nicht die Zeile einer fremden.
    const fremde = await bezahlteVeranstaltung();
    const eigene = await neueVeranstaltung();
    const vorher = await datenstand(fremde.id);

    expect(await adjustMenge(fremde.zeile.id, eigene.id, fremde.cola.id, 1)).toBeUndefined();
    expect(await datenstand(fremde.id)).toEqual(vorher);
  });

  it.each<[string, (f: Fixture) => string]>([
    ["bestehende", (f) => f.cola.id],
    ["neue", (f) => f.bier.id],
  ])("should_writeNothing_when_zeileRemovedDuringStrichAuf%sPosition", async (_name, artikelId) => {
    // FS1: die Zeile verschwindet während des Schreibens – ein leeres Ergebnis, kein FK-Fehler.
    const f = await bezahlteVeranstaltung();

    const { ergebnis, gewartet } = await ueberlappend(
      (client) => client.query("delete from veranstaltung_zeile where id = $1", [f.zeile.id]),
      () => adjustMenge(f.zeile.id, f.id, artikelId(f), 1),
    );

    expect(gewartet).toBe(true);
    expect(ergebnis).toBeUndefined();
    expect(await listPositionen(f.id)).toEqual([]);
  });

  it("should_keepEveryStrich_when_writtenConcurrently", async () => {
    // AK10: die gemeinsame Sperre lässt gleichzeitige Striche zu, keiner geht verloren.
    const f = await bezahlteVeranstaltung();

    await Promise.all(
      Array.from({ length: 12 }, () => adjustMenge(f.zeile.id, f.id, f.bier.id, 1)),
    );

    const positionen = await listPositionen(f.id);
    expect(positionen.find((p) => p.catalogItemId === f.bier.id)?.menge).toBe(12);
  });

  // spec-502 AK9, ADR-069 D1: zwei Geräte gehen vom selben Betrag aus und kassieren gleichzeitig.
  describe("Kassieren auf zwei Geräten", () => {
    const erhaltenIn = async (veranstaltungId: string) =>
      (await listZeilen(veranstaltungId))[0].erhaltenCents;

    const kassiereAmZweitenGeraet = (zeileId: string, cents: number) => (client: PoolClient) =>
      client.query("update veranstaltung_zeile set erhalten_cents = $2 where id = $1", [
        zeileId,
        cents,
      ]);

    async function zeileMitErhalten(erhalten: number | null) {
      const v = await neueVeranstaltung();
      const zeile = await neueZeile(v.id, "Anna");
      if (erhalten !== null) await setErhalten(zeile.id, v.id, erhalten, null);
      return { id: v.id, zeile };
    }

    it.each<[string, number | null]>([
      ["nicht kassiert", null],
      ["Betrag vorhanden", 300],
    ])("should_keepOtherAmount_when_otherDeviceCommitsDuringWrite (%s)", async (_name, bekannt) => {
      const { id, zeile } = await zeileMitErhalten(bekannt);

      const { ergebnis, gewartet } = await ueberlappend(
        kassiereAmZweitenGeraet(zeile.id, 500),
        () => setErhalten(zeile.id, id, 800, bekannt),
      );

      expect(gewartet).toBe(true);
      expect(ergebnis).toBeUndefined();
      expect(await erhaltenIn(id)).toBe(500);
    });

    it("should_write_when_otherDeviceRollsBackDuringWrite", async () => {
      const { id, zeile } = await zeileMitErhalten(null);

      const { ergebnis } = await ueberlappend(
        kassiereAmZweitenGeraet(zeile.id, 500),
        () => setErhalten(zeile.id, id, 800, null),
        "rollback",
      );

      expect(ergebnis?.erhaltenCents).toBe(800);
    });

    it("should_storeExactlyOneAmount_when_bothUseDataLayer", async () => {
      const { id, zeile } = await zeileMitErhalten(null);

      const ergebnisse = await Promise.all([
        setErhalten(zeile.id, id, 500, null),
        setErhalten(zeile.id, id, 800, null),
      ]);

      const gespeichert = ergebnisse.filter((ergebnis) => ergebnis !== undefined);
      expect(gespeichert).toHaveLength(1);
      expect(await erhaltenIn(id)).toBe(gespeichert[0].erhaltenCents);
    });
  });

  describe("Abschluss", () => {
    const sperreVeranstaltung = (client: PoolClient, id: string) =>
      client.query("select id from veranstaltung where id = $1 for share", [id]);

    it.each<[string, (client: PoolClient, f: Fixture) => Promise<unknown>]>([
      [
        "strichAufBestehendePosition",
        (client, f) =>
          client.query("update verzehr_position set menge = menge + 1 where zeile_id = $1", [
            f.zeile.id,
          ]),
      ],
      [
        "strichAufNeuePosition",
        (client, f) =>
          client.query(
            "insert into verzehr_position (id, zeile_id, catalog_item_id, menge) values ($1, $2, $3, 1)",
            [crypto.randomUUID(), f.zeile.id, f.bier.id],
          ),
      ],
      [
        "betragVerringert",
        (client, f) =>
          client.query("update veranstaltung_zeile set erhalten_cents = 499 where id = $1", [
            f.zeile.id,
          ]),
      ],
      [
        "betragZurueckgenommen",
        (client, f) =>
          client.query("update veranstaltung_zeile set erhalten_cents = null where id = $1", [
            f.zeile.id,
          ]),
      ],
    ])("should_stayOffenWithoutTraces_when_%sCommitsDuringAbschluss", async (_name, schreiben) => {
      // AK7/AK8
      const f = await bezahlteVeranstaltung();

      const { ergebnis, gewartet } = await ueberlappend(
        async (client) => {
          await sperreVeranstaltung(client, f.id);
          await schreiben(client, f);
        },
        () => abschliessenVeranstaltung(f.id, AKTEUR),
      );

      expect(gewartet).toBe(true);
      expect(ergebnis).toBeUndefined();
      expect((await getVeranstaltung(f.id))?.status).toBe("offen");
      expect(await listEreignisse(f.id)).toEqual([]);
      expect((await eingefrorenePreise(f.id)).every((preis) => preis === null)).toBe(true);
    });

    it("should_includeChange_when_paidStrichCommitsDuringAbschluss", async () => {
      // AK9, erster Ausgang: enthalten, bezahlt und mit festgeschriebenem Preis.
      const f = await bezahlteVeranstaltung();

      const { ergebnis } = await ueberlappend(
        async (client) => {
          await sperreVeranstaltung(client, f.id);
          await client.query(
            "insert into verzehr_position (id, zeile_id, catalog_item_id, menge) values ($1, $2, $3, 1)",
            [crypto.randomUUID(), f.zeile.id, f.bier.id],
          );
          await client.query("update veranstaltung_zeile set erhalten_cents = 800 where id = $1", [
            f.zeile.id,
          ]);
        },
        () => abschliessenVeranstaltung(f.id, AKTEUR),
      );

      expect(ergebnis?.status).toBe("abgeschlossen");
      expect((await eingefrorenePreise(f.id)).sort()).toEqual([COLA_CENTS, 300]);
    });

    it("should_keepFrozenPriceAndLogOnce_when_abschlussRepeated", async () => {
      // AK8: ein anderes Gerät hat schon abgeschlossen, danach änderte sich der Katalogpreis.
      const f = await bezahlteVeranstaltung();
      await abschliessenVeranstaltung(f.id, AKTEUR);
      await setzePreis(f.cola.id, 100);

      expect(await abschliessenVeranstaltung(f.id, AKTEUR)).toBeUndefined();

      expect(await eingefrorenePreise(f.id)).toEqual([COLA_CENTS]);
      expect(await listEreignisse(f.id)).toHaveLength(1);
    });

    it("should_leaveNoTraces_when_otherDeviceClosesDuringAbschluss", async () => {
      // AK8: das andere Gerät hat noch nicht bestätigt, dieser Abschluss wartet darauf.
      const f = await bezahlteVeranstaltung();

      const { ergebnis, gewartet } = await ueberlappend(setzeStatus(f.id, "abgeschlossen"), () =>
        abschliessenVeranstaltung(f.id, AKTEUR),
      );

      expect(gewartet).toBe(true);
      expect(ergebnis).toBeUndefined();
      expect(await listEreignisse(f.id)).toEqual([]);
      expect(await eingefrorenePreise(f.id)).toEqual([null]);
    });

    it("should_ignoreOtherVeranstaltungen_when_statusChanges", async () => {
      // Bezahlt-Prüfung und Preise gelten nur für die gewechselte Veranstaltung: die fremde hat
      // eine offene Zeile und einen festgeschriebenen Preis, beides bleibt außen vor.
      const f = await bezahlteVeranstaltung();
      const fremde = await neueVeranstaltung();
      const fremdeZeile = await neueZeile(fremde.id, "Dora");
      await db.insert(verzehrPosition).values({
        zeileId: fremdeZeile.id,
        catalogItemId: f.cola.id,
        menge: 1,
        einzelpreisCents: 111,
      });

      expect(await abschliessenVeranstaltung(f.id, AKTEUR)).toBeDefined();
      expect(await eingefrorenePreise(fremde.id)).toEqual([111]);

      expect(await wiedereroeffnenVeranstaltung(f.id, AKTEUR)).toBeDefined();
      expect(await eingefrorenePreise(fremde.id)).toEqual([111]);
      expect(await eingefrorenePreise(f.id)).toEqual([null]);
    });

    it("should_haveExactlyOneOutcome_when_strichKassierenAndAbschlussRace", async () => {
      // AK9: echte Gleichzeitigkeit über die Data-Layer, in beiden Ausgängen konsistent.
      const f = await bezahlteVeranstaltung();
      let menge = 2;
      let abschluesse = 0;

      for (let runde = 0; runde < 25; runde++) {
        const strich = () => adjustMenge(f.zeile.id, f.id, f.cola.id, 1);
        const [closed, bezahlt, ...striche] = await Promise.all([
          abschliessenVeranstaltung(f.id, AKTEUR),
          setErhalten(f.zeile.id, f.id, (menge + 3) * COLA_CENTS, menge * COLA_CENTS),
          strich(),
          strich(),
          strich(),
        ]);
        menge += striche.filter(Boolean).length;

        const [position] = await listPositionen(f.id);
        expect(position.menge).toBe(menge);
        if (closed) {
          abschluesse += 1;
          expect(await offeneZeilenNachAnzeige(f.id)).toBe(0);
          expect(await eingefrorenePreise(f.id)).toEqual([COLA_CENTS]);
          await wiedereroeffnenVeranstaltung(f.id, AKTEUR);
        } else {
          expect(bezahlt).toBeDefined();
          expect(striche.every(Boolean)).toBe(true);
        }
        // Ob der Betrag dieser Runde gespeichert ist, hängt vom Ausgang ab – deshalb nachlesen.
        const [{ erhaltenCents }] = await listZeilen(f.id);
        await setErhalten(f.zeile.id, f.id, menge * COLA_CENTS, erhaltenCents);
      }

      // Ohne einen gelungenen Abschluss liefen die Prüfungen im ersten Zweig nie.
      expect(abschluesse).toBeGreaterThan(0);
    });
  });

  describe("Wiederöffnen", () => {
    it("should_logOnce_when_reopenedTwiceConcurrently", async () => {
      // AK12
      const f = await bezahlteVeranstaltung();
      await abschliessenVeranstaltung(f.id, AKTEUR);

      const ergebnisse = await Promise.all([
        wiedereroeffnenVeranstaltung(f.id, AKTEUR),
        wiedereroeffnenVeranstaltung(f.id, AKTEUR),
      ]);

      expect(ergebnisse.filter(Boolean)).toHaveLength(1);
      const arten = (await listEreignisse(f.id)).map((ereignis) => ereignis.art);
      expect(arten.filter((art) => art === "wiedereroeffnet")).toHaveLength(1);
    });

    it("should_leaveNoTraces_when_otherDeviceReopensFirst", async () => {
      // AK12: die Preise bleiben hier stehen, weil nur das zweite Gerät sie zurücksetzen dürfte.
      const f = await bezahlteVeranstaltung();
      await abschliessenVeranstaltung(f.id, AKTEUR);

      const { ergebnis, gewartet } = await ueberlappend(setzeStatus(f.id, "offen"), () =>
        wiedereroeffnenVeranstaltung(f.id, AKTEUR),
      );

      expect(gewartet).toBe(true);
      expect(ergebnis).toBeUndefined();
      expect(await eingefrorenePreise(f.id)).toEqual([COLA_CENTS]);
      expect(await listEreignisse(f.id)).toHaveLength(1); // nur der Abschluss
    });
  });

  // ADR-066 D5: die Bezahlt-Regel gibt es in SQL (Schreibentscheidung) und in kassierSummen.ts
  // (Anzeige). Beide müssen für jeden Fall dasselbe sagen.
  describe("Bezahlt-Regel: SQL und kassierSummen.ts", () => {
    type Position = { menge: number; preis: number; eingefroren?: number };
    type Zeile = { erhalten: number | null; positionen: Position[] };

    it.each<[string, Zeile[], number]>([
      ["keine Zeilen", [], 0],
      ["kein Verzehr, nicht kassiert", [{ erhalten: null, positionen: [] }], 0],
      ["Menge 0, nicht kassiert", [{ erhalten: null, positionen: [{ menge: 0, preis: 250 }] }], 0],
      ["kostenloser Artikel", [{ erhalten: null, positionen: [{ menge: 3, preis: 0 }] }], 0],
      ["Verzehr, nicht kassiert", [{ erhalten: null, positionen: [{ menge: 1, preis: 250 }] }], 1],
      ["Verzehr, 0 kassiert", [{ erhalten: 0, positionen: [{ menge: 1, preis: 250 }] }], 1],
      ["genau bezahlt", [{ erhalten: 500, positionen: [{ menge: 2, preis: 250 }] }], 0],
      ["ein Cent zu wenig", [{ erhalten: 499, positionen: [{ menge: 2, preis: 250 }] }], 1],
      ["Spende", [{ erhalten: 501, positionen: [{ menge: 2, preis: 250 }] }], 0],
      [
        "Summe mehrerer Artikel",
        [
          {
            erhalten: 799,
            positionen: [
              { menge: 2, preis: 250 },
              { menge: 1, preis: 300 },
            ],
          },
        ],
        1,
      ],
      [
        "Spende gleicht fremde Zeile nicht aus",
        [
          { erhalten: 9000, positionen: [{ menge: 1, preis: 250 }] },
          { erhalten: null, positionen: [{ menge: 1, preis: 250 }] },
          { erhalten: 100, positionen: [{ menge: 1, preis: 250 }] },
        ],
        2,
      ],
      [
        "festgeschriebener Preis hat Vorrang",
        [{ erhalten: 200, positionen: [{ menge: 1, preis: 250, eingefroren: 200 }] }],
        0,
      ],
      [
        "Betrag über int4",
        [{ erhalten: 2_147_483_647, positionen: [{ menge: 3, preis: 1_000_000_000 }] }],
        1,
      ],
    ])("should_agree_when_%s", async (_name, zeilen, offen) => {
      const v = await neueVeranstaltung();
      for (const [z, { erhalten, positionen }] of zeilen.entries()) {
        const zeile = await neueZeile(v.id, `Zeile ${z}`);
        await setErhalten(zeile.id, v.id, erhalten, null);
        for (const [p, { menge, preis, eingefroren }] of positionen.entries()) {
          const item = await neuerArtikel(`Artikel ${z}-${p}`, preis);
          await db.insert(verzehrPosition).values({
            zeileId: zeile.id,
            catalogItemId: item.id,
            menge,
            einzelpreisCents: eingefroren ?? null,
          });
        }
      }

      expect(await offeneZeilenNachAnzeige(v.id)).toBe(offen);
      const closed = await abschliessenVeranstaltung(v.id, AKTEUR);
      expect(closed !== undefined).toBe(offen === 0);
    });
  });
});
