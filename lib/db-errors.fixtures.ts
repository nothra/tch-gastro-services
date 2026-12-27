// Testdaten: die zwei Formen, in denen ein Postgres-Fehler bei den Server Actions ankommt (spec-385).

// Neon-HTTP `batch()` (Produktionsweg von `runAtomic`): SQLSTATE direkt am Fehler.
function direkterDbFehler(code: string): Error {
  return Object.assign(new Error("Failed query"), { code });
}

// Drizzle ≥ 0.44 bei Einzelabfragen: SQLSTATE auf `cause`, nicht am Fehler selbst (am echten Fehler
// belegt in db/catalog.test.ts und db/veranstaltung.test.ts).
function umhuellterDbFehler(code: string): Error {
  return new Error("Failed query", { cause: direkterDbFehler(code) });
}

export const DB_FEHLER_FORMEN = [
  { form: "direkt", dbFehler: direkterDbFehler },
  { form: "umhüllt", dbFehler: umhuellterDbFehler },
];
