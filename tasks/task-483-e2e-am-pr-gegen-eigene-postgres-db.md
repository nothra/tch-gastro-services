# Task 483: e2e-am-pr-gegen-eigene-postgres-db

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Jeder PR führt die E2E-Specs, inklusive der datenanlegenden, gegen einen Produktions-Build und eine eigene, frische
Postgres-Datenbank aus. INT bleibt die Probe nach dem Merge.

Spec: [`docs/specs/spec-483-e2e-am-pr-gegen-eigene-postgres-db.md`](../docs/specs/spec-483-e2e-am-pr-gegen-eigene-postgres-db.md)

## Akzeptanzkriterien
- [x] **AK1** GIVEN ein PR gegen `main` WHEN er geöffnet oder aktualisiert wird THEN baut die CI die App als
      Produktions-Build und führt die E2E-Specs dagegen aus.
- [x] **AK2** GIVEN ein E2E-Lauf am PR WHEN er startet THEN nutzt er eine nur für diesen Lauf angelegte, vollständig
      migrierte und geseedete Postgres-Datenbank derselben Major-Version wie lokal.
- [x] **AK3** GIVEN ein E2E-Lauf am PR WHEN er läuft THEN braucht er kein Repository-Secret und greift nicht auf INT oder
      PRD zu.
- [x] **AK4** GIVEN ein PR, der eine E2E-geprüfte Funktion bricht WHEN der Lauf endet THEN ist der Check rot.
- [x] **AK5** GIVEN der Check am PR WHEN er gemeldet wird THEN hat er einen festen, eigenen Namen und wird bei jedem PR
      gemeldet, auch bei reinen Doku-PRs. (Voraussetzung für einen Required Check: Ein nie gemeldeter Check blockiert den
      Merge dauerhaft.)
- [x] **AK6** GIVEN ein E2E-Lauf am PR WHEN er endet THEN wurden alle Tests unter `e2e/` ausgeführt, ausgenommen allein die
      Capture-Spec.
- [x] **AK7** GIVEN ein Test außer der Capture-Spec wird am PR übersprungen (z. B. neue Spec mit nicht gesetztem
      Schalter, fehlende Login-Daten) WHEN der Lauf endet THEN ist der Check rot und nennt den übersprungenen Test.
- [x] **AK8** GIVEN parallele Ausführung mit der in CI genutzten Worker-Zahl WHEN der Lauf fünfmal nacheinander auf je
      frischer Datenbank läuft THEN ist er jedes Mal grün, ohne dass ein Test eine Wiederholung braucht.
- [x] **AK9** GIVEN das Deploy-Gate nach dem Merge WHEN E2E gegen INT läuft THEN werden dort wie bisher keine
      datenanlegenden Specs ausgeführt.
- [x] **AK10** GIVEN ein lokaler `pnpm test:e2e` ohne weitere Angaben WHEN er läuft THEN legt er wie bisher keine Daten in
      der geteilten lokalen Datenbank an; die datenanlegenden Specs lassen sich lokal weiterhin gezielt starten.
- [x] **FS1** GIVEN Build, Migration oder Seed schlägt fehl WHEN der Lauf weitergeht THEN ist der Check rot, und die
      E2E-Specs starten nicht.
- [x] **FS2** GIVEN die App startet nicht oder antwortet nicht WHEN die Wartezeit abläuft THEN ist der Check rot, statt
      unbegrenzt zu hängen.
- [x] **FS3** GIVEN ein E2E-Test schlägt am PR fehl WHEN der Lauf endet THEN ist der Playwright-Report als Artefakt
      abrufbar.

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
Entscheidungen: [ADR-065](../docs/adr/065-e2e-am-pr-gegen-wegwerf-postgres.md).

Reihenfolge für `/implement`:

1. **Skip-Wächter** (Playwright-Reporter, z. B. `e2e/ci/`) test-first. `onEnd` darf `{ status: "failed" }` zurückgeben, das
   bestimmt den Exit-Code. Vitest schließt `e2e/**` aus, der Unit-Test muss also außerhalb liegen.
2. **Helfer für `E2E_DATEN`** unter `e2e/helpers/`, inkl. Abbruch bei nicht lokalem Ziel. Den Host aus der geparsten URL lesen;
   `isLocal` in `playwright.config.ts` ist nur ein `includes("localhost")`. Danach die zwölf Schalter in den Specs ersetzen und die
   Kopfkommentare anpassen. Die `*_SUFFIX`-Variablen bleiben.
3. **`playwright.ci.config.ts`** nach der Tabelle in ADR-065.
4. **Job `e2e`** in `ci.yml`. Env für Build und Laufzeit: `NEXT_PUBLIC_STAGE=dev` (wird beim Build eingebettet), `DATABASE_URL`,
   `AUTH_URL=http://localhost:3000`, `AUTH_TRUST_HOST=true`; `AUTH_SECRET` und `SEED_ADMIN_*` per Zufall. Migration und Seed direkt
   aufrufen (`pnpm exec drizzle-kit migrate`, `pnpm exec tsx db/seed.ts`), die `db:*`-Skripte laden `.env.local`.
5. **Verdrahtungs-Test** in der Projekt-Suite nach dem Muster `scripts/project/tests/ci-db-tests.sh`: Image wie
   `docker-compose.yml`, keine `secrets.`, Schrittfolge, CI-Config wird genutzt, `E2E_DATEN` nicht in `deploy-gate.yml`.
