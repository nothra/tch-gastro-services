# Task 487: trace-im-deploy-gate-abschalten

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Der E2E-Lauf im Deploy-Gate hält keine Laufartefakte mehr fest: kein Trace, kein HTML-Report, kein Upload. Der CI-Job `e2e` am PR bleibt unverändert.

## Akzeptanzkriterien
- [x] GIVEN ein Lauf des Deploy-Gates WHEN die E2E-Specs gegen INT laufen THEN entsteht weder Trace noch HTML-Report
- [x] GIVEN ein fehlgeschlagener E2E-Lauf im Deploy-Gate WHEN der Job endet THEN wird kein Artefakt hochgeladen
- [x] GIVEN ein Pull Request WHEN der Job `e2e` scheitert THEN lädt er seinen Report wie bisher hoch
- [x] GIVEN ein roter Gate-Lauf WHEN jemand ihn untersucht THEN beschreibt `docs/project/betrieb.md` den Weg

## Technische Notizen
- Schalter stehen als CLI-Optionen im Workflow, nicht in `playwright.config.ts`: Lokale Läufe gegen INT behalten den
  Report; einen Trace gibt es dort mit `--trace=retain-on-failure`.
- Geprüft durch `scripts/project/tests/ci-e2e-tests.sh`.

## Offene Fragen
Keine.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
Tests, Refactoring und Codify ohne eigenen Skill-Lauf in der Session erledigt: zwei Prüfungen mit Gegenprobe,
Bereinigung im Zuge der Review-Funde, keine neue Regel in diesem PR.

PR-Shepherd 2026-12-27: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

---
Branch: `chore/487-trace-im-deploy-gate-abschalten`
Erstellt: 2026-12-26 23:31
