import { test, expect, type Page } from "@playwright/test";
import { oeffneLoeschDialog, teilnehmerAnlegenUndHinzufuegen } from "./helpers/detailseite";
import { legeVeranstaltungAn } from "./helpers/listenseiten";
import { toast } from "./helpers/toast";

// Oberflächen-Nachweis für die Entfernen-Sperre einer Teilnehmerzeile (#423, spec-423). Prüft
// gegen einen echten Server, was jsdom nicht belegen kann: dass die Sperre aus den beim Laden der
// Seite gelesenen Daten den Dialog wirklich umschaltet (AK2/E3), dass ein Zurücknehmen nach dem
// Neuladen wieder freigibt (FS5/AK6), dass die Ablehnung einer inzwischen entstandenen Sperre im
// offenen Dialog stehen bleibt (AK8) und dass ein langer Name bei 375 px umbricht (FS4).
//
// Sperrgrund ist hier „Geld kassiert" (auch 0 €), weil er sich über die normale Oberfläche setzen
// und wieder zurücknehmen lässt. Verzehr und Auslage laufen durch dieselbe Regel
// (`entfernenSperren`) und sind in den Unit-Tests von Action und Dialog belegt.
//
// Bewusst NICHT Teil des Standard-`pnpm test:e2e`-Laufs: die Spec legt Daten an, der Standardlauf
// fährt in CI gegen die persistente INT-Umgebung und ist dort rein lesend – dieselbe Begründung wie
// bei veranstaltung-bearbeiten-loeschen.spec.ts. Nur mit gesetztem E2E_ENTFERNEN_423=1 aktiv:
//   pnpm db:up && pnpm db:seed
//   E2E_ENTFERNEN_423=1 pnpm exec dotenv -e .env.local -- playwright test e2e/teilnehmer-entfernen-sperren.spec.ts
//
// Jeder Test räumt seine Veranstaltung am Ende über den Lösch-Weg wieder ab. Alle angelegten Namen
// tragen das `__test__`-Präfix (geteilte Dev-DB, #346).

const email = process.env.SEED_ADMIN_EMAIL ?? "";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";

