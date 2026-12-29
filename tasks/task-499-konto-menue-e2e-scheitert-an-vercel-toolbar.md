# Task 499: konto-menue-e2e-scheitert-an-vercel-toolbar

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Das Deploy-Gate scheitert gegen INT, weil die Vercel-Toolbar in `konto-menue-ohne-popover.spec.ts` Klicks abfängt.
E2E-Läufe gegen Previews sollen ohne Toolbar laufen.

Spec: [`docs/specs/spec-499-e2e-ohne-vercel-toolbar.md`](../docs/specs/spec-499-e2e-ohne-vercel-toolbar.md)

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [ ] **AK1** Nicht lokales Ziel: Zusatz-Header enthalten `x-vercel-skip-toolbar`, mit und ohne Bypass-Secret.
- [ ] **AK2** Gesetztes Bypass-Secret: die beiden Bypass-Header bleiben unverändert.
- [ ] **AK3** Lokales Ziel: kein Toolbar-Header.

AK4 der Spec (Deploy-Gate grün) ist erst nach dem Merge prüfbar und steht deshalb nicht als Checkbox hier.

## Technische Notizen
Keine ADR (reine Testeinstellung). Ort: `extraHTTPHeaders` in `playwright.config.ts`; Unit-Test neben den
Konfigurations-Tests unter `scripts/project/tests/`.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/499-konto-menue-e2e-scheitert-an-vercel-toolbar`
Erstellt: 2026-12-29 22:36
