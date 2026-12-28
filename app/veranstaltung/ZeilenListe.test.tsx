import { describe, it, expect, vi, beforeEach } from "vitest";
import { useEffect, useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";

vi.mock("./actions", () => ({ removeZeileAction: vi.fn() }));
vi.mock("@/app/components/ui/meldung", () => ({ meldeErfolg: vi.fn() }));

import type { VeranstaltungZeile } from "@/db/schema";
import { removeZeileAction } from "./actions";
import { TEILNEHMER_UEBERSCHRIFT_ID } from "./teilnehmerFokus";
import { ZeilenListe } from "./ZeilenListe";

// Fokus nach dem Entfernen (spec-419). Die Seite wird nachgestellt: die Action nimmt die Zeile in
// ihrer Transition aus der Liste – wie das Aktualisieren nach `revalidatePath`.
const removeZeileActionMock = vi.mocked(removeZeileAction);

const NAMEN = ["Anna", "Bert", "Cleo"];

function zeile(name: string): VeranstaltungZeile {
  return { id: `z-${name}`, anzeigename: name } as VeranstaltungZeile;
}

// Stellt `Seite` beim Einhängen bereit: nimmt Zeilen von außen aus der Liste, so wie es das
// Neurendern vom Server täte.
let entferne: (namen: string[]) => void;

function Seite({ start }: { start: string[] }) {
  const [namen, setNamen] = useState(start);
  useEffect(() => {
    entferne = (weg) => setNamen((bisher) => bisher.filter((name) => !weg.includes(name)));
  }, []);
  return (
    <>
      <h2 id={TEILNEHMER_UEBERSCHRIFT_ID} tabIndex={-1}>
        Teilnehmer ({namen.length})
      </h2>
      <ZeilenListe veranstaltungId="v-1" zeilen={namen.map(zeile)} editable />
      <button type="button">Woanders</button>
    </>
  );
}

function menueKnopf(name: string) {
  return screen.getByRole("button", { name: `Aktionen für ${name}` });
}

function ueberschrift() {
  return screen.getByRole("heading", { name: /^Teilnehmer \(/ });
}

function oeffneBestaetigung(name: string) {
  menueKnopf(name).focus();
  fireEvent.click(menueKnopf(name));
  fireEvent.click(screen.getByRole("menuitem", { name: "Entfernen" }));
}

async function bestaetige() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Entfernen" }));
  });
}

function actionEntfernt(...namen: string[]) {
  removeZeileActionMock.mockImplementation(async () => {
    entferne(namen);
    return { ok: true };
  });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("ZeilenListe – Fokus nach dem Entfernen (spec-419)", () => {
  it("should_focusNextRowMenu_when_rowWithSuccessorRemoved", async () => {
    render(<Seite start={NAMEN} />);
    actionEntfernt("Bert");

    oeffneBestaetigung("Bert");
    await bestaetige();

    expect(menueKnopf("Cleo")).toHaveFocus();
  });

  it("should_focusPreviousRowMenu_when_lastRowRemoved", async () => {
    render(<Seite start={NAMEN} />);
    actionEntfernt("Cleo");

    oeffneBestaetigung("Cleo");
    await bestaetige();

    expect(menueKnopf("Bert")).toHaveFocus();
  });

  it("should_focusHeading_when_onlyRowRemoved", async () => {
    render(<Seite start={["Anna"]} />);
    actionEntfernt("Anna");

    oeffneBestaetigung("Anna");
    await bestaetige();

    expect(ueberschrift()).toHaveTextContent("Teilnehmer (0)");
    expect(ueberschrift()).toHaveFocus();
  });

  it("should_focusHeading_when_neighbourRemovedInParallel", async () => {
    render(<Seite start={NAMEN} />);
    actionEntfernt("Bert", "Cleo");

    oeffneBestaetigung("Bert");
    await bestaetige();

    expect(ueberschrift()).toHaveFocus();
  });

  // Die zweite Reihenfolge: erst schließt der Dialog, das Aktualisieren kommt danach an.
  it("should_focusNextRowMenu_when_rowDisappearsAfterDialogClosed", async () => {
    render(<Seite start={NAMEN} />);
    removeZeileActionMock.mockResolvedValue({ ok: true });

    oeffneBestaetigung("Bert");
    await bestaetige();
    expect(menueKnopf("Bert")).toHaveFocus();
    act(() => entferne(["Bert"]));

    expect(menueKnopf("Cleo")).toHaveFocus();
  });

  it("should_keepFocus_when_userMovedElsewhereBeforeRowDisappears", async () => {
    render(<Seite start={NAMEN} />);
    removeZeileActionMock.mockResolvedValue({ ok: true });
    const woanders = screen.getByRole("button", { name: "Woanders" });

    oeffneBestaetigung("Bert");
    await bestaetige();
    woanders.focus();
    act(() => entferne(["Bert"]));

    expect(woanders).toHaveFocus();
  });

  // jsdom kennt die Escape-Taste am `<dialog>` nicht; der Browser meldet sie als `cancel`.
  it("should_returnFocusToOwnMenu_when_escaped", () => {
    render(<Seite start={NAMEN} />);

    oeffneBestaetigung("Bert");
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(menueKnopf("Bert")).toHaveFocus();
  });

  it("should_returnFocusToOwnMenu_when_cancelled", () => {
    render(<Seite start={NAMEN} />);

    oeffneBestaetigung("Bert");
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

    expect(menueKnopf("Bert")).toHaveFocus();
  });

  it("should_keepDialogWithError_when_actionRejects", async () => {
    render(<Seite start={NAMEN} />);
    removeZeileActionMock.mockResolvedValue({ error: "Nicht möglich" });

    oeffneBestaetigung("Bert");
    await bestaetige();

    expect(screen.getByRole("dialog")).toHaveTextContent("Nicht möglich");
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(menueKnopf("Bert")).toHaveFocus();
  });
});
