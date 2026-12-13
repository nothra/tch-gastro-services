# Task 461: adr-praefix-check-factory-adr

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
`scripts/project/checks/pre-push.d/adr-prefix-check.sh` prüft zusätzlich `Factory-ADR-NNN` gegen
`docs/factory/adr/` (nicht auflösbar → Warnung), `App-ADR-NNN` gegen `docs/adr/` (fail-closed) und lehnt jedes andere
Präfix vor `-ADR-NNN` ab (fail-closed). Spec: `docs/specs/spec-461-adr-praefix-check-factory-adr.md`.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] AK461.1 GIVEN `Factory-ADR-NNN` mit Datei unter `docs/factory/adr/` WHEN Check läuft THEN weder Fehler noch Warnung
- [x] AK461.2 GIVEN `Factory-ADR-NNN` ohne Datei unter `docs/factory/adr/` WHEN Check läuft THEN Exit 0 + Warnung `Datei:Zeile: Factory-ADR-NNN`
- [x] AK461.3 GIVEN `App-ADR-NNN` WHEN Check läuft THEN zulässig bei `docs/adr/NNN-*.md`, sonst Exit 1 mit `Datei:Zeile: App-ADR-NNN`
- [x] AK461.4 GIVEN `<Wort>-ADR-NNN` mit Wort ≠ genau `Factory`/`App` WHEN Check läuft THEN Exit 1 mit `Datei:Zeile` und Verweis samt Präfix
- [x] AK461.5 GIVEN unpräfixiertes `ADR-NNN` WHEN Check läuft THEN Verhalten aus AK429.7 unverändert, alle #429-Tests grün
- [x] AK461.6 GIVEN Fehler und Warnungen zugleich WHEN Check läuft THEN Exit 1, Fehler und Warnungen getrennt erkennbar
- [x] AK461.7 GIVEN Repo-Stand nach Merge WHEN Check läuft THEN Exit 0 ohne Warnung
- [x] AK461.8 GIVEN Fixture `gut.md` WHEN Suite läuft THEN nur existierende ADR-Verweise, kein nicht existierender `Factory-ADR` als zulässig festgeschrieben
- [x] AK461.9 GIVEN neue Tests zu AK461.2–AK461.4 WHEN jeweilige Prüfung per Mutation ausgeschaltet THEN Test rot; Beleg in der Task-Datei

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
Kein ADR-Trigger: Präzisierung eines bestehenden Projekt-Checks innerhalb Factory-ADR-063 D8; Entscheidungen E1–E4 in der Spec.

**Umsetzung (/implement, 2026-12-13):**
- Ein grep-Lauf mit erweitertem Muster `(^|[^A-Za-z0-9-])[A-Za-z0-9-]*ADR-[0-9]{3,}` erfasst unpräfixierte und
  präfixierte Verweise gleichermaßen; das Präfix ist alles direkt vor `ADR-` bis zum letzten Zeichen außerhalb von
  `[A-Za-z0-9-]`. Damit fällt auch ein mehrteiliges Präfix (`Foo-Bar-…`) unter E2, nicht still durch.
- Bewertung je Treffer per `case`: leer/`App-` → `docs/adr/` (Fehler), `Factory-` → `docs/factory/adr/` (Warnung),
  sonst Fehler „unzulässiges Präfix". Ausgabe in getrennten Blöcken „Fehler –" / „Warnung –"; Exit 1 nur bei Fehlern.
- Test 3c aus #429 (`App-ADR-998` → exit 0, „präfixiert") ist durch E3 bewusst umgekehrt: jetzt exit 1.
- Ergebnis: Projekt-Suite 423 grün / 0 rot; `adr-prefix-check.sh` auf dem echten Repo grün ohne Warnung.

**Mutationsbeleg AK461.9** (je Mutation den #429/#461-Block der Projekt-Suite laufen lassen, danach zurückgesetzt):

| Mutation | Eingriff in `adr-prefix-check.sh` | Ergebnis |
|---|---|---|
| M1 (AK461.2) | Warnungs-`printf` im Zweig `Factory-)` durch `:` ersetzt | 7 rot, u. a. „AK461.2: die Warnung nennt Datei:Zeile: Factory-ADR-NNN", „Fehlerszenario: docs/factory/adr/ fehlt", „AK461.6: die Warnung steht im Warnungs-Block" |
| M2 (AK461.3) | Zweig `App-) ;;` vor `'')` eingefügt (App-ADR ungeprüft zulässig) | 2 rot: „AK461.3: App-ADR-998 ohne App-ADR → exit 1 (erwartet exit=1, war 0)", „AK461.3: die Meldung nennt Datei:Zeile und App-ADR-NNN" |
| M3 (AK461.4) | Fehler-`printf` im Zweig `*)` durch `:` ersetzt | 7 rot: alle sechs AK461.4-Asserts (u. a. „erwartet exit=1, war 0") und „AK461.6: Fehler stehen im Fehler-Block" |

**/test (2026-12-13):** Review-Nitpick „angeklebtes Präfix" festgeschrieben: Fixture 3f um Zeile `X<App-ADR>` erweitert,
neuer Assert „ohne Bindestrich angeklebtes Präfix (X…ADR-NNN) gemeldet". Mutation M4 (Muster auf `([A-Za-z0-9]+-)?ADR-`
zurückgestutzt) → 2 rot (Foo-Bar- und X…ADR-NNN), danach zurückgesetzt. Ergebnis: Projekt-Suite 424 grün / 0 rot.
Kein Produktionscode geändert; Coverage-Schwelle betrifft die TS-App, nicht dieses Bash-Skript.

**/refactor (2026-12-13):** Zwei Review-Nitpicks umgesetzt, kein neues Verhalten: Befund-Arten `fehler`/`warnung` als
Konstanten `ERROR_KIND`/`WARNING_KIND` in `adr-prefix-check.sh` (Erzeuger und Filter teilen sie, kein stilles Verschlucken
durch Tippfehler); Test-Variablen `ERRORS_PART_461`/`WARNINGS_PART_461` groß geschrieben (Suite-Konvention).
Projekt-Suite vorher und nachher 424 grün / 0 rot; `adr-prefix-check.sh` auf dem echten Repo grün ohne Warnung.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
- [x] Versionslücke → Warnung statt fail-closed (Entwickler, 2026-12-13, Spec E1)

## Review-Findings
<!-- Wird durch /review befüllt -->
Review 1 (2026-12-13): **APPROVED**, 0 kritisch / 0 wichtig / 3 Nitpicks – Details in `tasks/review-461.md`.

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/461-adr-praefix-check-factory-adr`
Erstellt: 2026-12-13 15:36

PR-Shepherd 2026-12-13: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.
