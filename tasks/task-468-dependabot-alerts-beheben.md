# Task 468: dependabot-alerts-beheben

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
7 offene Dependabot-Alerts (cross-spawn, minimatch, unzipper, glob) beheben oder begründet akzeptieren. Spec: `docs/specs/spec-468-dependabot-alerts-beheben.md`.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] cross-spawn: keine aufgelöste Version unter 7.1.1
- [x] minimatch: Linie 11 mindestens 11.0.8; 5.x-Kopie (Alert #117) gehoben oder begründet akzeptiert
- [x] unzipper mindestens 0.12.5 – oder Alert #122 begründet akzeptiert
- [x] glob keine Kopie unter 14.0.6 – oder Alert #120 begründet akzeptiert
- [x] Je neue Untergrenze ein Floor-Guard-Fall (`dependency-floor-tests.sh`)
- [x] Neue Overrides in `pnpm-workspace.yaml` dokumentiert (Advisory, Floor, Herkunft, No-op-Messung, Caret)
- [x] Bericht-Export (exceljs) unverändert, Tests grün
- [x] `pnpm lint`, `pnpm test`, `pnpm build` grün

## Nach dem Merge zu prüfen (offener Punkt, kein Merge-Blocker)
- Prüfung: `gh api repos/nothra/tch-gastro-services/dependabot/alerts --jq '[.[]|select(.state=="open")]|length'` muss 0 liefern; die Alerts #116–#120, #122, #123 schließen sich nach dem Merge auf `main` selbst. Bleibt einer offen, Ursache im Lockfile von `main` klären (nicht dismissen ohne Begründung).
- Zuständig: Ralf bzw. `/post-merge-verify`.

## Technische Notizen
- Alle 7 Alerts per Override gefixt, **keiner akzeptiert/dismissed**: cross-spawn 7.0.6→7.1.2 (#116/#118/#119), minimatch 11.0.3→11.0.12 und 5.1.9→11.0.12 (#123/#117), unzipper 0.10.14→0.12.5 (#122), glob 7.2.3→14.0.9 (#120). Messung und Begründung je Eintrag im Kommentar von `pnpm-workspace.yaml`.
- Kompatibilität gemessen: Export-Tests (51) + xlsx-Roundtrip grün; readdir-glob läuft mit minimatch 11; exceljs ruft archiver.glob()/rimraf nicht auf.
- Befund: unzipper 0.12 `require('@aws-sdk/client-s3')` lazy → Turbopack-Build brach. Lösung: `exceljs` in `serverExternalPackages` (`next.config.ts`); nft-Trace enthält exceljs/unzipper/jszip/archiver.
- Gates: `pnpm lint`, `pnpm test` (DB, 1881 grün), `pnpm build`, Projekt-Floor-Tests (445 grün) grün.
- Review/Security (inline, Diff klein): nur Overrides + Config; keine neue Angriffsfläche, S3-Pfad von unzipper wird nicht erreicht.

## Offene Fragen
- [x] glob/unzipper: erst Override messen; wenn inkompatibel, begründet akzeptieren (entschieden 2026-12-13), kein exceljs-Ersatz

## Refactoring
- Nitpicks aus `tasks/review-468.md` umgesetzt: veraltete `rimraf`/`fstream`-Herkunft in `pnpm-workspace.yaml` und Floor-Test-Beschriftungen korrigiert, Floor-Fall `minimatch|6` ergänzt. Kein neues Verhalten.

## Review-Findings
Siehe `tasks/review-468.md` (APPROVED, 2 wichtige Findings: Task-Haken korrigiert; Export-Smoke-Test auf der Preview offen).

## PR-Shepherd
PR-Shepherd 2026-12-13: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/468-dependabot-alerts-beheben`
Erstellt: 2026-12-13 20:49
