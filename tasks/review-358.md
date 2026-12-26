# Review: Task 358

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)

Keine.

## Nitpicks (optional)
- [ ] [logik, qualitaet] `db/test-database-guard.test.ts:102` – `spawnSync` hat keine eigene `timeout`-Option. `SPAWN_TIMEOUT_MS` ist nur das Vitest-Timeout und kann den synchron blockierten Worker nicht unterbrechen; ein hängender Kindprozess hängt über die 60 s hinaus. Vorschlag: `timeout` in den `spawnSync`-Optionen setzen, etwas kleiner als das Test-Timeout. Nitpick, weil es nur einen hängenden Lauf betrifft, kein falsches Ergebnis.
- [ ] [logik] `tasks/task-358-db-tests-guard-und-ci.md:31` – AK7 ist noch offen, der verlangte CI-Lauf liegt aber vor: Run 51995917852 auf `8f4c6c3` (Pull Request), Migration und Test-Gate grün, 128 von 128 Testdateien bestanden. Checkbox setzen und die Notiz „AK7 offen bis zum ersten CI-Lauf“ anpassen. Nitpick, weil nur die Task-Datei nachzuziehen ist.
- [ ] [qualitaet] `scripts/project/tests/ci-db-tests.sh:40` – Fehlt der Migrationsschritt, prüft `${migrate_index_357:-0}` ersatzweise Schritt 0 (Checkout). Die Prüfung wird korrekt rot, meldet aber „unterdrückt den Exit-Code nicht“ statt „Schritt fehlt“. Nitpick, weil die Prüfung davor (Zeile 36) die eigentliche Ursache nennt.
- [ ] [architektur] `docs/project/betrieb.md:36` – Der Abschnitt „In CI“ nennt die Treiber-Grenze nicht: Der Job nutzt `node-postgres`, INT und PRD `neon-http`. Ein grüner Job `test` belegt also kein Neon-Verhalten, etwa bei `db.transaction()` (#345). Vorschlag: ein Satz mit Verweis auf `runAtomic`. Nitpick, weil die Spec Neon-Tests ausschließt und die Regel in `CLAUDE.md` steht.
- [ ] [architektur] `.github/workflows/ci.yml:4` – Der Dateikopf sagt „Job-Namen `lint`/`test`, Trigger und Inhalt unverändert“ (Stand #431). Mit Service, `DATABASE_URL` und Migrationsschritt stimmt „Inhalt“ nicht mehr. Vorschlag: „Inhalt“ streichen oder als Stand von #431 kennzeichnen. Nitpick, reiner Kommentar.
- [ ] [architektur] `db/test-database-guard.ts:1` – Reine Testinfrastruktur liegt neben produktiven Data-Layer-Modulen, während `vitest.global-setup.ts` im Wurzelverzeichnis liegt. Vertretbar: Kein Produktionscode importiert die Datei, der Name ist eindeutig.

## Positives
- Der Guard liest den Host aus der geparsten URL und lehnt den Query-Parameter `host` ab, mit dem `pg` den Host überschreibt, auch in kodierter Form. Beim Abgleich mit `pg-connection-string` fand die Perspektive logik keine Umgehung.
- Unklare Eingaben führen zum Abbruch; nur eine fehlende URL außerhalb von CI überspringt die DB-Tests (AK6).
- `URL.parse` statt `new URL` hält Zugangsdaten aus der Fehlermeldung heraus; Tests decken das ab.
- Ein echter Vitest-Kindprozess belegt die Verdrahtung über `globalSetup`, ohne eine fremde Datenbank erreichen zu können.
- `assertSafeTestDatabase` bekommt die Umgebung als Parameter, `vitest.global-setup.ts` ist nur ein dünner Adapter. Kein Produktionscode geändert, keine neue Abhängigkeit.
- `pg_isready -h 127.0.0.1` schließt den temporären Init-Server als falsches Bereit-Signal aus.
- `ci-db-tests.sh` koppelt das CI-Image an `docker-compose.yml`. Job-Name und Trigger bleiben gleich, der Required Check also auch.
- `app/nav-consistency.test.tsx` behebt die Ursache: Data-Layer gemockt, Vergleich auf die Navigation „Bereiche“ begrenzt.

## Prüfumfang
- Ausgeführt: Projekt-Suite (506 grün, 0 rot), `tsc --noEmit` fehlerfrei, Guard- und Nav-Test ohne Datenbank (35 grün).
- Nachgeprüft vom Koordinator: Ergebnis, Commit und Schritte des CI-Laufs; Fundstellen in Guard-Test, `ci.yml` und `ci-db-tests.sh`.
- Nicht nachgestellt: AK9 (rote Migration; gestützt auf Schrittfolge und Notiz in der Task-Datei) und AK12 (fünf lokale Läufe; gestützt auf die Notiz).

## Empfehlung
APPROVED
