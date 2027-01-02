# Review: Task 504

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)

Keine.

## Nitpicks (optional)
- [ ] [logik] `playwright.lokal.config.ts:11-22` – `forbidOnly` kommt aus der Basis und gilt dort nur mit `CI`. Mit einem vergessenen `test.only` liefe lokal nur ein Teil der Spec, und der Lauf wäre grün. Besser `forbidOnly: true` wie in `playwright.ci.config.ts:13`. Nitpick, weil der PR-Job den Fall abfängt. Konfigurationen nachgelesen, der Ablauf selbst nicht ausgeführt.
- [ ] [logik] `scripts/project/lokale-tests.ts:174-183` – `istDatenbankErreichbar` wertet jeden Fehler außer SQLSTATE 28/3D als „nicht erreichbar“, auch dauerhafte wie `sslmode=require` gegen das lokale Postgres ohne SSL. Das Skript wartet dann mindestens 60 s und meldet „nicht bereit“ ohne Ursache. Besser den letzten Fehler über `beschreibeFehler` in die Meldung aufnehmen. Nitpick, weil der Abbruch selbst korrekt ist (AK8).
- [ ] [logik, architektur] `docs/project/betrieb.md:31,40` – `e2e/anleitung-veranstalter.spec.ts` überspringt sich ohne `CAPTURE_ANLEITUNG=1` selbst, und der Skip-Wächter macht den Lauf dann rot. Die CI-Konfiguration nimmt die Spec per `testIgnore` aus, die Doku nennt die Ausnahme nicht. Ein Halbsatz genügt.
- [ ] [architektur] `docs/project/betrieb.md:42,47` – Der Integrationstest in `lokale-tests.test.ts:221` legt auf dem Server aus `DATABASE_URL` Datenbanken an (`tch_test_<zufall>`, `tch_fremd_<zufall>`) und löscht sie. Nach einem abgebrochenen Lauf können sie liegen bleiben. Die Doku nennt als schreibende Tests nur `db/*.test.ts`, und „Aufräumen“ erwähnt `tch_fremd_` nicht.
- [ ] [qualitaet] `scripts/project/tests/lokale-tests.test.ts:315-319` – Die Attrappen für `istDatenbankErreichbar` und `legeDatenbankNeuAn` verwerfen die übergebene URL. Kein Unit-Test belegt, dass beide die Verwaltungs-URL bekommen und nicht die der Testdatenbank. Besser die URL aufzeichnen und prüfen.
- [ ] [qualitaet] `scripts/project/lokale-tests.ts:44-45` und `playwright.lokal.config.ts:9-10` – Port 3000 steht doppelt, zusammengehalten durch zwei Kommentare. Ein kleines Modul nur mit der Konstante würde beides ersetzen. Geringes Risiko, weil Tests beide Stellen auf 3000 festlegen.
- [ ] [qualitaet] `scripts/project/lokale-tests.ts:301-309` – Der boolesche Parameter in `docker(["info"], true)` ist an der Aufrufstelle nicht selbsterklärend; `{ still: true }` wie bei `starte` wäre lesbarer.
- [ ] [qualitaet] `scripts/project/lokale-tests.ts` – Die Datei (360 Zeilen) vereint Argumentprüfung, Adapter und Ablaufsteuerung. Derzeit kein Handlungsbedarf; wächst sie weiter, gehören die Adapter in eine eigene Datei.
- [ ] [qualitaet] `scripts/project/tests/lokale-tests.test.ts:204-208` – Die drei gespreizten Array-Literale im `git(…)`-Aufruf dienen nur dem Zeilenumbruch. Eine benannte Konstante für die `-c`-Optionen wäre klarer.
- [ ] [logik, qualitaet, architektur] `scripts/project/tests/lokale-tests.test.ts:482` – In `["fehlt",undefined, …]` fehlt ein Leerzeichen. `format:check` meldet es nicht, weil `.prettierignore` den Ordner `scripts/` ausnimmt.

## Positives
- Schutz der Datenbanken (AK3, AK4): `DATABASE_URL` wird vor jeder Aktion mit dem vorhandenen Guard geprüft, und der Löschschutz prüft das volle Namensmuster direkt am `DROP`. Der löschende Code hat jetzt Integrationstests.
- Genau die benannten Specs laufen (AK2): Die Pfade gehen als verankerte, maskierte Regex an Playwright; der Skip-Wächter macht übersprungene Tests rot.
- Port 3000 (AK7): Vorabprüfung, fester Port und `reuseExistingServer: false` decken auch die Zeit zwischen Prüfung und Serverstart ab.
- Treiberfehler erscheinen nur als Code oder Typ (AK6), und jeder Abbruch nennt seinen Schritt (AK8).
- Die Logik liegt testbar in TypeScript, Außenwirkungen laufen über `Werkzeuge`. Die Tests prüfen Verhalten, auch viele Negativfälle.
- Die Umsetzung entspricht ADR-070 und nutzt die Bausteine aus ADR-065 wieder; keine neuen Abhängigkeiten.
- ADR-Index, README, `betrieb.md` und `PROJECT-CONTEXT.md` sind im selben PR gepflegt.

Runde 2. Die Findings aus Runde 1 stehen in der Git-Historie dieser Datei; keine Perspektive hat eines der beiden wichtigen erneut gemeldet.

Nicht ausgeführt: Vitest-Suite, Docker- und E2E-Läufe; der Review war lesend (ausgeführt wurden ESLint, Prettier und der `@import`-Deckel-Check). AK9 ist wie in Spec und Task-Datei vermerkt noch offen und muss im `/test`-Schritt belegt werden.

## Empfehlung
APPROVED
