# Security Review: Task 472

Geprüft: `git diff origin/main...HEAD` (Stand `7f16025`) plus die zu diesem Zeitpunkt uncommitteten Refactor-Änderungen an `pnpm-workspace.yaml` (nur Kommentare) und `dependency-floor-tests.sh`. Kein App-Code geändert, `package.json` unverändert.

## Kritische Findings (Blocker)
- keine

## Wichtige Findings
- keine

## Hinweise
- [ ] [Dependencies, außerhalb des Scopes] `next@16.4.6` bringt unter `dist/compiled/semver` eine eigene, fest gebündelte semver-Kopie mit, die für GHSA-rfgr-cjwv-66j6 anfällig ist (gemessen: 32.000 Zeichen `v` → ca. 3,2 s, 16.000 → ca. 0,8 s; gleiches Bild wie 6.3.1/7.8.5). Overrides, `pnpm audit` und Floor-Guard sehen sie nicht. In den durchgesehenen Aufrufern kein Weg für fremde Eingaben: `server/config.js` prüft eine feste Range (`>=24.13.1`), die übrigen vergleichen nur Versionen; die Babel-/nft-/conf-Bundles von next wurden nicht einzeln geprüft. Behebbar nur durch ein next-Update, das die Kopie erneuert. Kein Merge-Blocker.
- [ ] [Dependencies, außerhalb des Scopes] `pnpm audit` meldet nur noch `parse5` (GHSA-wp8c-jm64-5g84, high, dev-only via jsdom), bereits als #474 erfasst. `pnpm audit --prod`: keine Funde.

## Nachweise
- **vite, GHSA-p4f5-76q4-ffq7 (critical): behoben.** Einzige Kopie im Lockfile ist 8.3.8 (Fix 8.3.7). Der verwundbare Code steckt laut Advisory im rolldown-Binary, behoben in 1.2.17; aufgelöst ist rolldown 1.2.19, alle Plattform-Bindings ebenfalls 1.2.19. vite ist dev-only; `vitest.config.ts` setzt kein `server.host`, `pnpm dev` startet `next dev`.
- **semver, GHSA-rfgr-cjwv-66j6 (medium): behoben.** Im Lockfile nur 6.3.2 und 7.8.6, keine 5.x-Kopie. Nachgestellt mit 32.000 Zeichen: 6.3.1/7.8.5 brauchen 3,3–6,6 s, 6.3.2/7.8.6 höchstens 1 ms.
- **Supply Chain:** 25 neue Paketversionen, 20 entfallen. Alle 25 Integrity-Hashes stimmen mit der npm-Registry überein; bei unveränderten Versionen hat sich kein Hash geändert. Keine Git-/Tarball-Quellen. Alle 25 tragen npm-Attestations (Vorhandensein geprüft, Signaturen nicht verifiziert) und sind über GitHub Actions veröffentlicht. Keines hat Install-Skripte, `allowBuilds` ist unverändert. Jüngste Veröffentlichung: 2026-11-11.
- **Prerelease `@emnapi/core`/`runtime` 2.0.0-beta.2:** unkritisch. Kommt über `@rolldown/binding-wasm32-wasi`, optional und auf `cpu: wasm32` beschränkt; hier nicht installiert. `@napi-rs/wasm-runtime` 1.2.6 nennt genau diese Beta in seiner Peer-Range.
- **Floor-Guard:** einzeln mit den echten Assert-Helfern ausgeführt, keine Fehlschläge; die vite- und semver-Fälle samt Mutationsbelegen sind grün.
- **Übrige Prüfpunkte** (Input, Auth, Secrets, Fehlerausgaben): nicht berührt.

## Ergebnis
PASSED
