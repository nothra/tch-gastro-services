# Task 483: e2e-am-pr-gegen-eigene-postgres-db

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Jeder PR führt die E2E-Specs, inklusive der datenanlegenden, gegen einen Produktions-Build und eine eigene, frische
Postgres-Datenbank aus. INT bleibt die Probe nach dem Merge.

Spec: [`docs/specs/spec-483-e2e-am-pr-gegen-eigene-postgres-db.md`](../docs/specs/spec-483-e2e-am-pr-gegen-eigene-postgres-db.md)

## Akzeptanzkriterien
- [ ] **AK1** GIVEN ein PR gegen `main` WHEN er geöffnet oder aktualisiert wird THEN baut die CI die App als
      Produktions-Build und führt die E2E-Specs dagegen aus.
- [ ] **AK2** GIVEN ein E2E-Lauf am PR WHEN er startet THEN nutzt er eine nur für diesen Lauf angelegte, vollständig
      migrierte und geseedete Postgres-Datenbank derselben Major-Version wie lokal.
- [ ] **AK3** GIVEN ein E2E-Lauf am PR WHEN er läuft THEN braucht er kein Repository-Secret und greift nicht auf INT oder
      PRD zu.
- [ ] **AK4** GIVEN ein PR, der eine E2E-geprüfte Funktion bricht WHEN der Lauf endet THEN ist der Check rot.
- [ ] **AK5** GIVEN der Check am PR WHEN er gemeldet wird THEN hat er einen festen, eigenen Namen und wird bei jedem PR
      gemeldet, auch bei reinen Doku-PRs. (Voraussetzung für einen Required Check: Ein nie gemeldeter Check blockiert den
      Merge dauerhaft.)
- [ ] **AK6** GIVEN ein E2E-Lauf am PR WHEN er endet THEN wurden alle Tests unter `e2e/` ausgeführt, ausgenommen allein die
      Capture-Spec.
- [ ] **AK7** GIVEN ein Test außer der Capture-Spec wird am PR übersprungen (z. B. neue Spec mit nicht gesetztem
      Schalter, fehlende Login-Daten) WHEN der Lauf endet THEN ist der Check rot und nennt den übersprungenen Test.
- [ ] **AK8** GIVEN parallele Ausführung mit der in CI genutzten Worker-Zahl WHEN der Lauf fünfmal nacheinander auf je
      frischer Datenbank läuft THEN ist er jedes Mal grün, ohne dass ein Test eine Wiederholung braucht.
- [ ] **AK9** GIVEN das Deploy-Gate nach dem Merge WHEN E2E gegen INT läuft THEN werden dort wie bisher keine
      datenanlegenden Specs ausgeführt.
- [ ] **AK10** GIVEN ein lokaler `pnpm test:e2e` ohne weitere Angaben WHEN er läuft THEN legt er wie bisher keine Daten in
      der geteilten lokalen Datenbank an; die datenanlegenden Specs lassen sich lokal weiterhin gezielt starten.
- [ ] **FS1** GIVEN Build, Migration oder Seed schlägt fehl WHEN der Lauf weitergeht THEN ist der Check rot, und die
      E2E-Specs starten nicht.
- [ ] **FS2** GIVEN die App startet nicht oder antwortet nicht WHEN die Wartezeit abläuft THEN ist der Check rot, statt
      unbegrenzt zu hängen.
- [ ] **FS3** GIVEN ein E2E-Test schlägt am PR fehl WHEN der Lauf endet THEN ist der Playwright-Report als Artefakt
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

## Offene Fragen
Keine.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/483-e2e-am-pr-gegen-eigene-postgres-db`
Erstellt: 2026-12-26 21:40
