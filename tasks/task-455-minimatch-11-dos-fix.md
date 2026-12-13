# Task 455: minimatch-11-dos-fix

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Dependabot-Alert #111 (medium, GHSA-g3hv-75wg-m249) schließen: Die dev-only-Kopie
`minimatch@10.2.5` (via `@typescript-eslint/typescript-estree@8.63.0` → `typescript-eslint` →
`eslint-config-next`) wird auf ≥ 11.0.1 gehoben. Die nicht betroffenen Linien 3.x/5.x bleiben
unverändert. Die Untergrenze wird per Floor-Guard abgesichert.
Spec: [`docs/specs/spec-455-minimatch-11-ghsa-g3hv.md`](../docs/specs/spec-455-minimatch-11-ghsa-g3hv.md).

## Akzeptanzkriterien
<!-- Von /requirements befüllt -->
- [ ] AK1: GIVEN das Lockfile WHEN `minimatch` aufgelöst wird THEN keine Kopie ≥ 7.0.0 < 11.0.1; Toolchain-Kopie ≥ 11.0.1 in der 11.x-Linie, 3.x/5.x unverändert
- [ ] AK2: GIVEN eine Neuauflösung ohne Alt-Lockfile WHEN `pnpm why minimatch` läuft THEN keine betroffene Kopie (gemessen, Ergebnis hier vermerkt)
- [ ] AK3: GIVEN ein Lockfile mit `minimatch` 7.x–10.x WHEN der Floor-Guard läuft THEN schlägt er an (Mutationsbeleg mind. für 10.x); 3.x/5.x lösen nicht aus
- [ ] AK4: GIVEN die `brace-expansion`-Overrides/-Floor-Fälle WHEN die Änderung greift THEN bleiben alle Floors erfüllt; Herkunftsangaben `minimatch@10` aktualisiert
- [ ] AK5: GIVEN der Major-Sprung 10 → 11 WHEN fertig THEN sind Parent-Range und Node-Engines (`20 || >=22` vs. `>=24`) hier belegt
- [ ] AK6: GIVEN die Änderung WHEN `pnpm lint` auf unverändertem Code läuft THEN läuft ESLint (inkl. typisierter Regeln) fehlerfrei und ohne neue Befunde
- [ ] AK7: GIVEN die Änderung WHEN Build, Typecheck, Format und Tests laufen THEN alle grün
- [ ] AK8: GIVEN der Fix ist auf `main` gemergt WHEN Dependabot neu scannt THEN ist Alert #111 geschlossen (Nach-Merge-Prüfung)

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
- Messbefund aus /requirements: `typescript-estree` deklariert ab **8.73.0** `minimatch ^11.0.1`
  (8.72.0 noch `^10.2.2`). `eslint-config-next@16.4.6` erlaubt `typescript-eslint ^8.56.0`, aktuell
  ist 8.75.0. `minimatch@11` zieht `brace-expansion ^5.0.12` (= bestehender Floor).
- Kein ADR-Trigger: Paketwahl im etablierten Override-/Floor-Guard-Muster (#291/#339/#390/#412).

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
- [ ] Parent-Update (`typescript-eslint` ≥ 8.73.0) oder konditionaler Override
      (`minimatch@>=7.0.0 <11.0.1` → `^11.0.1`)? Annahme: Parent-Update, Override nur als
      Rückfall. Floor-Guard-Fall in beiden Fällen (Spec → „Offene Fragen“).

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/455-minimatch-11-dos-fix`
Erstellt: 2026-12-13 19:48
