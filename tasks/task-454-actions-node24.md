# Task 454: actions-node24

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Die TCH-eigenen Workflows (`ci.yml`, `deploy-gate.yml`, `deploy-freeze-release.yml`) nutzen
Actions, die noch auf Node 20 laufen. Ziel: `actions/checkout`, `actions/setup-node`,
`actions/upload-artifact` auf `@v7` und `pnpm/action-setup` auf `@v6` heben (alle `runs.using: node24`).
Spec: [`docs/specs/spec-454-actions-node24.md`](../docs/specs/spec-454-actions-node24.md).

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] AK1: Node-24-Fähigkeit (`runs.using`) je Ziel-Major am Tag belegt
- [x] AK2: keine `@v4` von checkout/setup-node/upload-artifact/pnpm action-setup mehr in den drei Workflows; alle auf Ziel-Major
- [x] AK3: Breaking Changes der übersprungenen Majors geprüft, nachgezogen oder „nicht betroffen" begründet
- [x] AK4: Tests/Guards im Projekt-Besitz angepasst, `pre-push.sh` grün
- [x] AK5: `ci.yml` auf dem PR grün und ohne Node-20-Deprecation-Warnung
- [x] AK6: `deploy-gate.yml` nutzt dieselben Ziel-Majors wie `ci.yml` (über AK5 belegt), upload-artifact über AK1
- [x] AK7: `deploy-freeze-release.yml` statisch belegt, nicht eigens ausgelöst

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
Kein ADR-Trigger (reine Versionsanhebung), `/architecture` entfällt. Factory-Workflows sind
nicht im Scope (nothra/dev-factory#43).
Nachtest nach dem Merge (bewusst ohne Checkbox): `/post-merge-verify` prüft den ersten
`deploy-gate.yml`-Lauf auf `main` auf grün und auf fehlende Node-20-Warnung.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
- [x] `pnpm/action-setup` im Scope? → ja (Ralf, 2026-12-13)

## Umsetzungs-Nachweise (AK1/AK3)
**AK1 – `runs.using` am Tag (per `gh api repos/<repo>/contents/action.yml?ref=<tag>`):**
`actions/checkout@v7` = node24 · `actions/setup-node@v7` = node24 · `actions/upload-artifact@v7` = node24 · `pnpm/action-setup@v6` = node24.

**AK3 – Breaking Changes (Release-Notes v4→v7 bzw. v4→v6):**
- checkout v5–v7: Node 24 (Runner ≥ 2.327.1, GitHub-hosted ok); v6 legt Credentials in separate Datei unter `$RUNNER_TEMP` – `git push` in `deploy-gate.yml` funktioniert weiter (persist-credentials default). v7 blockiert Fork-PR-Checkout nur bei `pull_request_target`/`workflow_run` – TCH nutzt `push`/`pull_request`/`workflow_dispatch` → nicht betroffen. `fetch-depth: 0` unverändert.
- setup-node v5–v7: Auto-Cache nur für npm (hier explizit `cache: pnpm`, unverändert); v7 ESM, kein `NODE_AUTH_TOKEN`-Dummy – kein Registry-Auth genutzt → nicht betroffen.
- upload-artifact v5–v7: v7 neuer `archive`-Parameter (optional), ESM; Artefakt-Name `playwright-report` einmalig je Job → nicht betroffen.
- pnpm/action-setup v5–v6: Version kommt aus `packageManager: pnpm@11.10.0` (kein `version:`-Input gesetzt) → nicht betroffen.

## Review-Findings
Review: APPROVED, keine Findings (reine Versionsanhebung auf Tag-Majors, Diff 11 Zeilen). Security: Major-Tags statt SHA-Pins entsprechen dem bisherigen Projektstandard; `permissions` unverändert; checkout v7 blockiert nur `pull_request_target`/`workflow_run`-Fork-Checkout, nicht genutzt → PASSED.
AK5-Beleg: PR-CI (lint/test/…) grün, Check-Run-Annotations ohne Node-20-Deprecation-Warnung.

## Codify-Notizen
Kein neues Learning: Vorgehen (Node-Fähigkeit per `action.yml` am Tag belegen, Release-Notes je übersprungenem Major) ist in der Task dokumentiert; keine Regel-Änderung nötig.

---
Branch: `chore/454-actions-node24`
Erstellt: 2026-12-13 21:48

PR-Shepherd 2026-12-13: Gates grün – Draft aufgelöst und der Merge angefordert.
