// Einzige Stelle, die Postgres-Fehler am SQLSTATE erkennt (#118, #385).

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

function hasCode(candidate: unknown, code: string): boolean {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    (candidate as { code?: unknown }).code === code
  );
}

// Zwei Fehlerformen kommen vor: Drizzle (≥ 0.44) umhüllt Treiberfehler von Einzelabfragen in einen
// `DrizzleQueryError` und legt den SQLSTATE auf `cause`; Neon-HTTP `batch()` (`runAtomic` in
// Produktion) wirft den Treiberfehler direkt.
function hasSqlState(error: unknown, code: string): boolean {
  const cause = (error as { cause?: unknown } | null | undefined)?.cause;
  return hasCode(error, code) || hasCode(cause, code);
}

export function isUniqueViolation(error: unknown): boolean {
  return hasSqlState(error, UNIQUE_VIOLATION);
}

export function isForeignKeyViolation(error: unknown): boolean {
  return hasSqlState(error, FOREIGN_KEY_VIOLATION);
}
