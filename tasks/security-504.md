# Security Review: Task 504

## Isolation
- Perspektive security: Sub-Agent factory-security

## Kritische Findings (Blocker)
Keine.

## Wichtige Findings
Keine.

## Hinweise
- [ ] [Least Privilege] `scripts/project/lokale-tests.ts:233`: Alle Unterprozesse erben die ganze Umgebung. Im Modus `db` kann
  der Testcode damit `AUTH_SECRET` und `SEED_ADMIN_PASSWORD` aus `.env.local` lesen. Der bisherige Aufruf über `dotenv`
  verhält sich genauso. Optional: nicht benötigte Werte vor der Weitergabe entfernen.
- [ ] [Error Handling] `scripts/project/lokale-tests.ts:166`: AK6 gilt für die Meldungen des Skripts selbst. Die Ausgabe der
  Unterprozesse läuft ungefiltert durch. Geringes Risiko (lokale Datenbank, E2E-Zugangsdaten je Lauf zufällig). Optional:
  diese Grenze in `docs/project/betrieb.md` nennen.
- [ ] [Security Misconfiguration] Außerhalb des Scopes, Datei hier unverändert: `docker-compose.yml` veröffentlicht den
  Datenbank-Port ohne Bind-Adresse. Abgelegt als #506. Aus der Datei abgeleitet, nicht am laufenden Container gemessen.

## Gegenprobe des aufrufenden Agenten
Mit Attrappen statt echter Verbindungen; das Verbindungsziel stammt aus dem Parser von `pg`.
- **Löschen oder Schreiben auf fremder Datenbank:** 15 Varianten von `DATABASE_URL` (fremder Host, `host` als Parameter, auch
  kodiert oder doppelt, `hostaddr`, fehlender Host bei gesetztem `PGHOST`, `database`/`dbname`). Jede führte zum Abbruch vor
  der ersten Aktion oder blieb auf `localhost`; Migration und Tests trafen nur `tch_test_…`.
- **Löschschutz:** `tch_dev`, ein Name mit SQL-Anhang und einer mit Zeilenumbruch wurden abgelehnt.
- **Command Injection:** Shell-Syntax, Optionen und Pfade außerhalb des Repos am echten Einstieg abgelehnt, nichts ausgeführt.
- **Ausgabe von Werten (AK6):** Keine Skript-Meldung enthielt Zugangsdaten oder den fremden Host.

Nicht ausgeführt: Dependency-Scan (der Diff ändert keine Dependencies).

## Ergebnis
PASSED
