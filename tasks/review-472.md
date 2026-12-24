# Review: Task 472

## Kritische Findings (müssen behoben werden)
- keine

## Wichtige Findings (sollten behoben werden)
- keine

## Nitpicks (optional)
- [x] [pnpm-workspace.yaml, Block „semver (#472)“] Als Herkunft der 7.x-Kopie fehlt `sharp` (via `next`), der einzige Laufzeit-Pfad dieser Linie; genannt sind nur Dev-Pfade plus „u. a.“. Andere Einträge weisen runtime/dev aus. Vorschlag: `sharp` (runtime, via next) ergänzen, ebenso in der Herkunftsspalte des Floor-Falls `semver|7`.
- [x] [pnpm-workspace.yaml, Block „vite (#472)“] „der Fix steckt in rolldown ab 1.2.17“ stimmt laut Advisory, 1.2.17 ist auf npm aber nie erschienen (nur crates.io); auf npm liefert erst 1.2.18 den Fix, vite 8.3.7 verlangt `~1.2.18`. Vorschlag: „auf npm ab 1.2.18“.
- [x] [scripts/project/tests/dependency-floor-tests.sh, floor_cases_291] Für semver 5.x (Fix 5.7.3) gibt es weder Selektor noch Vorsorge-Fall; der Kommentar hält nur fest, dass keine Kopie im Baum liegt. Bei undici 6/8 und brace-expansion 3 bewacht in dieser Lage ein Vorsorge-Fall die Linie. Vorschlag: `semver|5|5.7.3|Vorsorge, …` samt Mutationsbeleg.
- [x] [scripts/project/tests/dependency-floor-tests.sh, Kommentar „#444: … neu vite auf 8.1.6“] Der vite-Floor steht jetzt auf 8.3.7; ein Halbsatz „seit #472: 8.3.7“ hielte die Historie wie bei #390/#447 lesbar.
- [x] [tasks/task-472-*.md, Technische Notizen] Das Ergebnis des Lockfile-Diffs (Fehlerszenario „zieht fremde Pakete mit“ der Spec) ist nicht festgehalten. Vorschlag: die Begründung unter „Positives“ in einem Satz übernehmen.

## Positives
- Aussagen nachgemessen und bestätigt: Advisory-Bereiche und Fix-Versionen; Alerts #125/#126 decken sich mit der Spec; Advisory zu `braces` am 2026-10-23 zurückgezogen, 3.0.3 weiterhin neuester Release.
- Override-Wirkung in Wegwerf-Kopien nachgestellt: gegen das Lockfile von `main` ohne semver-Override 6.3.1/7.8.5, mit Override 6.3.2/7.8.6; ohne Alt-Lockfile beide Male 6.3.2/7.8.6. Ein vite-Override lässt vite auf 8.3.5, die Begründung „KEIN Override“ stimmt also.
- Lockfile außerhalb von vite/rolldown/semver: `@oxc-project/types` 0.155.0 → 0.156.0 (exakter Pin von rolldown 1.2.19) und neu `@rolldown/binding-wasm32-wasi` mit `@napi-rs/wasm-runtime` 1.2.6, `@emnapi/core`/`runtime` 2.0.0-beta.2, `@emnapi/wasi-threads` 2.2.0. Alles folgt aus rolldown 1.2.19; die wasm-Kette ist optional und auf `cpu: wasm32` beschränkt. Keine sachfremden Updates.
- `package.json` unverändert, Lockfile konsistent zur Workspace-Datei. Selektoren disjunkt, konditional und in Caret-Form.
- Der Mutationsbeleg nutzt genau die vorher aufgelösten Versionen samt gepatchter Nachbarzeile.

## Empfehlung
APPROVED
