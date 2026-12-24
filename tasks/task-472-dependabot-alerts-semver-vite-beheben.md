# Task 472: dependabot-alerts-semver-vite-beheben

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Dependabot-Alerts #125 (vite, critical) und #126 (semver, medium) beheben; prüfen, ob es für #396 (`braces`) eine Lösung gibt.
Spec: `docs/specs/spec-472-dependabot-alerts-semver-vite-beheben.md`.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] AK1: keine aufgelöste vite-Version unter 8.3.7
- [x] AK2: kein semver 6.x unter 6.3.2, kein 7.x unter 7.8.6
- [x] AK3: je Untergrenze ein Floor-Fall mit Mutationsbeleg
- [x] AK4: Overrides konditional, Caret, dokumentiert und mit/ohne gemessen
- [x] AK5: Lint, Typecheck, Tests (inkl. DB), Build grün; `package.json` unverändert
- [x] AK6: Prüfergebnis zu #396 festgehalten

## Technische Notizen
- ADR-Trigger-Check: keine Kategorie zutreffend (nur Patch-Updates).
- **Ergebnis #396 (AK6):** Das Advisory GHSA-vfj7-8cjw-p6xm ist seit 2026-10-23 **zurückgezogen** („not a practically exploitable vulnerability"). `braces` hat weiterhin keinen neueren Release als 3.0.3, ein Override-Ziel gibt es also nicht – es ist aber auch keines mehr nötig. Für `braces` existiert kein Dependabot-Alert. Diese Task ändert an `braces` nichts; #396 ist auf Anweisung von Ralf am 2026-12-24 als gegenstandslos geschlossen.
- „369" im Auftrag war ein Zahlendreher für #396 (von Ralf bestätigt).
- Gates (2026-12-24): Lint, Typecheck, Format, Build grün; 1911 Tests inkl. DB-Integration grün (Coverage 98,7 %); Projekt-Suite 451 grün. RED-Lauf davor: genau die drei neuen Floor-Fälle rot.
- Security-Review: PASSED (`tasks/security-472.md`); die in next gebündelte semver-Kopie ist als Issue #475 erfasst.
- `pnpm audit` meldet danach nur noch `parse5` (dev-only via jsdom, vorbestehend auf `main`, kein Dependabot-Alert) → Issue #474, außerhalb des Scopes.
- Lockfile-Diff gemessen: außer vite, semver und rolldown nur Folgepakete von rolldown 1.2.19 (`@oxc-project/types` 0.155.0 → 0.156.0; optionale, nur für `cpu: wasm32` geltende Kette `@rolldown/binding-wasm32-wasi` mit `@emnapi/*`).
- Messung und Begründung je Paket: Kommentar in `pnpm-workspace.yaml`.

## Nach dem Merge zu prüfen (kein Merge-Blocker)
- Alerts #125 und #126 müssen sich auf `main` selbst schließen (`/post-merge-verify`).

## Offene Fragen
- keine

## Review-Findings
Siehe `tasks/review-472.md` (APPROVED, 5 Nitpicks). Alle im Refactor-Schritt umgesetzt: Herkunft `sharp`, npm-Version des rolldown-Fixes, Vorsorge-Fall semver 5.x, Floor-Hinweis zu #444, Lockfile-Notiz unten.

## PR-Shepherd
PR-Shepherd 2026-12-24: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

## Codify-Notizen
Siehe `tasks/codify-472.md`.

---
Branch: `fix/472-dependabot-alerts-semver-vite-beheben`
Erstellt: 2026-12-24 12:39
