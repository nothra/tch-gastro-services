import { describe, expect, it } from "vitest";
import { isForeignKeyViolation, isUniqueViolation } from "./db-errors";
import { DB_FEHLER_FORMEN } from "./db-errors.fixtures";

describe.each(DB_FEHLER_FORMEN)("SQLSTATE-Erkennung, Fehlerform $form", ({ dbFehler }) => {
  it("should_reportOnlyUniqueViolation_when_code23505", () => {
    const error = dbFehler("23505");

    expect(isUniqueViolation(error)).toBe(true);
    expect(isForeignKeyViolation(error)).toBe(false);
  });

  it("should_reportOnlyForeignKeyViolation_when_code23503", () => {
    const error = dbFehler("23503");

    expect(isForeignKeyViolation(error)).toBe(true);
    expect(isUniqueViolation(error)).toBe(false);
  });

  it("should_reportNeither_when_otherSqlState", () => {
    const error = dbFehler("23502");

    expect(isUniqueViolation(error)).toBe(false);
    expect(isForeignKeyViolation(error)).toBe(false);
  });
});

describe("SQLSTATE-Erkennung ohne Code", () => {
  it.each([
    ["null", null],
    ["undefined", undefined],
    ["Text", "23505"],
    ["Fehler ohne Code und cause", new Error("boom")],
    ["cause ist null", { cause: null }],
    ["cause ist Text", { cause: "23505" }],
  ])("should_reportNeitherWithoutThrowing_when_errorIs (%s)", (_fall, error) => {
    expect(isUniqueViolation(error)).toBe(false);
    expect(isForeignKeyViolation(error)).toBe(false);
  });
});
