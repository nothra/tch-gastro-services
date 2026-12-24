# Task 472: dependabot-alerts-semver-vite-beheben

## Status
- [x] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Dependabot-Alerts #125 (vite, critical) und #126 (semver, medium) beheben; prüfen, ob es für #396 (`braces`) eine Lösung gibt.
Spec: `docs/specs/spec-472-dependabot-alerts-semver-vite-beheben.md`.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [ ] AK1: keine aufgelöste vite-Version unter 8.3.7
- [ ] AK2: kein semver 6.x unter 6.3.2, kein 7.x unter 7.8.6
- [ ] AK3: je Untergrenze ein Floor-Fall mit Mutationsbeleg
- [ ] AK4: Overrides konditional, Caret, dokumentiert und mit/ohne gemessen
- [ ] AK5: Lint, Typecheck, Tests (inkl. DB), Build grün; `package.json` unverändert
- [ ] AK6: Prüfergebnis zu #396 festgehalten

## Technische Notizen
- ADR-Trigger-Check: keine Kategorie zutreffend (nur Patch-Updates).
- **Ergebnis #396 (AK6):** Das Advisory GHSA-vfj7-8cjw-p6xm ist seit 2026-10-23 **zurückgezogen** („not a practically exploitable vulnerability"). `braces` hat weiterhin keinen neueren Release als 3.0.3, ein Override-Ziel gibt es also nicht – es ist aber auch keines mehr nötig. Für `braces` existiert kein Dependabot-Alert. Diese Task ändert an `braces` nichts; #396 kann als gegenstandslos geschlossen werden (Entscheidung Mensch).
- „369" im Auftrag wurde als Zahlendreher für #396 gelesen: #369 ist die abgeschlossene UX-Task zur Detailseite.
- Messung und Begründung je Paket: Kommentar in `pnpm-workspace.yaml`.

## Nach dem Merge zu prüfen (kein Merge-Blocker)
- Alerts #125 und #126 müssen sich auf `main` selbst schließen (`/post-merge-verify`).

## Offene Fragen
- keine

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/472-dependabot-alerts-semver-vite-beheben`
Erstellt: 2026-12-24 12:39
