import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { realpathSync, statSync } from "node:fs";
import { connect } from "node:net";
import { relative, resolve } from "node:path";
import { setTimeout as warteMs } from "node:timers/promises";
import { Client } from "pg";
import { assertSafeTestDatabase } from "../../db/test-database-guard";

// Lokale DB- und E2E-Läufe ohne Freigabe (#504, ADR-070). Aufruf nur über lokale-tests.sh, das .env.local lädt.
// Jeder Lauf nutzt eine frische Testdatenbank des Worktrees; die Entwicklungsdatenbank bleibt unverändert.

type Umgebung = Record<string, string | undefined>;

interface Aufruf {
  modus: "db" | "e2e";
  coverage: boolean;
  dateien: string[];
}

/** Alles, was nach außen wirkt; in Tests ersetzt. */
export interface Werkzeuge {
  /** Startet ein Kommando ohne Shell und liefert den Exit-Code. */
  starte(
    kommando: string,
    argumente: string[],
    umgebung: Umgebung,
    optionen?: { still: boolean },
  ): number;
  /** Wirft, wenn der Server antwortet, aber den Zugriff verweigert. */
  istDatenbankErreichbar(url: string): Promise<boolean>;
  legeDatenbankNeuAn(url: string, name: string): Promise<void>;
  istPortBelegt(port: number): Promise<boolean>;
  warte(ms: number): Promise<void>;
  melde(text: string): void;
}

const AUFRUF = `Aufruf:
  bash scripts/project/lokale-tests.sh db [--coverage] [testdatei …]   (*.test.ts, *.test.tsx)
  bash scripts/project/lokale-tests.sh e2e <spec> …                    (e2e/*.spec.ts)`;

const CONTAINER = "tch-gastro-db";
// Projektname des Haupt-Repos: Im Worktree nähme Compose dessen Ordnernamen und legte ein zweites Volume an.
const COMPOSE_PROJEKT = "tchgastroservices";
const E2E_PORT = 3000;
const BEREIT_VERSUCHE = 60;
const BEREIT_PAUSE_MS = 1_000;
const VERBINDUNG_TIMEOUT_MS = 3_000;
const TESTDATENBANK = /^tch_test_[0-9a-f]{8}$/;

/** Abbruch mit einer Meldung, die keine Werte aus der Umgebung enthält. */
class Abbruch extends Error {}

export function leseAufruf(argumente: string[], wurzel: string): Aufruf {
  const [modus, ...rest] = argumente;
  if (modus !== "db" && modus !== "e2e") {
    throw new Abbruch(`Modus „db“ oder „e2e“ erwartet.\n${AUFRUF}`);
  }
  const coverage = modus === "db" && rest.includes("--coverage");
  const dateien = rest
    .filter((argument) => !(coverage && argument === "--coverage"))
    .map((argument) => pruefeTestdatei(argument, modus, wurzel));
  if (modus === "e2e" && dateien.length === 0) {
    throw new Abbruch(`E2E braucht mindestens eine Spec.\n${AUFRUF}`);
  }
  return { modus, coverage, dateien };
}

function pruefeTestdatei(argument: string, modus: Aufruf["modus"], wurzel: string): string {
  const pfad = relative(wurzel, resolve(wurzel, argument));
  const erlaubt =
    modus === "e2e"
      ? /^e2e\/.+\.spec\.ts$/.test(pfad)
      : /\.test\.tsx?$/.test(pfad) && !/^(\.\.|e2e|node_modules)\//.test(pfad);
  const vorhanden = statSync(resolve(wurzel, pfad), { throwIfNoEntry: false })?.isFile();
  if (argument.startsWith("-") || !erlaubt || !vorhanden) {
    throw new Abbruch(`Argument nicht erlaubt oder Datei nicht vorhanden: ${argument}\n${AUFRUF}`);
  }
  return pfad;
}

export function nameDerTestdatenbank(wurzel: string): string {
  return `tch_test_${createHash("sha256").update(wurzel).digest("hex").slice(0, 8)}`;
}

export function urlDerTestdatenbank(databaseUrl: string, name: string): string {
  const url = new URL(databaseUrl);
  url.pathname = `/${name}`;
  return url.href;
}

