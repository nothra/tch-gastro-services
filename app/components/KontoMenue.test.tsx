import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { KontoMenue } from "./KontoMenue";

// jsdom kennt die Popover-API nicht: ohne Zutun läuft hier der Rückfall (ADR-068 D1). Den nativen Weg
// stellt `popover` am Prototyp nach; geprüft wird dort nur die Verdrahtung, das Verhalten belegt
// e2e/header-startseite.spec.ts. Das Ausblenden per CSS belegt e2e/konto-menue-ohne-popover.spec.ts.

const signOutAction = vi.fn(async () => {});

function renderMenue(label = "verwalter@tch.de") {
  return render(<KontoMenue label={label} signOutAction={signOutAction} />);
}

function menue() {
  return document.getElementById("konto-menue") as HTMLElement;
}

// Ein geschlossenes Popover ist auch für jsdom verborgen – Rollen-Abfragen im Menü brauchen
// deshalb `hidden: true`.
function abmeldenKnopf() {
  return within(menue()).getByRole("button", { name: "Abmelden", hidden: true });
}

describe("KontoMenue", () => {
  beforeEach(() => vi.clearAllMocks());

  it("should_nameTriggerKontoWithoutShowingEmail_when_rendered", () => {
    // AK1.2: der zugängliche Name hängt nicht an der (ggf. langen) E-Mail.
    renderMenue();

    const knopf = screen.getByRole("button", { name: "Konto" });

    expect(knopf).not.toHaveTextContent("verwalter@tch.de");
    expect(knopf).toHaveAttribute("type", "button");
  });

  it("should_keepTouchTargetOf44px_when_rendered", () => {
    renderMenue();

    expect(screen.getByRole("button", { name: "Konto" })).toHaveClass(
      "min-h-11",
      "min-w-11",
      "shrink-0",
    );
  });

  it("should_wireTriggerToPopover_when_rendered", () => {
    // AK1.3: Auslöser und Menü sind über popovertarget ↔ id/popover verbunden – Escape,
    // Light-Dismiss und Fokus-Rücksprung kommen damit von der Plattform.
    renderMenue();

    expect(screen.getByRole("button", { name: "Konto" })).toHaveAttribute(
      "popovertarget",
      "konto-menue",
    );
    expect(menue()).toHaveAttribute("popover", "auto");
  });

  it("should_showEmailAndSignOutInMenu_when_rendered", () => {
    renderMenue();

    expect(within(menue()).getByText("verwalter@tch.de")).toBeInTheDocument();
    expect(abmeldenKnopf()).toHaveAttribute("type", "submit");
  });

  it("should_callSignOutAction_when_abmeldenFormSubmitted", async () => {
    // AK1.4: „Abmelden" bleibt die bestehende Form-Action (signOutAction).
    renderMenue();
    const form = abmeldenKnopf().closest("form") as HTMLFormElement;

    await act(async () => {
      fireEvent.submit(form);
    });

    expect(signOutAction).toHaveBeenCalledTimes(1);
  });

  it("should_showFallbackLabel_when_labelIsAngemeldet", () => {
    // Fehlerszenario „leere E-Mail": AppHeader liefert dann „Angemeldet" als Label.
    renderMenue("Angemeldet");

    expect(within(menue()).getByText("Angemeldet")).toBeInTheDocument();
  });
});

function kontoKnopf() {
  return screen.getByRole("button", { name: "Konto" });
}

function erwarteOffen(offen: boolean) {
  expect(kontoKnopf()).toHaveAttribute("aria-expanded", String(offen));
  // Geschlossen fehlt das Attribut ganz: die CSS-Bedingung prüft nur, ob es da ist.
  expect(menue().hasAttribute("data-offen")).toBe(offen);
}

describe("KontoMenue ohne Popover-API (#495, ADR-068 D1)", () => {
  it("should_startClosed_when_rendered", () => {
    renderMenue();

    erwarteOffen(false);
  });

  it("should_toggleOncePerClick_when_triggerClickedRepeatedly", () => {
    // AK2/AK3: samt `pointerdown`, das vor jedem Klick kommt – zählte der Knopf als „außen",
    // schlösse es das Menü und der Klick öffnete es wieder.
    renderMenue();

    for (const offen of [true, false, true]) {
      fireEvent.pointerDown(kontoKnopf());
      fireEvent.click(kontoKnopf());
      erwarteOffen(offen);
    }
  });

  it("should_close_when_pointerDownOutside", () => {
    renderMenue();
    fireEvent.click(kontoKnopf());

    fireEvent.pointerDown(document.body);

    erwarteOffen(false);
  });

  it("should_stayOpen_when_pointerDownInsideMenu", () => {
    renderMenue();
    fireEvent.click(kontoKnopf());

    fireEvent.pointerDown(within(menue()).getByText("verwalter@tch.de"));

    erwarteOffen(true);
  });

  it("should_closeAndFocusTrigger_when_escapePressed", () => {
    renderMenue();
    fireEvent.click(kontoKnopf());
    expect(kontoKnopf()).not.toHaveFocus();

    fireEvent.keyDown(document.body, { key: "Escape" });

    erwarteOffen(false);
    expect(kontoKnopf()).toHaveFocus();
  });

  it("should_stayOpen_when_otherKeyPressed", () => {
    // AK7: Mit Tab muss „Abmelden" erreichbar bleiben – nur Escape schließt.
    renderMenue();
    fireEvent.click(kontoKnopf());

    fireEvent.keyDown(document.body, { key: "Tab" });

    erwarteOffen(true);
  });

  it("should_keepFocusElsewhere_when_escapePressedWhileClosed", () => {
    // Das geschlossene Menü lauscht nicht: Escape in der übrigen Seite zieht den Fokus nicht ab,
    // auch nicht, nachdem das Menü schon einmal offen war.
    render(
      <>
        <input aria-label="Suche" />
        <KontoMenue label="verwalter@tch.de" signOutAction={signOutAction} />
      </>,
    );
    fireEvent.click(kontoKnopf());
    fireEvent.click(kontoKnopf());
    const suche = screen.getByRole("textbox", { name: "Suche" });
    suche.focus();

    fireEvent.keyDown(suche, { key: "Escape" });

    expect(suche).toHaveFocus();
  });
});

describe("KontoMenue mit Popover-API (ADR-057 D1, spec-495 AK8)", () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "popover", { value: null, configurable: true });
  });
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "popover");
  });

  it("should_leaveStateToBrowser_when_triggerClicked", () => {
    renderMenue();

    fireEvent.click(kontoKnopf());

    expect(kontoKnopf()).not.toHaveAttribute("aria-expanded");
    expect(menue()).not.toHaveAttribute("data-offen");
  });
});

describe("KontoMenue im Server-HTML (ADR-068 D1)", () => {
  it("should_renderNativeVariant_when_renderedOnServer", () => {
    // Der Server kennt den Browser nicht: ein abweichendes HTML bräche die Hydration.
    const html = renderToString(<KontoMenue label="a@tch.de" signOutAction={signOutAction} />);

    expect(html).toContain('popover="auto"');
    // Mit `=`, weil beide Namen auch in Klassen vorkommen können (`not-data-offen:hidden`).
    expect(html).not.toContain("aria-expanded=");
    expect(html).not.toContain("data-offen=");
  });
});