const LAUF = String(process.env.E2E_ENTFERNEN_423_SUFFIX ?? Date.now().toString(36));
const PREFIX = "__test__E2E423";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("E-Mail").fill(email);
  await page.getByPlaceholder("Passwort").fill(password);
  await page.getByRole("button", { name: /Anmelden/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

function teilnehmerZeile(page: Page, name: string) {
  return page
    .getByRole("region", { name: /^Teilnehmer \(/ })
    .getByRole("listitem")
    .filter({ hasText: name });
}

// Setzt `Erhalten` einer Zeile; `""` nimmt das Kassieren zurück (Muster aus
// veranstaltung-bearbeiten-loeschen.spec.ts).
async function kassiere(page: Page, detailPfad: string, name: string, betrag: string) {
  await page.goto(`${detailPfad}/kassieren`);
  const zeile = page.getByRole("listitem").filter({ hasText: name }).first();
  await zeile.getByLabel("Erhalten (EUR)").fill(betrag);
  await zeile.getByRole("button", { name: "Kassieren" }).click();
  await expect(toast(page, betrag === "" ? "Betrag entfernt" : /€ erhalten/)).toBeVisible();
}

async function oeffneEntfernen(page: Page, name: string) {
  await page.getByRole("button", { name: `Aktionen für ${name}` }).click();
  await page.getByRole("menuitem", { name: "Entfernen" }).click();
}

async function loescheVeranstaltung(page: Page, detailPfad: string) {
  await page.goto(detailPfad);
  await oeffneLoeschDialog(page);
  await page.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(page).toHaveURL(/\/veranstaltung$/);
}

test.describe("Teilnehmer entfernen sperren (#423)", () => {
  test.skip(!process.env.E2E_ENTFERNEN_423, "nur mit E2E_ENTFERNEN_423=1 (legt Daten an)");
  test.skip(!email || !password, "SEED_ADMIN_* nicht gesetzt");

  test("AK2/AK10/FS4/FS5/AK6: kassiert (0 €) sperrt mit Grund, Zurücknehmen gibt frei", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 375, height: 812 });
    await login(page);

    // FS4: bewusst langer Name, damit der Sperrhinweis umbrechen muss.
    const gast = `${PREFIX} Sehr-langer-Teilnehmername-der-umbrechen-muss Familie ${LAUF}`;
    const detailPfad = await legeVeranstaltungAn(page, `${PREFIX} Kassiert ${LAUF}`, "2026-11-02");
    await page.goto(detailPfad);
    await teilnehmerAnlegenUndHinzufuegen(page, gast);

    // ── AK2: auch 0 € erhalten ist kassiert ─────────────────────────────────────────────────
    await kassiere(page, detailPfad, gast, "0,00");
    await page.goto(detailPfad);
    await oeffneEntfernen(page, gast);

    const sperrDialog = page.getByRole("dialog", { name: "Entfernen nicht möglich" });
    await expect(sperrDialog).toContainText(`Für „${gast}“ ist bereits Geld kassiert.`);
    await expect(sperrDialog.getByRole("button", { name: "Entfernen" })).toHaveCount(0);
    const schliessen = sperrDialog.getByRole("button", { name: "Schließen", exact: true });
    await expect(schliessen).toBeInViewport({ ratio: 1 });

    // ── FS4: kein horizontaler Überstand trotz langem Namen ─────────────────────────────────
    const ueberstand = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(ueberstand).toBe(0);

    await schliessen.click();
    await expect(sperrDialog).toBeHidden();
    await page.reload();
    await expect(teilnehmerZeile(page, gast)).toBeVisible();

    // ── FS5/AK6: Kassieren zurücknehmen, neu laden → Bestätigung, Entfernen, Toast ──────────
    await kassiere(page, detailPfad, gast, "");
    await page.goto(detailPfad);
    await oeffneEntfernen(page, gast);
    const bestaetigung = page.getByRole("dialog", { name: "Teilnehmer entfernen?" });
    await bestaetigung.getByRole("button", { name: "Entfernen" }).click();
    await expect(toast(page, "Teilnehmer entfernt")).toBeVisible();
    await expect(teilnehmerZeile(page, gast)).toHaveCount(0);

    await loescheVeranstaltung(page, detailPfad);
  });

  test("AK8: Sperre entsteht nach dem Öffnen → Ablehnung im offenen Dialog, kein Toast", async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    await login(page);

    const gast = `${PREFIX} Nachzuegler ${LAUF}`;
    const detailPfad = await legeVeranstaltungAn(page, `${PREFIX} Race ${LAUF}`, "2026-11-09");
    await page.goto(detailPfad);
    await teilnehmerAnlegenUndHinzufuegen(page, gast);

    // Dialog ohne Sperre geöffnet …
    await oeffneEntfernen(page, gast);
    const bestaetigung = page.getByRole("dialog", { name: "Teilnehmer entfernen?" });
    await expect(bestaetigung).toBeVisible();

    // … währenddessen kassiert ein zweites Gerät.
    const zweitesGeraet = await context.newPage();
    await kassiere(zweitesGeraet, detailPfad, gast, "5,00");
    await zweitesGeraet.close();

    await bestaetigung.getByRole("button", { name: "Entfernen" }).click();
    // `toContainText`: die Meldung trägt ein vorangestelltes Warn-Icon („!").
    await expect(bestaetigung.getByRole("alert")).toContainText(
      `Entfernen nicht möglich: für „${gast}“ ist bereits Geld kassiert.`,
    );
    await expect(bestaetigung).toBeVisible();
    await expect(toast(page, "Teilnehmer entfernt")).toHaveCount(0);

    // AK7: die Zeile ist nach echtem Neuladen noch da.
    await page.reload();
    await expect(teilnehmerZeile(page, gast)).toBeVisible();

    // Aufräumen: Kassieren zurücknehmen, Zeile entfernen, Veranstaltung löschen.
    await kassiere(page, detailPfad, gast, "");
    await page.goto(detailPfad);
    await oeffneEntfernen(page, gast);
    await bestaetigung.getByRole("button", { name: "Entfernen" }).click();
    await expect(teilnehmerZeile(page, gast)).toHaveCount(0);
    await loescheVeranstaltung(page, detailPfad);
  });
});
