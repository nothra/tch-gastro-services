# Security Review: Task 468

Geprüft: `git diff origin/main...HEAD` (Overrides, Lockfile, `next.config.ts`, Floor-Tests), Stand `aca0b57`. Kein App-Code geändert.

## Kritische Findings (Blocker)
- keine

## Wichtige Findings
- keine

## Hinweise
- [ ] Dependencies: `pnpm audit` (inkl. dev) meldet „No known vulnerabilities found". Alle 7 Alerts (#116–#120, #122, #123) sind im Lockfile auf behobene Versionen gehoben.
- [ ] Supply Chain: Neu im Baum nur `unzipper@0.12.5` samt `bluebird@3.7.2`, `fs-extra@11.3.1`, `jsonfile`, `universalify`, `node-int64` sowie `glob@14.0.9` mit `minipass`/`path-scurry` und `minimatch@11.0.12`, `cross-spawn@7.1.2`. Alle aus der npm-Registry mit Integrity-Hash, keine Git-/Tarball-Quellen, keine neuen Install-Skripte (`allowBuilds` unverändert). Entfallen sind `fstream`, `rimraf@2`, `mkdirp@0.5`, `inflight` u. a. – die Angriffsfläche schrumpft.
- [ ] Erreichbarkeit: `exceljs` wird in der App nur zum Schreiben genutzt (`berichtXlsx.ts`, Bericht-Route); `xlsx.load` kommt nur in Tests vor. Es gibt keinen Upload/Entpackpfad für fremde Archive, `unzipper` (Zip Slip) und `glob` (`ignore`-Bypass) werden mit Nutzereingaben nicht erreicht.
- [ ] `next.config.ts`: `exceljs` als `serverExternalPackages` ändert nur Bündelung/Laden, keine Rechte oder Eingaben. Der von `unzipper` 0.12 lazy geladene `@aws-sdk/client-s3`-Pfad (S3-Quelle) wird nie aufgerufen.
- [ ] Bericht-Route nicht verändert; Autorisierung (Rollen-Guard) unberührt.
- [x] Betrieb: Excel-Export auf der Preview real ausgeführt, funktioniert (Ralf, 2026-12-13).

## Ergebnis
PASSED
