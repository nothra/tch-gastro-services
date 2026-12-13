# Task 468: dependabot-alerts-beheben

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
7 offene Dependabot-Alerts (cross-spawn, minimatch, unzipper, glob) beheben oder begründet akzeptieren. Spec: `docs/specs/spec-468-dependabot-alerts-beheben.md`.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [ ] cross-spawn: keine aufgelöste Version unter 7.1.1
- [ ] minimatch: Linie 11 mindestens 11.0.8; 5.x-Kopie (Alert #117) gehoben oder begründet akzeptiert
- [ ] unzipper mindestens 0.12.5 – oder Alert #122 begründet akzeptiert
- [ ] glob keine Kopie unter 14.0.6 – oder Alert #120 begründet akzeptiert
- [ ] Je neue Untergrenze ein Floor-Guard-Fall (`dependency-floor-tests.sh`)
- [ ] Neue Overrides in `pnpm-workspace.yaml` dokumentiert (Advisory, Floor, Herkunft, No-op-Messung, Caret)
- [ ] Bericht-Export (exceljs) unverändert, Tests grün
- [ ] `pnpm lint`, `pnpm test`, `pnpm build` grün
- [ ] Nach Merge: alle 7 Dependabot-Alerts geschlossen (gefixt oder begründet abgelehnt)

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->

## Offene Fragen
- [x] glob/unzipper: erst Override messen; wenn inkompatibel, begründet akzeptieren (entschieden 2026-12-13), kein exceljs-Ersatz

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/468-dependabot-alerts-beheben`
Erstellt: 2026-12-13 20:49
