import { expect, type Page, type Route } from "@playwright/test";

// Nimmt Chromium die Popover-Unterstützung vor dem Laden weg (ADR-068 D3, #495): Playwright bringt
// kein Safari 16 mit. Drei Schichten, weil jede für sich das Menü weiter verbergen würde:
// JavaScript-API, Attribute (Server-HTML und React) und der Selektor `:popover-open` im CSS.

const UNBEKANNTER_SELEKTOR = ":popover-nicht-unterstuetzt";

/** Belegt nach dem Laden einer Seite, dass die Nachstellung greift – sonst wäre ein Test grundlos grün. */
export type PruefeNachstellung = () => Promise<void>;

/** Vor dem ersten `goto` aufrufen; gilt für alle folgenden Seitenaufrufe dieser `page`. */
export async function ohnePopoverUnterstuetzung(page: Page): Promise<PruefeNachstellung> {
  const ersetzt = { html: false, css: false };

  await page.addInitScript(entfernePopoverApi);
  await page.route("**/*", async (route) => {
    const typ = route.request().resourceType();
    if (typ === "document") {
      ersetzt.html = (await liefereUmgeschrieben(route, ohnePopoverAttribute)) || ersetzt.html;
    } else if (typ === "stylesheet") {
      ersetzt.css = (await liefereUmgeschrieben(route, ohnePopoverSelektor)) || ersetzt.css;
    } else {
      await route.fallback();
    }
  });

  return async () => {
    expect(ersetzt, "Popover-Attribute und -Selektor in den Antworten ersetzt").toEqual({
      html: true,
      css: true,
    });
    await expect(page.locator("[popover], [popovertarget]")).toHaveCount(0);
  };
}

/** Wie `PruefeNachstellung`, für den Teil, den nur eine Seite mit JavaScript beantworten kann. */
export async function pruefeFehlendeApi(page: Page): Promise<void> {
  expect(await page.evaluate(() => "popover" in HTMLElement.prototype)).toBe(false);
}

// Läuft im Browser: darf nichts aus dem Modul referenzieren.
function entfernePopoverApi() {
  Reflect.deleteProperty(HTMLElement.prototype, "popover");
  Reflect.deleteProperty(HTMLButtonElement.prototype, "popoverTargetElement");

  const setAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name: string, value: string) {
    if (/^popover(target)?$/i.test(name)) return;
    setAttribute.call(this, name, value);
  };
}

function ohnePopoverAttribute(html: string): string {
  return html.replace(/ popover(target)?="[^"]*"/gi, "");
}

/**
 * Ersetzt nur den Selektor, nicht den Klassennamen des Rückfalls: Tailwind maskiert den Doppelpunkt
 * dort (`\:popover-open`), und ein geänderter Name passte nicht mehr zum HTML.
 */
export function ohnePopoverSelektor(css: string): string {
  return css.replace(/(?<!\\):popover-open/g, UNBEKANNTER_SELEKTOR);
}

/** Liefert die Antwort umgeschrieben aus und meldet, ob es etwas zu ersetzen gab. */
async function liefereUmgeschrieben(
  route: Route,
  umschreiben: (text: string) => string,
): Promise<boolean> {
  // Umleitungen dem Browser überlassen, sonst stünde der Zielinhalt unter der alten Adresse.
  const antwort = await route.fetch({ maxRedirects: 0 });
  const original = await antwort.text();
  const body = umschreiben(original);
  await route.fulfill({ response: antwort, body });
  return body !== original;
}
