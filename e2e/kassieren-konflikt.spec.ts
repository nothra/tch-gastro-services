import { test, expect, type Page } from "@playwright/test";
import { nurMitDatenSchalter } from "./helpers/daten";
import { teilnehmerAnlegenUndHinzufuegen } from "./helpers/detailseite";
import { erfasseEinGetraenk, kassierZeile } from "./helpers/kassieren";
import { legeVeranstaltungAn } from "./helpers/listenseiten";

// Zwei Geräte kassieren dieselbe Veranstaltung (#502, spec-502 AK10, ADR-069). Prüft am echten
// Server, was jsdom nur nachstellt: die Bedingung im UPDATE, `revalidatePath` auch beim Konflikt und
// den Feldzustand, der das Neurendern übersteht.
//
// Legt Daten an, daher nur mit E2E_DATEN=1 (Begründung: helpers/daten.ts). Lokal:
//   pnpm db:up && pnpm db:seed
//   E2E_DATEN=1 pnpm exec dotenv -e .env.local -- playwright test e2e/kassieren-konflikt.spec.ts
//
// Kassierte Veranstaltungen lassen sich nicht löschen (#352 AK6) – sie bleiben als `__test__`-
// präfixierter Bestand in der lokalen DB liegen (#346).

const email = process.env.SEED_ADMIN_EMAIL ?? "";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";

const LAUF = String(process.env.E2E_KONFLIKT_502_SUFFIX ?? Date.now().toString(36));
const PREFIX = "__test__E2E502";

const ANTON = `${PREFIX} Anton ${LAUF}`;
const BERTA = `${PREFIX} Berta ${LAUF}`;

// Weit über dem Preis eines Getränks: Die Spende ist damit sicher größer als 0.
const FREMDER_BETRAG = "50,00";
const EIGENER_BETRAG = "80,00";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("E-Mail").fill(email);
  await page.getByPlaceholder("Passwort").fill(password);
  await page.getByRole("button", { name: /Anmelden/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

const feld = (page: Page, name: string) => kassierZeile(page, name).getByLabel("Erhalten (EUR)");
const spende = (page: Page, name: string) => kassierZeile(page, name).getByTestId("spende-live");
const meldung = (page: Page, name: string) => kassierZeile(page, name).getByRole("alert");

async function klickeKassieren(page: Page, name: string) {
  await kassierZeile(page, name).getByRole("button", { name: "Kassieren" }).click();
}

// Die Live-Spende reagiert erst nach der Hydration; ohne dieses Warten schickte der Browser das
// Formular klassisch ab und lüde die Seite neu.
async function tippe(page: Page, name: string, betrag: string) {
  await expect(async () => {
    await feld(page, name).fill("");
    await feld(page, name).fill(betrag);
    await expect(spende(page, name)).not.toHaveText(/^0,00\s€$/, { timeout: 1_000 });
  }).toPass();
}

async function kassiere(page: Page, name: string, betrag: string) {
  await tippe(page, name, betrag);
  await klickeKassieren(page, name);
  await expect(kassierZeile(page, name).getByText("bezahlt", { exact: true })).toBeVisible();
}

test.describe("Kassieren: Betrag auf einem anderen Gerät geändert (#502)", () => {
  nurMitDatenSchalter();
  test.skip(!email || !password, "SEED_ADMIN_* nicht gesetzt");

  test("AK1/AK3/AK4/AK6/AK7: Feld folgt dem Server, Konflikt hält das Kassieren an", async ({
    page: geraetA,
    context,
  }) => {
    test.setTimeout(120_000);
    await login(geraetA);

    const detailPfad = await legeVeranstaltungAn(geraetA, `${PREFIX} Runde ${LAUF}`, "2026-10-05");
    await geraetA.goto(detailPfad);
    for (const name of [ANTON, BERTA]) {
      await teilnehmerAnlegenUndHinzufuegen(geraetA, name);
    }
    for (const name of [ANTON, BERTA]) {
      await erfasseEinGetraenk(geraetA, detailPfad, name);
    }

    const kassierenPfad = `${detailPfad}/kassieren`;
    const geraetB = await context.newPage();
    await geraetA.goto(kassierenPfad);
    await geraetB.goto(kassierenPfad);
    // Belegt die Hydration von Gerät A, ohne in Antons Zeile eine Eingabe zu hinterlassen.
    await tippe(geraetA, BERTA, EIGENER_BETRAG);

    // ── AK3/AK6: leeres, unberührtes Feld – die fremde Zahlung bleibt, das Feld zeigt sie ──
    await kassiere(geraetB, ANTON, FREMDER_BETRAG);
    await expect(feld(geraetA, ANTON)).toHaveValue("");
    await klickeKassieren(geraetA, ANTON);
    await expect(meldung(geraetA, ANTON)).toHaveText(
      /Kassieren nicht möglich: Der Betrag wurde inzwischen auf 50,00\s€ geändert\.$/,
    );
    await expect(feld(geraetA, ANTON)).toHaveValue(FREMDER_BETRAG);
    await expect(kassierZeile(geraetA, ANTON).getByText("bezahlt", { exact: true })).toBeVisible();
    await geraetB.reload();
    await expect(feld(geraetB, ANTON)).toHaveValue(FREMDER_BETRAG);

    // ── AK4/AK6: laufende Eingabe für Berta – angehalten, die Eingabe bleibt stehen ────────
    await kassiere(geraetB, BERTA, FREMDER_BETRAG);
    await klickeKassieren(geraetA, BERTA);
    await expect(meldung(geraetA, BERTA)).toHaveText(/inzwischen auf 50,00\s€ geändert\.$/);
    await expect(feld(geraetA, BERTA)).toHaveValue(EIGENER_BETRAG);

    // ── AK7: erneutes Kassieren speichert bewusst ─────────────────────────────────────────
    await klickeKassieren(geraetA, BERTA);
    await expect(meldung(geraetA, BERTA)).toHaveCount(0);

    // ── AK1: Gerät B erfährt beim eigenen Kassieren von Bertas neuem Betrag ───────────────
    await expect(feld(geraetB, BERTA)).toHaveValue(FREMDER_BETRAG);
    const spendeVorher = await spende(geraetB, BERTA).innerText();
    await tippe(geraetB, ANTON, EIGENER_BETRAG);
    await klickeKassieren(geraetB, ANTON);
    await expect(feld(geraetB, BERTA)).toHaveValue(EIGENER_BETRAG);
    await expect(spende(geraetB, BERTA)).not.toHaveText(spendeVorher);
    await expect(meldung(geraetB, ANTON)).toHaveCount(0);
  });
});
