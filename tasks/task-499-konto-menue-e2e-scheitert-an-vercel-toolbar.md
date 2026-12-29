# Task 499: konto-menue-e2e-scheitert-an-vercel-toolbar

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Das Deploy-Gate scheitert gegen INT, weil die Vercel-Toolbar in `konto-menue-ohne-popover.spec.ts` Klicks abfängt.
E2E-Läufe gegen Previews sollen ohne Toolbar laufen.

Spec: [`docs/specs/spec-499-e2e-ohne-vercel-toolbar.md`](../docs/specs/spec-499-e2e-ohne-vercel-toolbar.md)

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] **AK1** Nicht lokales Ziel: Zusatz-Header enthalten `x-vercel-skip-toolbar`, mit und ohne Bypass-Secret.
- [x] **AK2** Gesetztes Bypass-Secret: die beiden Bypass-Header bleiben unverändert.
- [x] **AK3** Lokales Ziel: kein Toolbar-Header.

AK4 der Spec (Deploy-Gate grün) ist erst nach dem Merge prüfbar und steht deshalb nicht als Checkbox hier.

## Technische Notizen
Keine ADR (reine Testeinstellung). Ort: `extraHTTPHeaders` in `playwright.config.ts`; Unit-Test neben den
Konfigurations-Tests unter `scripts/project/tests/`.

Header-Wert ist `"1"`. Kein Oberflächentest: Die Änderung berührt keine UI, und die Toolbar gibt es nur auf
Previews. Die Wirkung gegen INT zeigt erst das Deploy-Gate nach dem Merge (AK4).

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->

## Review-Findings
<!-- Wird durch /review befüllt -->

## Refactoring
Keine Codeänderung: `playwright.config.ts` und der neue Test sind klein und klar benannt. Die zwei Nitpicks aus
`tasks/review-499.md` bleiben offen (beide optional):

- `{}` statt `undefined` würde den übergebenen Wert und eine Testerwartung ändern, ist also kein reines Refactoring.
- Konstante für den Fixture-Wert im Test: reine Lesbarkeit, nicht umgesetzt.

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

## Codify-Notizen
Eine Projekt-Lesson zur Vercel-Toolbar auf Previews, siehe `tasks/codify-499.md`.

PR-Shepherd 2026-12-29: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

---
Branch: `fix/499-konto-menue-e2e-scheitert-an-vercel-toolbar`
Erstellt: 2026-12-29 22:36
