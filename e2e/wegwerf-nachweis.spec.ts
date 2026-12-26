import { test, expect } from "@playwright/test";
import { nurMitDatenSchalter } from "./helpers/daten";

// Wegwerf-Nachweis zu #483 (AK4, AK7, FS3): macht den Check `e2e` absichtlich rot, wird direkt danach entfernt.
nurMitDatenSchalter();

test("schlägt absichtlich fehl", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Gibt es nicht" })).toBeVisible({ timeout: 1000 });
});

test("wird absichtlich übersprungen", () => {
  test.skip(true, "Nachweis für den Skip-Wächter");
});
