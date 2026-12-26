# Spec: E2E am PR gegen eigene Postgres-Datenbank (#483)

## Kontext

E2E-Tests laufen heute erst nach dem Merge (`deploy-gate.yml`, gegen INT). Ein Fehler fällt damit erst auf `main` auf
und friert die Produktion ein. Am PR prüft `ci.yml` nur Lint und Vitest.

Außerdem laufen viele Specs in keinem Gate: Von 45 Tests werden dort 14 ausgeführt und 31 übersprungen. Die
datenanlegenden Specs hängen an zwölf einzelnen Schaltern (`E2E_404`, `E2E_DETAILSEITE_369` …), die kein Workflow setzt.
Solche Specs veralten unbemerkt (`docs/project/lessons/testing.md`, Learnings aus #388, #403, #406).

**Probelauf (2026-12-26):** alle E2E-Specs mit gesetzten Schaltern, ohne die Capture-Spec, gegen einen
Produktions-Build und je Lauf ein frisches, migriertes und geseedetes `postgres:18-alpine` (lokal, macOS).

| Lauf | Parallele Worker | Ergebnis | Dauer |
|------|------------------|----------|-------|
| 1 | 1 | 44 grün, 1 übersprungen | 48 s |
| 2 | 2 | 44 grün, 1 übersprungen | 26 s |
| 3 | 4 | 44 grün, 1 übersprungen | 20 s |
| 4 | 4 | 44 grün, 1 übersprungen | 19 s |

Datenkollisionen traten nicht auf; der Build dauerte 20 s. Die Zeiten auf einem CI-Runner sind nicht gemessen.

**Entscheidung (Ralf, 2026-12-26):** Dieser Weg wird umgesetzt, #166 (Vercel-Preview mit ephemerem Neon-Branch) wird
geschlossen.

## Scope

**Inbegriffen:**
- E2E-Lauf an jedem PR gegen einen Produktions-Build der App und eine eigene, frische Postgres-Datenbank.
- Die datenanlegenden Specs laufen dort mit.
- Schutz davor, dass eine Spec am PR unbemerkt übersprungen wird.
- Doku: `docs/project/betrieb.md`, README (Gates) und die Kopfkommentare der Specs, soweit sie danach nicht mehr stimmen.

**Nicht inbegriffen:**
- Änderungen am Deploy-Gate. INT bleibt die Probe nach dem Merge für Vercel-Build, Neon-Treiber und
  anonymisierte Produktionsdaten. Das alles prüft der neue Lauf nicht.
- `e2e/anleitung-veranstalter.spec.ts` (`CAPTURE_ANLEITUNG`): Sie erzeugt Bilder im Repo und bleibt ein manuelles Werkzeug.
- Neue E2E-Specs für noch ungetestete Funktionen, weitere Browser.
- `strict`-Einstellung des Rulesets; Kopplung des Deploy-Gates an Lint und Tests.
- DB-Integrationstests in CI (#357, erledigt mit #482).

## Akzeptanzkriterien

**Lauf am PR**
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

**Vollständigkeit**
- [ ] **AK6** GIVEN ein E2E-Lauf am PR WHEN er endet THEN wurden alle Tests unter `e2e/` ausgeführt, ausgenommen allein die
      Capture-Spec.
- [ ] **AK7** GIVEN ein Test außer der Capture-Spec wird am PR übersprungen (z. B. neue Spec mit nicht gesetztem
      Schalter, fehlende Login-Daten) WHEN der Lauf endet THEN ist der Check rot und nennt den übersprungenen Test.
- [ ] **AK8** GIVEN parallele Ausführung mit der in CI genutzten Worker-Zahl WHEN der Lauf fünfmal nacheinander auf je
      frischer Datenbank läuft THEN ist er jedes Mal grün, ohne dass ein Test eine Wiederholung braucht.

**Bestehende Läufe bleiben**
- [ ] **AK9** GIVEN das Deploy-Gate nach dem Merge WHEN E2E gegen INT läuft THEN werden dort wie bisher keine
      datenanlegenden Specs ausgeführt.
- [ ] **AK10** GIVEN ein lokaler `pnpm test:e2e` ohne weitere Angaben WHEN er läuft THEN legt er wie bisher keine Daten in
      der geteilten lokalen Datenbank an; die datenanlegenden Specs lassen sich lokal weiterhin gezielt starten.

## Fehlerszenarien

- [ ] **FS1** GIVEN Build, Migration oder Seed schlägt fehl WHEN der Lauf weitergeht THEN ist der Check rot, und die
      E2E-Specs starten nicht.
- [ ] **FS2** GIVEN die App startet nicht oder antwortet nicht WHEN die Wartezeit abläuft THEN ist der Check rot, statt
      unbegrenzt zu hängen.
- [ ] **FS3** GIVEN ein E2E-Test schlägt am PR fehl WHEN der Lauf endet THEN ist der Playwright-Report als Artefakt
      abrufbar.

## Schritte rund um den Merge

Kein Akzeptanzkriterium, weil sie erst mit oder nach dem Merge möglich sind. Beides macht Ralf oder gibt es frei:

1. Den neuen Check in `protect-main` als Required Check eintragen. Offene PRs ohne diesen Job sind danach bis zu ihrem
   Rebase blockiert.
2. #166 als „nicht geplant" schließen, mit Verweis auf #483. Nicht per `Closes` im PR, das würde es als erledigt markieren.

## Offene Fragen

Keine. Die technischen Fragen (Job-Schnitt, Schalter, Skip-Erkennung, Produktions-Build, Wiederholungen) entscheidet
[ADR-065](../adr/065-e2e-am-pr-gegen-wegwerf-postgres.md).
