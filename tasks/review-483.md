# Review: Task 483

Runde 2, geprüfter Stand `5475f10`. Runde 1 (NEEDS_REWORK) steht in der Git-Historie dieser Datei.

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)

Keine im Scope dieser Task.

Außerhalb des Scopes, als #486 angelegt: Die Perspektive architektur stufte als wichtig ein, dass `verlangeLokalesZiel` (`e2e/helpers/daten.ts:27`) nur die Ziel-URL prüft und nicht `DATABASE_URL`. Ein lokaler Server mit INT-Datenbank bleibt damit unerkannt. Am Code bestätigt, per Lauf nicht nachgeprüft (Aufruf nicht freigegeben). Zählt hier nicht als offenes Finding, weil ADR-065 §6 nur die Zielprüfung verlangt, die Lücke schon mit den alten Einzelschaltern bestand und `docs/project/betrieb.md:59-61` sie nennt. Die Perspektive selbst hält Folgearbeit für vertretbar.

## Nitpicks (optional)
- [ ] [logik] `.github/workflows/ci.yml:166` – Der Report-Upload hängt an `failure()`. Greift `timeout-minutes: 20`, bricht GitHub den Job ab, und es gibt keinen Report. Ein `globalTimeout` unter dem Job-Limit in `playwright.ci.config.ts` ließe Playwright selbst rot enden und den Report schreiben. FS2 ist auch so erfüllt.
- [ ] [logik] `scripts/project/tests/e2e-daten-schalter.test.ts:82` – Der Test prüft nur, ob `nurMitDatenSchalter();` irgendwo in der Datei steht. Eine zweite, ungeschützte `test.describe`-Gruppe bliebe unbemerkt und liefe gegen INT. Heute gibt es keinen solchen Fall. Aufruf auf Dateiebene verlangen oder die Grenze im Kommentar nennen.
- [ ] [logik, qualitaet] `playwright.config.ts:15` und `:45` – `127.0.0.1` gilt jetzt als lokal, `webServer.url` bleibt aber fest `http://localhost:3000`; bei anderem Port startet zusätzlich ein Dev-Server. Außerdem rät `docs/project/lessons/testing.md:491` von `127.0.0.1` ab, weil die Seite unter `next dev` nicht hydriert. Ein Hinweis an `LOKALE_HOSTS` oder in `betrieb.md` genügt. Standardlauf, Deploy-Gate und PR-Lauf sind nicht betroffen.
- [ ] [qualitaet] `e2e/auslagen.spec.ts:20` und die Kopfkommentare der übrigen elf datenanlegenden Specs – Die Begründung für den Schalter steht vielfach wiederholt, teils als Verweiskette. Einmal in `e2e/helpers/daten.ts` reicht. Für `/refactor` vorgemerkt.
- [ ] [qualitaet] `scripts/project/tests/ci-e2e-tests.sh:36-42` – Die Prüfungen zu Image, Health-Check und `DATABASE_URL` wiederholen `ci-db-tests.sh:18-28`. Ein Helfer mit dem Job-Namen als Parameter bedient beide. Für `/refactor` vorgemerkt.
- [ ] [qualitaet] `scripts/project/tests/e2e-skip-waechter.test.ts:27` – Zwei Zweige des Wächters sind ungetestet: „nicht gestartet“ und das Beibehalten eines schon roten Status (`e2e/ci/skip-waechter.ts:33`). Eine serielle Fixture mit Fehlschlag und Folgetest deckt beide ab. Kandidat für `/test`.
- [ ] [qualitaet] `scripts/project/tests/e2e-ci-config.test.ts:29-46` – Die ersten beiden Tests wiederholen Konfigurationswerte wörtlich (`timeout`, `command`). Für FS2 reicht, dass `timeout` gesetzt und größer als 0 ist; `workers` und `retries` sind durch ADR-065 begründet.
- [ ] [qualitaet] `scripts/project/tests/e2e-daten-schalter.test.ts:91` – Der Testname spricht von den alten Einzelschaltern, der Regex verbietet jede `E2E_*`-Variable außer `E2E_DATEN` und `*_SUFFIX`. Namen anpassen.
- [ ] [qualitaet] `scripts/project/tests/e2e-ci-config.test.ts:88` und `scripts/project/tests/e2e-daten-schalter.test.ts:67` – Das Auflisten der Specs samt Regex ist doppelt; ein Test-Helfer hält beide zusammen.
- [ ] [architektur] `docs/adr/065-e2e-am-pr-gegen-wegwerf-postgres.md:41` – „bleiben unverändert“ stimmt für `playwright.config.ts` nicht mehr (Abbruch aus §6, neue Host-Erkennung). Besser: „Standardläufe verhalten sich unverändert“.
- [ ] [architektur] `docs/adr/065-e2e-am-pr-gegen-wegwerf-postgres.md:32-39` – Die Tabelle der Überschreibungen nennt `forbidOnly: true` und die feste `baseURL` nicht (`playwright.ci.config.ts:13`, `:18`).
- [ ] [architektur] `e2e/helpers/daten.ts:8` – `LOKALE_HOSTS` und die Prüfung per `URL.parse` gibt es gleichlautend in `db/test-database-guard.ts:6`. Eine gemeinsame Quelle passt zu #486.
- [ ] [architektur] `e2e/helpers/daten.ts:1` – `playwright.config.ts` lädt über diese Datei auch `test` aus `@playwright/test`, braucht aber nur die URL- und Env-Funktionen. Trennen wäre sauberer, der heutige Zustand funktioniert.

## Positives
- Build, Migration, Seed und E2E sind getrennte Schritte ohne `if` oder `continue-on-error`; der Job braucht kein Secret und hat keinen Filter. Der Check `e2e` ist am PR #485 grün.
- Der Skip-Wächter wertet den Endzustand aller Tests aus und wird mit einem echten Playwright-Lauf samt Exit-Code geprüft.
- `OHNE_DATENSCHALTER` zählt die Ausnahmen auf: Eine neue Spec ohne Schalter und ohne Eintrag macht den Test rot, bevor sie das Deploy-Gate erreicht.
- Ein Schalter ersetzt zwölf; die Host-Prüfung liest die geparste URL und hält täuschenden Adressen wie `localhost@example.com` stand.
- ADR, README und Betriebsdoku sagen offen, dass der Lauf weder Neon-Treiber noch Vercel-Build prüft.

Prüfumfang: Die Perspektiven haben gelesen, aber keine Vitest-, Projekt- oder E2E-Suite selbst ausgeführt. Die fünf Läufe zu AK8 und der rote Nachweislauf zu AK4, AK7 und FS3 sind aus der Task-Datei übernommen.

## Empfehlung
APPROVED
