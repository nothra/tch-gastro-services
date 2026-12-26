// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { datenAnlegenAktiv, istLokalesZiel, verlangeLokalesZiel } from "../../../e2e/helpers/daten";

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

describe("istLokalesZiel", () => {
  it.each(["http://localhost:3000", "http://127.0.0.1:3000"])("erkennt %s als lokal", (baseURL) => {
    expect(istLokalesZiel(baseURL)).toBe(true);
  });

  it.each([INT_URL, "https://localhost.example.com", "https://localhost@example.com", ""])(
    "erkennt „%s“ als nicht lokal",
    (baseURL) => {
      expect(istLokalesZiel(baseURL)).toBe(false);
    },
  );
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
  const specs = readdirSync(E2E_DIR, { recursive: true, encoding: "utf8" })
    .filter((name) => /\.(spec|test)\.[cm]?[jt]sx?$/.test(name))
    .sort();
  const inhalt = (name: string) => readFileSync(resolve(E2E_DIR, name), "utf8");

  // Aufgezählt sind die Ausnahmen, nicht die geschalteten Specs: Eine neue Spec ohne Schalter liefe im
  // Deploy-Gate gegen INT. Hier nur eintragen, was keine Daten anlegt (die Capture-Spec hat einen eigenen Schalter).
  const OHNE_DATENSCHALTER = [
    "anleitung-veranstalter.spec.ts",
    "auth.spec.ts",
    "header-startseite.spec.ts",
    "navigation.spec.ts",
  ];

  it("rufen den gemeinsamen Schalter auf, ausgenommen allein die aufgezählten Specs", () => {
    const ohneSchalter = specs.filter(
      (name) => !/^\s*nurMitDatenSchalter\(\);$/m.test(inhalt(name)),
    );

    expect(
      ohneSchalter,
      "Spec legt Daten an? Dann nurMitDatenSchalter() aufrufen, sonst in OHNE_DATENSCHALTER eintragen.",
    ).toEqual(OHNE_DATENSCHALTER);
  });

  // Ein Aufruf in nur einer von mehreren Gruppen ließe die übrigen Tests der Datei im Deploy-Gate laufen.
  it("schalten jeden ihrer Tests, nicht nur eine von mehreren Gruppen", () => {
    const ungeschuetzt = specs
      .filter((name) => !OHNE_DATENSCHALTER.includes(name))
      .filter((name) => !/^nurMitDatenSchalter\(\);$/m.test(inhalt(name)))
      .filter((name) =>
        inhalt(name)
          // Blöcke ab jedem Aufruf auf Dateiebene; nur Tests und Gruppen brauchen den Schalter.
          .split(/^(?=test[.(])/m)
          .filter((block) => /^test(\.describe(\.\w+)*)?\(/.test(block))
          .some((block) => !/^ {2}nurMitDatenSchalter\(\);$/m.test(block)),
      );

    expect(ungeschuetzt).toEqual([]);
  });

  it("nennen keinen der alten Einzelschalter mehr", () => {
    // `*_SUFFIX` bleibt erlaubt: Diese Variablen setzen nur das Namens-Suffix eines Laufs und schalten nichts frei.
    const alterSchalter = /\bE2E_(?!DATEN\b)[A-Z0-9_]+(?<!_SUFFIX)\b/;

    expect(specs.filter((name) => alterSchalter.test(inhalt(name)))).toEqual([]);
  });
});
