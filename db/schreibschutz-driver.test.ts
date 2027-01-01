import { beforeEach, describe, expect, it, vi } from "vitest";
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Der Neon-HTTP-Treiber in Produktion kennt keine interaktive Transaktion; die Integrationstests
// laufen über node-postgres und sähen einen Verstoß nicht (#345, #387). Hier läuft die echte
// Data-Layer über den echten Neon-Treiber, nur die HTTP-Anfrage ist abgefangen: Die Sperre wirkt
// nur, wenn sie in DERSELBEN Anfrage (= Server-Transaktion) vor den Schreib-Statements steht.
vi.mock("./index", () => ({
  db: drizzle(neon("postgresql://nutzer@db.example.test/tch"), { schema }),
}));

import { createAuslage, removeAuslage, setAuslageStatus, updateAuslage } from "./auslage";
import { addZeilen, createTeilnehmerMitZeile, removeZeile, setErhalten } from "./veranstaltung";
import { abschliessenVeranstaltung, wiedereroeffnenVeranstaltung } from "./veranstaltung-status";
import { adjustMenge } from "./verzehr";

const AKTEUR = { userId: null, name: "Vera" };
const anfragen: string[][] = [];

beforeEach(() => {
  anfragen.length = 0;
  neonConfig.fetchFunction = async (_url: string, init: { body: string }) => {
    // Ein Bündel kommt als `queries`, ein einzelnes Statement als `query`.
    const body = JSON.parse(init.body) as { query: string; queries?: { query: string }[] };
    const queries = body.queries ?? [body];
    anfragen.push(queries.map(({ query }) => query));
    const leer = { fields: [], rows: [], rowCount: 0, command: "SELECT", rowAsArray: true };
    return new Response(JSON.stringify(body.queries ? { results: queries.map(() => leer) } : leer));
  };
});

describe("Schreibschutz über den Neon-HTTP-Treiber", () => {
  it.each([
    ["abschliessenVeranstaltung", () => abschliessenVeranstaltung("v1", AKTEUR)],
    ["wiedereroeffnenVeranstaltung", () => wiedereroeffnenVeranstaltung("v1", AKTEUR)],
  ])("should_lockThenWriteInOneRequest_when_%s", async (_name, wechseln) => {
    expect(await wechseln()).toBeUndefined();

    expect(anfragen).toHaveLength(1);
    const [[sperre, wechsel, ...weitere]] = anfragen;
    expect(weitere).toEqual([]);
    expect(sperre).toMatch(/^select .* for update$/);
    expect(wechsel).toMatch(/^with "gewechselt" as \(update "veranstaltung"/);
  });

  it("should_lockThenInsertBothInOneRequest_when_createTeilnehmerMitZeile", async () => {
    const zeile = await createTeilnehmerMitZeile("v1", { name: "Gustav", typ: "person" });

    expect(zeile).toBeUndefined();
    expect(anfragen).toHaveLength(1);
    const [[sperre, person, neueZeile, ...weitere]] = anfragen;
    expect(weitere).toEqual([]);
    expect(sperre).toMatch(/^select .* for share$/);
    expect(sperre).not.toContain("status");
    expect(person).toMatch(/^insert into "teilnehmer"/);
    expect(neueZeile).toMatch(/^insert into "veranstaltung_zeile"/);
  });

  const AUSLAGE = {
    teilnehmerId: "t1",
    kategorie: "essen",
    betragCents: 700,
    zweck: null,
  } as const;

  it.each<[string, () => Promise<unknown>, "share" | "key share"]>([
    ["addZeilen", () => addZeilen("v1", [{ id: "t1", name: "Anna" }]), "share"],
    ["removeZeile", () => removeZeile("z1", "v1"), "share"],
    ["setErhalten", () => setErhalten("z1", "v1", 500, null), "share"],
    ["adjustMenge", () => adjustMenge("z1", "v1", "c1", 1), "key share"],
    ["createAuslage", () => createAuslage({ veranstaltungId: "v1", ...AUSLAGE }), "share"],
    ["updateAuslage", () => updateAuslage("a1", "v1", AUSLAGE), "share"],
    ["setAuslageStatus", () => setAuslageStatus("a1", "v1", "erstattet"), "share"],
    ["removeAuslage", () => removeAuslage("a1", "v1"), "share"],
  ])("should_lockAndWriteInOneStatement_when_%s", async (_name, schreiben, sperre) => {
    // AK1–AK6: Statusprüfung, Sperre und Schreiben in EINEM Statement; nichts getroffen heißt leer.
    const ergebnis = await schreiben();

    expect([undefined, []]).toContainEqual(ergebnis);
    expect(anfragen).toHaveLength(1);
    const [[statement, ...weitere]] = anfragen;
    expect(weitere).toEqual([]);
    expect(statement).toMatch(/"veranstaltung"\."status" = \$\d+\) for share/);
    expect(statement).toContain(`for ${sperre}`);
  });
});