6. **Doku:** `docs/project/betrieb.md`, README, Lesson-Verweise auf die alten Schalter, soweit sie Anleitung sind.
7. **Nachweise:** AK4/AK7 einmal am PR rot zeigen (Wegwerf-Commit oder lokal mit der CI-Config), AK8 mit fünf Läufen.

- Probelauf 2026-12-26: 4 × 44 Tests grün mit 1, 2, 4 und 4 Workern, keine Datenkollisionen (Details in der Spec).
- Mit bzw. nach dem Merge: Check in `protect-main` eintragen, #166 als „nicht geplant" schließen (durch Ralf oder nach Freigabe).

### Stand nach `/implement` (2026-12-26)

- **Nachweis AK4/AK7:** lokaler Lauf mit `playwright.ci.config.ts` gegen den Produktions-Build, ohne Datenbank, Schalter und
  Login-Daten: 44 Tests, 2 bestanden, 1 fehlgeschlagen (ohne Wiederholung), 41 übersprungen und vom Wächter einzeln
  genannt, Exit 1. Dass allein übersprungene Tests den Lauf rot machen, belegt `e2e-skip-waechter.test.ts`.
- **AK3, AK9, FS1, FS2** sind über Verdrahtung und Konfiguration belegt (`ci-e2e-tests.sh`, `e2e-ci-config.test.ts`), **AK10**
  über `e2e-daten-schalter.test.ts`; keiner davon durch einen echten Fehlerfall in CI.
- AK1, AK2, AK5, AK6, AK8 und FS3 waren hier noch offen, belegt unter „Nachweise am PR #485".
- Der Abbruch bei nicht lokalem Ziel prüft die Ziel-URL (ADR-065 §6), nicht `DATABASE_URL`. Ein lokaler Server mit einer
  INT-Datenbank würde nicht erkannt.

### Nacharbeit nach Review-Runde 1 (2026-12-26)

- **Schalter-Test umgekehrt:** `e2e-daten-schalter.test.ts` zählt jetzt die Specs **ohne** Schalter auf. Mutationsbeleg: Eine
  neue Spec ohne `nurMitDatenSchalter()` macht den Test rot.
- **Report bleibt erhalten:** Der `--list`-Aufruf in `e2e-ci-config.test.ts` nutzt `--reporter=list` und prüft den Exit-Code.
  Vorher endete er mit Exit 1 und schrieb `playwright-report/` neu; beides per Lauf bestätigt.
- **`playwright.config.ts`** nutzt für „lokal" dieselbe Host-Prüfung wie der Datenschalter. Neu: Bei
  `PLAYWRIGHT_BASE_URL=http://127.0.0.1:…` startet Playwright den Dev-Server. Der Standardlauf ist unverändert.
- **Für `/refactor` übrig:** doppelte Service-Prüfungen in `ci-db-tests.sh`/`ci-e2e-tests.sh` und die gleichlautende
  Schalter-Begründung in den Kopfkommentaren der zwölf Specs.

### Nachweise am PR #485 (2026-12-26)

- **AK8:** fünf Läufe auf demselben Dateistand (`4bc05d5` = `f32ee15`), je eigene Datenbank, 2 Worker, `retries: 0`: jedes
  Mal 44 von 44 Tests grün (42 bis 47 s). CI-Runs 52011185339 (Versuche 1–3) und 52011580643 (Versuche 1–2). Die beiden Runs
  liefen teilweise gleichzeitig statt streng nacheinander; Runner und Datenbank sind je Lauf getrennt.
- **AK1, AK2, AK6:** dieselben Läufe: Build, Migration und Seed, danach alle 44 Tests ohne die Capture-Spec.
- **AK4, AK7, FS3:** Wegwerf-Commit `b401726` (mit `f32ee15` entfernt), Run 52011354433: 1 Test fehlgeschlagen, 1 übersprungen
  und vom Wächter genannt, Check rot, Artefakt `playwright-report` heruntergeladen.
- **AK5:** Der Check `e2e` meldet sich am PR. Für reine Doku-PRs belegt das nur die Verdrahtung (kein Filter am Trigger, kein
  `if` am Job, geprüft in `ci-e2e-tests.sh`); einen solchen PR gab es noch nicht.
- **Logs je Versuch lesen:** `gh run view <run> --attempt <n> --log`. Mit `--job <id>` kam für ältere Versuche das Log des
  letzten Versuchs.

### Refactoring (2026-12-26)

Ohne neues Verhalten:

- Die Service-Prüfungen der Jobs `test` und `e2e` liegen in `assert_ci_postgres_service` (`run-project-tests.sh`).
- Die Schalter-Begründung steht nur noch in `e2e/helpers/daten.ts`; die zwölf Specs verweisen darauf.
- `scripts/project/tests/e2e-specs.ts` listet die Specs für beide Vitest-Dateien; ein Testname an den Regex angepasst.

### PR-Shepherd (2026-12-26)

PR-Shepherd 2026-12-26: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

## Offene Fragen
Keine.

## Review-Findings
Runde 1: NEEDS_REWORK, keine kritischen, drei wichtige Findings, zwei behoben, das dritte (fehlende Nachweise) am PR #485
belegt.

Runde 2: [`review-483.md`](review-483.md) – APPROVED, keine kritischen oder wichtigen Findings im Scope, 13 Nitpicks.
Außerhalb des Scopes: #486 (Datenschalter prüft `DATABASE_URL` nicht).

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->
Report: [`codify-483.md`](codify-483.md). Factory-Lessons: nothra/dev-factory#151, nothra/dev-factory#152.

---
Branch: `feature/483-e2e-am-pr-gegen-eigene-postgres-db`
Erstellt: 2026-12-26 21:40
