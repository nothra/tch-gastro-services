// Schutz der Vitest-Suite vor einer nicht lokalen Datenbank (#358). Die DB-Integrationstests
// schreiben und löschen auf der Datenbank, auf die `DATABASE_URL` zeigt – das darf nie INT oder PRD
// sein. Eingebunden als `globalSetup` (vitest.global-setup.ts), gilt also für die ganze Suite.

// Ohne `[::1]`: `pg` reicht die Klammern an die Namensauflösung weiter (ENOTFOUND, #484).
const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

const PLAIN_POSTGRES_URL = /^postgres(ql)?:\/\/\S*$/;

const REMEDY =
  "Abhilfe: `DATABASE_URL` auf die lokale Datenbank setzen (`pnpm db:up`, siehe .env.example) " +
  "oder die Variable entfernen – dann werden die DB-Integrationstests übersprungen.";

/** Wirft, wenn die Tests mit dieser Umgebung nicht starten dürfen. */
export function assertSafeTestDatabase(env: Record<string, string | undefined>): void {
  if (!env.DATABASE_URL) {
    if (env.CI) {
      throw new Error(
        "Testlauf abgebrochen: In CI ist keine `DATABASE_URL` gesetzt, die DB-Integrationstests " +
          "würden still übersprungen. Abhilfe: `DATABASE_URL` im CI-Job auf dessen " +
          "Postgres-Service setzen.",
      );
    }
    return;
  }

  const violation = findViolation(env.DATABASE_URL);
  if (violation) {
    throw new Error(`Testlauf abgebrochen: ${violation} ${REMEDY}`);
  }
}

// Die Meldungen nennen bewusst weder URL noch Host: Beides landet in Logs, und die URL enthält
// Zugangsdaten. `URL.parse` statt `new URL`, weil dessen Fehler die Eingabe als `input` mitführt.
function findViolation(databaseUrl: string): string | undefined {
  const url = URL.parse(databaseUrl);
  if (!url?.hostname) {
    return "`DATABASE_URL` enthält keinen lesbaren Host.";
  }
  // Enge Allow-List: Bei Leerzeichen oder anderem Schema liest `pg` die URL anders als `URL.parse` (#484).
  if (!PLAIN_POSTGRES_URL.test(databaseUrl)) {
    return "`DATABASE_URL` muss mit postgres:// oder postgresql:// beginnen und darf keine Leerzeichen enthalten.";
  }
  // `pg` verbindet sich mit dem Host aus diesem Parameter, nicht mit dem aus der URL.
  if (url.searchParams.has("host")) {
    return "`DATABASE_URL` enthält den Query-Parameter `host`, der den Host der URL überschreibt.";
  }
  if (!LOCAL_HOSTS.includes(url.hostname)) {
    return "`DATABASE_URL` zeigt nicht auf eine lokale Datenbank (localhost, 127.0.0.1).";
  }
  return undefined;
}
