# Review: Task 468

Geprüft: `git diff origin/main...HEAD` (6 Dateien, Stand Commit `aca0b57`), Spec `spec-468`, CI von PR #469 (alle Checks grün, Vercel-Preview deployt).

## Kritische Findings (müssen behoben werden)
- keine

## Wichtige Findings (sollten behoben werden)
- [ ] `tasks/task-468-dependabot-alerts-beheben.md` Status: „Security-Review bestanden", „Refactoring abgeschlossen" und „Codify ausgeführt" waren abgehakt, ohne dass die Skills liefen (Pipeline-Session hat inline geprüft, `/codify` nicht ausgeführt) – Haken in diesem Schritt zurückgenommen, bis die jeweiligen Skills gelaufen sind (Merge-Gate `task-checkboxes`).
- [x] `next.config.ts:16` (`serverExternalPackages: [..., "exceljs"]`): Build und Preview-Deploy sind grün, aber die Laufzeit des Berichts-Exports auf Vercel ist nicht durch einen Aufruf belegt (Tracing und Extern-Laden sind genau die Stelle, die lokal grün und auf Vercel rot sein kann). Vor dem Merge einmal den Excel-Export der Preview mit Beispiel-Veranstaltung herunterladen und öffnen. **Erledigt:** Ralf hat den Export auf der Preview ausgeführt, er funktioniert (2026-12-13).

## Nitpicks (optional)
- [ ] `pnpm-workspace.yaml` (Kommentar zu glob): erwähnt `rimraf@2`/`fstream`; beide sind nach dem unzipper-Update nicht mehr im Lockfile (nur `archiver-utils` zieht glob@14). Herkunftsangabe anpassen, ebenso in `dependency-floor-tests.sh` („via exceljs (archiver-utils/rimraf)").
- [ ] `dependency-floor-tests.sh`: Fall `minimatch|5|…` und `glob|7|…` sind Vorsorge-Fälle (heute keine 5.x- bzw. 7.x-Kopie im Lockfile), die Beschriftung „runtime, via readdir-glob" für minimatch 5 ist veraltet (readdir-glob löst jetzt auf 11.0.12).
- [ ] Der Selektor `minimatch@>=5.0.0 <11.0.8` hebt auch künftige 6.x–10.x-Kopien über die Major-Grenze; für die Linien 7–10 gab es bereits einen Floor-Fall, für 6.x fehlt er (heute keine Kopie).

## Positives
- Alle 7 Alerts im Lockfile behoben (cross-spawn 7.1.2, minimatch 11.0.12, unzipper 0.12.5, glob 14.0.9), minimatch@3.x bleibt unberührt.
- Override-Form entspricht den Projektregeln (konditional, Caret, Begründung je Eintrag mit Advisory, Floor, Herkunft und Messung).
- Floor-Guard-Fälle plus Mutationsbeleg (Fixture muss anschlagen, Gegenprobe glob@14.0.9 nicht).
- Ungeplante Config-Änderung ist nachvollziehbar kommentiert (Ursache: lazy `require('@aws-sdk/client-s3')`, nft-Trace gemessen).
- Kein Routen-/UI-Eingriff, `docs/routes.md` nicht betroffen; Scope eingehalten, kein `exceljs`-Ersatz.

## Empfehlung
APPROVED
