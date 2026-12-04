# Task 441: factory-split-t2b-fund-ablage

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Teil-Task T2b des Epics #424, **T2b-3 · TCH-Einbindung** (Schnitt wie T2a, Entscheidung 2026-12-04).
Die Factory-Arbeit läuft vorher in `nothra/dev-factory`: [#91](https://github.com/nothra/dev-factory/issues/91)
(Fund-Ablage, AK2.9–AK2.13b, F8) und [#92](https://github.com/nothra/dev-factory/issues/92) (Neuprojekt, AK2.7a–d),
danach **ein** Release. **Phase 2 / `/implement` erst nach diesem Release und seinem Update-PR in TCH.**
Spec: [spec-441](../docs/specs/spec-441-factory-split-t2b-fund-ablage.md); Kriterien-Volltext der Factory-Seite:
[spec-428](../docs/specs/spec-428-factory-versioniert-per-factory-lock-einbinden.md); Technik: ADR-063 D7, D10.

## Akzeptanzkriterien
> Volltext in spec-441. **Nur T2b-3**; die Factory-Kriterien gehören dev-factory #91/#92.
- [ ] AK441.1 Einbindung: `factory.lock` trägt das T2b-Release, `factory-integrity` grün, keine TCH-Änderung an Factory-Dateien
- [ ] AK441.2 Token-Recht: `FACTORY_SYNC_TOKEN` (Environment `factory-update`) hat *issues:write* auf `nothra/dev-factory` (menschlich)
- [ ] AK441.3 Ende-zu-Ende echt: Probe-Fund aus TCH landet mit Herkunftsblock in dev-factory, Task-Datei verweist, Probe-Issue geschlossen (Freigabe im Chat)
- [ ] AK441.4 Fallback: gescheiterte Anlage → Abschnitt „Factory-Funde (nicht übertragen)", Exit 0, leeres stdout, nichts in Lock-Dateien
- [ ] AK441.5 Projekttexte verweisen auf die eine Zuordnungsregel; kein TCH-Text nennt Factory-Dateien als Schreibziel für Funde
- [ ] AK441.6 Pipeline, ausgelieferte Self-Tests und App-Gates grün; Required-Check-Namen unverändert
- [ ] F441.1 Ohne eingebundenes T2b-Release kein `/implement`, kein lokaler Nachbau
- [ ] F441.2 Factory-Datei-Änderung eines anderen PR vor dem Merge → Issue ins Factory-Repo
- [ ] F441.3 Probe-Fund mit Credential/E-Mail wird vom Seam abgelehnt

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->

## Offene Fragen
- Release-Nummer des T2b-Release (Release-PR in dev-factory, voraussichtlich `v0.10.0`)
- `v0.9.0` kommt vorher über den regulären Update-PR (nicht Teil dieser Task)

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/441-factory-split-t2b-fund-ablage`
Erstellt: 2026-12-04 20:49
