# Spec: Dependabot-Alerts zu semver und vite beheben (Stand 2026-12-24)

## Kontext

GitHub meldet 2 offene Dependabot-Alerts. Für beide ist ein Fix veröffentlicht; im Lockfile stehen noch die
verwundbaren Versionen. Zusätzlich ist zu prüfen, ob es inzwischen eine Lösung für #396 (`braces`) gibt.

| Alert | Paket | Schwere | Aufgelöst heute | Behoben ab | Herkunft im Baum |
|---|---|---|---|---|---|
| #125 | vite (GHSA-p4f5-76q4-ffq7) | critical | 8.3.5 | 8.3.7 (Linie 8.3) | nur Peer von `vitest`/`@vitejs/plugin-react` (dev) |
| #126 | semver (GHSA-rfgr-cjwv-66j6) | medium | 6.3.1 | 6.3.2 | `@babel/core`, `eslint-plugin-*` |
| – | semver (dasselbe Advisory, Linie 7) | medium | 7.8.5 | 7.8.6 | u. a. `@typescript-eslint/*`, `sharp` |

Die 7er-Linie von semver meldet Dependabot nicht als eigenen Alert, sie ist laut Advisory aber ebenso betroffen.

## Scope

**Inbegriffen:**
- Beide Alerts beheben, dazu die 7er-Kopie von semver aus demselben Advisory.
- Floor-Guard-Fälle und dokumentierte Overrides.
- Prüfergebnis zu #396 festhalten.

**Nicht inbegriffen:**
- Major-/Minor-Updates anderer Pakete.
- Schließen von #396 (Entscheidung Mensch).

## Akzeptanzkriterien

- [ ] AK1: GIVEN das Lockfile nach der Änderung WHEN alle aufgelösten `vite`-Versionen geprüft werden THEN ist keine unter 8.3.7.
- [ ] AK2: GIVEN das Lockfile nach der Änderung WHEN alle aufgelösten `semver`-Versionen geprüft werden THEN ist keine 6.x unter 6.3.2 und keine 7.x unter 7.8.6.
- [ ] AK3: GIVEN jede neue Untergrenze WHEN `scripts/project/tests/dependency-floor-tests.sh` läuft THEN bewacht sie ein Floor-Fall mit Mutationsbeleg.
- [ ] AK4: GIVEN ein neuer Override WHEN er in `pnpm-workspace.yaml` steht THEN ist er konditional, nutzt die Caret-Form und nennt Advisory, Floor, Herkunft und Messung mit/ohne Override.
- [ ] AK5: GIVEN die Änderung WHEN Lint, Typecheck, Tests (inkl. DB-Integration) und Build laufen THEN sind alle grün und `package.json` ist unverändert.
- [ ] AK6: GIVEN #396 WHEN Advisory und npm-Registry geprüft sind THEN steht das Ergebnis mit Beleg in der Task-Datei.

## Fehlerszenarien

- [ ] Eine künftige Neuauflösung fällt unter eine Untergrenze zurück → Floor-Guard wird rot.
- [ ] Die Änderung zieht fremde Pakete mit → am Lockfile-Diff gemessen, nicht vermutet.

## Nach dem Merge zu prüfen

Alerts #125 und #126 schließen sich erst auf `main` (kein Merge-Blocker).

## Offene Fragen

- keine
