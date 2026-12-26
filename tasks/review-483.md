# Review: Task 483

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)
- [x] [qualitaet, architektur] `scripts/project/tests/e2e-daten-schalter.test.ts:56-73` – Der Test vergleicht die Specs mit `nurMitDatenSchalter()` per `toEqual` mit einer festen Liste von zwölf Dateinamen. Eine neue, korrekt geschaltete Spec macht damit den Check `test` rot, obwohl `docs/project/betrieb.md:53` sagt „Mehr ist nicht nötig“. Vergisst eine neue datenanlegende Spec den Schalter, bleibt der Test dagegen grün, und sie schreibt nach dem Merge im Deploy-Gate gegen INT. Vorschlag: umkehren und nur die Specs ohne Schalter aufzählen (`auth`, `header-startseite`, `navigation`, Capture-Spec); jede andere muss ihn aufrufen. – Wichtig, weil genau der Fall ungeschützt ist, den AK9 ausschließt. Nachgeprüft am Testcode und an der Spec-Liste.
- [x] [logik] `scripts/project/tests/e2e-ci-config.test.ts:78-82` – `playwright test --list` läuft mit den Reportern der CI-Konfiguration, also auch mit dem HTML-Reporter. Dessen `onEnd` löscht `playwright-report/` und schreibt einen Report ohne Testergebnisse. Jeder `pnpm test` vernichtet so den Report eines früheren lokalen E2E-Laufs samt Traces. Vorschlag: `--reporter=list` übergeben. – Wichtig, weil ein Unit-Test unbemerkt Diagnosedaten außerhalb seines Bereichs löscht. Am Quelltext von Playwright 1.62.1 bestätigt (`lib/runner/index.js:3430-3443`, `4893-4918`, `6646-6662`); per Lauf nicht nachgeprüft (Aufruf nicht freigegeben).
- [x] [logik] `tasks/task-483-e2e-am-pr-gegen-eigene-postgres-db.md:76-80` – AK1, AK2, AK5, AK6, AK8 und FS3 sind noch nicht belegt. Laut Task-Notiz lief seit dem Umbau der Schalter keine datenanlegende Spec; die grünen Probeläufe stammen von davor. Fünf Läufe auf je frischer Datenbank mit zwei Workern nachholen (lokal mit Freigabe für den Datenbank-Start oder am PR), die übrigen Punkte am PR belegen. – Wichtig, weil `e2e` Required Check werden soll und ohne Wiederholung jeder wackelige Test den Merge blockiert. Kein Codefehler gefunden; eine weitere `/implement`-Runde ohne Datenbank oder PR kann den Punkt nicht schließen.

## Nitpicks (optional)
- [x] [logik, qualitaet] `scripts/project/tests/e2e-ci-config.test.ts:78-87` – `status` und `stderr` des `--list`-Aufrufs bleiben ungeprüft. Scheitert Playwright beim Laden, zeigt der Test nur eine leere Liste. Nach Codelage endet der Aufruf derzeit mit Exit 1, weil der Skip-Wächter im List-Modus jeden Test als übersprungen zählt. Mit `--reporter=list` entfällt das, danach `expect(status, stderr).toBe(0)` ergänzen.
- [x] [logik, qualitaet] `e2e/ci/skip-waechter.ts:20` – `outcome() === "skipped"` umfasst auch nicht gestartete oder unterbrochene Tests, etwa die Folgetests einer seriellen Gruppe nach einem Fehlschlag (`verzehr-einzelansicht.spec.ts`). Der Check ist zu Recht rot, die Meldung „übersprungen“ lenkt aber von der Ursache ab. Vorschlag: „übersprungen oder nicht gestartet“ schreiben oder getrennt ausweisen.
- [x] [logik, architektur] `docs/project/betrieb.md:55-56` – Der Abbruch prüft nur die Ziel-URL (`e2e/helpers/daten.ts:20`), nicht `DATABASE_URL`. Ein lokaler Server mit INT-Datenbank wird nicht erkannt. Das entspricht ADR-065 §6, die Grenze steht aber nur in der Task-Datei und gehört in die Betriebsdoku.
- [x] [qualitaet, architektur] `playwright.config.ts:13-15` – Zwei Definitionen von „lokal“ stehen direkt untereinander: `verlangeLokalesZiel` erlaubt auch `127.0.0.1`, `isLocal` ist ein `includes("localhost")`. Mit `127.0.0.1` besteht der Lauf die Prüfung, startet aber keinen Server. Ein gemeinsamer Host-Helfer löst das auf.
- [x] [architektur] `.github/workflows/ci.yml:4-5` – Der Kopfkommentar sagt, die Required Checks von `protect-main` blieben gleich; Zeile 109 führt `e2e` als künftigen Check-Namen ein. Den Satz auf `lint`/`test` und #431 eingrenzen.
- [x] [architektur] `docs/factory/PROJECT-CONTEXT.md:91-94` – Der immer geladene Abschnitt „Oberflächentests“ nennt weder `nurMitDatenSchalter()` noch den Job `e2e`. Ein kurzer Hinweis macht vergessene Schalter seltener (Import-Deckel beachten).
- [ ] [qualitaet] `scripts/project/tests/ci-e2e-tests.sh:33-39` – Die Prüfungen für Image, Health-Check und `DATABASE_URL` sind fast wörtlich aus `ci-db-tests.sh:18-28` kopiert. Ein Helfer mit dem Job-Namen als Parameter bedient beide.
- [x] [qualitaet] `scripts/project/tests/ci-e2e-tests.sh:28` – Der Vergleich der Job-Schlüssel hängt an ihrer Reihenfolge; auch ein harmloses `permissions:` macht ihn rot, ohne dass die Meldung den Grund nennt. Klarer: gezielt das Fehlen von `if`, `name`, `strategy` und `continue-on-error` prüfen.
- [x] [qualitaet] `scripts/project/tests/e2e-ci-config.test.ts:11,81,88` und `scripts/project/tests/e2e-skip-waechter.test.ts:12,19,37,49` – `spawnSync` und Vitest haben dieselbe Zeitgrenze von 60 s. Die des Kindprozesses sollte kleiner sein, damit ein Hänger seine Ursache zeigt.
- [x] [qualitaet] `scripts/project/tests/e2e-daten-schalter.test.ts:76` – Der Regex fehlt ein kurzer Kommentar, dass die `*_SUFFIX`-Variablen bewusst bleiben.
- [ ] [qualitaet] `e2e/*.spec.ts` (Kopfkommentare) – Die Begründung für den Schalter steht in fast allen zwölf Specs und zusätzlich in `e2e/helpers/daten.ts`. Ein Verweis auf den Helfer genügt.

## Positives
- Build, Migration, Seed und E2E sind getrennte Schritte ohne `continue-on-error`; der Verdrahtungstest prüft exakte Befehle und Reihenfolge (FS1).
- Der Skip-Wächter ist klein und wird mit einem echten Playwright-Lauf samt Exit-Code getestet, einschließlich des grünen Gegenfalls.
- Ein sprechend benannter Helfer ersetzt zwölf Einzelschalter. Die Host-Prüfung ist gegen täuschende URLs wie `localhost@example.com` getestet.
- `playwright.ci.config.ts` überschreibt nur Abweichungen und begründet sie; `reuseExistingServer: false` verhindert Tests gegen einen fremden Server.
- Die Umsetzung folgt ADR-065 und dem Muster des Jobs `test` (#357). Dass der PR-Lauf den Neon-Treiber nicht belegt, steht offen in ADR, README und Betriebsdoku.

## Empfehlung
NEEDS_REWORK
