# Task 453: next-16-4-5-heben

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
`next` (und `eslint-config-next` versionsgleich) von `16.4.3` auf die neueste 16.4.x `≥ 16.4.5`
(heute `16.4.6`) heben; schließt 7 Medium-Advisories (14 Dependabot-Alerts #101–#110, #112–#115).
Spec: [`docs/specs/spec-453-next-16-4-5-heben.md`](../docs/specs/spec-453-next-16-4-5-heben.md).
Erreichbar ist nur der SVG-Bypass (`/_next/image`); Cache-, Self-hosted- und Edge-Advisories sind es nicht.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [ ] AK 1: `next` + `eslint-config-next` exakt gleiche Version `≥ 16.4.5`, Lockfile löst genau diese auf (`pnpm why next`)
- [ ] AK 2: Advisory-Abgleich (`pnpm audit`/Registry-Fallback): keins der 7 GHSAs mehr einschlägig
- [ ] AK 3: `pnpm build` grün (inkl. `@serwist/next`)
- [ ] AK 4: Lint, Typecheck, Unit-/Integrationstests (inkl. DB mit `.env.local`) grün
- [ ] AK 5: Auth-E2E (Login, Rollen-Gate, Logout) grün
- [ ] AK 6: Build-Output: keine Route und nicht `proxy.ts` auf Edge-Runtime – im PR belegt
- [ ] AK 7: `/_next/image?url=/favicon.ico` → 200 + Bild-Content-Type; SVG-Quelle weiter 400
- [ ] AK 8: Server Action (Login/Erfassen) funktioniert unverändert
- [ ] AK 9: `Closes #453` im PR-Body; 14 Alerts nach Merge auf `main` geprüft
- [ ] Fehlerszenario: `AGENTS.md`/`CLAUDE.md`-Regelblock aus `next dev` vor Commit entfernt

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/453-next-16-4-5-heben`
Erstellt: 2026-11-29 08:22
