import { expect, test } from "@playwright/test";

// Ein Fehlschlag in einer seriellen Gruppe lässt Playwright den Rest nicht mehr starten.
test.describe.configure({ mode: "serial" });

test("schlägt fehl", () => {
  expect(false).toBe(true);
});

test("folgt auf den Fehlschlag", () => {});
