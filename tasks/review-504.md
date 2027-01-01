# Review: Task 504

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)
- [x] [logik, architektur] `scripts/project/lokale-tests.ts:44` (genutzt in Zeile 268) – Der Compose-Projektname `tchgastroservices` ist fest eingetragen und stimmt nur, wenn der Haupt-Checkout „TCH Gastro Services“ heißt. In einem Standard-Klon (`tch-gastro-services`) legt der Skriptlauf nach `pnpm db:down` den Container mit einem neuen, leeren Volume an: `tch_dev` wirkt leer, die Daten liegen im alten Volume, und ein späteres `pnpm db:up` scheitert voraussichtlich am belegten `container_name`. Wichtig, weil es dem Ziel von AK3 (Entwicklungsdatenbank unberührt) widerspricht. Nachgeprüft mit `docker compose config`: Volume `tch-gastro-services_tch-db-data` gegenüber `tchgastroservices_tch-db-data`; der Ablauf mit `db:down` und `db:up` selbst wurde nicht ausgeführt. Vorschlag: Namen aus dem Ordner des Haupt-Checkouts ableiten (`git rev-parse --git-common-dir`) oder einmalig als `name:` in `docker-compose.yml` festlegen; dann wechselt in Klonen mit anderem Ordnernamen einmalig das Volume, das gehört in die Doku.
- [x] [qualitaet] `scripts/project/lokale-tests.ts:152-169` – Die Datenbank-Adapter `istDatenbankErreichbar` und `legeDatenbankNeuAn` haben keinen automatisierten Test. Getestet sind nur die Hilfsfunktionen `sqlZumNeuanlegen` und `istZugriffVerweigert`, nicht ihre Verwendung: Umgeht der Adapter den Löschschutz oder entfällt das `throw` bei verweigertem Zugriff, bleibt die Suite grün. Wichtig, weil hier der einzige löschende Code liegt. Nachgeprüft durch Lesen und Suche: `echteWerkzeuge` kommt in keinem Test vor, `baueLauf` ersetzt beide Adapter; eine Mutation wurde nicht ausgeführt. Vorschlag: Integrationstest, der wie die übrigen DB-Tests nur mit `DATABASE_URL` läuft (anlegen, erneut anlegen, fremden Namen ablehnen), dazu ein Unit-Test mit `28P01` aus `istDatenbankErreichbar` (Exit-Code 1, kein `docker`-Aufruf).

## Nitpicks (optional)
- [x] [logik, qualitaet] `scripts/project/lokale-tests.ts:217` – Falsches Passwort oder fehlende Datenbank ergibt „Schritt „Container starten“ fehlgeschlagen: Code 28P01“ und deutet auf Docker als Ursache. Besser: Schritt „Datenbank bereitstellen“ nennen und auf die Zugangsdaten in `.env.local` hinweisen, ohne Werte auszugeben.
- [x] [qualitaet, architektur] `playwright.lokal.config.ts:6` – Port 3000 steht hier und in Zeile 14 als Literal sowie als `E2E_PORT` in `lokale-tests.ts:45`. Ändert sich nur eine Stelle, prüft das Skript den falschen Port. Konstante in der Konfiguration oder Querverweis.
- [x] [logik] `scripts/project/lokale-tests.ts:293` – Vitest liest Dateiangaben als Teilstring-Filter und kann weitere Dateien mitstarten. AK2 verlangt „genau diese“ nur für E2E; ein Kommentar reicht.
- [x] [logik] `playwright.lokal.config.ts:11` – Der wiederverwendete Skip-Wächter meldet auch lokal „am PR muss jeder Test laufen“.
- [x] [qualitaet] `scripts/project/lokale-tests.ts:191` – Ein Programmierfehler (`TypeError`) erscheint hier und in Zeile 232 nur als „ohne Fehlercode“. `fehler.name` ließe sich ohne Preisgabe von Werten mit ausgeben.
- [x] [qualitaet] `scripts/project/lokale-tests.ts:150` – `status ?? 1` verwirft `error` und `signal`: Ein nicht startbares Kommando sieht aus wie ein roter Test.
- [x] [qualitaet] `scripts/project/lokale-tests.ts:247` – Die übernommene Guard-Meldung rät, die Variable zu entfernen. In diesem Skript führt das zum nächsten Abbruch.
- [x] [qualitaet] `scripts/project/lokale-tests.ts:180-236` – `fuehreLokaleTestsAus` ist rund 55 Zeilen lang und mischt Vorprüfung, Ablauf und Fehlerübersetzung. Ablauf auslagern.
- [x] [qualitaet] `scripts/project/tests/lokale-tests.test.ts:84-89` – Die vier parametrisierten Fälle tragen denselben Namen, weil der Platzhalter `%s` fehlt.
- [x] [qualitaet] `scripts/project/tests/lokale-tests.test.ts:235,251,309-321` – Die Tests hängen an Schrittanzahl und Position. Ein zusätzlicher Vorbereitungsschritt bricht sie ohne Verhaltensfehler.
- [x] [architektur] `docs/adr/070-lokale-tests-gegen-eigene-testdatenbank.md:35` – Laut §3 bekommen „alle Unterprozesse“ nur die URL der Testdatenbank. Die `docker`-Aufrufe (`lokale-tests.ts:260`) erhalten aber die ursprüngliche Umgebung. Satz eingrenzen oder `testUmgebung` übergeben.
- [x] [architektur] `docs/adr/070-lokale-tests-gegen-eigene-testdatenbank.md:24` – Die Startlogik (`docker start`, sonst Compose mit festem Projektnamen) fehlt in der ADR. Ein Satz dazu macht die Kopplung an `docker-compose.yml` auffindbar.

## Positives
- AK4 ist fail-closed umgesetzt: `DATABASE_URL` wird vor jeder Aktion geprüft, auch der Fall „fehlt“, den `assertSafeTestDatabase` außerhalb von CI durchlässt.
- AK7 ist doppelt abgesichert: Portprüfung vor jeder Aktion, dazu `reuseExistingServer: false` und fester `--port 3000`.
- Treiberfehler erscheinen nur als Code (AK6); fehlende Programme und Signalabbrüche zählen als Fehlschlag.
- Die Logik liegt testbar in TypeScript, Außenwirkungen sind über `Werkzeuge` injiziert. Die URL-Ableitung wird gegen den echten `pg`-Client geprüft.
- `assertSafeTestDatabase`, der Skip-Wächter und das Spread-Muster aus `playwright.ci.config.ts` sind wiederverwendet; keine neuen Abhängigkeiten.
- README, `betrieb.md`, `PROJECT-CONTEXT.md` und ADR-Index sind im selben PR gepflegt.

Nicht ausgeführt: Tests, Docker- und E2E-Läufe; der Review war lesend. AK9 ist wie in Spec und Task-Datei vermerkt noch offen und muss im `/test`-Schritt belegt werden.

## Empfehlung
NEEDS_REWORK
