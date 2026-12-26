# Security Review: Task 358

## Isolation
- Perspektive security: Sub-Agent factory-security

## Kritische Findings (Blocker)

Keine.

## Wichtige Findings

Keine.

## Hinweise
- [ ] [Security Misconfiguration] `.github/workflows/ci.yml:63` – `postgres:18-alpine` ist ein veränderlicher Tag ohne Digest; ein ausgetauschtes Image liefe im Required Check `test`. Geringe Auswirkung: Der Job hat nur `contents: read`, nutzt keine Repository-Secrets, die Datenbank ist flüchtig. Optional per `@sha256:…` pinnen, dann auch in `docker-compose.yml`, weil `ci-db-tests.sh` beide Images auf Gleichheit prüft.
- [ ] [Schutz vor INT/PRD] `db/test-database-guard.ts` – Der Guard prüft den Hostnamen, nicht die Datenbank dahinter. Ein Tunnel oder Port-Forward von `localhost` auf INT/PRD würde akzeptiert. Kein Mangel gegen die Akzeptanzkriterien, die Spec schließt weitere Marker bewusst aus. Vorschlag: ein Satz zu dieser Grenze in `docs/project/betrieb.md`.
- [ ] [Schutz vor INT/PRD] `db/test-database-guard.ts:32` – Der Guard prüft das URL-Schema nicht, und `pg-connection-string` (`index.js:20-22`) kodiert URLs mit Leerzeichen vor dem Parsen um. Bei `http://localhost\@<fremder-host>/db x` liest der Guard deshalb `localhost`, `pg` dagegen den fremden Host. Aus dem Quelltext abgeleitet, nicht ausgeführt. Nur Hinweis: Die Form muss absichtlich konstruiert werden, und die URL setzt der Entwickler selbst; bei `postgresql://` lehnt der Guard sie ab. Vorschlag: nur `postgres:` und `postgresql:` zulassen (eine Bedingung plus Testfall).

## Prüfumfang
- **Prüfkatalog (Sub-Agent):** kein Produktionscode geändert, keine neue Nutzereingabe, keine echten Zugangsdaten im Diff, keine neuen npm-Pakete. `trust` gilt nur für den flüchtigen Postgres-Service im CI-Job. Die Abbruchmeldungen nennen weder URL noch Host.
- **Gegenprobe (Koordinator, lesend):** Guard gegen `pg-connection-string` 2.14.0 und `pg` 8.22.0 abgeglichen; daraus stammt der dritte Hinweis. `PGHOST` greift nur bei leerem Host, den der Guard ablehnt. `ci.yml` enthält kein `secrets.*`, die Rechte sind `contents: read`.
- **Vorhandene Belege:** `db/test-database-guard.test.ts` prüft Abbruch und Meldung ohne Zugangsdaten auch in einem echten Vitest-Kindprozess. CI-Lauf 51995917852 auf `8f4c6c3` ist grün (Jobs `lint` und `test`); die späteren Commits deckt er nicht ab.
- **Nicht ausgeführt:** Ein eigenes Vergleichsskript (Guard gegen `pg`) und ein eigener Vitest-Lauf mit fremdem Host wurden nicht freigegeben. Kein Dependency-Audit.

## Ergebnis
PASSED
