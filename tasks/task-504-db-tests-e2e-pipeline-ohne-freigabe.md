# Task 504: db-tests-e2e-pipeline-ohne-freigabe

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
DB-Tests und einzelne E2E-Specs im automatischen Pipeline-Lauf ohne Freigabe ausführbar machen (#504).
Spec: `docs/specs/spec-504-db-tests-e2e-pipeline-ohne-freigabe.md`

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] AK1 Vitest-Lauf über das Skript führt die DB-Integrationstests mit aus
- [x] AK2 Benannte E2E-Specs laufen, auch datenanlegende
- [x] AK3 Container wird gestartet, eigene Testdatenbank frisch angelegt und migriert (E2E: geseedet), `tch_dev` unverändert
- [x] AK4 Nicht lokale `DATABASE_URL` führt zum Abbruch vor jeder Aktion
- [x] AK5 Nicht lokale E2E-Ziel-URL führt zum Abbruch
- [x] AK6 Skript gibt keine Werte aus `.env.local` aus
- [x] AK7 Belegter Port 3000 führt bei E2E zum Abbruch
- [x] AK8 Fehlschlag ergibt Exit-Code ungleich 0 mit genanntem Schritt
- [x] AK9 `/test` läuft im Pipeline-Lauf ohne Freigabe durch
- [x] AK10 Zwei Worktrees mit verschiedenen Migrationen stören sich nicht

## Technische Notizen
Entscheidung: [ADR-070](../docs/adr/070-lokale-tests-gegen-eigene-testdatenbank.md).

**Dateien:** `scripts/project/lokale-tests.sh` (nur Einstieg), `scripts/project/lokale-tests.ts` (Logik),
`scripts/project/tests/lokale-tests.test.ts`, `playwright.lokal.config.ts`; Doku in `docs/project/betrieb.md` und
`docs/factory/PROJECT-CONTEXT.md`. Keine Änderung an `.claude/` oder Factory-Dateien.

**Ablauf:** Argumente prüfen → `DATABASE_URL` vorhanden und lokal → Container → Testdatenbank neu anlegen → migrieren →
(E2E) seeden → Tests. Jeder Schritt bricht bei Fehler mit seinem Namen ab.

**Fallstricke:**
- `assertSafeTestDatabase` lässt eine fehlende `DATABASE_URL` außerhalb von CI durch: im Skript selbst abfangen.
- `docker compose up` im Worktree nimmt dessen Ordnernamen als Projektnamen, kollidiert dann mit
  `container_name: tch-gastro-db` und legt ein anderes Volume an. Deshalb: Datenbank erreichbar → nichts tun; Container
  vorhanden → `docker start`; sonst `docker compose --file <Haupt-Checkout>/docker-compose.yml up -d`. Danach auf
  Bereitschaft warten.
- `pnpm db:migrate` und `pnpm db:seed` nicht verwenden, sondern `drizzle-kit migrate` und `tsx db/seed.ts` mit gesetzter
  Umgebung (wie in `ci.yml`).
- `DROP DATABASE … WITH (FORCE)` über eine Verbindung zu `tch_dev`; der Name wird vorher gegen das Muster geprüft.
- `playwright.lokal.config.ts` per Spread erweitern, nicht per `defineConfig(base, …)` (siehe `playwright.ci.config.ts`).
- Fehler von `pg` nicht ungefiltert ausgeben (AK6).

**Testen ohne Infrastruktur:** Argumentprüfung, Namens- und URL-Ableitung, Löschschutz und Schrittfolge als reine Funktionen
bzw. mit injiziertem Prozess-Starter. AK1–AK3, AK7 und AK10 zusätzlich einmal echt gegen Docker belegen.

**Nachweise aus `/implement` (2027-01-01, echte Läufe gegen Docker):**
- AK1/AK3: `db` bei gestopptem Container: Container gestartet, 2390 Tests grün, keiner übersprungen. Der Dump von `tch_dev` war
  vor und nach den folgenden Läufen gleich. Der Zweig „Container fehlt ganz" (`docker compose … up`) ist nur per Unit-Test
  belegt; ein echter Lauf hätte das Löschen des vorhandenen Containers verlangt.
