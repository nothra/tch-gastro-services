import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { VeranstaltungFormState } from "./actions";

vi.mock("@/app/components/ui/meldung", () => ({ meldeErfolg: vi.fn() }));

import { KassiereZeileForm } from "./KassiereZeileForm";

// Zusammenspiel von Eingabe, neuen Serverdaten und Antwort der Action (spec-502, ADR-069 D4) mit dem
// echten `useActionState` – KassiereZeileForm.test.tsx ersetzt ihn. Die Action ist ein kleiner
// Server: Er speichert nur, wenn der mitgeschickte bekannte Betrag noch stimmt. Neue Serverdaten
// kommen erst mit `neueServerdaten`, damit auch das veraltete Gerät prüfbar ist.

const VERZEHR_CENTS = 550;

let gespeichert: number | null;
let gesendet: { erhalten: string; bekannt: string }[];
let rerender: (ui: React.ReactElement) => void;

async function kassiereAmServer(
  _prev: VeranstaltungFormState | undefined,
  formData: FormData,
): Promise<VeranstaltungFormState> {
  const erhalten = String(formData.get("erhalten"));
  const bekannt = String(formData.get("bekannt"));
  gesendet.push({ erhalten, bekannt });
  if (bekannt !== String(gespeichert ?? "")) {
    return { error: `Konflikt ${gespeichert}`, konflikt: { aktuellCents: gespeichert } };
  }
  gespeichert = erhalten === "" ? null : Number(erhalten.replace(",", ".")) * 100;
  return { ok: true, erhaltenCents: gespeichert };
}

const formular = () => (
  <KassiereZeileForm
    action={kassiereAmServer}
    zeileId="z-1"
    erhaltenCents={gespeichert}
    verzehrGesamtCents={VERZEHR_CENTS}
  />
);

function oeffneSeite(erhaltenCents: number | null) {
  gespeichert = erhaltenCents;
  ({ rerender } = render(formular()));
}

const neueServerdaten = () => rerender(formular());
const feld = () => screen.getByLabelText(/Erhalten/i);
const tippe = (wert: string) => fireEvent.change(feld(), { target: { value: wert } });

async function kassiere() {
  const bisher = gesendet.length;
  fireEvent.click(screen.getByRole("button", { name: "Kassieren" }));
  await waitFor(() => expect(gesendet).toHaveLength(bisher + 1));
  await waitFor(() => expect(screen.getByRole("button", { name: "Kassieren" })).toBeEnabled());
}

beforeEach(() => {
  gesendet = [];
});

describe("KassiereZeileForm bei Änderung auf einem anderen Gerät (spec-502)", () => {
  it("should_followServer_when_keineLaufendeEingabe", () => {
    // AK1
    oeffneSeite(null);

    gespeichert = 700;
    neueServerdaten();
    expect(feld()).toHaveValue("7,00");
    expect(screen.getByTestId("spende-live")).toHaveTextContent("1,50 €");

    gespeichert = null;
    neueServerdaten();
    expect(feld()).toHaveValue("");
    expect(screen.getByTestId("spende-live")).toHaveTextContent("0,00 €");
  });

  it("should_keepEingabeAndReportKonflikt_when_serverdatenChangedWhileTyping", async () => {
    // AK2 + AK4 (zweiter Satz)
    oeffneSeite(null);
    tippe("8,00");

    gespeichert = 500;
    neueServerdaten();
    expect(feld()).toHaveValue("8,00");

    await kassiere();
    expect(gespeichert).toBe(500);
    expect(screen.getByRole("alert")).toHaveTextContent("Konflikt 500");
  });

  it("should_showAktuellenBetrag_when_konfliktOnUntouchedField", async () => {
    // AK3 + AK6
    oeffneSeite(null);
    gespeichert = 500;

    await kassiere();

    expect(gespeichert).toBe(500);
    expect(screen.getByRole("alert")).toHaveTextContent("Konflikt 500");
    expect(feld()).toHaveValue("5,00");
  });

  it("should_saveEingabe_when_kassiertAgainAfterKonflikt", async () => {
    // AK4, AK6, AK7
    oeffneSeite(null);
    tippe("8,00");
    gespeichert = 500;

    await kassiere();
    expect(gespeichert).toBe(500);
    expect(feld()).toHaveValue("8,00");
    neueServerdaten();

    await kassiere();
    expect(gespeichert).toBe(800);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("should_stopAgain_when_changedAgainAfterKonflikt", async () => {
    // AK7, zweiter Satz
    oeffneSeite(null);
    tippe("8,00");
    gespeichert = 500;
    await kassiere();

    gespeichert = 600;
    await kassiere();

    expect(gespeichert).toBe(600);
    expect(screen.getByRole("alert")).toHaveTextContent("Konflikt 600");
  });

  it("should_reportKonflikt_when_otherDeviceSavedSameAmount", async () => {
    // AK5
    oeffneSeite(null);
    tippe("5,00");
    gespeichert = 500;
    neueServerdaten();

    await kassiere();

    expect(screen.getByRole("alert")).toHaveTextContent("Konflikt 500");
  });

  it.each([
    ["mit neuen Serverdaten", true],
    ["ohne neue Serverdaten", false],
  ])("should_saveEachTime_when_noKonflikt (%s)", async (_name, aktualisiert) => {
    // AK8: kassieren, korrigieren, leeren.
    oeffneSeite(null);

    for (const [eingabe, erwartet] of [
      ["5", 500],
      ["8", 800],
      ["", null],
    ] as const) {
      tippe(eingabe);
      await kassiere();
      expect(gespeichert).toBe(erwartet);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      if (aktualisiert) neueServerdaten();
    }
    expect(gesendet.map(({ bekannt }) => bekannt)).toEqual(["", "500", "800"]);
  });

  it("should_sendNullBetragAsZero_when_zeroWasKassiert", async () => {
    // AK8, Grenzwert: „0 kassiert" ist ein bekannter Betrag, nicht „nicht kassiert".
    oeffneSeite(0);
    tippe("5");

    await kassiere();

    expect(gesendet).toEqual([{ erhalten: "5", bekannt: "0" }]);
    expect(gespeichert).toBe(500);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("should_emptyField_when_konfliktBecauseBetragRemoved", async () => {
    // AK6 mit entferntem Betrag, ohne neue Serverdaten.
    oeffneSeite(500);
    gespeichert = null;

    await kassiere();

    expect(gespeichert).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("Konflikt null");
    expect(feld()).toHaveValue("");
    expect(screen.getByTestId("spende-live")).toHaveTextContent("0,00 €");
  });

  it("should_removeBetragOnlyAfterSecondClick_when_emptiedFieldMeetsKonflikt", async () => {
    // AK4, AK7, AK8: auch das gewollte Löschen darf eine fremde Zahlung erst bewusst entfernen.
    oeffneSeite(300);
    tippe("");
    gespeichert = 500;

    await kassiere();
    expect(gespeichert).toBe(500);
    expect(feld()).toHaveValue("");

    await kassiere();
    expect(gespeichert).toBeNull();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
