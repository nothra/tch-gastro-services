// @vitest-environment node
import { spawnSync } from "node:child_process";
import { createServer, type Server } from "node:net";
import { resolve } from "node:path";
import { Client } from "pg";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  beschreibeDbFehler,
  fuehreLokaleTestsAus,
  istPortBelegt,
  istZugriffVerweigert,
  leseAufruf,
  nameDerTestdatenbank,
  sqlZumNeuanlegen,
  urlDerTestdatenbank,
  type Werkzeuge,
} from "../lokale-tests";

// Lokale DB- und E2E-Läufe ohne Freigabe (#504, ADR-070). Alles hier läuft ohne Docker und ohne Datenbank.

const REPO_ROOT = resolve(__dirname, "../../..");
// Erfundene Zugangsdaten: dürfen in keiner Ausgabe auftauchen (AK6).
const KENNWORT = "fixture-kennwort";
const LOKALE_URL = `postgresql://fixture-nutzer:${KENNWORT}@localhost:5432/tch_dev`;
const ENTFERNTE_URL = `postgresql://fixture-nutzer:${KENNWORT}@db.invalid/neondb`;
const TEST_TIMEOUT_MS = 60_000;
// Der Kindprozess endet vor dem Test, damit ein Hänger seine Ausgabe zeigt.
const KIND_TIMEOUT_MS = 50_000;

describe("leseAufruf", () => {
  it("nimmt den DB-Modus ohne Dateien als ganze Suite", () => {
    expect(leseAufruf(["db"], REPO_ROOT)).toEqual({ modus: "db", coverage: false, dateien: [] });
  });

  it("nimmt Coverage und vorhandene Testdateien an", () => {
    expect(leseAufruf(["db", "--coverage", "db/catalog.test.ts"], REPO_ROOT)).toEqual({
      modus: "db",
      coverage: true,
      dateien: ["db/catalog.test.ts"],
    });
  });

  it("nimmt mehrere Specs an und normalisiert ihre Pfade", () => {
    expect(
      leseAufruf(["e2e", "./e2e/auth.spec.ts", "e2e/navigation.spec.ts"], REPO_ROOT),
    ).toEqual({
      modus: "e2e",
      coverage: false,
      dateien: ["e2e/auth.spec.ts", "e2e/navigation.spec.ts"],
    });
  });

  it.each([
    ["kein Modus", []],
    ["unbekannter Modus", ["int"]],
    ["E2E ohne Spec", ["e2e"]],
    ["E2E mit Coverage", ["e2e", "--coverage", "e2e/auth.spec.ts"]],
    ["fremde Option", ["db", "--config=/tmp/x.ts"]],
    ["fremde Option bei E2E", ["e2e", "e2e/auth.spec.ts", "--ui"]],
    ["fehlende Testdatei", ["db", "db/gibt-es-nicht.test.ts"]],
    ["fehlende Spec", ["e2e", "e2e/gibt-es-nicht.spec.ts"]],
    ["Datei ohne Test-Endung", ["db", "db/seed.ts"]],
    ["Spec im DB-Modus", ["db", "e2e/auth.spec.ts"]],
    ["Test außerhalb von e2e/", ["e2e", "db/catalog.test.ts"]],
    ["Ausbruch aus e2e/", ["e2e", "e2e/../db/catalog.test.ts"]],
    ["Ausbruch aus dem Repo", ["db", "../fremd.test.ts"]],
    ["Verzeichnis", ["e2e", "e2e"]],
    ["leeres Argument", ["db", ""]],
  ])("lehnt ab: %s", (_fall, argumente) => {
    expect(() => leseAufruf(argumente, REPO_ROOT)).toThrow(/Aufruf:/);
  });
});

describe("Testdatenbank", () => {
  it("heißt je Worktree anders und je Pfad immer gleich (AK10)", () => {
    const name = nameDerTestdatenbank("/ws/a");

    expect(name).toMatch(/^tch_test_[0-9a-f]{8}$/);
    expect(nameDerTestdatenbank("/ws/a")).toBe(name);
    expect(nameDerTestdatenbank("/ws/b")).not.toBe(name);
  });

  // Gegenprobe mit dem Treiber: Er muss dieselbe Datenbank lesen, die das Skript meint.
  it.each([
    LOKALE_URL,
    "postgresql://localhost/tch_dev?sslmode=disable",
    "postgresql://localhost/tch_dev?database=tch_dev&dbname=tch_dev",
    "postgresql://127.0.0.1:5433",
  ])("ersetzt in der URL nur den Datenbanknamen", (url) => {
    const vorher = new Client({ connectionString: url });
    const nachher = new Client({
      connectionString: urlDerTestdatenbank(url, "tch_test_0123abcd"),
    });

    expect(nachher.database).toBe("tch_test_0123abcd");
    expect([nachher.host, nachher.port, nachher.user]).toEqual([
      vorher.host,
      vorher.port,
      vorher.user,
    ]);
  });

  it("wird verworfen und neu angelegt", () => {
    expect(sqlZumNeuanlegen("tch_test_0123abcd")).toEqual([
      'DROP DATABASE IF EXISTS "tch_test_0123abcd" WITH (FORCE)',
      'CREATE DATABASE "tch_test_0123abcd"',
    ]);
  });

  it.each([
    "tch_dev",
    "tch_test_",
    "tch_test_0123abcde",
    "x_tch_test_0123abcd",
    "tch_test_0123ABCD",
    "tch_test_0123abcd\n",
    'tch_test_0123abcd"; DROP DATABASE tch_dev; --',
  ])("wird nur bei passendem Namen gelöscht, nicht bei %j", (name) => {
    expect(() => sqlZumNeuanlegen(name)).toThrow(/kein Name einer Testdatenbank/);
  });
});

