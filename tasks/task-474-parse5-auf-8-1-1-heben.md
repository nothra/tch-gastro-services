# Task 474: parse5-auf-8-1-1-heben

## Status
- [x] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
`parse5` (dev-only via jsdom) per konditionalem Override auf 8.1.1 heben (GHSA-wp8c-jm64-5g84).
Spec: `docs/specs/spec-474-parse5-auf-8-1-1-heben.md`.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] AK1: keine aufgelöste parse5-Version in 7.x oder 8.x unter 8.1.1
- [x] AK2: Floor-Fälle für Linie 7 und 8 mit Mutationsbeleg
- [x] AK3: Override konditional, Caret, dokumentiert und mit/ohne gemessen
- [x] AK4: U+DC00 U+DC00 lässt parse5 nicht mehr abstürzen
- [x] AK5: Lint, Typecheck, Format, Tests (inkl. DB), Build grün; `package.json` unverändert; `pnpm audit` ohne Fund

## Technische Notizen
- ADR-Trigger-Check: keine Kategorie zutreffend (Patch einer transitiven Dev-Abhängigkeit).
- RED: genau der neue Fall `parse5|8` rot (gefunden 8.0.1). Absturz mit 8.0.1 nachgestellt (`RangeError: Invalid code point 1114112`), mit 8.1.1 kein Fehler.
- Lockfile-Diff: nur `parse5` 8.0.1 → 8.1.1 und dessen Abhängigkeit `entities` 8.0.0 → 9.0.0.
- Abweichung vom Issue-Text: Selektor ab `>=7.0.0` statt `>=8.0.0`, weil die 7er-Linie betroffen ist und keinen eigenen Fix hat.
- Gates (2026-12-26): Lint, Typecheck, Format, Build grün; 1911 Tests inkl. DB-Integration grün (Coverage 98,7 %); Projekt-Suite 457 grün; `pnpm audit` ohne Fund.

## Offene Fragen
- keine

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/474-parse5-auf-8-1-1-heben`
Erstellt: 2026-12-26 00:07
