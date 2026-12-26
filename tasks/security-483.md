# Security Review: Task 483

Geprüfter Stand `59647bd` gegen `origin/main`.

## Isolation
- Perspektive security: Sub-Agent factory-security

## Kritische Findings (Blocker)

Keine.

## Wichtige Findings

Keine im Scope dieser Task.

Außerhalb des Scopes: ein wichtiger Fund (Sensitive Data Exposure) an einer Datei, die dieser PR nicht ändert. Er bestand schon vor diesem PR und wird durch ihn nicht verschärft. Das Repo ist öffentlich, deshalb stehen die Details nach `SECURITY.md` weder hier noch in einem Issue; sie gingen direkt an den Maintainer. Nur teilweise nachgeprüft. **Noch nicht im Tracker**: Der Maintainer muss ihn über den vertraulichen Kanal erfassen.

## Hinweise
- [ ] [Security Misconfiguration] `e2e/helpers/daten.ts:29` – `verlangeLokalesZiel` prüft nur die Ziel-URL. Zeigt `DATABASE_URL` eines lokalen Servers auf INT oder PRD, schreiben die datenanlegenden Specs mit `E2E_DATEN=1` dorthin. CI ist nicht betroffen, die Grenze ist dokumentiert. Bereits als #486 erfasst.
- [ ] [Sensitive Data Exposure] `.github/workflows/ci.yml`, Job `e2e` – Das Report-Artefakt kann bei einem Fehlschlag Login-Daten des Laufs enthalten, denn `::add-mask::` wirkt nur auf Logs. Unkritisch, solange die Werte je Lauf zufällig sind und nur für die Wegwerf-Datenbank gelten. Der Job darf deshalb keine echten Secrets bekommen; `ci-e2e-tests.sh` prüft das.

## Geprüft ohne Befund
- **Rechte:** Trigger `pull_request` (nicht `pull_request_target`), Token nur `contents: read`, kein `secrets.` in `ci.yml`. Selbst nachgeprüft.
- **Injection:** kein `${{ … }}` in den `run:`-Blöcken des neuen Jobs, keine Änderung an SQL oder an Eingaben der App.
- **Host-Prüfung:** exakter Vergleich des geparsten Hostnamens. Die Tests zu Datenschalter, CI-Konfiguration und Skip-Wächter sind grün (41 von 41).
- **Deploy-Gate:** setzt `E2E_DATEN` nicht. Selbst nachgeprüft.
- **Zugangsdaten:** `AUTH_SECRET` und Admin-Passwort kommen je Lauf aus `openssl rand -hex 32`, nichts ist hartkodiert.
- **Dependencies:** keine neuen.

## Ergebnis
PASSED
