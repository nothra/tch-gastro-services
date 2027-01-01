import { describe, expect, it } from "vitest";
import {
  erhaltenFeldReducer,
  gelesenerBetragCents,
  neuesErhaltenFeld,
  type ErhaltenFeld,
} from "./erhaltenFeld";

const feld = (eingabe: string, bekanntCents: number | null, serverCents = bekanntCents) =>
  ({ eingabe, bekanntCents, serverCents }) satisfies ErhaltenFeld;

describe("neuesErhaltenFeld", () => {
  it.each<[number | null, string]>([
    [null, ""],
    [0, "0,00"],
    [1250, "12,50"],
  ])("should_startWithServerwert_when_%o", (cents, eingabe) => {
    expect(neuesErhaltenFeld(cents)).toEqual(feld(eingabe, cents));
  });
});

describe("gelesenerBetragCents", () => {
  it.each<[string, number | null | undefined]>([
    ["", null],
    ["  ", null],
    ["5", 500],
    [" 5,00 ", 500],
    ["5.5", 550],
    ["abc", undefined],
    ["-5", undefined],
    ["5,", undefined],
  ])("should_read_when_%o", (eingabe, erwartet) => {
    expect(gelesenerBetragCents(eingabe)).toBe(erwartet);
  });
});

// Die Tabelle aus ADR-069 D4.
describe("erhaltenFeldReducer", () => {
  it("should_changeOnlyEingabe_when_getippt", () => {
    expect(erhaltenFeldReducer(feld("5,00", 500), { typ: "getippt", eingabe: "8" })).toEqual(
      feld("8", 500),
    );
  });

  describe("Serverwert geändert", () => {
    it.each<[string, ErhaltenFeld, number | null, ErhaltenFeld]>([
      ["leeres Feld → Betrag", feld("", null), 500, feld("5,00", 500)],
      ["Betrag → entfernt", feld("5,00", 500), null, feld("", null)],
      ["andere Schreibweise ist keine Eingabe", feld("5", 500), 800, feld("8,00", 800)],
    ])("should_adoptServerwert_when_keineLaufendeEingabe (%s)", (_name, vorher, cents, danach) => {
      // spec-502 AK1
      expect(erhaltenFeldReducer(vorher, { typ: "serverwert", cents })).toEqual(danach);
    });

    it.each([
      ["Betrag", feld("8,00", null)],
      ["unlesbar", feld("abc", null)],
      ["geleert", feld("", 300)],
      ["0 statt nicht kassiert", feld("0", null)],
    ])("should_keepEingabeAndBekannt_when_laufendeEingabe (%s)", (_name, vorher) => {
      // spec-502 AK2/AK4: bekannt bleibt alt, damit das Kassieren den Konflikt meldet.
      expect(erhaltenFeldReducer(vorher, { typ: "serverwert", cents: 500 })).toEqual({
        ...vorher,
        serverCents: 500,
      });
    });
  });

  describe("Konflikt", () => {
    it.each<[number | null, string]>([
      [500, "5,00"],
      [null, ""],
    ])("should_showAktuellenBetrag_when_unberuehrt (%o)", (aktuellCents, eingabe) => {
      // spec-502 AK6
      expect(erhaltenFeldReducer(feld("3,00", 300), { typ: "konflikt", aktuellCents })).toEqual(
        feld(eingabe, aktuellCents, 300),
      );
    });

    it("should_keepEingabeAndLearnBetrag_when_laufendeEingabe", () => {
      // spec-502 AK6/AK7
      expect(
        erhaltenFeldReducer(feld("8,00", null), { typ: "konflikt", aktuellCents: 500 }),
      ).toEqual(feld("8,00", 500, null));
    });
  });

  it("should_learnGespeichertenBetrag_when_gespeichert", () => {
    // Während des Speicherns weitergetippt: die Eingabe bleibt und gilt danach als laufend.
    expect(erhaltenFeldReducer(feld("9", null), { typ: "gespeichert", cents: 800 })).toEqual(
      feld("9", 800, null),
    );
  });

  it("should_acceptServerwert_when_arrivingAfterKonflikt", () => {
    // Der Hinweis kommt vor den neuen Serverdaten an; beide nennen denselben Betrag.
    const nachKonflikt = erhaltenFeldReducer(feld("8,00", null), {
      typ: "konflikt",
      aktuellCents: 500,
    });
    expect(erhaltenFeldReducer(nachKonflikt, { typ: "serverwert", cents: 500 })).toEqual(
      feld("8,00", 500),
    );
  });

  it("should_keepEingabe_when_konfliktArrivesAfterServerwert", () => {
    // Umgekehrte Reihenfolge: erst die neuen Serverdaten, dann die Antwort (spec-502 AK4/AK6).
    const nachServerwert = erhaltenFeldReducer(feld("8,00", null), {
      typ: "serverwert",
      cents: 500,
    });
    expect(erhaltenFeldReducer(nachServerwert, { typ: "konflikt", aktuellCents: 500 })).toEqual(
      feld("8,00", 500),
    );
  });

  it("should_matchServer_when_gespeichertArrivesAfterServerwert", () => {
    // Beim Speichern dieselbe Reihenfolge: das Feld gilt danach nicht mehr als laufend (AK1, AK8).
    const nachServerwert = erhaltenFeldReducer(feld("8", null), { typ: "serverwert", cents: 800 });
    const gespeichert = erhaltenFeldReducer(nachServerwert, { typ: "gespeichert", cents: 800 });

    expect(gespeichert).toEqual(feld("8", 800));
    expect(erhaltenFeldReducer(gespeichert, { typ: "serverwert", cents: 900 })).toEqual(
      feld("9,00", 900),
    );
  });
});