/** Löschschutz: Nur eine Datenbank mit dem Namensmuster der Testdatenbanken darf verworfen werden. */
export function sqlZumNeuanlegen(name: string): string[] {
  if (!TESTDATENBANK.test(name)) {
    throw new Abbruch("Das ist kein Name einer Testdatenbank – nichts gelöscht.");
  }
  return [`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`, `CREATE DATABASE "${name}"`];
}

function fehlerCode(fehler: unknown): string | undefined {
  return (fehler as { code?: string } | undefined)?.code;
}

/** Nur der Code: Die Meldung des Treibers kann Verbindungsdaten enthalten. */
export function beschreibeDbFehler(fehler: unknown): string {
  const code = fehlerCode(fehler);
  return code ? `Code ${code}` : "ohne Fehlercode";
}

/** SQLSTATE-Klassen 28 (Anmeldung) und 3D (Datenbank fehlt): Warten oder ein Containerstart hilft nicht. */
export function istZugriffVerweigert(fehler: unknown): boolean {
  return /^(28|3D)...$/.test(fehlerCode(fehler) ?? "");
}

export function istPortBelegt(port: number): Promise<boolean> {
  return new Promise((fertig) => {
    const verbindung = connect({ host: "localhost", port, timeout: VERBINDUNG_TIMEOUT_MS });
    const ende = (belegt: boolean) => {
      verbindung.destroy();
      fertig(belegt);
    };
    verbindung.once("connect", () => ende(true));
    // Im Zweifel belegt: Nur eine abgelehnte Verbindung beweist einen freien Port.
    verbindung.once("timeout", () => ende(true));
    verbindung.once("error", (fehler) => ende(fehlerCode(fehler) !== "ECONNREFUSED"));
  });
}

async function mitVerbindung(url: string, aktion: (client: Client) => Promise<void>) {
  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: VERBINDUNG_TIMEOUT_MS,
  });
  // Ohne Listener beendet ein Verbindungsabbruch den Prozess und gibt den Fehler des Treibers ungefiltert aus.
  client.on("error", () => {});
  try {
    await client.connect();
    await aktion(client);
  } finally {
    await client.end().catch(() => {});
  }
}

const echteWerkzeuge: Werkzeuge = {
  starte(kommando, argumente, umgebung, { still } = { still: false }) {
    const { status } = spawnSync(kommando, argumente, {
      env: umgebung as NodeJS.ProcessEnv,
      stdio: still ? "ignore" : "inherit",
    });
    return status ?? 1;
  },
  async istDatenbankErreichbar(url) {
    try {
      await mitVerbindung(url, async () => {});
      return true;
    } catch (fehler) {
      if (istZugriffVerweigert(fehler)) {
        throw fehler;
      }
      return false;
    }
  },
  async legeDatenbankNeuAn(url, name) {
    await mitVerbindung(url, async (client) => {
      for (const sql of sqlZumNeuanlegen(name)) {
        await client.query(sql);
      }
    });
  },
  istPortBelegt,
  async warte(ms) {
    await warteMs(ms);
  },
  melde(text) {
    console.error(text);
  },
};

/** Führt den Aufruf aus und liefert den Exit-Code (0 oder 1). */
export async function fuehreLokaleTestsAus(
  argumente: string[],
  umgebung: Umgebung,
  wurzel: string,
  werkzeuge: Werkzeuge,
): Promise<number> {
  const schritt = async (name: string, aktion: () => void | Promise<void>) => {
    werkzeuge.melde(`lokale-tests: ${name}`);
    try {
      await aktion();
    } catch (fehler) {
      const grund = fehler instanceof Abbruch ? fehler.message : beschreibeDbFehler(fehler);
      throw new Abbruch(`Schritt „${name}“ fehlgeschlagen: ${grund}`);
    }
  };
  const kommando = (name: string, args: string[], env: Umgebung) =>
    schritt(name, () => {
      const code = werkzeuge.starte("pnpm", ["exec", ...args], env);
      if (code !== 0) {
        throw new Abbruch(`Exit-Code ${code}.`);
      }
    });

  try {
    const aufruf = leseAufruf(argumente, wurzel);
    const databaseUrl = verlangeLokaleDatenbank(umgebung);
    if (aufruf.modus === "e2e" && (await werkzeuge.istPortBelegt(E2E_PORT))) {
      throw new Abbruch(`Port ${E2E_PORT} ist belegt. Abhilfe: den laufenden Server beenden.`);
    }

    const datenbank = nameDerTestdatenbank(wurzel);
    const testUmgebung: Umgebung = {
      ...umgebung,
      DATABASE_URL: urlDerTestdatenbank(databaseUrl, datenbank),
      ...(aufruf.modus === "e2e" ? e2eUmgebung() : {}),
    };

    await schritt("Container starten", () =>
      stelleDatenbankBereit(databaseUrl, umgebung, werkzeuge),
    );
    await schritt("Testdatenbank anlegen", () =>
      werkzeuge.legeDatenbankNeuAn(databaseUrl, datenbank),
    );
    await kommando("Migrieren", ["drizzle-kit", "migrate"], testUmgebung);
    if (aufruf.modus === "db") {
      await kommando("Vitest", vitestArgumente(aufruf), testUmgebung);
    } else {
      await kommando("Seeden", ["tsx", "db/seed.ts"], testUmgebung);
      await kommando("E2E-Tests", playwrightArgumente(aufruf, wurzel), testUmgebung);
    }
    return 0;
  } catch (fehler) {
    const meldung = fehler instanceof Abbruch ? fehler.message : beschreibeDbFehler(fehler);
    werkzeuge.melde(`lokale-tests: Abbruch – ${meldung}`);
    return 1;
  }
}

