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

import {
  abschliessenVeranstaltung,
  createTeilnehmerMitZeile,
  wiedereroeffnenVeranstaltung,
} from "./veranstaltung";

const AKTEUR = { userId: null, name: "Vera" };
const anfragen: string[][] = [];

beforeEach(() => {
  anfragen.length = 0;
  neonConfig.fetchFunction = async (_url: string, init: { body: string }) => {
    const { queries } = JSON.parse(init.body) as { queries: { query: string }[] };
    anfragen.push(queries.map(({ query }) => query));
    const leer = { fields: [], rows: [], rowCount: 0, command: "SELECT", rowAsArray: true };
    return new Response(JSON.stringify({ results: queries.map(() => leer) }));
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
});
