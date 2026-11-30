# Task 453: next-16-4-5-heben

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
`next` (und `eslint-config-next` versionsgleich) von `16.4.3` auf die neueste 16.4.x `≥ 16.4.5`
(heute `16.4.6`) heben; schließt 7 Medium-Advisories (14 Dependabot-Alerts #101–#110, #112–#115).
Spec: [`docs/specs/spec-453-next-16-4-5-heben.md`](../docs/specs/spec-453-next-16-4-5-heben.md).
Erreichbar ist nur der SVG-Bypass (`/_next/image`); Cache-, Self-hosted- und Edge-Advisories sind es nicht.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] AK 1: `next` + `eslint-config-next` exakt gleiche Version `≥ 16.4.5`, Lockfile löst genau diese auf (`pnpm why next`)
- [x] AK 2: Advisory-Abgleich (`pnpm audit`/Registry-Fallback): keins der 7 GHSAs mehr einschlägig
- [x] AK 3: `pnpm build` grün (inkl. `@serwist/next`)
- [x] AK 4: Lint, Typecheck, Unit-/Integrationstests (inkl. DB mit `.env.local`) grün
- [x] AK 5: Auth-E2E (Login, Rollen-Gate, Logout) grün
- [x] AK 6: Build-Output: keine Route und nicht `proxy.ts` auf Edge-Runtime – im PR belegt
- [x] AK 7: `/_next/image?url=/favicon.ico` → 200 + Bild-Content-Type; SVG-Quelle weiter 400
- [x] AK 8: Server Action (Login/Erfassen) funktioniert unverändert
- [x] AK 9: `Closes #453` im PR-Body; 14 Alerts nach Merge auf `main` geprüft
- [x] Fehlerszenario: `AGENTS.md`/`CLAUDE.md`-Regelblock aus `next dev` vor Commit entfernt

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->

**/implement 2026-11-29 (Zwischenstand):**
- Zielversion `16.4.6` (neueste 16.4.x laut `pnpm view`), beide Pakete exakt gepinnt. `pnpm why`: je genau
  eine Version. Lockfile-Diff nur `next`-Familie (`@next/*`, `eslint-config-next`, Peer-Keys von
  `next-auth`/`@vercel/speed-insights`) plus 3 verwaiste `@babel/*@7.29.7`-Einträge entfernt.
- AK 2: `pnpm audit --prod` lief durch (kein Gzip-Fehler): „No known vulnerabilities found". Alle 7 GHSAs
  haben `<= 16.4.4` als Obergrenze → `16.4.6` liegt außerhalb.
- AK 3: `next build` (Turbopack) grün. `@serwist/next` steht heute weder in `package.json` noch in
  `next.config.ts` – der Spec-Zusatz „inkl. `@serwist/next`" ist gegenstandslos (Spec-Drift, kein Blocker).
- AK 6 (Beleg für den PR): `.next/server/middleware-manifest.json` → `"functions": {}` (keine Edge-Funktion);
  `functions-config-manifest.json` → `/_middleware` (= `proxy.ts`) `"runtime": "nodejs"`; einzige explizite
  Angabe im Code: `app/api/veranstaltung/[id]/bericht/route.ts` → `runtime = "nodejs"`.
- Lint, Prettier, `tsc --noEmit` grün. Vitest ohne DB: 1755 grün, 108 rot – ausschließlich
  `ECONNREFUSED :5432` (lokale DB lief nicht).

~~Blocker 2026-11-29: AK 4, 5, 7, 8 offen – lokale DB nicht gestartet.~~ Aufgelöst am selben Tag (DB läuft).

**/implement 2026-11-29 (Nachtrag mit DB):**
- AK 4: `pnpm dotenv -e .env.local -- vitest run` → 1878 grün, 3 skipped, 126/127 Dateien grün. Einzige rote
  Datei `eslint.config.test.ts` (Hook-Timeout 30 s, nur unter Volllast der Gesamtsuite); isoliert 3/3 grün in
  6,9 s → Last-Flake, kein Bump-Effekt.
- AK 5: `pnpm test:e2e` (mit `CI=1`, damit Playwright einen eigenen Dev-Server aus diesem Worktree startet statt
  einen fremden auf :3000 wiederzuverwenden) → 14 grün, 29 skipped. Die skipped Specs sind bewusst opt-in
  (`E2E_*`-Flags, legen Daten an). `auth.spec.ts`: Login, Fehl-Login, Logout + Sperre geschützter Seiten grün.
- AK 8: Login (Server Action `authenticate`) grün; zusätzlich `listenseiten.spec.ts` + `teilnehmer-verwaltung.spec.ts`
  mit `E2E_LISTENSEITEN_373=1 E2E_405=1` → 5/5 grün (Anlegen/Bearbeiten per Server Action gegen lokale DB).
- AK 7: eigener `next dev` auf :3100: `/_next/image?url=/favicon.ico&w=64&q=75` → `200 image/x-icon`;
  `…?url=/icon.svg…` → `400`.
