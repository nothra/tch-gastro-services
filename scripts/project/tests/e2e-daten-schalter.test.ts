// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { datenAnlegenAktiv, verlangeLokalesZiel } from "../../../e2e/helpers/daten";

// Gemeinsamer Schalter der datenanlegenden E2E-Specs (#483 AK9/AK10, ADR-065 §6). Der Test liegt
// außerhalb von `e2e/`, das Vitest ausschließt.

const E2E_DIR = resolve(__dirname, "../../../e2e");
const INT_URL = "https://tch-gastro-services-git-int-tch-developers.vercel.app";

describe("datenAnlegenAktiv", () => {
  it("ist nur mit E2E_DATEN=1 aktiv", () => {
    expect(datenAnlegenAktiv({ E2E_DATEN: "1" })).toBe(true);
  });

  it.each([
    ["ohne Schalter", {}],
    ["mit leerem Schalter", { E2E_DATEN: "" }],
    ["mit E2E_DATEN=0", { E2E_DATEN: "0" }],
    ["nur mit CI (auch im Deploy-Gate gesetzt)", { CI: "true" }],
  ])("ist %s nicht aktiv", (_fall, env) => {
    expect(datenAnlegenAktiv(env)).toBe(false);
  });
});

describe("verlangeLokalesZiel", () => {
  it.each(["http://localhost:3000", "http://localhost:3100/", "http://127.0.0.1:3000"])(
    "lässt das lokale Ziel %s mit Schalter zu",
    (baseURL) => {
      expect(() => verlangeLokalesZiel({ E2E_DATEN: "1" }, baseURL)).not.toThrow();
    },
  );

  it.each([
    INT_URL,
    "https://localhost.example.com",
    "https://example.com/?ziel=localhost",
    "https://localhost@example.com",
    "localhost:3000",
    "",
  ])("bricht mit Schalter beim nicht lokalen Ziel „%s“ ab", (baseURL) => {
    expect(() => verlangeLokalesZiel({ E2E_DATEN: "1" }, baseURL)).toThrow(/E2E_DATEN=1/);
  });

  it("lässt INT ohne Schalter zu (Deploy-Gate)", () => {
    expect(() => verlangeLokalesZiel({ CI: "true" }, INT_URL)).not.toThrow();
  });
});

describe("Specs unter e2e/", () => {
  const specs = readdirSync(E2E_DIR).filter((name) => name.endsWith(".spec.ts"));
  const inhalt = (name: string) => readFileSync(resolve(E2E_DIR, name), "utf8");

  it("nutzen den gemeinsamen Schalter in genau den zwölf datenanlegenden Specs", () => {
    const mitSchalter = specs.filter((name) => /^\s*nurMitDatenSchalter\(\);$/m.test(inhalt(name)));

    expect(mitSchalter).toEqual([
      "auslagen.spec.ts",
      "bausteine-listenzeile-aufklapper.spec.ts",
      "bestaetigen-rueckmelden.spec.ts",
      "kassieren-summe-abschluss.spec.ts",
      "listenseiten.spec.ts",
      "teilnehmer-anlegen.spec.ts",
      "teilnehmer-entfernen-sperren.spec.ts",
      "teilnehmer-verwaltung.spec.ts",
      "veranstaltung-bearbeiten-loeschen.spec.ts",
      "veranstaltung-detailseite.spec.ts",
      "verzehr-einzelansicht.spec.ts",
      "wechsel-verzehr-kassieren.spec.ts",
    ]);
  });

  it("nennen keinen der alten Einzelschalter mehr", () => {
    const alterSchalter = /\bE2E_(?!DATEN\b)[A-Z0-9_]+(?<!_SUFFIX)\b/;

    expect(specs.filter((name) => alterSchalter.test(inhalt(name)))).toEqual([]);
  });
});
