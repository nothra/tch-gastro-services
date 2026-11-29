# Review: Task 453

Geprüft wurde der Arbeitsbaum gegen `origin/main` (`package.json`, `pnpm-lock.yaml` und Task-Datei sind noch nicht committet; `origin/main...HEAD` enthält nur Spec und Task). Zweiter Durchlauf, nachdem AK 4, 5, 7 und 8 mit laufender DB nachgewiesen wurden (Task-Datei, „Nachtrag mit DB").

## Kritische Findings (müssen behoben werden)
_Keine._

## Wichtige Findings (sollten behoben werden)
- [ ] `AGENTS.md` (untracked, Repo-Wurzel) – `next dev` hat die Datei mit dem Block `nextjs-agent-rules` neu angelegt. Das Spec-Fehlerszenario und die letzte offene Checkbox der Task-Datei verlangen, sie vor dem Commit zu entfernen (`rm AGENTS.md`; `CLAUDE.md` ist unverändert). Der erste Review-Lauf meldete sie noch als nicht vorhanden – sie entstand durch die E2E-/Bild-Checks in `/implement`. Vor dem Commit nur gezielt `package.json`, `pnpm-lock.yaml` und Task-Datei stagen, nicht `git add -A`.
- [ ] `docs/specs/spec-453-next-16-4-5-heben.md` (AK 3) – nennt `@serwist/next`, das weder in `package.json` noch in `next.config.ts` steht (Spec-Drift, im Task vermerkt). Im PR-Body erwähnen oder die Spec korrigieren, damit der AK nicht als unerfüllt gelesen wird.

## Nitpicks (optional)
- [ ] `pnpm-lock.yaml` – neben der `next`-Familie wurden 3 verwaiste `@babel/*@7.29.7`-Einträge entfernt (Re-Resolve). Außerhalb der Spec, aber vom Lockfile erzwungen und unkritisch; im PR-Body kurz nennen.
- [ ] `eslint.config.test.ts` – Hook-Timeout (30 s) nur unter Volllast der Gesamtsuite, isoliert 3/3 grün. Last-Flake, kein Bump-Effekt; nicht Teil dieses Tasks (Beobachtung, kein Issue: kein reproduzierbarer Auslöser).
- [ ] Wegwerf-Artefakte `scripts/bump453.tmp.sh`, `scripts/verify-453.tmp.sh`, `tasks/telemetry-raw-453-*.tmp.txt` – von `.gitignore` erfasst (per `git status --ignored` bestätigt), landen nicht im Commit; nach dem Merge aufräumen.

## Positives
- Korrekter Scope: nur `next` und `eslint-config-next`, beide exakt gepinnt (kein Caret), versionsgleich `16.4.6`; Lockfile-Diff sonst nur `next`-Familie und deren Peer-Keys.
- `16.4.6` liegt außerhalb der Obergrenze `<= 16.4.4` aller 7 GHSAs; `pnpm audit --prod` ohne Befund (AK 1, 2).
- Alle Gates belegt: Build, Lint, Prettier, Typecheck, Vitest inkl. DB (1878 grün), Auth-E2E sowie Server-Action-E2E (AK 3–5, 8).
- AK 6 belegt (`middleware-manifest.json` ohne Edge-Funktionen, `proxy.ts` auf `nodejs`); AK 7 belegt (`/_next/image` ico → 200, SVG → 400).
- Keine Routen-Änderung → `docs/routes.md` unberührt; keine `db/`-Änderung → `runAtomic` nicht betroffen; kein neuer Produktionscode, daher kein neuer Test nötig.
- Blocker aus dem ersten Lauf sauber aufgelöst und dokumentiert.

## Empfehlung
APPROVED

(Begründung: kein Code-Defekt, alle Akzeptanzkriterien außer AK 9 (PR/Merge) belegt. `AGENTS.md` ist vor dem Commit zu löschen; das ist ein Hygiene-Schritt, kein Rework.)
