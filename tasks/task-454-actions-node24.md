# Task 454: actions-node24

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Die TCH-eigenen Workflows (`ci.yml`, `deploy-gate.yml`, `deploy-freeze-release.yml`) nutzen
Actions, die noch auf Node 20 laufen. Ziel: `actions/checkout`, `actions/setup-node`,
`actions/upload-artifact` auf `@v7` und `pnpm/action-setup` auf `@v6` heben (alle `runs.using: node24`).
Spec: [`docs/specs/spec-454-actions-node24.md`](../docs/specs/spec-454-actions-node24.md).

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [ ] AK1: Node-24-Fähigkeit (`runs.using`) je Ziel-Major am Tag belegt
- [ ] AK2: keine `@v4` von checkout/setup-node/upload-artifact/pnpm action-setup mehr in den drei Workflows; alle auf Ziel-Major
- [ ] AK3: Breaking Changes der übersprungenen Majors geprüft, nachgezogen oder „nicht betroffen" begründet
- [ ] AK4: Tests/Guards im Projekt-Besitz angepasst, `pre-push.sh` grün
- [ ] AK5: `ci.yml` auf dem PR grün und ohne Node-20-Deprecation-Warnung
- [ ] AK6: `deploy-gate.yml` nutzt dieselben Ziel-Majors wie `ci.yml` (über AK5 belegt), upload-artifact über AK1
- [ ] AK7: `deploy-freeze-release.yml` statisch belegt, nicht eigens ausgelöst

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
Kein ADR-Trigger (reine Versionsanhebung), `/architecture` entfällt. Factory-Workflows sind
nicht im Scope (nothra/dev-factory#43).
Nachtest nach dem Merge (bewusst ohne Checkbox): `/post-merge-verify` prüft den ersten
`deploy-gate.yml`-Lauf auf `main` auf grün und auf fehlende Node-20-Warnung.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
- [x] `pnpm/action-setup` im Scope? → ja (Ralf, 2026-12-13)

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `chore/454-actions-node24`
Erstellt: 2026-12-13 21:48
