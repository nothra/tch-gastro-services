import { defineConfig } from "@playwright/test";

// Fixture für scripts/project/tests/e2e-skip-waechter.test.ts: Tests ohne Browser und Server.
export default defineConfig({
  testDir: ".",
  outputDir: "../../../../../test-results/skip-waechter-fixture",
  reporter: [["line"], ["../../../../../e2e/ci/skip-waechter.ts"]],
});
