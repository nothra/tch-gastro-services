import { defineConfig, type ReporterDescription } from "@playwright/test";
import baseConfig from "./playwright.config";

// E2E-Lauf über scripts/project/lokale-tests.sh (ADR-070): benannte Specs gegen einen eigenen Dev-Server.
// Das Skript setzt E2E_DATEN=1; bei nicht lokalem Ziel bricht schon das Laden der Basis ab.
// Derselbe Port wie `E2E_PORT` in lokale-tests.ts, das vor dem Lauf prüft, ob er frei ist.
const PORT = 3000;
const LOCAL_URL = `http://localhost:${PORT}`;

// Per Spread statt `defineConfig(baseConfig, …)`, siehe playwright.ci.config.ts.
export default defineConfig({
  ...baseConfig,
  reporter: [...(baseConfig.reporter as ReporterDescription[]), ["./e2e/ci/skip-waechter.ts"]],
  use: { ...baseConfig.use, baseURL: LOCAL_URL },
  webServer: {
    // Fester Port: Ohne Angabe wiche Next bei belegtem Port auf den nächsten aus.
    command: `pnpm exec next dev --port ${PORT}`,
    url: LOCAL_URL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
