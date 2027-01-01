# Spec: DB-Tests und E2E im Pipeline-Lauf ohne Freigabe (#504)

## Kontext

Im automatischen Lauf (`run-pipeline.sh`) brauchen `pnpm dotenv -e .env.local -- vitest run` und
`pnpm test:e2e <spec>` eine Freigabe, die niemand erteilen kann. `/test` kann den Haken „Tests vollständig" nicht
setzen, die Pipeline hält an (Task 387, Task 502). Vorab erlaubt ist `bash scripts/*`.

## Scope

**Inbegriffen:**
- Ein Projekt-Skript unter `scripts/project/`, das ohne Rückfrage aufrufbar ist und (a) die Vitest-Suite samt
  DB-Integrationstests und (b) einzeln benannte E2E-Specs ausführt.
- Das Skript bereitet die Datenbank selbst vor: Container starten, eigene Testdatenbank je Worktree frisch anlegen,
  migrieren und für E2E seeden (Entscheidung des Entwicklers, 2027-01-01, ADR-070).
- Prüfung, dass nur lokale Ziele erreicht werden.
- Doku des Aufrufs in den TCH-Dateien, die `/implement` und `/test` lesen (`PROJECT-CONTEXT.md`,
  `docs/project/betrieb.md`).

**Nicht inbegriffen:**
- Änderungen an `.claude/`, an Factory-Dateien (`factory.lock`) oder an den Skills.
- Läufe gegen INT oder PRD.
- Der volle E2E-Lauf aller Specs (bleibt beim PR-Job `e2e`).
- Verändern oder Zurücksetzen der Entwicklungsdatenbank `tch_dev`; Aufräumen alter Testdatenbanken.
- Installation von Docker oder Playwright-Browsern.

## Akzeptanzkriterien

- [ ] **AK1** GIVEN eine gültige `.env.local` WHEN das Skript für die Vitest-Suite aufgerufen wird THEN laufen die
      DB-Integrationstests mit (keiner wird wegen fehlender `DATABASE_URL` übersprungen).
- [ ] **AK2** GIVEN ein oder mehrere benannte Specs unter `e2e/` WHEN das Skript für E2E aufgerufen wird THEN laufen
      genau diese, auch datenanlegende, ohne übersprungen zu werden.
- [ ] **AK3** GIVEN ein gestoppter oder fehlender Datenbank-Container WHEN das Skript läuft THEN startet es ihn, wartet
      auf Bereitschaft, legt die Testdatenbank des Worktrees frisch an, migriert sie (für E2E auch Seed) und führt erst
      dann die Tests aus. `tch_dev` bleibt unverändert.
- [ ] **AK4** GIVEN eine wirksame `DATABASE_URL`, die nicht lokal im Sinne von `db/test-database-guard.ts` ist (aus
      `.env.local` oder aus der Shell) WHEN das Skript läuft THEN bricht es ab, bevor es migriert, seedet, testet
      oder einen Server startet.
- [ ] **AK5** GIVEN eine nicht lokale E2E-Ziel-URL WHEN das Skript für E2E läuft THEN bricht es ab, bevor ein Server oder
      Test startet.
- [ ] **AK6** GIVEN ein beliebiger Lauf, auch ein Abbruch WHEN das Skript etwas ausgibt THEN enthält die Ausgabe des
      Skripts weder `DATABASE_URL` noch Passwort oder Secret aus `.env.local`.
- [ ] **AK7** GIVEN Port 3000 ist bereits belegt WHEN das Skript für E2E läuft THEN bricht es ab, statt den fremden
      Server wiederzuverwenden (er kann anderen Code oder eine andere Datenbank haben).
- [ ] **AK8** GIVEN ein fehlschlagender Test oder Vorbereitungsschritt WHEN das Skript endet THEN ist der Exit-Code
      ungleich 0, und die Meldung nennt den Schritt.
- [ ] **AK9** GIVEN ein nicht interaktiver Pipeline-Lauf mit den Rechten aus `.claude/settings.json` WHEN `/test`
      bei einer Task mit DB-Änderung läuft THEN führt es DB-Tests und betroffene E2E-Specs über das Skript ohne
      Freigabe und ohne manuelles Nachholen aus.
- [ ] **AK10** GIVEN zwei Worktrees mit verschiedenen Migrationen WHEN das Skript in beiden läuft THEN entspricht das
      Schema jeweils genau den Migrationen des eigenen Branches.

## Fehlerszenarien

- [ ] Docker läuft nicht → Abbruch mit Hinweis, kein Überspringen der Tests.
- [ ] `.env.local` oder `DATABASE_URL` fehlt → Abbruch mit Hinweis, ohne Werte auszugeben.
- [ ] Migration schlägt fehl → keine Tests.
- [ ] Angegebene Spec existiert nicht oder Argument liegt außerhalb von `e2e/` → Abbruch; frei wählbare Argumente
      werden nicht an andere Kommandos durchgereicht.

## Offene Fragen

Keine. Geklärt in [ADR-070](../adr/070-lokale-tests-gegen-eigene-testdatenbank.md): eigene Testdatenbank je Worktree.
AK9 wird am `/test`-Schritt des automatischen Laufs dieser Task nachgewiesen (das Skript läuft dort ohne Freigabe); der
erste Lauf einer Task mit DB-Änderung bestätigt es danach.
