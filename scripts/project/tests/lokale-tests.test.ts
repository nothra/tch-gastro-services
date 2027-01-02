// @vitest-environment node
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "pg";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  beschreibeFehler,
  echteWerkzeuge,
  fuehreLokaleTestsAus,
  hauptCheckout,
  istPortBelegt,
  istZugriffVerweigert,
  leseAufruf,
  nameDerTestdatenbank,
  sqlZumNeuanlegen,
  urlDerTestdatenbank,
  type Werkzeuge,
} from "../lokale-tests";

// Lokale DB- und E2E-Läufe ohne Freigabe (#504, ADR-070). Alles hier läuft ohne Docker; nur der Integrationstest der
// Datenbank-Adapter braucht eine Datenbank und wird ohne DATABASE_URL übersprungen.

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
  ])("ersetzt in der URL nur den Datenbanknamen: %s", (url) => {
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

describe("Fehler", () => {
  it("nennen nur Code oder Typ, nie die Meldung (AK6)", () => {
    const fehler = Object.assign(new Error(`failed for ${LOKALE_URL}`), { code: "42501" });

    expect(beschreibeFehler(fehler)).toBe("Code 42501");
    expect(beschreibeFehler(new TypeError(LOKALE_URL))).toBe("TypeError ohne Fehlercode");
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

  // Ein Server kann allein auf der IPv6-Schleife lauschen; er zählt genauso als fremder Server.
  it("erkennt auch einen Server, der nur auf ::1 lauscht (AK7)", async () => {
    server = createServer();
    await new Promise<void>((fertig) => server!.listen(0, "::1", fertig));
    const { port } = server.address() as { port: number };

    expect(await istPortBelegt(port)).toBe(true);
  });
});

describe("starte", () => {
  const { starte } = echteWerkzeuge;
  const node = (code: string) =>
    starte(process.execPath, ["-e", code], process.env, { still: true });

  it("liefert den Exit-Code des Kommandos", () => {
    expect(node("process.exit(3)")).toBe(3);
    expect(node("")).toBe(0);
  });

  it("unterscheidet ein fehlendes Programm und ein Signal von einem roten Test (AK8)", () => {
    expect(() => starte("gibt-es-nicht-504", [], process.env, { still: true })).toThrow(
      /gibt-es-nicht-504.*ENOENT/,
    );
    expect(() => node("process.kill(process.pid, 'SIGKILL')")).toThrow(/SIGKILL/);
  });
});

describe("hauptCheckout", () => {
  let ordner: string;
  beforeEach(() => {
    // Im pre-push-Hook gesetzt: zeigte sonst auf dieses Repo statt auf das Wegwerf-Repo.
    for (const name of Object.keys(process.env).filter((key) => key.startsWith("GIT_"))) {
      vi.stubEnv(name, undefined);
    }
    ordner = realpathSync(mkdtempSync(join(tmpdir(), "lokale-tests-")));
  });
  afterEach(() => {
    rmSync(ordner, { recursive: true, force: true });
    vi.unstubAllEnvs();
  });

  it("ist im Haupt-Checkout und im Worktree derselbe Ordner", () => {
    const haupt = join(ordner, "Mein Klon");
    const worktree = join(ordner, "worktree");
    const git = (...argumente: string[]) => {
      const { status, stderr } = spawnSync("git", argumente, { encoding: "utf8" });
      expect(status, stderr).toBe(0);
    };
    // Unabhängig von der Git-Konfiguration des Rechners: eigener Autor, keine Signatur, keine Hooks.
    const eigeneKonfiguration = [
      "user.name=fixture",
      "user.email=fixture@example.test",
      "commit.gpgsign=false",
      "core.hooksPath=/dev/null",
    ].flatMap((eintrag) => ["-c", eintrag]);

    git("init", "--quiet", haupt);
    git("-C", haupt, ...eigeneKonfiguration, "commit", "--quiet", "--allow-empty", "-m", "fixture");
    git("-C", haupt, "worktree", "add", "--quiet", "--detach", worktree);

    expect(hauptCheckout(haupt)).toBe(haupt);
    expect(hauptCheckout(worktree)).toBe(haupt);
  });

  it("bricht außerhalb eines Git-Repos ab", () => {
    expect(() => hauptCheckout(ordner)).toThrow(/Haupt-Checkout/);
  });
});

// Der einzige löschende Code, gegen eine echte Datenbank. Arbeitet nur auf eigenen, zufälligen Namen.
describe.skipIf(!process.env.DATABASE_URL)("Datenbank-Adapter (integration)", () => {
  const url = process.env.DATABASE_URL!;
  const name = `tch_test_${randomBytes(4).toString("hex")}`;
  const fremd = `tch_fremd_${randomBytes(4).toString("hex")}`;

  async function frage(ziel: string, sql: string) {
    const client = new Client({ connectionString: ziel });
    await client.connect();
    try {
      return (await client.query(sql)).rows;
    } finally {
      await client.end();
    }
  }
  const tabelle = async (datenbank: string) =>
    (await frage(urlDerTestdatenbank(url, datenbank), "SELECT to_regclass('bestand') AS name"))[0]
      .name;

  afterEach(async () => {
    await frage(url, `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await frage(url, `DROP DATABASE IF EXISTS "${fremd}" WITH (FORCE)`);
  });

  it("legt die Testdatenbank an und beim nächsten Lauf leer neu an (AK3)", async () => {
    await echteWerkzeuge.legeDatenbankNeuAn(url, name);
    await frage(urlDerTestdatenbank(url, name), "CREATE TABLE bestand (id int)");
    expect(await tabelle(name)).toBe("bestand");

    await echteWerkzeuge.legeDatenbankNeuAn(url, name);

    expect(await tabelle(name)).toBeNull();
  });

  it("rührt eine Datenbank mit fremdem Namen nicht an (AK3)", async () => {
    await frage(url, `CREATE DATABASE "${fremd}"`);
    await frage(urlDerTestdatenbank(url, fremd), "CREATE TABLE bestand (id int)");

    await expect(echteWerkzeuge.legeDatenbankNeuAn(url, fremd)).rejects.toThrow(
      /kein Name einer Testdatenbank/,
    );

    expect(await tabelle(fremd)).toBe("bestand");
  });

  it("unterscheidet erreichbar und verweigert", async () => {
    expect(await echteWerkzeuge.istDatenbankErreichbar(url)).toBe(true);
    await expect(
      echteWerkzeuge.istDatenbankErreichbar(urlDerTestdatenbank(url, name)),
    ).rejects.toMatchObject({ code: "3D000" });
  });
});

describe("istDatenbankErreichbar", () => {
  it("meldet einen Port ohne Server als nicht erreichbar", async () => {
    const server = createServer();
    await new Promise<void>((fertig) => server.listen(0, "127.0.0.1", fertig));
    const { port } = server.address() as { port: number };
    await new Promise((fertig) => server.close(fertig));

    expect(
      await echteWerkzeuge.istDatenbankErreichbar(`postgresql://fixture@127.0.0.1:${port}/x`),
    ).toBe(false);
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
        hauptCheckout: () => "/ws/Mein Klon",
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
    const lauf = baueLauf({ erreichbar: [false, true] });

    await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(lauf.umgebungen).not.toHaveLength(0);
    for (const { DATABASE_URL } of lauf.umgebungen) {
      expect(new Client({ connectionString: DATABASE_URL }).database).toBe(TESTDATENBANK);
    }
  });

  it("seedet für E2E und startet genau die benannten Specs (AK2)", async () => {
    const lauf = baueLauf();

    const code = await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(0);
    const migriert = lauf.schritte.indexOf("pnpm exec drizzle-kit migrate");
    expect(migriert).toBeGreaterThan(-1);
    expect(lauf.schritte.indexOf("pnpm exec tsx db/seed.ts")).toBeGreaterThan(migriert);
    const [, filter] = lauf.schritte.at(-1)!.split("--config playwright.lokal.config.ts ");
    expect(resolve(REPO_ROOT, "e2e/auth.spec.ts")).toMatch(new RegExp(filter));
    expect(resolve(REPO_ROOT, "e2e/auth.spec.tsx")).not.toMatch(new RegExp(filter));
    expect(resolve(REPO_ROOT, "x/e2e/auth.spec.ts")).not.toMatch(new RegExp(filter));
  });

  it("startet bei mehreren Specs genau diese (AK2)", async () => {
    const lauf = baueLauf();
    const specs = ["e2e/auth.spec.ts", "e2e/navigation.spec.ts"];

    await fuehreLokaleTestsAus(["e2e", ...specs], umgebung, REPO_ROOT, lauf.werkzeuge);

    // Jede Angabe beginnt mit dem Anker `^`; der Repo-Pfad selbst kann Leerzeichen enthalten.
    const [, angaben] = lauf.schritte.at(-1)!.split("--config playwright.lokal.config.ts ");
    const filter = angaben.split(/ (?=\^)/).map((angabe) => new RegExp(angabe));
    expect(filter).toHaveLength(specs.length);
    specs.forEach((spec, i) => expect(resolve(REPO_ROOT, spec)).toMatch(filter[i]));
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

  // Compose leitet Projekt und Volume aus dem Ordner der Datei ab: dieselben wie bei `pnpm db:up` im Haupt-Checkout.
  it("legt einen fehlenden Container mit der Compose-Datei des Haupt-Checkouts an (AK3)", async () => {
    const lauf = baueLauf({ erreichbar: [false, true], scheitertBei: "container inspect" });

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(0);
    expect(lauf.schritte).toContain("docker compose --file /ws/Mein Klon/docker-compose.yml up -d");
  });

  it("nennt bei verweigertem Zugriff .env.local und startet keinen Container (AK8)", async () => {
    const lauf = baueLauf();
    lauf.werkzeuge.istDatenbankErreichbar = async () => {
      throw Object.assign(new Error(LOKALE_URL), { code: "28P01" });
    };

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(1);
    expect(lauf.schritte).toEqual([]);
    expect(lauf.meldungen.at(-1)).toMatch(/„Datenbank bereitstellen“.*28P01.*\.env\.local/);
    expect(lauf.meldungen.join("\n")).not.toContain(KENNWORT);
  });

  it.each([
    ["Docker", { erreichbar: [false], scheitertBei: "docker info" }, /Docker läuft nicht/],
    ["Containerstart", { erreichbar: [false], scheitertBei: "docker start" }, /startet nicht/],
    ["Bereitschaft", { erreichbar: [false] }, /nicht bereit/],
  ])("bricht ohne Tests ab, wenn es hier scheitert: %s (AK8)", async (_fall, lage, meldung) => {
    const lauf = baueLauf(lage);

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(1);
    expect(lauf.meldungen.join("\n")).toMatch(meldung);
    expect(lauf.schritte.join("\n")).not.toMatch(/neu anlegen|drizzle-kit|vitest/);
  });

  it.each([
    ["drizzle-kit", "Migrieren"],
    ["seed.ts", "Seeden"],
    ["playwright", "E2E-Tests"],
  ])("endet beim Fehlschlag von %s und nennt „%s“ (AK8)", async (kommando, schritt) => {
    const lauf = baueLauf({ scheitertBei: kommando });

    const code = await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(1);
    expect(lauf.schritte.at(-1)).toContain(kommando);
    expect(lauf.meldungen.at(-1)).toContain(`„${schritt}“`);
  });

  it("endet bei rotem Vitest-Lauf mit Exit-Code 1 und nennt „Vitest“ (AK1, AK8)", async () => {
    const lauf = baueLauf({ scheitertBei: "vitest" });

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(1);
    expect(lauf.meldungen.at(-1)).toContain("„Vitest“");
    const vitest = lauf.umgebungen.at(-1)!;
    expect(new Client({ connectionString: vitest.DATABASE_URL }).database).toBe(TESTDATENBANK);
  });

  it("nennt den Schritt auch, wenn ein Kommando gar nicht startet (AK6, AK8)", async () => {
    const lauf = baueLauf();
    lauf.werkzeuge.starte = () => {
      throw Object.assign(new Error(LOKALE_URL), { code: "ENOENT" });
    };

    const code = await fuehreLokaleTestsAus(DB_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    expect(code).toBe(1);
    expect(lauf.meldungen.at(-1)).toMatch(/„Migrieren“.*ENOENT/);
    expect(lauf.meldungen.join("\n")).not.toContain(KENNWORT);
  });

  it("gibt bei einem E2E-Abbruch weder URL noch Passwort oder Secret aus (AK6)", async () => {
    const lauf = baueLauf({ scheitertBei: "playwright" });

    await fuehreLokaleTestsAus(E2E_LAUF, umgebung, REPO_ROOT, lauf.werkzeuge);

    const { DATABASE_URL, AUTH_SECRET, SEED_ADMIN_PASSWORD } = lauf.umgebungen.at(-1)!;
    const ausgabe = lauf.meldungen.join("\n");
    const geheim = [KENNWORT, umgebung.AUTH_SECRET, DATABASE_URL, AUTH_SECRET, SEED_ADMIN_PASSWORD];
    for (const wert of geheim) {
      expect(wert).toBeTruthy();
      expect(ausgabe).not.toContain(wert);
    }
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
    ["nicht lokal", ENTFERNTE_URL, /nicht auf eine lokale Datenbank.*Pflicht/],
    ["per host-Parameter umgelenkt", `${LOKALE_URL}?host=db.invalid`, /Pflicht/],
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
