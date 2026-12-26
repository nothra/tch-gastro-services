// @vitest-environment node
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Skip-Wächter des E2E-Laufs am PR (#483 AK7, ADR-065 §4). Geprüft wird mit einem echten
// Playwright-Lauf, weil erst dessen Exit-Code den Check am PR rot macht. Der Test liegt außerhalb
// von `e2e/`, das Vitest ausschließt.

const REPO_ROOT = resolve(__dirname, "../../..");
const FIXTURE_CONFIG = "scripts/project/tests/fixtures/e2e-skip-waechter/playwright.config.ts";
// Der Kindprozess endet vor dem Test, damit ein Hänger seine Ausgabe zeigt.
const PLAYWRIGHT_TIMEOUT_MS = 50_000;
const TEST_TIMEOUT_MS = 60_000;

function runPlaywright(specFilter?: string) {
  const args = ["exec", "playwright", "test", "--config", FIXTURE_CONFIG];
  const result = spawnSync("pnpm", specFilter ? [...args, specFilter] : args, {
    cwd: REPO_ROOT,
    encoding: "utf8",
    timeout: PLAYWRIGHT_TIMEOUT_MS,
  });
  return { exitCode: result.status, output: result.stdout + result.stderr };
}

describe("Skip-Wächter (#483)", () => {
  it(
    "macht einen Lauf mit übersprungenen Tests rot und nennt jeden davon",
    () => {
      const { exitCode, output } = runPlaywright();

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
      const { exitCode, output } = runPlaywright("gruen.spec.ts");

      expect(output).toContain("1 passed");
      expect(exitCode).toBe(0);
      expect(output).not.toContain("übersprungen");
    },
    TEST_TIMEOUT_MS,
  );
});
