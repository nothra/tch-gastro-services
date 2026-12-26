// @vitest-environment node
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import type { FullResult, Suite } from "@playwright/test/reporter";
import { describe, expect, it, vi } from "vitest";
import SkipWaechter from "../../../e2e/ci/skip-waechter";

// Skip-Wächter des E2E-Laufs am PR (#483 AK7, ADR-065 §4). Geprüft wird mit einem echten
// Playwright-Lauf, weil erst dessen Exit-Code den Check am PR rot macht. Der Test liegt außerhalb
// von `e2e/`, das Vitest ausschließt.

const REPO_ROOT = resolve(__dirname, "../../..");
const FIXTURE_CONFIG = "scripts/project/tests/fixtures/e2e-skip-waechter/playwright.config.ts";
// Der Kindprozess endet vor dem Test, damit ein Hänger seine Ausgabe zeigt.
const PLAYWRIGHT_TIMEOUT_MS = 50_000;
const TEST_TIMEOUT_MS = 60_000;

function runPlaywright(specFilters: string[], env: Record<string, string> = {}) {
  const args = ["exec", "playwright", "test", "--config", FIXTURE_CONFIG];
  const result = spawnSync("pnpm", [...args, ...specFilters], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    // Ein in der Shell gesetzter Datenschalter darf das Ergebnis nicht bestimmen.
    env: { ...process.env, E2E_DATEN: "", ...env },
    timeout: PLAYWRIGHT_TIMEOUT_MS,
  });
  return { exitCode: result.status, output: result.stdout + result.stderr };
}

describe("Skip-Wächter (#483)", () => {
  it(
    "macht einen Lauf mit übersprungenen Tests rot und nennt jeden davon",
    () => {
      const { exitCode, output } = runPlaywright(["uebersprungen.spec.ts", "gruen.spec.ts"]);

      expect(output).toContain("1 passed");
      expect(exitCode).toBe(1);
      expect(output).toContain("3 Test(s) übersprungen oder nicht gestartet");
      expect(output).toMatch(/uebersprungen\.spec\.ts:\d+ › Gruppe › per Bedingung übersprungen/);
      expect(output).toMatch(/uebersprungen\.spec\.ts:\d+ › per fixme übersprungen/);
      expect(output).toMatch(/uebersprungen\.spec\.ts:\d+ › zur Laufzeit übersprungen/);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "lässt einen vollständig ausgeführten Lauf grün",
    () => {
      const { exitCode, output } = runPlaywright(["gruen.spec.ts"]);

      expect(output).toContain("1 passed");
      expect(exitCode).toBe(0);
      expect(output).not.toContain("übersprungen");
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "nennt auch Tests, die nach einem Fehlschlag nicht mehr gestartet wurden",
    () => {
      const { exitCode, output } = runPlaywright(["seriell.spec.ts"]);

      expect(exitCode).toBe(1);
      expect(output).toContain("1 Test(s) übersprungen oder nicht gestartet");
      expect(output).toMatch(/seriell\.spec\.ts:\d+ › folgt auf den Fehlschlag/);
    },
    TEST_TIMEOUT_MS,
  );

  // Abbruch und Zeitüberschreitung lassen sich nicht schnell echt erzeugen, daher direkt am Reporter.
  it.each(["failed", "timedout", "interrupted"] as const)(
    "behält den Status „%s“ eines schon roten Laufs",
    async (status) => {
      const nichtGestartet = {
        outcome: () => "skipped",
        titlePath: () => ["", "", "a.spec.ts", "nicht gestartet"],
        location: { file: resolve(REPO_ROOT, "e2e/a.spec.ts"), line: 1, column: 1 },
      };
      const waechter = new SkipWaechter();
      waechter.onBegin(undefined, { allTests: () => [nichtGestartet] } as unknown as Suite);
      const meldung = vi.spyOn(console, "error").mockImplementation(() => {});

      const ergebnis = await waechter.onEnd({ status } as FullResult);
      meldung.mockRestore();

      expect(ergebnis).toEqual({ status });
    },
  );
});

describe("nurMitDatenSchalter im Playwright-Lauf (#483 AK7/AK9/AK10)", () => {
  it(
    "überspringt ohne Schalter allein die datenanlegende Gruppe",
    () => {
      const { exitCode, output } = runPlaywright(["daten.spec.ts"]);

      expect(output).toContain("1 passed");
      expect(output).toMatch(/daten\.spec\.ts:\d+ › Datenanlegend › legt Daten an/);
      // Rot allein durch den Skip-Wächter der Fixture (AK7: nicht gesetzter Schalter).
      expect(exitCode).toBe(1);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "führt sie mit E2E_DATEN=1 aus",
    () => {
      const { exitCode, output } = runPlaywright(["daten.spec.ts"], { E2E_DATEN: "1" });

      expect(output).toContain("2 passed");
      expect(exitCode).toBe(0);
    },
    TEST_TIMEOUT_MS,
  );
});
