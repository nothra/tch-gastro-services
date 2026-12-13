# Task 455: minimatch-11-dos-fix

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Dependabot-Alert #111 (medium, GHSA-g3hv-75wg-m249) schließen: Die dev-only-Kopie
`minimatch@10.2.5` (via `@typescript-eslint/typescript-estree@8.63.0` → `typescript-eslint` →
`eslint-config-next`) wird auf ≥ 11.0.1 gehoben. Die nicht betroffenen Linien 3.x/5.x bleiben
unverändert. Die Untergrenze wird per Floor-Guard abgesichert.
Spec: [`docs/specs/spec-455-minimatch-11-ghsa-g3hv.md`](../docs/specs/spec-455-minimatch-11-ghsa-g3hv.md).

## Akzeptanzkriterien
<!-- Von /requirements befüllt -->
- [x] AK1: GIVEN das Lockfile WHEN `minimatch` aufgelöst wird THEN keine Kopie ≥ 7.0.0 < 11.0.1; Toolchain-Kopie ≥ 11.0.1 in der 11.x-Linie, 3.x/5.x unverändert
      Nachweis: Lockfile löst `minimatch` 3.1.5, 5.1.9, 11.0.3 auf (`pnpm why`); 10.x entfernt, 3.x/5.x unverändert.
- [x] AK2: GIVEN eine Neuauflösung ohne Alt-Lockfile WHEN `pnpm why minimatch` läuft THEN keine betroffene Kopie (gemessen, Ergebnis hier vermerkt)
      Nachweis: `pnpm install --lockfile-only` in leerem Verzeichnis (nur package.json + pnpm-workspace.yaml) → 3.1.5, 5.1.9, 11.0.12, keine Kopie 7.0–11.0.0.
- [x] AK3: GIVEN ein Lockfile mit `minimatch` 7.x–10.x WHEN der Floor-Guard läuft THEN schlägt er an (Mutationsbeleg mind. für 10.x); 3.x/5.x lösen nicht aus
      Nachweis: Floor-Fälle `minimatch|7..11|11.0.1` + Mutationsbeleg je Linie 7–10 (Fixture) + Diskriminierungs-Kontrollen; RED vor dem Fix (`gefunden: 10.2.5`), danach 435 grün / 0 rot.
- [x] AK4: GIVEN die `brace-expansion`-Overrides/-Floor-Fälle WHEN die Änderung greift THEN bleiben alle Floors erfüllt; Herkunftsangaben `minimatch@10` aktualisiert
      Nachweis: brace-expansion 1.1.21 / 2.1.7 / 5.0.12 bleiben erfüllt, Guard grün; Herkunftsangaben in `pnpm-workspace.yaml` und Floor-Guard auf minimatch@11 nachgezogen.
- [x] AK5: GIVEN der Major-Sprung 10 → 11 WHEN fertig THEN sind Parent-Range und Node-Engines (`20 || >=22` vs. `>=24`) hier belegt
      Nachweis: `@typescript-eslint/typescript-estree@8.75.0` deklariert `minimatch ^11.0.1` (≥ 8.73.0) und liegt in `typescript-eslint ^8.56.0` von eslint-config-next; `minimatch@11.0.3` engines `18 || 20 || >=22` vs. Projekt `>=24` – kompatibel.
- [x] AK6: GIVEN die Änderung WHEN `pnpm lint` auf unverändertem Code läuft THEN läuft ESLint (inkl. typisierter Regeln) fehlerfrei und ohne neue Befunde
      Nachweis: `pnpm lint` fehlerfrei, ohne Befunde (kein Code geändert).
- [x] AK7: GIVEN die Änderung WHEN Build, Typecheck, Format und Tests laufen THEN alle grün
      Nachweis: `pnpm exec tsc --noEmit`, `pnpm format:check`, `pnpm build` grün; `pnpm test` 1769 passed / 112 skipped (DB-Tests ohne dotenv).
- [x] AK8: GIVEN der Fix ist auf `main` gemergt WHEN Dependabot neu scannt THEN ist Alert #111 geschlossen (Nach-Merge-Prüfung)
      Nachweis: PR #466 gemergt (6b03042); Dependabot-Alert #111 `fixed`, fixed_at 2026-12-13T19:25:42Z (gemessen per `gh api ./dependabot/alerts/111`).

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
- Messbefund aus /requirements: `typescript-estree` deklariert ab **8.73.0** `minimatch ^11.0.1`
  (8.72.0 noch `^10.2.2`). `eslint-config-next@16.4.6` erlaubt `typescript-eslint ^8.56.0`, aktuell
  ist 8.75.0. `minimatch@11` zieht `brace-expansion ^5.0.12` (= bestehender Floor).
- Kein ADR-Trigger: Paketwahl im etablierten Override-/Floor-Guard-Muster (#291/#339/#390/#412).

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
- [x] Parent-Update (`typescript-eslint` ≥ 8.73.0) oder konditionaler Override
      (`minimatch@>=7.0.0 <11.0.1` → `^11.0.1`)? Annahme: Parent-Update, Override nur als
      Rückfall. Floor-Guard-Fall in beiden Fällen (Spec → „Offene Fragen“).
      **Entschieden: Parent-Update** (typescript-eslint 8.75.0), kein Override nötig; Lint unverändert grün.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
Lesson in `docs/project/lessons/build-tooling.md` (Parent-Update vor Override; Floor-Fälle je Major). Details: `tasks/codify-455.md`.

---
Branch: `feature/455-minimatch-11-dos-fix`
Erstellt: 2026-12-13 19:48