function verlangeLokaleDatenbank(umgebung: Umgebung): string {
  const { DATABASE_URL } = umgebung;
  if (!DATABASE_URL) {
    throw new Abbruch("`DATABASE_URL` fehlt. Abhilfe: `.env.local` anlegen (siehe .env.example).");
  }
  try {
    assertSafeTestDatabase({ DATABASE_URL });
  } catch (fehler) {
    // Die Meldungen des Guards enthalten bewusst keine Werte.
    throw new Abbruch((fehler as Error).message);
  }
  return DATABASE_URL;
}

async function stelleDatenbankBereit(
  databaseUrl: string,
  umgebung: Umgebung,
  werkzeuge: Werkzeuge,
): Promise<void> {
  if (await werkzeuge.istDatenbankErreichbar(databaseUrl)) {
    return;
  }
  const docker = (argumente: string[], still: boolean) =>
    werkzeuge.starte("docker", argumente, umgebung, { still }) === 0;

  if (!docker(["info"], true)) {
    throw new Abbruch("Docker läuft nicht. Abhilfe: Docker starten.");
  }
  const startArgumente = docker(["container", "inspect", CONTAINER], true)
    ? ["start", CONTAINER]
    : ["compose", "--project-name", COMPOSE_PROJEKT, "up", "-d"];
  if (!docker(startArgumente, false)) {
    throw new Abbruch(`Container ${CONTAINER} startet nicht.`);
  }
  for (let versuch = 0; versuch < BEREIT_VERSUCHE; versuch++) {
    if (await werkzeuge.istDatenbankErreichbar(databaseUrl)) {
      return;
    }
    await werkzeuge.warte(BEREIT_PAUSE_MS);
  }
  throw new Abbruch(`Datenbank ist nach ${BEREIT_VERSUCHE} Versuchen nicht bereit.`);
}

/** Eigene Zugangsdaten je Lauf wie im CI-Job `e2e` (ADR-065 §2). */
function e2eUmgebung(): Umgebung {
  const zufall = () => randomBytes(32).toString("hex");
  return {
    AUTH_SECRET: zufall(),
    AUTH_URL: `http://localhost:${E2E_PORT}`,
    SEED_ADMIN_EMAIL: `e2e-${randomBytes(4).toString("hex")}@example.test`,
    SEED_ADMIN_PASSWORD: zufall(),
    E2E_DATEN: "1",
  };
}

function vitestArgumente({ coverage, dateien }: Aufruf): string[] {
  return ["vitest", "run", ...(coverage ? ["--coverage"] : []), ...dateien];
}

// Playwright liest Dateiangaben als Regex auf den ganzen Pfad: verankern, damit genau die benannten Specs laufen.
function playwrightArgumente({ dateien }: Aufruf, wurzel: string): string[] {
  const filter = dateien.map(
    (datei) => `^${resolve(wurzel, datei).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
  );
  return ["playwright", "test", "--config", "playwright.lokal.config.ts", ...filter];
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(__filename)) {
  const wurzel = realpathSync(resolve(__dirname, "../.."));
  void fuehreLokaleTestsAus(process.argv.slice(2), process.env, wurzel, echteWerkzeuge).then(
    (code) => process.exit(code),
  );
}
