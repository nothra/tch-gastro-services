# Task 429: factory-split-t3-issues-adrs-labels-umziehen

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
T3 des Epics #424: Die offenen `factory-pipeline`-Issues werden nach `nothra/dev-factory` übertragen, geschlossen oder in TCH belassen (Entscheidungsliste in der Spec). TCH bekommt das projekteigene Label `build-pipeline`. Unpräfixierte Factory-ADR-Verweise in lebenden projekteigenen Dateien werden zu `Factory-ADR-NNN` und von einem Check bewacht. Die Doku verweist für Factory-Arbeit auf dev-factory.

Spec: [`docs/specs/spec-429-factory-split-t3-issues-adrs-labels-umziehen.md`](../docs/specs/spec-429-factory-split-t3-issues-adrs-labels-umziehen.md). **Schritt A** (Transfers/Labels, manuell mit Freigabe) muss **vor** Phase 2 erledigt sein. **Schritt C** (Label in TCH löschen, v0.11.0) folgt nach dem Merge auf Epic-Ebene.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [ ] AK429.1 Schritt A: 10 Issues in dev-factory mit `factory-pipeline`, #288/#290 geschlossen, #454/#357/#178 mit `build-pipeline`, Ziel-Nummern in der Spec-Tabelle
- [ ] AK429.2 Neue dev-factory-Issues zu Factory-ADR-040 (Querverweis #321) und zu `factory-pipeline` in Skill-/OPERATING-Texten
- [ ] AK429.3 `labels.aspects_extra: [build-pipeline]`, Config-Validierung grün, Projekt-Test belegt Label-Menge (`build-pipeline` ja, `factory-pipeline` nein); harte Ablehnung in `start-work.sh` ist dev-factory#124 (Präzisierung, siehe Spec)
- [ ] AK429.4 `PROJECT-CONTEXT.md` → „Projekt-Labels" beschreibt `build-pipeline` (Bedeutung, Anker, Zweifelsregel), der `factory-pipeline`-Abschnitt entfällt
- [ ] AK429.5 Keine projekteigene lebende Datei bietet `factory-pipeline` an oder erwartet es
- [ ] AK429.6 `CLAUDE.md`, `README.md` und `CONTRIBUTING.md` verweisen für Factory-Arbeit auf `nothra/dev-factory` und den Update-PR, der GitLab-Verweis ist ersetzt
- [ ] AK429.7 Neuer Präfix-Check (`scripts/project/checks/pre-push.d/`) mit Test und Mutationsbeleg, ~36 Stellen auf `Factory-ADR-NNN` umgeschrieben, grün
- [ ] AK429.8 `adr-links-check.sh` grün in TCH und dev-factory, beide Lessons-Indizes lösen auf (Nachweis hier)
- [ ] AK429.9 `factory-integrity` meldet eine Änderung an einer `factory.lock`-Datei (Nachweis hier)

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->

## Offene Fragen
Keine – E1–E4 am 2026-12-13 entschieden (siehe Spec).

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/429-factory-split-t3-issues-adrs-labels-umziehen`
Erstellt: 2026-12-13 06:05
