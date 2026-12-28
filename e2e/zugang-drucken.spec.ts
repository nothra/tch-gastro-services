import { randomUUID } from "node:crypto";
import { test, expect, type Locator, type Page } from "@playwright/test";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { users, veranstaltung } from "../db/schema";
import { getThekeForKasse } from "../db/veranstaltung";
import { nurMitDatenSchalter } from "./helpers/daten";
import { kopfAktion, oeffneLoeschDialog } from "./helpers/detailseite";
import { legeVeranstaltungAn } from "./helpers/listenseiten";
import { toast } from "./helpers/toast";

// Oberflächen-Nachweis für den Aushang mit Zugangslink und QR-Code (#181, #307, spec-181) gegen
// einen echten Server: Proxy, Session und PDF-Erzeugung laufen hier zusammen, was die Unit-Tests
// einzeln mocken.
//
// Legt Daten an, daher nur mit E2E_DATEN=1 (Begründung: helpers/daten.ts). Einen Nutzer nur mit
// `veranstalter` und das Entfernen einer Theke bietet die App nicht an – dafür greift die Spec direkt
// auf die Datenbank zu und räumt am Ende auf.

const email = process.env.SEED_ADMIN_EMAIL ?? "";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";
const LAUF = Date.now().toString(36);

async function login(page: Page, konto = { email, password }) {
  await page.goto("/login");
  await page.getByPlaceholder("E-Mail").fill(konto.email);
  await page.getByPlaceholder("Passwort").fill(konto.password);
  await page.getByRole("button", { name: /Anmelden/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** „Drucken" im Bereich öffnet einen neuen Tab; liefert dessen Ziel, das ein PDF sein muss. */
async function erwarteAushangHinterDrucken(page: Page, bereich: Locator): Promise<string> {
  const drucken = bereich.getByRole("link", { name: "Drucken", exact: true });
  await expect(drucken).toHaveAttribute("target", "_blank");
  const pfad = (await drucken.getAttribute("href")) as string;

  const antwort = await page.request.get(pfad);
  expect(antwort.status()).toBe(200);
  expect(antwort.headers()["content-type"]).toBe("application/pdf");
  expect(antwort.headers()["content-disposition"]).toBe("inline");
  expect(antwort.headers()["cache-control"]).toBe("private, no-store");
  expect((await antwort.body()).subarray(0, 4).toString("latin1")).toBe("%PDF");
  return pfad;
}

async function erwarteLinkUndQr(bereich: Locator) {
  await expect(bereich.getByRole("textbox", { name: "Selbstbedienungs-Link" })).toHaveValue(
    /\/theke\/[\w-]+$/,
  );
  await expect(bereich.getByRole("img", { name: /QR-Code/ })).toBeVisible();
}

const thekenBereich = (page: Page, kasse: string) =>
  page.getByRole("region", { name: kasse, exact: true });

test.describe("Zugangslink und QR-Code drucken (#181, #307)", () => {
  nurMitDatenSchalter();
  test.skip(!email || !password, "SEED_ADMIN_* nicht gesetzt");

  test("Veranstaltung: Drucken im Teilen-Dialog, nach dem Abschließen kein Blatt mehr", async ({
    page,
    browser,
    baseURL,
  }) => {
    await login(page);
    const detailPfad = await legeVeranstaltungAn(page, `__test__E2E181 ${LAUF}`, "2026-10-07");
    await page.goto(detailPfad);

    // AK6: „Drucken" liegt im Dialog „Link & QR teilen".
    await kopfAktion(page, "Link & QR teilen").click();
    const dialog = page.getByRole("dialog", { name: "Link & QR teilen" });
    await erwarteLinkUndQr(dialog);
    const aushang = await erwarteAushangHinterDrucken(page, dialog);

    // FS1: ohne Anmeldung kein Blatt – der Proxy leitet auf die Anmeldung um.
    const anonym = await browser.newContext({ baseURL });
    const ohneSession = await anonym.request.get(aushang, { maxRedirects: 0 });
    expect(ohneSession.status()).toBe(307);
    expect(ohneSession.headers()["location"]).toContain("/login");
    await anonym.close();

    // FS3: unbekannte Veranstaltung.
    expect((await page.request.get("/api/veranstaltung/unbekannt/aushang")).status()).toBe(404);

    // AK8/FS2: abgeschlossen – weder Teilen noch Blatt.
    await dialog.getByRole("button", { name: "Schließen", exact: true }).click();
    await page.getByRole("button", { name: "Veranstaltung abschließen", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Veranstaltung abschließen?" })
      .getByRole("button", { name: "Abschließen", exact: true })
      .click();
    const wiederOeffnen = page.getByRole("button", { name: "Wieder öffnen", exact: true });
    await expect(wiederOeffnen).toBeVisible();
    await expect(kopfAktion(page, "Link & QR teilen")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Drucken", exact: true })).toHaveCount(0);
    expect((await page.request.get(aushang)).status()).toBe(409);

    // Aufräumen: löschen lässt sich nur eine offene Veranstaltung.
    await wiederOeffnen.click();
    await page
      .getByRole("dialog", { name: "Veranstaltung wieder öffnen?" })
      .getByRole("button", { name: "Wieder öffnen", exact: true })
      .click();
    await oeffneLoeschDialog(page);
    await page.getByRole("button", { name: "Endgültig löschen" }).click();
    await expect(page).toHaveURL(/\/veranstaltung$/);
  });

  test("Theke: Einrichten zeigt Link, QR-Code und Drucken ohne Neuladen", async ({ page }) => {
    const vorhanden = await getThekeForKasse("vereinskasse");
    await login(page);
    await page.goto("/verwaltung/theke");
    const bereich = thekenBereich(page, "Vereinskasse");

    try {
      // AK11: ohne Theke nur der Hinweis. Entfällt, wenn die Kasse lokal schon eine Theke hat.
      if (!vorhanden) {
        await expect(bereich.getByText("Noch keine Theke angelegt.")).toBeVisible();
        await expect(bereich.getByRole("link", { name: "Drucken" })).toHaveCount(0);
        expect(await getThekeForKasse("vereinskasse")).toBeUndefined();
      }

      // AK12: nach dem Einrichten ohne `goto`/`reload`.
      await page.getByLabel("Kasse", { exact: true }).selectOption({ label: "Vereinskasse" });
      await page.getByRole("button", { name: "Einrichten", exact: true }).click();
      await expect(toast(page, "Theke angelegt")).toBeVisible();
      await erwarteLinkUndQr(bereich);
      await erwarteAushangHinterDrucken(page, bereich);
    } finally {
      const neu = vorhanden ? undefined : await getThekeForKasse("vereinskasse");
      if (neu) await db.delete(veranstaltung).where(eq(veranstaltung.id, neu.id));
    }
  });

  test("Theke: reiner Veranstalter zeigt an und druckt, richtet aber nicht ein", async ({
    page,
  }) => {
    const konto = { email: `__test__e2e181-${LAUF}@example.test`, password: randomUUID() };
    await db.insert(users).values({
      email: konto.email,
      passwordHash: await bcrypt.hash(konto.password, 10),
      roles: ["veranstalter"],
    });

    try {
      await login(page, konto);

      // AK14: genau ein Eintrag „Theke" in der Navigation.
      const eintrag = page
        .getByRole("navigation", { name: "Hauptnavigation" })
        .getByRole("link", { name: "Theke", exact: true });
      await expect(eintrag).toHaveCount(1);
      await eintrag.click();
      await expect(page).toHaveURL(/\/verwaltung\/theke$/);

      // AK9/AK13: Anzeige und Druck ja, Formular nein.
      const bereich = thekenBereich(page, "Montagsrunde");
      await erwarteLinkUndQr(bereich);
      await erwarteAushangHinterDrucken(page, bereich);
      await expect(page.getByRole("button", { name: "Einrichten" })).toHaveCount(0);
    } finally {
      await db.delete(users).where(eq(users.email, konto.email));
    }
  });
});
