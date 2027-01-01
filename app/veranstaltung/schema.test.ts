import { describe, it, expect } from "vitest";
import { firstIssueMessage } from "@/lib/form-errors";
import {
  auslageSchema,
  auslageStatusSchema,
  kassiereSchema,
  katalogWechselSchema,
  veranstaltungMetaSchema,
  veranstaltungSchema,
  verzehrAdjustSchema,
  zeilenAnlageSchema,
} from "./schema";

const valid = {
  bezeichnung: "Montagsrunde",
  datum: "2026-07-13",
  kasse: "montagsrunde",
  catalogId: "kat-1",
};

describe("veranstaltungSchema", () => {
  it("should_parseAndTransformDatumToDate_when_inputValid", () => {
    const result = veranstaltungSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.bezeichnung).toBe("Montagsrunde");
      expect(result.data.kasse).toBe("montagsrunde");
      expect(result.data.datum).toBeInstanceOf(Date);
      expect(result.data.datum.toISOString()).toContain("2026-07-13");
    }
  });

  it("should_trimBezeichnung_when_surroundedByWhitespace", () => {
    const result = veranstaltungSchema.safeParse({ ...valid, bezeichnung: "  Sommerfest  " });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.bezeichnung).toBe("Sommerfest");
  });

  it("should_reject_when_bezeichnungEmpty", () => {
    const result = veranstaltungSchema.safeParse({ ...valid, bezeichnung: "   " });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_datumMissing", () => {
    const result = veranstaltungSchema.safeParse({ ...valid, datum: "" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_datumInvalid", () => {
    const result = veranstaltungSchema.safeParse({ ...valid, datum: "kein-datum" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_kasseNotInSet", () => {
    const result = veranstaltungSchema.safeParse({ ...valid, kasse: "sparkasse" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_bezeichnungTooLong", () => {
    const result = veranstaltungSchema.safeParse({ ...valid, bezeichnung: "x".repeat(201) });
    expect(result.success).toBe(false);
  });

  it("should_keepCatalogId_when_inputValid", () => {
    // #346 AK1: der gewählte Katalog passiert die Server-Grenze als eigenes Pflichtfeld.
    const result = veranstaltungSchema.safeParse({ ...valid, catalogId: "kat-2" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.catalogId).toBe("kat-2");
  });

  it("should_reject_when_catalogIdBlank", () => {
    const result = veranstaltungSchema.safeParse({ ...valid, catalogId: "   " });
    expect(result.success).toBe(false);
  });

  it("should_reportCatalogMessage_when_catalogIdMissing", () => {
    // Ablehnungs-Test ≠ Meldungs-Test (Lesson #116): die Meldung ist eigener Vertrag zum Nutzer.
    const result = veranstaltungSchema.safeParse({ ...valid, catalogId: "" });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(firstIssueMessage(result.error)).toBe("Bitte einen Katalog wählen.");
  });
});

describe("katalogWechselSchema", () => {
  it("should_parse_when_catalogIdGiven", () => {
    const result = katalogWechselSchema.safeParse({ catalogId: " kat-3 " });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.catalogId).toBe("kat-3");
  });

  it("should_reportCatalogMessage_when_catalogIdMissing", () => {
    const result = katalogWechselSchema.safeParse({ catalogId: "" });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(firstIssueMessage(result.error)).toBe("Bitte einen Katalog wählen.");
  });
});

describe("veranstaltungMetaSchema", () => {
  // Die Metadaten ohne Katalogwahl (#352 AK1): dieselben drei Feldregeln wie beim Anlegen, aber
  // `catalogId` bleibt draußen – der Katalogwechsel ist ein eigener Weg (#346).
  const validMeta = { bezeichnung: "Montagsrunde", datum: "2026-07-13", kasse: "montagsrunde" };

  it("should_parseAndTransformDatumToDate_when_inputValid", () => {
    const result = veranstaltungMetaSchema.safeParse(validMeta);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.bezeichnung).toBe("Montagsrunde");
      expect(result.data.kasse).toBe("montagsrunde");
      expect(result.data.datum.toISOString()).toContain("2026-07-13");
    }
  });

  it("should_ignoreCatalogId_when_itIsSubmittedAnyway", () => {
    // #352: der Bearbeiten-Weg darf den Katalog NICHT mitändern. Ein mitgeschicktes Feld wird
    // vom Schema abgestreift statt durchgereicht – sonst umginge das Edit-Formular die
    // Verzehr-Sperre des Katalogwechsels (#346 AK4).
    const result = veranstaltungMetaSchema.safeParse({ ...validMeta, catalogId: "kat-fremd" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).not.toHaveProperty("catalogId");
  });

  it("should_parse_when_catalogIdAbsent", () => {
    // Abgrenzung zu `veranstaltungSchema`: dort ist `catalogId` Pflicht, hier darf es fehlen.
    expect(veranstaltungMetaSchema.safeParse(validMeta).success).toBe(true);
    expect(veranstaltungSchema.safeParse(validMeta).success).toBe(false);
  });

  it("should_trimBezeichnung_when_surroundedByWhitespace", () => {
    const result = veranstaltungMetaSchema.safeParse({
      ...validMeta,
      bezeichnung: "  Sommerfest  ",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.bezeichnung).toBe("Sommerfest");
  });

  it("should_reportBezeichnungMessage_when_bezeichnungEmpty", () => {
    // #352 AK2, erste Hälfte. Ablehnungs-Test ≠ Meldungs-Test (Lesson #116).
    const result = veranstaltungMetaSchema.safeParse({ ...validMeta, bezeichnung: "   " });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(firstIssueMessage(result.error)).toBe("Bezeichnung ist erforderlich.");
  });

  it("should_reject_when_bezeichnungTooLong", () => {
    const result = veranstaltungMetaSchema.safeParse({
      ...validMeta,
      bezeichnung: "x".repeat(201),
    });
    expect(result.success).toBe(false);
  });

  it("should_reportDatumMessage_when_datumEmpty", () => {
    // #352 AK2, zweite Hälfte: leeres Datum.
    const result = veranstaltungMetaSchema.safeParse({ ...validMeta, datum: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssueMessage(result.error)).toBe("Datum ist erforderlich.");
  });

  it("should_reportDatumMessage_when_datumInvalid", () => {
    // #352 AK2, zweite Hälfte: ungültiges Datum – andere Meldung als das leere.
    const result = veranstaltungMetaSchema.safeParse({ ...validMeta, datum: "kein-datum" });
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssueMessage(result.error)).toBe("Datum ist ungültig.");
  });

  it("should_reportKasseMessage_when_kasseNotInSet", () => {
    const result = veranstaltungMetaSchema.safeParse({ ...validMeta, kasse: "sparkasse" });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(firstIssueMessage(result.error)).toBe("Bitte eine gültige Kasse wählen.");
  });
});

describe("verzehrAdjustSchema", () => {
  const validAdjust = { zeileId: "z1", catalogItemId: "c1", delta: "1" };

  it("should_coerceDeltaToNumber_when_plusOne", () => {
    const result = verzehrAdjustSchema.safeParse(validAdjust);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.delta).toBe(1);
  });

  it("should_acceptMinusOne_when_deltaMinusOne", () => {
    const result = verzehrAdjustSchema.safeParse({ ...validAdjust, delta: "-1" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.delta).toBe(-1);
  });

  it("should_reject_when_deltaTwo", () => {
    const result = verzehrAdjustSchema.safeParse({ ...validAdjust, delta: "2" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_deltaZero", () => {
    const result = verzehrAdjustSchema.safeParse({ ...validAdjust, delta: "0" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_catalogItemIdEmpty", () => {
    const result = verzehrAdjustSchema.safeParse({ ...validAdjust, catalogItemId: "" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_zeileIdEmpty", () => {
    const result = verzehrAdjustSchema.safeParse({ ...validAdjust, zeileId: "  " });
    expect(result.success).toBe(false);
  });

  it("should_reportDeltaMessage_when_deltaOutOfRange", () => {
    const result = verzehrAdjustSchema.safeParse({ ...validAdjust, delta: "5" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstIssueMessage(result.error)).toBe("Änderung muss +1 oder −1 sein.");
    }
  });
});

describe("auslageSchema", () => {
  const validAuslage = {
    teilnehmerId: "t1",
    kategorie: "sonstiges",
    betrag: "5,50",
    zweck: "Grillfleisch",
  };

  it("should_parseAndTransformBetragToCents_when_inputValid", () => {
    const result = auslageSchema.safeParse(validAuslage);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.teilnehmerId).toBe("t1");
      expect(result.data.kategorie).toBe("sonstiges");
      expect(result.data.betrag).toBe(550);
      expect(result.data.zweck).toBe("Grillfleisch");
    }
  });

  it("should_trimAndKeepZweck_when_surroundedByWhitespace", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, zweck: "  Grillfleisch  " });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.zweck).toBe("Grillfleisch");
  });

  it("should_normalizeEmptyZweckToNull_when_zweckOmitted", () => {
    const withoutZweck: Partial<typeof validAuslage> = { ...validAuslage };
    delete withoutZweck.zweck;
    const result = auslageSchema.safeParse(withoutZweck);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.zweck).toBeNull();
  });

  it("should_normalizeEmptyZweckToNull_when_zweckBlank", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, zweck: "   " });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.zweck).toBeNull();
  });

  it("should_reject_when_teilnehmerIdEmpty", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, teilnehmerId: "  " });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_kategorieNotInEnum", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, kategorie: "getraenk" });
    expect(result.success).toBe(false);
  });

  it("should_nameAllThreeCategoriesInMessage_when_kategorieInvalid", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, kategorie: "getraenk" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstIssueMessage(result.error)).toBe(
        "Kategorie muss Getränke, Essen oder Sonstiges sein.",
      );
    }
  });

  it("should_reject_when_betragZero", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, betrag: "0" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_betragNegative", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, betrag: "-5" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_betragNotNumeric", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, betrag: "abc" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_betragHasThreeDecimals", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, betrag: "5,555" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_betragExceedsInt4Max", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, betrag: "99999999999" });
    expect(result.success).toBe(false);
  });

  // Meldungsinhalt je Ablehnungsgrund separat vom Ablehnungs-Verhalten prüfen (Codify #116) –
  // die drei Betrag-Meldungen sind fachlich unterschiedlich und der beobachtbare Vertrag.
  it("should_nameFormatRule_when_betragNotNumeric", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, betrag: "abc" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstIssueMessage(result.error)).toBe(
        "Bitte einen gültigen Betrag mit höchstens 2 Nachkommastellen eingeben.",
      );
    }
  });

  it("should_sayGreaterThanZero_when_betragZero", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, betrag: "0" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstIssueMessage(result.error)).toBe("Betrag muss größer als 0 sein.");
    }
  });

  it("should_sayTooHigh_when_betragExceedsInt4Max", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, betrag: "99999999999" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstIssueMessage(result.error)).toBe("Betrag ist zu hoch.");
    }
  });

  it("should_reject_when_zweckTooLong", () => {
    const result = auslageSchema.safeParse({ ...validAuslage, zweck: "x".repeat(201) });
    expect(result.success).toBe(false);
  });
});