describe("Datenbankfehler", () => {
  it("nennen nur den Code, nie die Meldung des Treibers (AK6)", () => {
    const fehler = Object.assign(new Error(`failed for ${LOKALE_URL}`), { code: "28P01" });

    expect(beschreibeDbFehler(fehler)).toBe("Code 28P01");
    expect(beschreibeDbFehler(new Error(LOKALE_URL))).toBe("ohne Fehlercode");
  });

  it.each([
    ["28P01", true],
    ["3D000", true],
    ["ECONNREFUSED", false],
    ["57P03", false],
    [undefined, false],
  ])("gelten mit Code %s als verweigerter Zugriff: %s", (code, erwartet) => {
    expect(istZugriffVerweigert(Object.assign(new Error("x"), { code }))).toBe(erwartet);
  });
});

describe("istPortBelegt", () => {
  let server: Server | undefined;
  afterEach(() => server?.close());

  it("erkennt einen belegten und einen freien Port", async () => {
    server = createServer();
    await new Promise<void>((fertig) => server!.listen(0, "127.0.0.1", fertig));
    const { port } = server.address() as { port: number };

    expect(await istPortBelegt(port)).toBe(true);

    await new Promise((fertig) => server!.close(fertig));
    expect(await istPortBelegt(port)).toBe(false);
  });
});

