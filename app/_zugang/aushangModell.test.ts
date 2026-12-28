import { describe, expect, it } from "vitest";
import { aushangModell } from "./aushangModell";

const URL = "https://gastro.example.org/theke/tok-1";

describe("aushangModell (spec-181 AK7/AK10)", () => {
  it("should_useBezeichnungAndDatum_when_typIsVeranstaltung", () => {
    const modell = aushangModell(
      {
        typ: "veranstaltung",
        bezeichnung: "Sommerfest",
        datum: "14.07.2026",
        kasse: "Vereinskasse",
      },
      URL,
    );

    expect(modell).toEqual({ titel: "Sommerfest", datum: "14.07.2026", url: URL });
  });

  it("should_nameKasseWithoutDatum_when_typIsTheke", () => {
    // Jede Theke heißt intern „Stehende Theke" – erst die Kasse unterscheidet zwei Aushänge.
    const modell = aushangModell(
      { typ: "theke", bezeichnung: "Stehende Theke", datum: "—", kasse: "Montagsrunde" },
      URL,
    );

    expect(modell).toEqual({ titel: "Theke Montagsrunde", url: URL });
  });
});
