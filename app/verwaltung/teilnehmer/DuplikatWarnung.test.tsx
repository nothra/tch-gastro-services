import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { anlegenLabel, DuplikatWarnung } from "./DuplikatWarnung";

function versteckterWert(container: HTMLElement) {
  return container.querySelector<HTMLInputElement>("input[name='confirmDuplicate']")!.value;
}

describe("DuplikatWarnung (spec-405 AK4.2, ADR-060 D2)", () => {
  it("should_showWarnungWithNameAsNotice_when_nameWarned", () => {
    render(<DuplikatWarnung gewarnterName="Schmidt" />);

    const warnung = screen.getByRole("status");
    // spec-416 AK6
    expect(warnung).toHaveTextContent(
      "Ein aktiver Teilnehmer „Schmidt“ existiert bereits. Zum Anlegen erneut bestätigen.",
    );
    // Notice-Art `warnung`: Token-Farbe plus sichtbares Zeichen, nicht nur Farbe.
    expect(warnung).toHaveClass("bg-warning-subtle", "text-warning");
    expect(warnung.querySelector("[aria-hidden='true']")).toHaveTextContent("⚠");
  });

  it("should_sendWarnedName_when_nameWarned", () => {
    // ADR-022, Nachtrag #416: der Zweitversuch bestätigt genau den gewarnten Namen.
    const { container } = render(<DuplikatWarnung gewarnterName="Schmidt" />);

    expect(versteckterWert(container)).toBe("Schmidt");
  });

  it("should_showNoWarnungAndSendEmpty_when_noNameWarned", () => {
    const { container } = render(<DuplikatWarnung gewarnterName={undefined} />);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(versteckterWert(container)).toBe("");
  });

  it.each([
    ["Schmidt", "Trotzdem anlegen"],
    [undefined, "Anlegen"],
  ])("should_labelSubmit_when_gewarnterName: %s", (gewarnterName, erwartet) => {
    expect(anlegenLabel(gewarnterName)).toBe(erwartet);
  });
});
