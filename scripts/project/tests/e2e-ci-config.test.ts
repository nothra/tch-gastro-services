// @vitest-environment node
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Playwright-Konfiguration des E2E-Laufs am PR (#483, ADR-065 §3).

const REPO_ROOT = resolve(__dirname, "../../..");
const CAPTURE_SPEC = "anleitung-veranstalter.spec.ts";
// Der Kindprozess endet vor dem Test, damit ein Hänger seine Ausgabe zeigt.
const LIST_TIMEOUT_MS = 50_000;
const TEST_TIMEOUT_MS = 60_000;

async function loadConfigs() {
  const { default: base } = await import("../../../playwright.config");
  const { default: ci } = await import("../../../playwright.ci.config");
  return { base, ci };
}

describe("playwright.ci.config.ts (#483)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_STAGE", "dev");
    vi.stubEnv("PLAYWRIGHT_BASE_URL", undefined);
    vi.stubEnv("E2E_DATEN", undefined);
  });

  it("startet genau einen Server: den Produktions-Build, ohne Wiederverwenden und mit Zeitgrenze", async () => {
    const { ci } = await loadConfigs();

    expect(ci.webServer).toEqual({
      command: "pnpm exec next start",
      url: "http://localhost:3000",
      reuseExistingServer: false,
      timeout: 60_000,
    });
    expect(ci.use?.baseURL).toBe("http://localhost:3000");
  });

  it("läuft mit zwei Workern, ohne Wiederholung und mit Trace bei Fehlschlag", async () => {
    const { ci } = await loadConfigs();

    expect(ci).toMatchObject({ workers: 2, retries: 0, forbidOnly: true });
    expect(ci.use?.trace).toBe("retain-on-failure");
  });

  it("ergänzt die bestehenden Reporter um den Skip-Wächter", async () => {
    const { base, ci } = await loadConfigs();

    expect(ci.reporter).toEqual([...(base.reporter as unknown[]), ["./e2e/ci/skip-waechter.ts"]]);
  });

  it("schreibt den HTML-Report in den Ordner, den der Job als Artefakt hochlädt (FS3)", async () => {
    const { ci } = await loadConfigs();

    // Ohne `outputFolder` ist das `playwright-report/`, der Pfad des Upload-Schritts in ci.yml.
    expect(ci.reporter).toContainEqual(["html", { open: "never" }]);
  });

  it("übernimmt die übrigen Einstellungen der Basis-Konfiguration", async () => {
    const { base, ci } = await loadConfigs();

    expect(ci).toMatchObject({
      testDir: base.testDir,
      fullyParallel: base.fullyParallel,
      expect: base.expect,
      projects: base.projects,
    });
    expect(ci.use?.actionTimeout).toBe(base.use?.actionTimeout);
  });

  it.each([
    ["http://127.0.0.1:3000", true],
    ["https://localhost.example.com", false],
  ])("startet in der Basis-Konfiguration für %s einen Server: %s", async (baseURL, startet) => {
    vi.stubEnv("PLAYWRIGHT_BASE_URL", baseURL);

    const { base } = await loadConfigs();

    expect(base.webServer !== undefined).toBe(startet);
  });

  it("bricht beim Laden ab, wenn der Datenschalter auf INT trifft", async () => {
    vi.stubEnv("NEXT_PUBLIC_STAGE", "int");
    vi.stubEnv("E2E_DATEN", "1");

    await expect(import("../../../playwright.config")).rejects.toThrow(/E2E_DATEN=1/);
  });

  it(
    "führt jede Spec unter e2e/ aus, ausgenommen allein die Capture-Spec",
    () => {
      const expected = readdirSync(resolve(REPO_ROOT, "e2e"), { recursive: true, encoding: "utf8" })
        .filter((name) => /\.(spec|test)\.[cm]?[jt]sx?$/.test(name) && name !== CAPTURE_SPEC)
        .sort();

      // `--reporter=list`: Der HTML-Reporter der Konfiguration überschriebe sonst den Report eines früheren Laufs.
      const { status, stdout, stderr } = spawnSync(
        "pnpm",
        [
          ...["exec", "playwright", "test", "--config", "playwright.ci.config.ts"],
          ...["--list", "--reporter=list"],
        ],
        { cwd: REPO_ROOT, encoding: "utf8", timeout: LIST_TIMEOUT_MS },
      );
      const listed = [...stdout.matchAll(/› (\S+\.(?:spec|test)\.\w+):\d+/g)].map(([, file]) => file);

      expect(status, stderr).toBe(0);
      expect(expected.length).toBeGreaterThan(0);
      expect([...new Set(listed)].sort()).toEqual(expected);
    },
    TEST_TIMEOUT_MS,
  );
});
