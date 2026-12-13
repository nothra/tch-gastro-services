# Spec: minimatch 10.x auf ≥ 11.0.1 heben (GHSA-g3hv-75wg-m249)

## Kontext

Dependabot meldet einen **Medium**-Alert (#111, `pnpm-lock.yaml`) auf `minimatch`: Glob-Muster
mit vielen Globparts können die Musterauflösung exponentiell aufblähen und den Event-Loop
blockieren (DoS; GHSA-g3hv-75wg-m249). **Betroffen:** ≥ 7.0.0 < 11.0.1, **Fix:** 11.0.1. Das ist
eine neue Major-Linie, ein 10.x-Fix existiert nicht.

**Messbefund beim Schärfen** (Worktree auf `origin/main` @ 528a3fa, `pnpm why minimatch`, npm-Registry):

| Kopie | Betroffen? | Herkunft | Abhängigkeitsart |
|---|---|---|---|
| `minimatch@3.1.5` | nein (< 7.0.0) | eslint-Kern, `glob@7` (exceljs/archiver, unzipper) | dev + runtime |
| `minimatch@5.1.9` | nein (< 7.0.0) | `readdir-glob` → `archiver` → `exceljs` | runtime |
| `minimatch@10.2.5` | **ja** | `@typescript-eslint/typescript-estree@8.63.0` (deklariert `^10.2.2`) → `@typescript-eslint/parser` → `typescript-eslint` / `eslint-plugin-import` → `eslint-config-next@16.4.6` | **dev-only** |

- `@typescript-eslint/typescript-estree` deklariert **ab 8.73.0** `minimatch ^11.0.1` (8.72.0 noch
  `^10.2.2`). Aktuell auf npm: `typescript-eslint` 8.75.0.
- `eslint-config-next@16.4.6` verlangt `typescript-eslint ^8.56.0`, also liegt 8.73+ in dessen Range.
- `minimatch@11.x` verlangt Node `20 || >=22`, das Projekt `>=24`. Kein Engine-Konflikt.
- `minimatch@11.x` zieht `brace-expansion ^5.0.12`, also exakt den Floor des bestehenden
  Overrides `brace-expansion@>=4.0.0 <5.0.12` (#339/#390). Dessen Kommentar in `pnpm-workspace.yaml`
  und die Fall-Beschreibung im Floor-Guard nennen heute `minimatch@10` als Herkunft.
- `typescript-estree@8.75.0` erlaubt `typescript >=4.8.4 <6.1.0`, das Projekt deklariert `typescript ^5`.

**Erreichbarkeit:** Die betroffene Kopie hängt ausschließlich an der Lint-Toolchain. Dort werden
nur projekteigene Glob-Muster aus der Konfiguration verarbeitet, keine fremden Eingaben. Sie
landet nicht im Produktions-Bundle. Der Bump ist trotzdem fällig, weil der Alert offen ist und
der Bestand sauber bleiben soll.

## Scope

**Inbegriffen:**
- Keine aufgelöste `minimatch`-Kopie im Lockfile liegt mehr im betroffenen Bereich ≥ 7.0.0 < 11.0.1.
- Die Zusicherung ist gegen künftige Lockfile- und Parent-Änderungen abgesichert, konsistent zum
  bestehenden Floor-Guard `scripts/project/tests/dependency-floor-tests.sh` (#291/#339/#390/#412).
- Der Major-Sprung 10 → 11 ist gegen die Parent-Range und die Node-Engines geprüft und die
  Prüfung dokumentiert.
- Bestehende Doku, die nach der Änderung nicht mehr stimmt, wird nachgezogen. Das betrifft die
  Herkunftsangabe `minimatch@10` beim `brace-expansion`-Override und im Floor-Guard.
- Die Entscheidung wird dort dokumentiert, wo das Projekt vergleichbare Entscheidungen führt:
  im Kommentar-Block in `pnpm-workspace.yaml`, falls ein Override entsteht, sonst in der Task-Datei.

**Nicht inbegriffen:**
- Die nicht betroffenen Linien `minimatch@3.x` und `@5.x` sowie deren Parents (`exceljs`,
  `archiver`, `glob@7`, eslint-Kern).
- Funktionale Änderungen an der ESLint-Konfiguration oder neue Lint-Regeln.
- Bumps anderer Pakete, soweit sie nicht für die Auflösung von `minimatch` nötig sind.
- Die übrigen offenen Dependabot-Alerts auf `main`: Der Push meldete 7 Alerts, davon 1 critical
  und 3 high. Für sie gilt je eigenes Issue.
- Der Nachweis „Alert #111 geschlossen“ vor dem Merge. Dependabot wertet nur den Default-Branch aus.

## Akzeptanzkriterien

- [ ] **AK1** GIVEN das Lockfile WHEN `minimatch` aufgelöst wird THEN liegt keine aufgelöste
      Version im Bereich ≥ 7.0.0 < 11.0.1. Jede Kopie der Lint-Toolchain liegt auf ≥ 11.0.1 und in
      der 11.x-Linie, die Kopien `3.x`/`5.x` bleiben unverändert erlaubt.
- [ ] **AK2** GIVEN eine Neuauflösung ohne Alt-Lockfile (`pnpm install --lockfile-only`, Lesson #412)
      WHEN `pnpm why minimatch` läuft THEN zeigt es keine Kopie im betroffenen Bereich. Das wird
      gemessen, nicht aus Parent-Ranges angenommen, und das Ergebnis steht in der Task-Datei.
- [ ] **AK3** GIVEN ein Lockfile mit einer `minimatch`-Kopie im betroffenen Bereich (Major 7, 8, 9
      oder 10) WHEN der Floor-Guard läuft THEN schlägt er an. Ein Mutationsbeleg liegt bei, der
      mindestens die real zuvor aufgelöste Linie 10.x abdeckt. Die Linien 3.x/5.x lösen den Guard
      nicht aus.
- [ ] **AK4** GIVEN die bestehenden `brace-expansion`-Overrides und -Floor-Fälle WHEN die Änderung
      greift THEN bleiben alle Floors erfüllt und der Guard grün. Herkunftsangaben, die
      `minimatch@10` nennen, sind auf den neuen Stand gebracht.
- [ ] **AK5** GIVEN der Major-Sprung 10 → 11 WHEN die Umsetzung abgeschlossen ist THEN ist in der
      Task-Datei belegt, dass die deklarierte Range des Parents die aufgelöste 11.x-Version zulässt
      und die Node-Engines von `minimatch@11` zu `engines.node` des Projekts passen.
- [ ] **AK6** GIVEN die Änderung WHEN `pnpm lint` auf dem unveränderten Code läuft THEN läuft ESLint
      inklusive typisierter Regeln fehlerfrei und meldet keine neuen Befunde.
- [ ] **AK7** GIVEN die Änderung WHEN `pnpm build`, Typecheck, `pnpm format:check` und `pnpm test`
      laufen THEN sind alle grün.
- [ ] **AK8** GIVEN der Fix ist auf `main` gemergt WHEN Dependabot neu scannt THEN ist Alert #111
      geschlossen. Das ist eine Nach-Merge-Prüfung und vorab nicht prüfbar.

## Fehlerszenarien

- [ ] Ein Parent-Update zieht eine zweite, ältere `typescript-estree`-Kopie mit `^10.2.2` in den
      Baum. Dann wird der Floor-Guard rot, statt dass die Kopie still durchrutscht (AK3).
- [ ] Eine Maßnahme greift versehentlich auf die nicht betroffenen Linien 3.x/5.x über. Das ist
      unzulässig: Die Selektoren müssen disjunkt sein (Lesson `build-tooling.md`, #291/#339) und
      AK1 verlangt die 3.x/5.x-Kopien unverändert.
- [ ] Die Ziel-Range ist offen (`>=11.0.1`) und zieht einen künftigen Major 12 unkontrolliert mit.
      Das ist unzulässig, Ziel-Ranges bleiben Caret innerhalb der Linie (Caret-Violations-Guard aus #291).
- [ ] Ein Parent-Bump verschiebt die `typescript`-Peer-Range oder Lint-Befunde. Das wird durch
      AK6/AK7 sichtbar. Weicht der Bump unerwartet weit ab, wird eskaliert statt mitgezogen.
- [ ] `pnpm audit` scheitert in der Sandbox (Gzip-Bug). Dann erfolgt die Gegenprüfung per
      Lockfile-Versionsabgleich bzw. npm-Bulk-Advisory-API (Lesson #228/#390).
- [ ] `next build`/`next dev` schreibt den Agent-Regel-Block in `CLAUDE.md`/`AGENTS.md`. Dann wird
      vor dem Commit zurückgesetzt (Lesson #337).

## Offene Fragen

- [ ] **Parent-Update oder Override?** Zur Wahl stehen zwei Wege. Der eine hebt `typescript-eslint`
      und `@typescript-eslint/*` auf ≥ 8.73.0 innerhalb von `^8.56.0`, deren eigene Deklaration ist
      dann `^11.0.1`. Der andere ist ein konditionaler Override nur für den betroffenen Selektor
      (z. B. `minimatch@>=7.0.0 <11.0.1` → `^11.0.1`). Der Issue-Text bevorzugt das Parent-Update
      („wenn möglich per Update des Parents lösen“). Annahme für `/implement`: Parent-Update. Ein
      Override nur, wenn das Update Lint-Befunde ändert oder die Auflösung `10.x` nicht vollständig
      entfernt. In beiden Fällen sichert der Floor-Guard-Fall die Untergrenze ab (AK3). Das ist eine
      Paketwahl im etablierten Muster ohne neue Architektur, daher kein ADR-Trigger.