- AK2: `e2e` mit `auth.spec.ts` und `teilnehmer-anlegen.spec.ts` (datenanlegend): 6 Tests grün.
- AK5/AK7: Abbruch mit Exit-Code 1 bei fremder Ziel-URL und bei fremdem Server auf Port 3000.
- AK6: Ein Probe-`AUTH_SECRET` und Postgres-URLs kamen in der Ausgabe des E2E-Laufs nicht vor.
- AK10: gleichzeitiger Lauf mit einer Worktree-Kopie samt Zusatzmigration: 14 bzw. 15 Migrationen, die Zusatztabelle nur in
  der Kopie. Mit kaputter Migration: Exit-Code 1, kein Testlauf.
- AK9 bleibt offen bis zum `/test`-Schritt des automatischen Laufs (Spec, „Offene Fragen").

**Entscheidungen aus `/implement`:**
- Port 3000 prüft das Skript vor jeder Aktion; `next dev --port 3000` verhindert zusätzlich das Ausweichen auf 3001.
- Specs gehen als verankerte Regex an Playwright, weil es Dateiangaben als Muster auf den ganzen Pfad liest.
- Ein nicht lokales E2E-Ziel (AK5) fängt der vorhandene Schutz beim Laden der Playwright-Konfiguration ab: nach dem
  Vorbereiten der Testdatenbank, aber vor Server und Tests.

**Nacharbeit zum Review (Runde 1, alle Findings aus `review-504.md` umgesetzt):**
- Der feste Compose-Projektname ist entfallen: Das Skript nutzt die `docker-compose.yml` des Haupt-Checkouts. `docker compose
  config` nennt damit hier dasselbe Volume wie bisher; `up` bei fehlendem Container bleibt nur per Unit-Test belegt.
- Die Datenbank-Adapter haben Integrationstests (laufen mit `DATABASE_URL`, auch im CI-Job `test`). Zwei Mutationen (Löschschutz
  umgangen, `throw` bei verweigertem Zugriff entfernt) machen sie rot.
- Erneut echt gelaufen: `db` mit 2399 Tests, keiner übersprungen; `e2e` mit `auth` und `teilnehmer-anlegen`, 6 Tests grün.

**Nachweise aus `/test` (2027-01-01):**
- `db --coverage`: 145 Dateien, 2405 Tests grün, keiner übersprungen; 97,57 % Lines. `e2e` mit `auth.spec.ts`: 5 von 5 grün.
- AK9: Beide Modi liefen im Sub-Agenten ohne Freigabe (nicht interaktive Session, `Bash(bash scripts/*)`).
  `FACTORY_RUN_MODE` ließ sich nicht abfragen. Diese Task ändert nichts an der DB; laut Spec bestätigt das die erste Task mit
  DB-Änderung.

**Refactoring (`/refactor`, kein neues Verhalten):**
- `stelleDatenbankBereit` in `starteContainer` und `warteAufDatenbank` aufgeteilt; der boolesche Positionsparameter des
  Docker-Helfers ist jetzt `{ still: true }` (Review-Nitpick).
- Test `hauptCheckout`: die `git -c`-Optionen stehen in einer benannten Konstante (Review-Nitpick).
- Nicht geändert: Port 3000 steht weiter doppelt (Tests legen beide Stellen fest); die Nitpicks zu `forbidOnly`,
  Fehlerursache beim Warten, Doku und URL-Prüfung in Attrappen ändern Verhalten, Doku oder Testumfang.
- `db` mit 2405 Tests grün, keiner übersprungen; ESLint und `tsc --noEmit` ohne Befund.

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

## Offene Fragen
Keine.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->
Siehe [codify-504.md](codify-504.md): zwei Projekt-Lessons, ein Vorschlag an die Factory (nothra/dev-factory#173).

---
Branch: `fix/504-db-tests-e2e-pipeline-ohne-freigabe`
Erstellt: 2027-01-01 22:55

Blocker 2027-01-02: Pipeline pausiert – PUSH_GATE_BLOCKED: Untracked Wegwerf-Datei scripts/probe-504.tmp.ts (aus /security-review) blockiert den Commit: factory-commit.sh wuerde sie per git add -A mitnehmen, rm wurde nicht freigegeben. Bitte Datei loeschen und /pr-shepherd 504 neu starten. Codify-Lessons, security-504.md, codify-504.md und Task-Datei sind noch uncommittet; PR 505 bleibt Draft. (/architecture ausführen, dann Pipeline neu starten)

Blocker behoben 2027-01-02: die Wegwerf-Dateien wurden nach Freigabe durch den Benutzer gelöscht.

PR-Shepherd 2027-01-02: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.