describe("auslageStatusSchema", () => {
  it("should_accept_when_statusOffen", () => {
    const result = auslageStatusSchema.safeParse({ status: "offen" });
    expect(result.success).toBe(true);
  });

  it("should_accept_when_statusErstattet", () => {
    const result = auslageStatusSchema.safeParse({ status: "erstattet" });
    expect(result.success).toBe(true);
  });

  it("should_reject_when_statusNotInEnum", () => {
    const result = auslageStatusSchema.safeParse({ status: "storniert" });
    expect(result.success).toBe(false);
  });
});

describe("kassiereSchema", () => {
  const OHNE_BEKANNTEN_BETRAG = "Kassieren nicht möglich: bitte die Seite neu laden.";

  // spec-502 F3, ADR-069 D2: der bekannte Betrag kommt in Cent, leer heißt „nicht kassiert".
  it.each<[string, number | null]>([
    ["", null],
    ["0", 0],
    ["500", 500],
    ["2147483647", 2_147_483_647],
  ])("should_parseBekannt_when_%o", (bekannt, erwartet) => {
    const result = kassiereSchema.safeParse({ erhalten: "", bekannt });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.bekannt).toBe(erwartet);
  });

  it.each([null, undefined, " ", "abc", "-5", "5,00", "5.5", "1e3", "2147483648"])(
    "should_rejectBekannt_when_%o",
    (bekannt) => {
      // Ein fehlendes Feld darf nie als „nicht kassiert" durchgehen.
      const result = kassiereSchema.safeParse({ erhalten: "5", bekannt });
      expect(result.success).toBe(false);
      if (!result.success) expect(firstIssueMessage(result.error)).toBe(OHNE_BEKANNTEN_BETRAG);
    },
  );

  it("should_parseEuroToCents_when_validAmount", () => {
    const result = kassiereSchema.safeParse({ erhalten: "12,50", bekannt: "" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.erhalten).toBe(1250);
  });

  it("should_mapToNull_when_erhaltenEmpty", () => {
    // Leer = „noch nicht kassiert" → NULL (unterscheidet sich von „0 kassiert", ADR-033 D1).
    const result = kassiereSchema.safeParse({ erhalten: "", bekannt: "" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.erhalten).toBeNull();
  });

  it("should_acceptZero_when_erhaltenIsZero", () => {
    const result = kassiereSchema.safeParse({ erhalten: "0", bekannt: "" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.erhalten).toBe(0);
  });

  it("should_reject_when_negativeAmount", () => {
    const result = kassiereSchema.safeParse({ erhalten: "-5", bekannt: "" });
    expect(result.success).toBe(false);
  });

  it("should_reject_when_notANumber", () => {
    const result = kassiereSchema.safeParse({ erhalten: "abc", bekannt: "" });
    expect(result.success).toBe(false);
  });

  it("should_nameFormat_when_invalidAmount", () => {
    const result = kassiereSchema.safeParse({ erhalten: "1,234", bekannt: "" });
    // Ohne diese Ablehnungs-Assertion würde der Test still grün bleiben, falls das Schema
    // "1,234" versehentlich akzeptierte (der if-Block würde übersprungen, Review-Finding W5).
    expect(result.success).toBe(false);
    if (!result.success)
      expect(firstIssueMessage(result.error)).toBe(
        "Bitte einen gültigen Betrag mit höchstens 2 Nachkommastellen eingeben.",
      );
  });

  it("should_reject_when_aboveInt4Max", () => {
    const result = kassiereSchema.safeParse({ erhalten: "99999999999", bekannt: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssueMessage(result.error)).toBe("Betrag ist zu hoch.");
  });
});

describe("zeilenAnlageSchema (#369 AK12/AK14, ADR-053 D3)", () => {
  function distinctIds(anzahl: number): string[] {
    return Array.from({ length: anzahl }, (_, index) => `t-${index}`);
  }

  it("should_acceptIds_when_atLeastOneGiven", () => {
    const result = zeilenAnlageSchema.safeParse({ teilnehmerIds: ["t-1", "t-2"] });

    expect(result.success && result.data.teilnehmerIds).toEqual(["t-1", "t-2"]);
  });

  it("should_removeDuplicates_when_idRepeated", () => {
    const result = zeilenAnlageSchema.safeParse({ teilnehmerIds: ["t-1", "t-1", "t-2"] });

    expect(result.success && result.data.teilnehmerIds).toEqual(["t-1", "t-2"]);
  });

  it("should_rejectWithHint_when_noIdGiven", () => {
    const result = zeilenAnlageSchema.safeParse({ teilnehmerIds: [] });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstIssueMessage(result.error)).toBe("Bitte mindestens einen Teilnehmer wählen.");
    }
  });

  it("should_rejectWithHint_when_onlyBlankIdsGiven", () => {
    // Leere Werte zählen nicht als Auswahl – sonst wäre AK14 per Leerfeld umgehbar.
    const result = zeilenAnlageSchema.safeParse({ teilnehmerIds: ["", "  "] });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstIssueMessage(result.error)).toBe("Bitte mindestens einen Teilnehmer wählen.");
    }
  });

  it("should_acceptExactlyMaximum_when_200DistinctIds", () => {
    expect(zeilenAnlageSchema.safeParse({ teilnehmerIds: distinctIds(200) }).success).toBe(true);
  });

  it("should_rejectWithMessage_when_moreThan200DistinctIds", () => {
    const result = zeilenAnlageSchema.safeParse({ teilnehmerIds: distinctIds(201) });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstIssueMessage(result.error)).toBe("Zu viele Teilnehmer auf einmal.");
    }
  });

  it("should_countDistinctIdsForMaximum_when_duplicatesExceedLimit", () => {
    // Obergrenze nach der Bereinigung: 201 Kopien derselben Id sind EINE Auswahl.
    const ids = Array.from({ length: 201 }, () => "t-1");

    expect(zeilenAnlageSchema.safeParse({ teilnehmerIds: ids }).success).toBe(true);
  });

  it("should_accept_when_idExactly100Chars", () => {
    const result = zeilenAnlageSchema.safeParse({ teilnehmerIds: ["x".repeat(100)] });

    expect(result.success).toBe(true);
  });

  it("should_rejectWithMessage_when_idTooLong", () => {
    const result = zeilenAnlageSchema.safeParse({ teilnehmerIds: ["x".repeat(101)] });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Ungültige Teilnehmer-Auswahl.");
  });
});
