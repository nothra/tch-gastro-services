// @vitest-environment node
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { assertSafeTestDatabase } from "./test-database-guard";

// Erfundene Zugangsdaten: Keiner der beiden Teile darf in einer Meldung auftauchen (AK4).
const NUTZER = "fixture-nutzer";
const KENNWORT = "fixture-kennwort";
const CREDENTIALS = `${NUTZER}:${KENNWORT}`;

function messageFor(databaseUrl: string): string {
  try {
    assertSafeTestDatabase({ DATABASE_URL: databaseUrl });
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("Erwarteter Abbruch ist ausgeblieben.");
}

describe("assertSafeTestDatabase", () => {
  it.each([
    ["localhost", "postgresql://localhost:5432/tch_dev"],
    ["localhost mit Zugangsdaten", `postgresql://${CREDENTIALS}@localhost:5432/tch_dev`],
    ["127.0.0.1", "postgres://127.0.0.1/tch_dev"],
    ["anderer Query-Parameter", "postgresql://localhost/tch_dev?sslmode=disable"],
  ])("should_accept_when_hostIsLocal (%s)", (_label, databaseUrl) => {
    expect(() => assertSafeTestDatabase({ DATABASE_URL: databaseUrl })).not.toThrow();
    expect(() => assertSafeTestDatabase({ DATABASE_URL: databaseUrl, CI: "true" })).not.toThrow();
  });

  it.each([
    ["entfernter Host", "postgresql://ep-test.eu-central-1.aws.neon.tech/neondb"],
    ["localhost als Subdomain", "postgresql://localhost.example.com/tch_dev"],
    ["localhost als Benutzername", "postgresql://localhost@db.example.com/tch_dev"],
    ["localhost als Datenbankname", "postgresql://db.example.com/localhost"],
    ["localhost im Query-Parameter", "postgresql://db.example.com/tch_dev?x=@localhost"],
    ["127.0.0.1 als Präfix", "postgresql://127.0.0.1.example.com/tch_dev"],
    ["andere Loopback-Adresse", "postgresql://127.0.0.2/tch_dev"],
    ["unspezifizierte Adresse", "postgresql://0.0.0.0/tch_dev"],
    // `pg` reicht die Klammern an die Namensauflösung weiter und scheitert mit ENOTFOUND (#484).
    ["IPv6-Loopback, den pg nicht auflöst", "postgresql://[::1]:5432/tch_dev"],
  ])("should_reject_when_hostIsNotLocal (%s)", (_label, databaseUrl) => {
    expect(messageFor(databaseUrl)).toMatch(/nicht auf eine lokale Datenbank/);
  });

  it.each([
    ["kein URL-Format", "kein-url-format"],
    ["nur Leerzeichen", "   "],
    ["ohne Schema", "localhost/tch_dev"],
    ["ohne Host", "postgresql:///tch_dev"],
    ["Zugangsdaten ohne Host", `postgresql://${CREDENTIALS}@/tch_dev`],
    ["Schema ohne Schrägstriche", "postgresql:localhost"],
    ["Unix-Socket-Pfad", "/var/run/postgresql tch_dev"],
  ])("should_reject_when_urlHasNoReadableHost (%s)", (_label, databaseUrl) => {
    expect(messageFor(databaseUrl)).toMatch(/keinen lesbaren Host/);
  });

  // `pg` liest solche Werte anders als `URL.parse`: Ein führendes Leerzeichen ergibt dort den Host `base`.
  it.each([
    ["führendes Leerzeichen", " postgresql://localhost/tch_dev"],
    ["abschließender Zeilenumbruch", "postgresql://localhost/tch_dev\n"],
    ["Leerzeichen im Pfad", "postgresql://localhost/tch dev"],
    ["fremdes Schema", "http://localhost/tch_dev"],
    ["Schema in Großschreibung", "POSTGRESQL://localhost/tch_dev"],
    ["Tabulator im Pfad", "postgresql://localhost/tch\tdev"],
  ])("should_reject_when_urlIsNotPlainPostgresUrl (%s)", (_label, databaseUrl) => {
    expect(messageFor(databaseUrl)).toMatch(/muss mit postgres:\/\//);
  });

  it.each([
    ["entfernter Host", "postgresql://localhost/tch_dev?host=db.example.com"],
    [
      "nicht an erster Stelle",
      "postgresql://localhost/tch_dev?sslmode=require&host=db.example.com",
    ],
    ["kodierter Name", "postgresql://localhost/tch_dev?%68ost=db.example.com"],
    ["lokaler Wert", "postgresql://localhost/tch_dev?host=localhost"],
    ["leerer Wert", "postgresql://localhost/tch_dev?host="],
  ])("should_reject_when_queryParameterHostIsSet (%s)", (_label, databaseUrl) => {
    expect(messageFor(databaseUrl)).toMatch(/Query-Parameter `host`/);
  });

  it.each([
    ["entfernter Host", `postgresql://${CREDENTIALS}@db.example.com/tch_dev`],
    ["nicht parsebar", `postgresql://${CREDENTIALS}@db.example.com:kein-port/tch_dev`],
    ["Query-Parameter host", `postgresql://${CREDENTIALS}@localhost/tch_dev?host=db.example.com`],
    ["führendes Leerzeichen", ` postgresql://${CREDENTIALS}@db.example.com/tch_dev`],
    ["fremdes Schema", `http://${CREDENTIALS}@db.example.com/tch_dev`],
  ])("should_nameRemedyWithoutUrl_when_rejected (%s)", (_label, databaseUrl) => {
    const message = messageFor(databaseUrl);

    expect(message).toContain("Abhilfe:");
    expect(message).not.toContain(NUTZER);
    expect(message).not.toContain(KENNWORT);
    expect(message).not.toContain("db.example.com");
  });

  // Gegenprobe mit dem Treiber selbst (ohne Verbindungsaufbau): Bei jedem akzeptierten Wert muss `pg`
  // denselben lokalen Host lesen wie der Guard.
  it.each([
    ["Zugangsdaten mit fremdem Host im Kennwort", "postgresql://u:%40db.example.com@localhost/d"],
    ["zweites @ in den Zugangsdaten", "postgresql://u@db.example.com@localhost/d"],
    ["Backslash vor dem @", "postgresql://db.example.com\\@localhost/d"],
    ["ungültige Prozent-Kodierung", "postgresql://db.example.com\\@localhost/d%zz"],
    ["Fragment mit fremdem Host", "postgresql://localhost/d#@db.example.com"],
    ["Parameter in anderer Schreibweise", "postgresql://localhost/d?HOST=db.example.com"],
    ["Parameter hostaddr", "postgresql://localhost/d?hostaddr=203.0.113.1"],
    ["Parameter port", "postgres://127.0.0.1/d?port=6543"],
  ])("should_connectLocally_when_urlIsAccepted (%s)", (_label, databaseUrl) => {
    expect(() => assertSafeTestDatabase({ DATABASE_URL: databaseUrl })).not.toThrow();

    expect(["localhost", "127.0.0.1"]).toContain(
      new Client({ connectionString: databaseUrl }).host,
    );
  });

  it.each([
    ["nicht gesetzt", {}],
    ["leer", { DATABASE_URL: "" }],
  ])("should_accept_when_urlIsMissingOutsideCi (%s)", (_label, env) => {
    expect(() => assertSafeTestDatabase(env)).not.toThrow();
  });

  it.each([
    ["nicht gesetzt", { CI: "true" }],
    ["leer", { CI: "true", DATABASE_URL: "" }],
  ])("should_reject_when_urlIsMissingInCi (%s)", (_label, env) => {
    expect(() => assertSafeTestDatabase(env)).toThrow(/In CI ist keine `DATABASE_URL` gesetzt/);
  });
});

// Belegt die Verdrahtung: Ohne `globalSetup` in vitest.config.ts bliebe der Guard wirkungslos,
// obwohl alle Tests oben grün sind. Der Lauf nutzt einen Test ohne Datenbankzugriff, damit auch bei
// kaputter Verdrahtung keine fremde Datenbank erreicht wird.
describe("Vitest-Lauf mit Guard", () => {
  const projectRoot = resolve(__dirname, "..");
  const SPAWN_TIMEOUT_MS = 60_000;
  // `spawnSync` blockiert den Worker: Das Vitest-Timeout allein bräche einen hängenden Kindprozess nicht ab.
  const CHILD_TIMEOUT_MS = SPAWN_TIMEOUT_MS - 5_000;
  const PASSED_TESTS_SUMMARY = /Tests\s+\d+ passed/;

  function runVitest(env: Record<string, string>) {
    const result = spawnSync(
      process.execPath,
      ["node_modules/vitest/vitest.mjs", "run", "lib/money.test.ts"],
      {
        cwd: projectRoot,
        encoding: "utf8",
        timeout: CHILD_TIMEOUT_MS,
        // Bewusst nicht process.env: CI, DATABASE_URL und VITEST_* des äußeren Laufs würden stören.
        env: { PATH: process.env.PATH, NO_COLOR: "1", ...env } as unknown as NodeJS.ProcessEnv,
      },
    );
    return { exitCode: result.status, output: result.stdout + result.stderr };
  }

  it.each([
    ["entfernter Host", `postgresql://${CREDENTIALS}@db.invalid/tch_dev`],
    ["nicht parsebar", `postgresql://${CREDENTIALS}@db.invalid:kein-port/tch_dev`],
  ])(
    "should_abortBeforeFirstTest_when_databaseIsUnsafe (%s)",
    (_label, databaseUrl) => {
      const { exitCode, output } = runVitest({ DATABASE_URL: databaseUrl });

      expect(exitCode).toBe(1);
      expect(output).toContain("Abhilfe:");
      expect(output).not.toMatch(PASSED_TESTS_SUMMARY);
      expect(output).not.toContain(NUTZER);
      expect(output).not.toContain(KENNWORT);
    },
    SPAWN_TIMEOUT_MS,
  );

  it(
    "should_abortBeforeFirstTest_when_urlIsMissingInCi",
    () => {
      const { exitCode, output } = runVitest({ CI: "true" });

      expect(exitCode).toBe(1);
      expect(output).toContain("In CI ist keine `DATABASE_URL` gesetzt");
      expect(output).not.toMatch(PASSED_TESTS_SUMMARY);
    },
    SPAWN_TIMEOUT_MS,
  );

  it.each<[string, Record<string, string>]>([
    ["keine URL außerhalb von CI", {}],
    ["lokale URL in CI", { CI: "true", DATABASE_URL: "postgresql://localhost:5432/tch_dev" }],
  ])(
    "should_runTests_when_environmentIsSafe (%s)",
    (_label, env) => {
      const { exitCode, output } = runVitest(env);

      expect(output).toMatch(PASSED_TESTS_SUMMARY);
      expect(exitCode).toBe(0);
    },
    SPAWN_TIMEOUT_MS,
  );
});
