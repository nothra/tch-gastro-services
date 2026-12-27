import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

// Externe Grenze: Server Action aus derselben Feature-Schicht.
vi.mock("./actions", () => ({ createTeilnehmerAction: vi.fn() }));
vi.mock("@/app/components/ui/meldung", () => ({ meldeErfolg: vi.fn() }));

import { meldeErfolg } from "@/app/components/ui/meldung";
import { createTeilnehmerAction } from "./actions";
import { TeilnehmerAnlegen } from "./TeilnehmerAnlegen";

const createMock = vi.mocked(createTeilnehmerAction);
const meldeErfolgMock = vi.mocked(meldeErfolg);

const DUPLIKAT_WARNUNG =
  "Ein aktiver Teilnehmer „Anna“ existiert bereits. Zum Anlegen erneut bestätigen.";

function renderUndOeffnen() {
  render(<TeilnehmerAnlegen ausloeser="+ Neu" />);
  fireEvent.click(screen.getByRole("button", { name: "+ Neu" }));
  return screen.getByRole("dialog", { name: "Teilnehmer anlegen" });
}

async function klicke(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

function tippeName(name: string) {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: name } });
}

function confirmDuplicate() {
  return document.querySelector<HTMLInputElement>('input[name="confirmDuplicate"]')!;
}

beforeEach(() => {
  vi.resetAllMocks();
  createMock.mockResolvedValue({ ok: true });
});