describe("fuehreLokaleTestsAus", () => {
  interface Lauf {
    schritte: string[];
    umgebungen: Record<string, string | undefined>[];
    meldungen: string[];
    werkzeuge: Werkzeuge;
  }

  // Zeichnet die Schrittfolge auf. `scheitertBei` lässt das erste Kommando scheitern, das den Text enthält.
  function baueLauf({
    erreichbar = [true],
    scheitertBei,
    portBelegt = false,
  }: { erreichbar?: boolean[]; scheitertBei?: string; portBelegt?: boolean } = {}): Lauf {
    const antworten = [...erreichbar];
    const schritte: string[] = [];
    const umgebungen: Record<string, string | undefined>[] = [];
    const meldungen: string[] = [];
    return {
      schritte,
      umgebungen,
      meldungen,
      werkzeuge: {
        starte: (kommando, argumente, umgebung) => {
          const zeile = [kommando, ...argumente].join(" ");
          schritte.push(zeile);
          umgebungen.push(umgebung);
          return scheitertBei && zeile.includes(scheitertBei) ? 1 : 0;
        },
        istDatenbankErreichbar: async () =>
          (antworten.length > 1 ? antworten.shift() : antworten[0])!,
        legeDatenbankNeuAn: async (_url, name) => {
          schritte.push(`neu anlegen ${name}`);
        },
        istPortBelegt: async () => portBelegt,
        warte: async () => {},
        melde: (text) => meldungen.push(text),
      },
    };
  }

  const TESTDATENBANK = nameDerTestdatenbank(REPO_ROOT);
  const DB_LAUF = ["db"];
  const E2E_LAUF = ["e2e", "e2e/auth.spec.ts"];
  const umgebung = { DATABASE_URL: LOKALE_URL, AUTH_SECRET: "fixture-secret" };

  it("bereitet die Datenbank vor, bevor Vitest startet (AK1, AK3)", async () => {
    const lauf = baueLauf();

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(0);
    expect(lauf.schritte).toEqual([
      `neu anlegen ${TESTDATENBANK}`,
      "pnpm exec drizzle-kit migrate",
      "pnpm exec vitest run",
    ]);
  });

  it("reicht Coverage und Testdateien an Vitest weiter", async () => {
    const lauf = baueLauf();

    await fuehreLokaleTestsAus(
      ["db", "--coverage", "db/catalog.test.ts"],
      umgebung,
      REPO_ROOT,
      lauf.werkzeuge,
    );

    expect(lauf.schritte.at(-1)).toBe("pnpm exec vitest run --coverage db/catalog.test.ts");
  });

  it("gibt Unterprozessen nur die Testdatenbank, nie tch_dev (AK3)", async () => {
    const lauf = baueLauf();

    await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(lauf.umgebungen).toHaveLength(3);
    for (const { DATABASE_URL } of lauf.umgebungen) {
      expect(new Client({ connectionString: DATABASE_URL }).database).toBe(TESTDATENBANK);
    }
  });

  it("seedet für E2E und startet genau die benannten Specs (AK2)", async () => {
    const lauf = baueLauf();

    const code = await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(0);
    expect(lauf.schritte.slice(1, 3)).toEqual([
      "pnpm exec drizzle-kit migrate",
      "pnpm exec tsx db/seed.ts",
    ]);
    const [, filter] = lauf.schritte[3].split("--config playwright.lokal.config.ts ");
    expect(resolve(REPO_ROOT, "e2e/auth.spec.ts")).toMatch(new RegExp(filter));
    expect(resolve(REPO_ROOT, "e2e/auth.spec.tsx")).not.toMatch(new RegExp(filter));
    expect(resolve(REPO_ROOT, "x/e2e/auth.spec.ts")).not.toMatch(new RegExp(filter));
  });

  it("nutzt für E2E eigene, je Lauf neue Zugangsdaten und den Datenschalter", async () => {
    const [erster, zweiter] = [baueLauf(), baueLauf()];

    await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, erster.werkzeuge);
    await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, zweiter.werkzeuge);

    const [a, b] = [erster.umgebungen.at(-1)!, zweiter.umgebungen.at(-1)!];
    expect(a).toMatchObject({ E2E_DATEN: "1", AUTH_URL: "http://localhost:3000" });
    for (const name of ["AUTH_SECRET", "SEED_ADMIN_EMAIL", "SEED_ADMIN_PASSWORD"]) {
      expect(a[name]).toBeTruthy();
      expect(a[name]).not.toBe(b[name]);
    }
    expect(a.AUTH_SECRET).not.toBe(umgebung.AUTH_SECRET);
  });

  it("startet den vorhandenen, gestoppten Container und wartet auf ihn (AK3)", async () => {
    const lauf = baueLauf({ erreichbar: [false, false, false, true] });

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(0);
    expect(lauf.schritte.slice(0, 4)).toEqual([
      "docker info",
      "docker container inspect tch-gastro-db",
      "docker start tch-gastro-db",
      `neu anlegen ${TESTDATENBANK}`,
    ]);
  });

  it("legt einen fehlenden Container unter dem Projektnamen des Haupt-Repos an (AK3)", async () => {
    const lauf = baueLauf({ erreichbar: [false, true], scheitertBei: "container inspect" });

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(0);
    expect(lauf.schritte[2]).toBe("docker compose --project-name tchgastroservices up -d");
  });

  it.each([
    ["Docker", { erreichbar: [false], scheitertBei: "docker info" }, /Docker läuft nicht/],
    ["Containerstart", { erreichbar: [false], scheitertBei: "docker start" }, /Container starten/],
    ["Bereitschaft", { erreichbar: [false] }, /nicht bereit/],
  ])("bricht ohne Tests ab, wenn es hier scheitert: %s (AK8)", async (_fall, lage, meldung) => {
    const lauf = baueLauf(lage);

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(1);
    expect(lauf.meldungen.join("\n")).toMatch(meldung);
    expect(lauf.schritte.join("\n")).not.toMatch(/neu anlegen|drizzle-kit|vitest/);
  });

  it.each([
    ["drizzle-kit", "Migrieren", 2],
    ["seed.ts", "Seeden", 3],
    ["playwright", "E2E-Tests", 4],
  ])("endet beim Fehlschlag von %s und nennt „%s“ (AK8)", async (kommando, schritt, anzahl) => {
    const lauf = baueLauf({ scheitertBei: kommando });

    const code = await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(1);
    expect(lauf.schritte).toHaveLength(anzahl);
    expect(lauf.meldungen.at(-1)).toContain(`„${schritt}“`);
  });

  it("meldet einen Fehler beim Anlegen ohne den Text des Treibers (AK6, AK8)", async () => {
    const lauf = baueLauf();
    lauf.werkzeuge.legeDatenbankNeuAn = async () => {
      throw Object.assign(new Error(LOKALE_URL), { code: "42501" });
    };

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(1);
    expect(lauf.schritte).toEqual([]);
    expect(lauf.meldungen.at(-1)).toMatch(/„Testdatenbank anlegen“.*Code 42501/);
    expect(lauf.meldungen.join("\n")).not.toContain(KENNWORT);
  });

  it.each([
    ["nicht lokal", ENTFERNTE_URL, /nicht auf eine lokale Datenbank/],
    ["fehlt", undefined, /DATABASE_URL.*fehlt/],
    ["leer", "", /DATABASE_URL.*fehlt/],
  ])("bricht vor jeder Aktion ab, wenn DATABASE_URL %s ist (AK4)", async (_fall, url, meldung) => {
    const lauf = baueLauf();
    const verbindung = vi.spyOn(lauf.werkzeuge, "istDatenbankErreichbar");

    const code = await fuehreLokaleTestsAus(
      E2E_LAUF,
      { DATABASE_URL: url },
      REPO_ROOT,
      lauf.werkzeuge,
    );

    expect(code).toBe(1);
    expect(lauf.schritte).toEqual([]);
    expect(verbindung).not.toHaveBeenCalled();
    expect(lauf.meldungen.join("\n")).toMatch(meldung);
    expect(lauf.meldungen.join("\n")).not.toContain(KENNWORT);
  });

  it("bricht bei E2E mit belegtem Port 3000 vor jeder Aktion ab (AK7)", async () => {
    const lauf = baueLauf({ portBelegt: true });

    const code = await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(1);
    expect(lauf.schritte).toEqual([]);
    expect(lauf.meldungen.at(-1)).toContain("Port 3000");
  });

  it("stört sich im DB-Modus nicht am belegten Port", async () => {
    const lauf = baueLauf({ portBelegt: true });

    expect(await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge)).toBe(0);
  });
});

