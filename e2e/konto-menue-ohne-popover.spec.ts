import {
  test,
  expect,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import {
  ohnePopoverUnterstuetzung,
  pruefeFehlendeApi,
  type PruefeNachstellung,
} from "./helpers/ohne-popover";

// Konto-Menü in Browsern ohne Popover-API, u. a. Safari unter iPadOS 16 (#495, spec-495, ADR-068).
// Den nativen Weg belegt weiterhin header-startseite.spec.ts, hier nur seine Bedienung ohne JavaScript.
// Rein lesend bis auf das Abmelden, daher Teil des Standardlaufs.

const email = process.env.SEED_ADMIN_EMAIL ?? "";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("E-Mail").fill(email);
  await page.getByPlaceholder("Passwort").fill(password);
  await page.getByRole("button", { name: /Anmelden/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

function kontoKnopf(page: Page) {
  return page.getByRole("button", { name: "Konto", exact: true });
}

// Über die `id`, weil ein verborgenes Menü keine Rolle hat.
function menue(page: Page) {
  return page.locator("#konto-menue");
}

function abmelden(page: Page) {
  return page.getByRole("button", { name: "Abmelden" });
}

async function oeffneMenue(page: Page) {
  await kontoKnopf(page).click();
  await expect(abmelden(page)).toBeVisible();
}

/**
 * Im Rückfall hat der Knopf erst nach der Hydration eine Funktion; `aria-expanded` erscheint im selben
 * Schritt wie sein Klick-Handler. Nativ fehlt das Attribut, dort gilt `oeffneMenue`.
 */
async function oeffneMenueImRueckfall(page: Page) {
  await expect(kontoKnopf(page)).toHaveAttribute("aria-expanded", "false");
  await oeffneMenue(page);
}

/**
 * Zweite Seite in eigenem Kontext mit derselben Anmeldung; eine Nachstellung richtet erst der Ablauf
 * ein. Räumt auch nach einer fehlgeschlagenen Prüfung auf.
 */
async function mitZweiterSeite<T>(
  browser: Browser,
  angemeldet: Page,
  optionen: BrowserContextOptions,
  ablauf: (seite: Page) => Promise<T>,
): Promise<T> {
  const storageState = await angemeldet.context().storageState();
  const kontext = await browser.newContext({ ...optionen, storageState });
  try {
    return await ablauf(await kontext.newPage());
  } finally {
    await kontext.close();
  }
}

test.describe("Konto-Menü ohne Popover-Unterstützung (#495)", () => {
  let pruefeNachstellung: PruefeNachstellung;

  test.beforeEach(async ({ page }) => {
    test.skip(!email || !password, "SEED_ADMIN_* nicht gesetzt");
    pruefeNachstellung = await ohnePopoverUnterstuetzung(page);
    await login(page);
    await pruefeFehlendeApi(page);
  });

  test("AK1: nach der Anmeldung und nach dem Laden einer Seite geschlossen", async ({ page }) => {
    // Kopfzeile nach der Anmeldung im Client erzeugt.
    await expect(kontoKnopf(page)).toBeVisible();
    await expect(menue(page)).toBeHidden();

    // Kopfzeile aus dem Server-HTML.
    await page.goto("/veranstaltung");
    await pruefeNachstellung();
    await expect(kontoKnopf(page)).toBeVisible();
    await expect(menue(page)).toBeHidden();
    await expect(page.getByText(email, { exact: true })).toBeHidden();
    await expect(abmelden(page)).toBeHidden();
  });

  test("AK1: schon vor dem Ausführen von JavaScript geschlossen", async ({ page, browser }) => {
    // Ohne JavaScript bleibt genau der Stand stehen, den der Browser vor der Hydration zeichnet.
    await mitZweiterSeite(browser, page, { javaScriptEnabled: false }, async (seite) => {
      const pruefe = await ohnePopoverUnterstuetzung(seite);

      await seite.goto("/");

      await pruefe();
      await expect(kontoKnopf(seite)).toBeVisible();
      await expect(menue(seite)).toBeHidden();
    });
  });

  test("AK2: öffnet mit E-Mail und „Abmelden“ an derselben Position wie nativ", async ({
    page,
    browser,
  }) => {
    const nativePosition = await mitZweiterSeite(browser, page, {}, async (nativeSeite) => {
      await nativeSeite.goto("/");
      await oeffneMenue(nativeSeite);
      return menue(nativeSeite).boundingBox();
    });

    await page.goto("/");
    await pruefeNachstellung();
    await oeffneMenueImRueckfall(page);

    await expect(menue(page).getByText(email, { exact: true })).toBeVisible();
    expect(await menue(page).boundingBox()).toEqual(nativePosition);
  });

  test("AK3: erneutes Betätigen schließt, jede Betätigung wechselt genau einmal", async ({
    page,
  }) => {
    await oeffneMenueImRueckfall(page);

    await kontoKnopf(page).click();
    await expect(menue(page)).toBeHidden();
    await expect(kontoKnopf(page)).toHaveAttribute("aria-expanded", "false");

    // Schnelle Folge: zwei Klicks enden wieder geschlossen (nicht zu einem Wechsel zusammengefasst),
    // drei weitere offen, zwei weitere wieder offen.
    await kontoKnopf(page).dblclick();
    await expect(menue(page)).toBeHidden();
    await kontoKnopf(page).click({ clickCount: 3 });
    await expect(menue(page)).toBeVisible();
    await kontoKnopf(page).dblclick();
    await expect(menue(page)).toBeVisible();
  });

  test("AK4: Klick innerhalb lässt offen, Klick außerhalb schließt", async ({ page }) => {
    await oeffneMenueImRueckfall(page);

    await menue(page).getByText(email, { exact: true }).click();
    await expect(menue(page)).toBeVisible();

    await page.getByRole("main").click({ position: { x: 5, y: 5 } });
    await expect(menue(page)).toBeHidden();
  });

  test("AK4: Seitenwechsel über die Navigation schließt", async ({ page }) => {
    await oeffneMenueImRueckfall(page);

    await page
      .getByRole("navigation", { name: "Hauptnavigation" })
      .getByRole("link", { name: "Veranstaltungen", exact: true })
      .click();

    await expect(page).toHaveURL(/\/veranstaltung$/);
    await expect(menue(page)).toBeHidden();
  });

  test("AK5: Escape schließt und setzt den Fokus auf den Konto-Knopf", async ({ page }) => {
    await oeffneMenueImRueckfall(page);
    // Safari fokussiert getippte Knöpfe nicht – der Fokus muss ausdrücklich gesetzt werden.
    await kontoKnopf(page).evaluate((knopf) => (knopf as HTMLElement).blur());
    await expect(kontoKnopf(page)).not.toBeFocused();

    await page.keyboard.press("Escape");

    await expect(menue(page)).toBeHidden();
    await expect(kontoKnopf(page)).toBeFocused();
  });

  test("AK6: „Abmelden“ beendet die Sitzung", async ({ page }) => {
    await oeffneMenueImRueckfall(page);

    await abmelden(page).click();

    await expect(page).toHaveURL(/\/login/);
    await page.goto("/veranstaltung");
    await expect(page).toHaveURL(/\/login/);
  });

  test("AK6: Abmelden mit bereits abgelaufener Sitzung führt zur Login-Seite", async ({ page }) => {
    await oeffneMenueImRueckfall(page);
    await page.context().clearCookies();

    await abmelden(page).click();

    await expect(page).toHaveURL(/\/login/);
  });

  test("AK7: Tastatur überspringt das geschlossene Menü, der Knopf meldet den Zustand", async ({
    page,
  }) => {
    const knopf = kontoKnopf(page);
    await expect(knopf).toHaveAttribute("aria-expanded", "false");

    await knopf.focus();
    await page.keyboard.press("Tab");
    await expect(knopf).not.toBeFocused();
    await expect(menue(page).locator(":focus")).toHaveCount(0);

    await knopf.focus();
    await page.keyboard.press("Enter");
    await expect(knopf).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(abmelden(page)).toBeFocused();
  });
});

test.describe("Konto-Menü mit Popover-Unterstützung (#495)", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!email || !password, "SEED_ADMIN_* nicht gesetzt");
    await login(page);
  });

  test("AK8: auch ohne JavaScript bedienbar", async ({ page, browser }) => {
    await mitZweiterSeite(browser, page, { javaScriptEnabled: false }, async (nativeSeite) => {
      await nativeSeite.goto("/");
      await expect(menue(nativeSeite)).toBeHidden();

      await oeffneMenue(nativeSeite);

      await nativeSeite.keyboard.press("Escape");
      await expect(menue(nativeSeite)).toBeHidden();
    });
  });
});