describe("TeilnehmerAnlegen (spec-373 AK8.1, AK1)", () => {
  it("should_showOnlyTrigger_when_rendered", () => {
    render(<TeilnehmerAnlegen ausloeser="+ Neu" />);

    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
  });

  it("should_showFieldsOfFormerForm_when_opened", () => {
    // AK1.2: gleiche Felder wie bisher.
    renderUndOeffnen();

    expect(screen.getByLabelText("Name")).toBeRequired();
    // spec-404: dieselbe Grenze wie `teilnehmerSchema`, jetzt auch in der Verwaltung am Feld.
    expect(screen.getByLabelText("Name")).toHaveAttribute("maxLength", "200");
    expect(screen.getByLabelText("Typ")).toHaveValue("person");
    expect(screen.getByLabelText("Mitglied")).not.toBeChecked();
    expect(confirmDuplicate()).toHaveValue("");
  });

  it("should_sendFieldsAndClose_when_anlegenSucceeds", async () => {
    // AK1.3
    renderUndOeffnen();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anna" } });

    await klicke("Anlegen");

    const formData = createMock.mock.calls[0][1];
    expect(formData.get("name")).toBe("Anna");
    expect(formData.get("confirmDuplicate")).toBe("");
    expect(document.querySelector("dialog")).not.toHaveAttribute("open");
  });

  it("should_reportAngelegt_when_anlegenSucceeds", async () => {
    // spec-372 AK12.
    renderUndOeffnen();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anna" } });

    await klicke("Anlegen");

    expect(meldeErfolgMock).toHaveBeenCalledWith("Teilnehmer angelegt");
  });

  it("should_notReport_when_duplicateWarningAsksForConfirmation", async () => {
    // Die Duplikat-Warnung ist kein Erfolg – sie bleibt im Dialog.
    createMock.mockResolvedValueOnce({ duplikatName: "Anna" });
    renderUndOeffnen();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anna" } });

    await klicke("Anlegen");

    expect(meldeErfolgMock).not.toHaveBeenCalled();
  });

  it("should_keepInputAndShowError_when_actionRejects", async () => {
    // AK1.4
    createMock.mockResolvedValue({ error: "Anzeigename ist zu lang." });
    renderUndOeffnen();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anna" } });

    await klicke("Anlegen");

    expect(screen.getByRole("alert")).toHaveTextContent("Anzeigename ist zu lang.");
    expect(screen.getByLabelText("Name")).toHaveValue("Anna");
  });

  it("should_offerTrotzdemAnlegenWithConfirm_when_duplicateWarning", async () => {
    // ADR-022: die überstimmbare Duplikat-Warnung bleibt im Dialog, der Zweitversuch bestätigt.
    createMock.mockResolvedValueOnce({ duplikatName: "Anna" });
    renderUndOeffnen();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anna" } });

    await klicke("Anlegen");

    expect(screen.getByRole("status")).toHaveTextContent(DUPLIKAT_WARNUNG);
    expect(screen.getByLabelText("Name")).toHaveValue("Anna");
    expect(confirmDuplicate()).toHaveValue("Anna");

    await klicke("Trotzdem anlegen");

    expect(createMock.mock.calls[1][1].get("confirmDuplicate")).toBe("Anna");
    expect(document.querySelector("dialog")).not.toHaveAttribute("open");
  });

  it("should_resetWarningAndKeepOtherInput_when_nameDiffersFromWarned", async () => {
    // spec-416 AK4: ohne Absenden, die übrigen Eingaben bleiben stehen.
    createMock.mockResolvedValueOnce({ duplikatName: "Anna" });
    renderUndOeffnen();
    tippeName("Anna");
    fireEvent.change(screen.getByLabelText("Typ"), { target: { value: "familie" } });
    fireEvent.click(screen.getByLabelText("Mitglied"));
    await klicke("Anlegen");

    tippeName("Annabell");

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anlegen" })).toBeEnabled();
    expect(confirmDuplicate()).toHaveValue("");
    expect(screen.getByLabelText("Typ")).toHaveValue("familie");
    expect(screen.getByLabelText("Mitglied")).toBeChecked();
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it.each(["Anna", "  Anna "])("should_warnAgain_when_nameReturnsToWarned: '%s'", async (name) => {
    // spec-416 AK5; Leerzeichen am Rand zählen nicht (AK2).
    createMock.mockResolvedValueOnce({ duplikatName: "Anna" });
    renderUndOeffnen();
    tippeName("Anna");
    await klicke("Anlegen");
    tippeName("Annabell");

    tippeName(name);

    expect(screen.getByRole("status")).toHaveTextContent(DUPLIKAT_WARNUNG);
    expect(screen.getByRole("button", { name: "Trotzdem anlegen" })).toBeEnabled();
    expect(confirmDuplicate()).toHaveValue("Anna");
  });

  it("should_warnForNewName_when_changedNameIsDuplicateToo", async () => {
    // spec-416 AK1/AK6
    createMock.mockResolvedValueOnce({ duplikatName: "Anna" });
    createMock.mockResolvedValueOnce({ duplikatName: "Schmidt" });
    renderUndOeffnen();
    tippeName("Anna");
    await klicke("Anlegen");
    tippeName("Schmidt");

    await klicke("Anlegen");

    expect(createMock.mock.calls[1][1].get("confirmDuplicate")).toBe("");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Ein aktiver Teilnehmer „Schmidt“ existiert bereits. Zum Anlegen erneut bestätigen.",
    );
    expect(confirmDuplicate()).toHaveValue("Schmidt");
  });

  it("should_confirmWithChangedTypAndMitglied_when_onlyThoseChangedAfterWarning", async () => {
    // spec-416 AK2: Typ und Mitglied heben die Bestätigung nicht auf.
    createMock.mockResolvedValueOnce({ duplikatName: "Anna" });
    renderUndOeffnen();
    tippeName("Anna");
    await klicke("Anlegen");
    fireEvent.change(screen.getByLabelText("Typ"), { target: { value: "familie" } });
    fireEvent.click(screen.getByLabelText("Mitglied"));

    await klicke("Trotzdem anlegen");

    const formData = createMock.mock.calls[1][1];
    expect(formData.get("confirmDuplicate")).toBe("Anna");
    expect(formData.get("typ")).toBe("familie");
    expect(formData.get("mitglied")).toBe("on");
  });

  it("should_createAndCloseWithoutConfirmation_when_nameChangedToUnusedAfterWarning", async () => {
    // spec-416 AK3
    createMock.mockResolvedValueOnce({ duplikatName: "Anna" });
    renderUndOeffnen();
    tippeName("Anna");
    await klicke("Anlegen");
    tippeName("Berta");

    await klicke("Anlegen");

    expect(createMock.mock.calls[1][1].get("name")).toBe("Berta");
    expect(createMock.mock.calls[1][1].get("confirmDuplicate")).toBe("");
    expect(document.querySelector("dialog")).not.toHaveAttribute("open");
    expect(meldeErfolgMock).toHaveBeenCalledWith("Teilnehmer angelegt");
  });

  it("should_showValidationErrorInsteadOfWarning_when_nameEmptiedAfterWarning", async () => {
    // spec-416 FS2
    createMock.mockResolvedValueOnce({ duplikatName: "Anna" });
    createMock.mockResolvedValueOnce({ error: "Anzeigename ist erforderlich." });
    renderUndOeffnen();
    tippeName("Anna");
    await klicke("Anlegen");
    tippeName("   ");

    await klicke("Anlegen");

    expect(screen.getByRole("alert")).toHaveTextContent("Anzeigename ist erforderlich.");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anlegen" })).toBeEnabled();
    expect(meldeErfolgMock).not.toHaveBeenCalled();
  });
});