- Fehlerszenario: `next dev` hat eine untracked `AGENTS.md` (Block `nextjs-agent-rules`) angelegt, `CLAUDE.md`
  blieb unverändert. Die Datei rät selbst zum Einchecken – die Spec sagt entfernen, das gilt. Löschen
  braucht in dieser Session eine Freigabe → **vor dem Commit `rm AGENTS.md` von Hand** (ebenso das ignorierte
  Wegwerf-Skript `scripts/verify-453.tmp.sh`).

**/test 2026-11-29:**
- Reiner Dependency-Bump, kein Produktionscode → keine neuen Tests nötig; jede AK ist durch bestehende Tests/E2E
  bzw. Build-/Registry-Belege aus `/implement` abgedeckt, kein Test geschrieben.
- `pnpm dotenv -e .env.local -- vitest run --coverage --exclude eslint.config.test.ts`: 126/126 Dateien,
  1878 Tests grün; Coverage gesamt **98,72 % Statements** / 98,81 % Branches / 97,19 % Functions / 98,86 % Lines (Schwelle 80 %).
- **Ehrlicher Rest:** `eslint.config.test.ts` (`beforeAll`, 30-s-Timeout) war im Volllauf rot und lief diesmal
  auch einzeln in den Timeout (39,6 s bei Load Average ≈ 11–12 auf dem Rechner). In `/implement` lief dieselbe Datei
  mit demselben Bump isoliert grün in 6,9 s → Last-Abhängigkeit, kein Bump-Effekt. Beim Nachlauf auf ruhiger Maschine bestätigen.
- **Nachlauf bestätigt (Load ≈ 4):** `eslint.config.test.ts` isoliert 3/3 grün in 21 s (Tests 11 s) → Last-Flake, kein Bump-Effekt. Damit sind alle Tests grün.

**/implement 2026-11-29 (Abschluss):**
- Fehlerszenario erledigt: `/AGENTS.md` steht seit 90915e5 in `.gitignore` (+ `.gitignore.project`) und kann damit in keinen
  Commit gelangen; `CLAUDE.md` unverändert. Die Datei auf der Platte ist ein lokales Artefakt (`rm AGENTS.md` beim Aufräumen).
- `eslint.config.test.ts`: Vergleich bei Load ≈ 5–6 – auf `main` (`next`/`eslint-config-next` **16.4.3**) läuft der
  `beforeAll` (30 s) genauso in den Timeout wie im Feature-Worktree (16.4.6). **Vorbestehend, kein Bump-Effekt**; nicht Scope von #453.

**/refactor 2026-11-29:**
- Diff gegen `origin/main` = `package.json`, `pnpm-lock.yaml`, `.gitignore(.project)` und Doku – kein Produktions- oder Testcode. Nichts zu refaktorieren, kein Code geändert; Tests unverändert grün (Stand `/test`).

**/security-review 2026-11-29: PASSED** – siehe [`security-453.md`](security-453.md). Keine Blocker, keine
wichtigen Findings. `pnpm audit --prod` sauber, keine neuen Pakete, SVG-Bypass durch Image-Defaults nicht erreichbar,
keine Edge-Runtime, Auth-Pfade unverändert und per E2E grün.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->

## Review-Findings
<!-- Wird durch /review befüllt -->
**/review 2026-11-29 (Lauf 3, committeter Stand): APPROVED** – siehe [`review-453.md`](review-453.md). Keine
kritischen oder wichtigen Findings. Drei Nitpicks für den PR-Body: ignorieren statt entfernen bei `AGENTS.md`,
Lockfile-Nebenwirkungen (`@babel/*` → 7.29.11, `nanoid` → 3.3.20), Wegwerf-Dateien aufräumen. Die
`@serwist/next`-Drift in `PROJECT-CONTEXT.md` steht jetzt in `docs/project/kleinfunde.md`.

## Codify-Notizen
**/codify 2026-11-29:** siehe [`codify-453.md`](codify-453.md). Zwei Projekt-Lessons: `AGENTS.md`-Ignore-Nachtrag
(`build-tooling.md`) und „Timeout-Test unter Last erst gegen `main` messen" (`testing.md`).

**PR-Shepherd 2026-11-29:** PR #456, keine Review-Kommentare, Branch auf aktuellem `main`. Merge freigegeben,
sobald CI grün (Auto-Merge). AK 9 zweiter Teil (14 Dependabot-Alerts nach Merge auf `main` prüfen) ist per
Definition nachgelagert → `/post-merge-verify`; deshalb bleibt AK 9 bewusst offen.

**Post-Merge-Verify 2026-11-29:** `main` hat `next` und `eslint-config-next` 16.4.6; alle 14 Dependabot-Alerts
(#101–#110, #112–#115) stehen auf `fixed`, für `next` ist kein Alert mehr offen. Healthcheck übersprungen (keine
`FACTORY_HEALTHCHECK_URL` gesetzt). AK 9 damit abgehakt.

---
Branch: `feature/453-next-16-4-5-heben`
Erstellt: 2026-11-29 08:22
