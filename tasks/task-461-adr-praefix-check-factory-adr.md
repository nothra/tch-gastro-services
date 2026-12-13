# Task 461: adr-praefix-check-factory-adr

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
`scripts/project/checks/pre-push.d/adr-prefix-check.sh` prüft zusätzlich `Factory-ADR-NNN` gegen
`docs/factory/adr/` (nicht auflösbar → Warnung), `App-ADR-NNN` gegen `docs/adr/` (fail-closed) und lehnt jedes andere
Präfix vor `-ADR-NNN` ab (fail-closed). Spec: `docs/specs/spec-461-adr-praefix-check-factory-adr.md`.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [ ] AK461.1 GIVEN `Factory-ADR-NNN` mit Datei unter `docs/factory/adr/` WHEN Check läuft THEN weder Fehler noch Warnung
- [ ] AK461.2 GIVEN `Factory-ADR-NNN` ohne Datei unter `docs/factory/adr/` WHEN Check läuft THEN Exit 0 + Warnung `Datei:Zeile: Factory-ADR-NNN`
- [ ] AK461.3 GIVEN `App-ADR-NNN` WHEN Check läuft THEN zulässig bei `docs/adr/NNN-*.md`, sonst Exit 1 mit `Datei:Zeile: App-ADR-NNN`
- [ ] AK461.4 GIVEN `<Wort>-ADR-NNN` mit Wort ≠ genau `Factory`/`App` WHEN Check läuft THEN Exit 1 mit `Datei:Zeile` und Verweis samt Präfix
- [ ] AK461.5 GIVEN unpräfixiertes `ADR-NNN` WHEN Check läuft THEN Verhalten aus AK429.7 unverändert, alle #429-Tests grün
- [ ] AK461.6 GIVEN Fehler und Warnungen zugleich WHEN Check läuft THEN Exit 1, Fehler und Warnungen getrennt erkennbar
- [ ] AK461.7 GIVEN Repo-Stand nach Merge WHEN Check läuft THEN Exit 0 ohne Warnung
- [ ] AK461.8 GIVEN Fixture `gut.md` WHEN Suite läuft THEN nur existierende ADR-Verweise, kein nicht existierender `Factory-ADR` als zulässig festgeschrieben
- [ ] AK461.9 GIVEN neue Tests zu AK461.2–AK461.4 WHEN jeweilige Prüfung per Mutation ausgeschaltet THEN Test rot; Beleg in der Task-Datei

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
Kein ADR-Trigger: Präzisierung eines bestehenden Projekt-Checks innerhalb Factory-ADR-063 D8; Entscheidungen E1–E4 in der Spec.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
- [x] Versionslücke → Warnung statt fail-closed (Entwickler, 2026-12-13, Spec E1)

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/461-adr-praefix-check-factory-adr`
Erstellt: 2026-12-13 15:36
