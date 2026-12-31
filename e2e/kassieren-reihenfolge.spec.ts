import { test, expect, type Page } from "@playwright/test";
import { nurMitDatenSchalter } from "./helpers/daten";
import { teilnehmerAnlegenUndHinzufuegen } from "./helpers/detailseite";
import {
  alsEuroEingabe,
  erfasseEinGetraenk,
  kassierZeile,
  verzehrGesamtCents,
} from "./helpers/kassieren";
import { legeVeranstaltungAn } from "./helpers/listenseiten";

// Reihenfolge der Kassieren-Seite bei parallelen Änderungen (#273, spec-273 AK8; offener Rest von
// #271). Prüft am echten RSC-Zyklus, was jsdom nur nachstellt: Server Action, `revalidatePath` und
// der Client-State, der das Neurendern übersteht und beim Neuladen verfällt.
//
// Legt Daten an, daher nur mit E2E_DATEN=1 (Begründung: helpers/daten.ts). Lokal:
//   pnpm db:up && pnpm db:seed
//   E2E_DATEN=1 pnpm exec dotenv -e .env.local -- playwright test e2e/kassieren-reihenfolge.spec.ts
//
// Kassierte Veranstaltungen lassen sich nicht löschen (#352 AK6) – sie bleiben als `__test__`-
// präfixierter Bestand in der lokalen DB liegen (#346).

const email = process.env.SEED_ADMIN_EMAIL ?? "";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";

const LAUF = String(process.env.E2E_REIHENFOLGE_273_SUFFIX ?? Date.now().toString(36));
const PREFIX = "__test__E2E273";

const ANTON = `${PREFIX} Anton ${LAUF}`;
const BERTA = `${PREFIX} Berta ${LAUF}`;
const CARLA = `${PREFIX} Carla ${LAUF}`;
const DORA = `${PREFIX} Dora ${LAUF}`;

const SPENDE_CENTS = 100;
const SPENDE_ANZEIGE = new RegExp(`^${alsEuroEingabe(SPENDE_CENTS)}\\s€$`);

async function login(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("E-Mail").fill(email);
  await page.getByPlaceholder("Passwort").fill(password);
  await page.getByRole("button", { name: /Anmelden/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

function angezeigteNamen(page: Page) {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /^Teilnehmer \(/ }) })
    .locator("> ul > li > div:first-child > span:first-child");
}

async function erwarteStatus(page: Page, name: string, status: "offen" | "bezahlt") {
  await expect(kassierZeile(page, name).getByText(status, { exact: true })).toBeVisible();
}

// Kassiert den vollen Betrag plus Spende. Die Live-Spende reagiert erst nach der Hydration; ohne
// dieses Warten schickte der Browser das Formular klassisch ab und lüde die Seite neu.
async function kassiere(page: Page, name: string) {
  const zeile = kassierZeile(page, name);
  const betrag = alsEuroEingabe((await verzehrGesamtCents(zeile)) + SPENDE_CENTS);
  const feld = zeile.getByLabel("Erhalten (EUR)");
  await expect(async () => {
    await feld.fill("");
    await feld.fill(betrag);
    await expect(zeile.getByTestId("spende-live")).toHaveText(SPENDE_ANZEIGE, { timeout: 1_000 });
  }).toPass();
  await zeile.getByRole("button", { name: "Kassieren" }).click();
  await erwarteStatus(page, name, "bezahlt");
}

test.describe("Kassieren: Reihenfolge bei parallelen Änderungen (#273)", () => {
  nurMitDatenSchalter();
  test.skip(!email || !password, "SEED_ADMIN_* nicht gesetzt");

  test("AK1/AK2/AK3/AK6: kassierte Zeile bleibt, wieder offene rückt hoch, Neuladen sortiert neu", async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    await login(page);

    const detailPfad = await legeVeranstaltungAn(page, `${PREFIX} Runde ${LAUF}`, "2026-10-05");
    await page.goto(detailPfad);
    for (const name of [ANTON, BERTA, CARLA, DORA]) {
      await teilnehmerAnlegenUndHinzufuegen(page, name);
    }
    for (const name of [ANTON, CARLA, DORA]) {
      await erfasseEinGetraenk(page, detailPfad, name);
    }

    // Berta hat noch keinen Verzehr und gilt damit als bezahlt (ADR-033 D1) → unterer Block.
    await page.goto(`${detailPfad}/kassieren`);
    await expect(angezeigteNamen(page)).toHaveText([ANTON, CARLA, DORA, BERTA]);
    await erwarteStatus(page, BERTA, "bezahlt");

    // ── AK1: Position bleibt, Badge wechselt ──────────────────────────────────────────────
    await kassiere(page, CARLA);
    await expect(angezeigteNamen(page)).toHaveText([ANTON, CARLA, DORA, BERTA]);

    // ── AK3: zweites Gerät bucht für Berta nach; die erste Seite erfährt es beim Kassieren ─
    const zweitesGeraet = await context.newPage();
    await erfasseEinGetraenk(zweitesGeraet, detailPfad, BERTA);
    await zweitesGeraet.close();
    await kassiere(page, ANTON);
    await expect(angezeigteNamen(page)).toHaveText([ANTON, BERTA, CARLA, DORA]);
    await erwarteStatus(page, BERTA, "offen");

    // ── AK6: die nach oben gerückte Zeile bleibt beim Kassieren dort ──────────────────────
    await kassiere(page, BERTA);
    await expect(angezeigteNamen(page)).toHaveText([ANTON, BERTA, CARLA, DORA]);

    // ── AK2: nach dem Neuladen steht nur noch die offene Zeile oben ───────────────────────
    await page.reload();
    await expect(angezeigteNamen(page)).toHaveText([DORA, ANTON, BERTA, CARLA]);
  });
});
