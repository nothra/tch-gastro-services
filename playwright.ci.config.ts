import { defineConfig, type ReporterDescription } from "@playwright/test";
import baseConfig from "./playwright.config";

// E2E-Lauf am PR (Job `e2e` in ci.yml, ADR-065): Produktions-Build gegen eine Wegwerf-Datenbank.
// Überschreibt nur, was dort anders ist; Deploy-Gate und `pnpm test:e2e` nutzen playwright.config.ts.
const LOCAL_URL = "http://localhost:3000";

// Per Spread statt `defineConfig(baseConfig, …)`: Das hängte den zweiten `webServer` an den der Basis an.
export default defineConfig({
  ...baseConfig,
  // Einzige Ausnahme (AK6): erzeugt Bilder im Repo und bleibt ein manuelles Werkzeug.
  testIgnore: "anleitung-veranstalter.spec.ts",
  forbidOnly: true,
  workers: 2,
  // Keine Wiederholung: Wackelige Tests sollen am PR auffallen, nicht erst im Deploy-Gate.
  retries: 0,
  reporter: [...(baseConfig.reporter as ReporterDescription[]), ["./e2e/ci/skip-waechter.ts"]],
  use: { ...baseConfig.use, baseURL: LOCAL_URL, trace: "retain-on-failure" },
  webServer: {
    command: "pnpm exec next start",
    url: LOCAL_URL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
