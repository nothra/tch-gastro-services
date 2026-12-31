import { expect, type Locator, type Page } from "@playwright/test";

// Gemeinsame Bedienschritte rund um die Kassieren-Seite (#371, #273). Keine `*.spec.ts`-Datei:
// Playwright sammelt sie nicht als Test ein.

// Ein Getränk für die Person erfassen – irgendein Artikel des Standardkatalogs (Migration 0004);
// der Betrag wird danach von der Kassieren-Seite gelesen, nicht hier angenommen.
export async function erfasseEinGetraenk(page: Page, detailPfad: string, name: string) {
  await page.goto(`${detailPfad}/verzehr`);
  await page
    .getByRole("group", { name: "Teilnehmer auswählen" })
    .getByRole("button", { name, exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(name);
  await page
    .getByRole("group", { name: "Kategorie wählen" })
    .getByRole("button", { name: "Getränke" })
    .click();
  const erhoehen = page.getByRole("button", { name: "Menge erhöhen" }).first();
  await erhoehen.click();
  await expect(page.locator("form > span").first()).toHaveText("1");
}

export function kassierZeile(page: Page, name: string): Locator {
  return page.getByRole("listitem").filter({ hasText: name }).first();
}

// Verzehr-Gesamt einer Zeile in Cent – aus der Anzeige gelesen („3,50 €").
export async function verzehrGesamtCents(zeile: Locator): Promise<number> {
  const text = await zeile
    .locator("dt", { hasText: "Verzehr-Gesamt" })
    .locator("xpath=following-sibling::dd")
    .innerText();
  const [euro, cent] = text.replace(/[^\d,]/g, "").split(",");
  return Number(euro) * 100 + Number(cent);
}

export function alsEuroEingabe(cents: number): string {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
}
