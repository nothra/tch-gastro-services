import { describe, it, expect } from "vitest";
import {
  entfernenSperreMeldung,
  entfernenSperren,
  hatVerzehr,
  istGesperrt,
  loeschSperreMeldung,
  loeschSperren,
  loeschSperrenBeschreibung,
} from "./loeschSperren";

const leer = { zeilen: [], positionen: [], auslagen: [] };
const nichtKassiert = { erhaltenCents: null };

describe("hatVerzehr – geteilt von Katalogwechsel und Löschen (#346 AK4, #352 FS1)", () => {
  it("should_returnFalse_when_noPositionen", () => {
    expect(hatVerzehr([])).toBe(false);
  });

  it("should_returnTrue_when_anyMengeAboveZero", () => {
    expect(hatVerzehr([{ menge: 0 }, { menge: 1 }])).toBe(true);
  });

  it("should_returnFalse_when_allMengenZero", () => {
    // Hoch- und wieder runtergezählt: die Zeile bleibt, Verzehr ist es nicht.
    expect(hatVerzehr([{ menge: 0 }, { menge: 0 }])).toBe(false);
  });
});

describe("loeschSperren (spec-372 AK9/AK10, ADR-058 D3)", () => {
  it("should_returnEmpty_when_nothingRecorded", () => {
    expect(loeschSperren(leer)).toEqual([]);
  });

  it("should_returnVerzehr_when_positionHasMengeAboveZero", () => {
    expect(loeschSperren({ ...leer, positionen: [{ menge: 2 }] })).toEqual(["verzehr"]);
  });

  it("should_ignorePosition_when_mengeIsZero", () => {
    expect(loeschSperren({ ...leer, positionen: [{ menge: 0 }] })).toEqual([]);
  });

  it("should_returnKassiert_when_zeileHasErhalten", () => {
    // Auch 0 € erhalten ist kassiert – nur `null` heißt „noch nicht kassiert".
    const zeilen = [nichtKassiert, { erhaltenCents: 0 }];
    expect(loeschSperren({ ...leer, zeilen })).toEqual(["kassiert"]);
  });

  it("should_ignoreZeilen_when_noneKassiert", () => {
    expect(loeschSperren({ ...leer, zeilen: [nichtKassiert] })).toEqual([]);
  });

  it("should_returnAuslage_when_anyAuslageExists", () => {
    expect(loeschSperren({ ...leer, auslagen: [{}] })).toEqual(["auslage"]);
  });

  it("should_returnAllInOrderVerzehrKassiertAuslage_when_allApply", () => {
    // Q5: alle zutreffenden Gründe, Reihenfolge fest – unabhängig von der Eingabe-Reihenfolge.
    const sperren = loeschSperren({
      auslagen: [{}],
      zeilen: [{ erhaltenCents: 1500 }],
      positionen: [{ menge: 1 }],
    });
    expect(sperren).toEqual(["verzehr", "kassiert", "auslage"]);
  });
});

describe("istGesperrt", () => {
  it("should_returnFalse_when_noSperre", () => {
    expect(istGesperrt([])).toBe(false);
  });

  it("should_returnTrue_when_oneSperre", () => {
    expect(istGesperrt(["auslage"])).toBe(true);
  });
});

describe("loeschSperreMeldung – Ablehnung der Action (AK11)", () => {
  it.each([
    ["verzehr", "Löschen nicht möglich: für diese Veranstaltung ist bereits Verzehr erfasst."],
    ["kassiert", "Löschen nicht möglich: für diese Veranstaltung ist bereits Geld kassiert."],
    [
      "auslage",
      "Löschen nicht möglich: für diese Veranstaltung ist bereits eine Auslage erstattet oder erfasst.",
    ],
  ] as const)("should_nameReason_when_sperre_%s", (sperre, meldung) => {
    expect(loeschSperreMeldung(sperre)).toBe(meldung);
  });
});