// Belegt die Verdrahtung Bash → dotenv → tsx. Jeder Fall endet, bevor Docker oder eine Datenbank angesprochen wird.
describe("lokale-tests.sh", () => {
  function starteSkript(argumente: string[], databaseUrl: string) {
    const { status, stdout, stderr } = spawnSync(
      "bash",
      ["scripts/project/lokale-tests.sh", ...argumente],
      {
        cwd: REPO_ROOT,
        encoding: "utf8",
        timeout: KIND_TIMEOUT_MS,
        // Auch ein leerer Shell-Wert hat Vorrang vor .env.local.
        env: { ...process.env, DATABASE_URL: databaseUrl },
      },
    );
    return { code: status, ausgabe: stdout + stderr };
  }

  it.each<[string, string[], string, RegExp]>([
    ["nicht lokale Datenbank", ["db"], ENTFERNTE_URL, /nicht auf eine lokale Datenbank/],
    ["fehlende Datenbank", ["db"], "", /DATABASE_URL.*fehlt/],
    ["ungültiger Aufruf", ["db", "--ui"], "", /Aufruf:/],
  ])(
    "endet mit Exit-Code 1 und ohne Zugangsdaten: %s",
    (_fall, argumente, url, meldung) => {
      const { code, ausgabe } = starteSkript(argumente, url);

      expect(code, ausgabe).toBe(1);
      expect(ausgabe).toMatch(meldung);
      expect(ausgabe).not.toContain(KENNWORT);
    },
    TEST_TIMEOUT_MS,
  );
});

describe("playwright.lokal.config.ts", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_STAGE", "dev");
    vi.stubEnv("PLAYWRIGHT_BASE_URL", undefined);
    vi.stubEnv("E2E_DATEN", "1");
  });
  afterEach(() => vi.unstubAllEnvs());

  async function ladeKonfigurationen() {
    const { default: basis } = await import("../../../playwright.config");
    const { default: lokal } = await import("../../../playwright.lokal.config");
    return { basis, lokal };
  }

  it("startet einen eigenen Dev-Server fest auf Port 3000 (AK7)", async () => {
    // Ein anderer lokaler Port träfe einen fremden Server.
    vi.stubEnv("PLAYWRIGHT_BASE_URL", "http://localhost:4000");

    const { lokal } = await ladeKonfigurationen();

    expect(lokal.webServer).toMatchObject({
      command: "pnpm exec next dev --port 3000",
      url: "http://localhost:3000",
      reuseExistingServer: false,
    });
    expect(lokal.use?.baseURL).toBe("http://localhost:3000");
  });

  it("macht übersprungene Tests rot und übernimmt den Rest der Basis (AK2)", async () => {
    const { basis, lokal } = await ladeKonfigurationen();

    expect(lokal.reporter).toEqual([
      ...(basis.reporter as unknown[]),
      ["./e2e/ci/skip-waechter.ts"],
    ]);
    expect(lokal).toMatchObject({ testDir: basis.testDir, projects: basis.projects });
  });

  it.each([
    ["Ziel-URL", "PLAYWRIGHT_BASE_URL", "https://example.com"],
    ["Stage INT", "NEXT_PUBLIC_STAGE", "int"],
  ])("lädt nicht bei nicht lokalem Ziel über %s (AK5)", async (_fall, name, wert) => {
    vi.stubEnv(name, wert);

    await expect(import("../../../playwright.lokal.config")).rejects.toThrow(/E2E_DATEN=1/);
  });
});
