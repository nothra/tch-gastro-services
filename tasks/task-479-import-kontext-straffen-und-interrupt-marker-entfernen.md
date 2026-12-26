# Task 479: import-kontext-straffen-und-interrupt-marker-entfernen

## Status
- [x] In Bearbeitung
- [x] Fertig / PR erstellt

Review-, Test-, Security-Review-, Refactoring- und Codify-Skills: nicht ausgeführt (reine Doku-Straffung und
Entfernen zweier alter Marker-Dateien, kein Produktionscode).

## Beschreibung
Das Factory-Update auf v0.12.0 (PR #478) scheitert am @import-Deckel (38.317 statt höchstens 38.000 Byte).
`docs/factory/PROJECT-CONTEXT.md` straffen, ohne Regeln zu streichen, und die versehentlich getrackten
`tasks/INTERRUPT-374.md` / `-404.md` entfernen (Release-Notes v0.12.0).

## Akzeptanzkriterien
- [x] AK1: @import-Dauerkontext bleibt auch mit der `FACTORY.md` aus v0.12.0 unter 38.000 Byte
- [x] AK2: keine Regel entfällt, gekürzt sind nur Einleitungstexte
- [x] AK3: `git ls-files 'tasks/INTERRUPT-*.md'` ist leer

## Technische Notizen
- PROJECT-CONTEXT.md: 12.900 → 11.982 Byte. Deckel jetzt 36.539, mit v0.12.0 rechnerisch 37.399 Byte.

## Offene Fragen
- keine

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `chore/479-import-kontext-straffen-und-interrupt-marker-entfernen`
Erstellt: 2026-12-26 02:23