describe("loeschSperrenBeschreibung – Text im Dialog (AK9)", () => {
  it("should_nameSingleReason_when_oneSperre", () => {
    expect(loeschSperrenBeschreibung("Montagsrunde", ["kassiert"])).toBe(
      "Für „Montagsrunde“ ist bereits Geld kassiert.",
    );
  });

  it("should_joinTwoReasonsWithUnd_when_twoSperren", () => {
    expect(loeschSperrenBeschreibung("Montagsrunde", ["verzehr", "auslage"])).toBe(
      "Für „Montagsrunde“ ist bereits Verzehr erfasst und bereits eine Auslage erstattet oder erfasst.",
    );
  });

  it("should_listAllReasonsInGivenOrder_when_threeSperren", () => {
    expect(loeschSperrenBeschreibung("M", ["verzehr", "kassiert", "auslage"])).toBe(
      "Für „M“ ist bereits Verzehr erfasst, bereits Geld kassiert und bereits eine Auslage erstattet oder erfasst.",
    );
  });

  it("should_rejectEmptyList_at_typeLevel_only", () => {
    // Reiner Typ-Test: Ohne Sperre gibt es keinen Grund zu nennen – der Typ lässt die leere Liste
    // nicht zu (`pnpm typecheck` schlägt fehl, sobald die Direktive unnötig wird).
    // @ts-expect-error -- leere Liste ist kein `LoeschSperren`
    const aufruf = () => loeschSperrenBeschreibung("M", []);
    expect(aufruf).toBeTypeOf("function");
  });
});

describe("entfernenSperren – eine Teilnehmerzeile (spec-423 E2/AK1–AK5/AK9)", () => {
  const zeile = { id: "z1", teilnehmerId: "t1", erhaltenCents: null };
  const ohneDaten = { zeile, positionen: [], auslagen: [] };

  it("should_returnEmpty_when_zeileHasNoFachdaten", () => {
    // AK6: ohne Fachdaten bleibt das Entfernen wie bisher möglich.
    expect(entfernenSperren(ohneDaten)).toEqual([]);
  });

  it("should_returnVerzehr_when_ownPositionHasMengeAboveZero", () => {
    // AK1.
    const positionen = [{ zeileId: "z1", menge: 1 }];
    expect(entfernenSperren({ ...ohneDaten, positionen })).toEqual(["verzehr"]);
  });

  it("should_ignorePosition_when_mengeIsZero", () => {
    // AK5: auf 0 zurückgezählt ist kein Verzehr (spec-352 FS1).
    const positionen = [{ zeileId: "z1", menge: 0 }];
    expect(entfernenSperren({ ...ohneDaten, positionen })).toEqual([]);
  });

  it("should_ignoreVerzehr_when_positionBelongsToOtherZeile", () => {
    // Die Positionsliste ist die der ganzen Veranstaltung – fremde Zeilen sperren diese nicht.
    const positionen = [{ zeileId: "z2", menge: 3 }];
    expect(entfernenSperren({ ...ohneDaten, positionen })).toEqual([]);
  });

  it("should_returnKassiert_when_erhaltenIsZero", () => {
    // AK2: auch 0 € ist kassiert – nur `null` heißt „noch nicht kassiert".
    const kassiert = { ...zeile, erhaltenCents: 0 };
    expect(entfernenSperren({ ...ohneDaten, zeile: kassiert })).toEqual(["kassiert"]);
  });

  it("should_returnAuslage_when_auslageOfSameTeilnehmerExists", () => {
    // AK3.
    const auslagen = [{ teilnehmerId: "t1" }];
    expect(entfernenSperren({ ...ohneDaten, auslagen })).toEqual(["auslage"]);
  });

  it("should_ignoreAuslage_when_itBelongsToOtherTeilnehmer", () => {
    const auslagen = [{ teilnehmerId: "t2" }];
    expect(entfernenSperren({ ...ohneDaten, auslagen })).toEqual([]);
  });

  it("should_returnAllInOrderVerzehrKassiertAuslage_when_allApply", () => {
    // AK4.
    const sperren = entfernenSperren({
      zeile: { ...zeile, erhaltenCents: 1500 },
      positionen: [{ zeileId: "z1", menge: 2 }],
      auslagen: [{ teilnehmerId: "t1" }],
    });
    expect(sperren).toEqual(["verzehr", "kassiert", "auslage"]);
  });
});

describe("entfernenSperreMeldung – Ablehnung der Action (spec-423 AK7/AK8/AK10)", () => {
  it("should_nameTeilnehmerAndReason_when_oneSperre", () => {
    expect(entfernenSperreMeldung("Anna Beispiel", ["verzehr"])).toBe(
      "Entfernen nicht möglich: für „Anna Beispiel“ ist bereits Verzehr erfasst.",
    );
  });

  it("should_nameAllReasonsInOrder_when_severalSperren", () => {
    expect(entfernenSperreMeldung("Anna", ["kassiert", "auslage"])).toBe(
      "Entfernen nicht möglich: für „Anna“ ist bereits Geld kassiert und bereits eine Auslage erstattet oder erfasst.",
    );
  });
});
