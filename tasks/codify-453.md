## Codify-Report: Task 453

### Neue Regeln hinzugefügt
- `docs/project/lessons/INDEX.md` + `build-tooling.md` – Nachtrag zur next-Bump-Lesson (#443): `/AGENTS.md` ist seit #453
  gitignored (beide Ignore-Fragmente pflegen); nur noch lokales Aufräumen nötig – wegen: Review-Nitpick „ignorieren statt entfernen".
- `docs/project/lessons/INDEX.md` + `testing.md` – neue Lesson: Timeout-Test rot unter Volllast nach Dependency-Bump erst
  gegen `main` und auf ruhiger Maschine messen, beide Läufe in die Task-Notiz – wegen: `eslint.config.test.ts`-Flake,
  der im Bump-Verdacht stand, aber auf `main` identisch auftritt.

### Keine Änderungen nötig
- Review (APPROVED, keine Kritisch/Wichtig) und Security-Review (PASSED) hatten keine Findings, die neue Regeln verlangen.
- `@serwist/next`-Drift in `PROJECT-CONTEXT.md` liegt bereits als Eintrag in `docs/project/kleinfunde.md` (unter Schwelle).
- `eslint.config.test.ts`-Flake: kein reproduzierbarer Auslöser über Last hinaus → kein Issue (ADR-043).
- Pin-Konvention, Audit-Fallback und `/_next/image`-Nachweis sind bereits durch #443/#228/#390 abgedeckt.

### Empfehlung für nächste Features
- Spec-Texte vor dem Bump gegen `package.json`/`next.config.ts` abgleichen (Spec nannte ein nicht vorhandenes Paket).
- Im PR-Body nennen: Ignore statt Entfernen von `AGENTS.md`, Lockfile-Nebenwirkungen (`@babel/*` → 7.29.11, `nanoid` → 3.3.20);
  `Closes #453`; nach Merge die 14 Dependabot-Alerts auf `main` prüfen (AK 9).
