import { test, expect, type Page } from "@playwright/test";
import { nurMitDatenSchalter } from "./helpers/daten";
import { oeffneLoeschDialog, teilnehmerAnlegenUndHinzufuegen } from "./helpers/detailseite";
import { legeVeranstaltungAn } from "./helpers/listenseiten";

// Oberflächen-Nachweis für den Fokus nach dem Entfernen (#419, spec-419 AK1–AK3). Erst im echten
// Browser zeigt sich, in welcher Reihenfolge Dialog und Zeile ausgehängt werden; das Entfernen läuft
// deshalb vollständig per Tastatur gegen einen echten Server.
//
// Legt Daten an, daher nur mit E2E_DATEN=1 (Begründung: helpers/daten.ts). Lokal:
//   pnpm db:up && pnpm db:seed
//   E2E_DATEN=1 pnpm exec dotenv -e .env.local -- playwright test e2e/teilnehmer-entfernen-fokus.spec.ts

const email = process.env.SEED_ADMIN_EMAIL ?? "";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";

const LAUF = Date.now().toString(36);
const PREFIX = "__test__E2E419";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("E-Mail").fill(email);
  await page.getByPlaceholder("Passwort").fill(password);
  await page.getByRole("button", { name: /Anmelden/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

function menueKnopf(page: Page, name: string) {
  return page.getByRole("button", { name: `Aktionen für ${name}` });
}

async function entfernePerTastatur(page: Page, name: string) {
  await menueKnopf(page, name).press("Enter");
  await page.getByRole("menuitem", { name: "Entfernen" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Teilnehmer entfernen?" });
  await dialog.getByRole("button", { name: "Entfernen" }).press("Enter");
  await expect(menueKnopf(page, name)).toHaveCount(0);
}

test.describe("Fokus nach Teilnehmer-Entfernen (#419)", () => {
  nurMitDatenSchalter();

  test("AK1–AK3: nächste Zeile, sonst vorherige, sonst Überschrift", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);

    const detailPfad = await legeVeranstaltungAn(page, `${PREFIX} Fokus ${LAUF}`, "2026-11-16");
    await page.goto(detailPfad);
    for (const buchstabe of ["A", "B", "C"]) {
      await teilnehmerAnlegenUndHinzufuegen(page, `${PREFIX} ${buchstabe} ${LAUF}`);
    }
    await page.reload();

    // Reihenfolge wie angezeigt, nicht wie angelegt.
    const namen = await page
      .getByRole("button", { name: /^Aktionen für / })
      .evaluateAll((knoepfe) =>
        knoepfe.map((knopf) => knopf.getAttribute("aria-label")!.replace("Aktionen für ", "")),
      );
    expect(namen).toHaveLength(3);
    const [erste, mittlere, letzte] = namen;

    await entfernePerTastatur(page, mittlere);
    await expect(menueKnopf(page, letzte)).toBeFocused();

    await entfernePerTastatur(page, letzte);
    await expect(menueKnopf(page, erste)).toBeFocused();

    await entfernePerTastatur(page, erste);
    await expect(page.getByRole("heading", { name: "Teilnehmer (0)" })).toBeFocused();

    await oeffneLoeschDialog(page);
    await page.getByRole("button", { name: "Endgültig löschen" }).click();
    await expect(page).toHaveURL(/\/veranstaltung$/);
  });
});
