# Spec: parse5 auf 8.1.1 heben (GHSA-wp8c-jm64-5g84)

## Kontext

`pnpm audit` meldet `parse5@8.0.1` (high): Zwei aufeinanderfolgende Low-Surrogates lösen einen nicht gefangenen
`RangeError` aus und beenden den Node-Prozess. Betroffen >=7.0.0 <8.1.1, behoben in 8.1.1; die 7er-Linie hat keinen
eigenen Fix. Dependabot hat dazu Alert #127, GitHub hat ihn aber am 2026-12-23 automatisch ausgeblendet
(`auto_dismissed`); in der Liste offener Alerts fehlt er deshalb. Herkunft: nur dev, `jsdom@29.1.1` (`^8.0.1`), das
`vitest` als Testumgebung nutzt.

## Scope

**Inbegriffen:** konditionaler Override, Floor-Guard-Fälle, Dokumentation der Messung.

**Nicht inbegriffen:** jsdom-Major-Update (30/31), die in `next` gebündelte semver-Kopie (#475).

## Akzeptanzkriterien

- [ ] AK1: GIVEN das Lockfile nach der Änderung WHEN alle aufgelösten `parse5`-Versionen geprüft werden THEN ist keine in 7.x und keine 8.x unter 8.1.1.
- [ ] AK2: GIVEN die Untergrenze WHEN der Floor-Guard läuft THEN bewachen sie je ein Fall für Linie 7 und 8 mit Mutationsbeleg.
- [ ] AK3: GIVEN der Override WHEN er in `pnpm-workspace.yaml` steht THEN ist er konditional, in Caret-Form und nennt Advisory, Floor, Herkunft und Messung mit/ohne Override.
- [ ] AK4: GIVEN die Eingabe U+DC00 U+DC00 WHEN das installierte `parse5` sie parst THEN wirft es keinen Fehler (vorher: `RangeError`).
- [ ] AK5: GIVEN die Änderung WHEN Lint, Typecheck, Format, Tests (inkl. DB-Integration) und Build laufen THEN sind alle grün, `package.json` ist unverändert und `pnpm audit` meldet keinen Fund.

## Fehlerszenarien

- [ ] Eine künftige Neuauflösung fällt unter die Untergrenze zurück → Floor-Guard wird rot.
- [ ] Die Änderung zieht fremde Pakete mit → am Lockfile-Diff gemessen (erwartet: nur `entities`, von parse5 8.1.1 als `^9.0.0` verlangt).

## Offene Fragen

- keine
