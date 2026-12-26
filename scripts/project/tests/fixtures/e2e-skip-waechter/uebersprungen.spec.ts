import { test } from "@playwright/test";

test.describe("Gruppe", () => {
  test.skip(true, "Schalter fehlt");
  test("per Bedingung übersprungen", () => {});
});

test.fixme("per fixme übersprungen", () => {});

test("zur Laufzeit übersprungen", () => {
  test.skip(true, "Login-Daten fehlen");
});
