# Review: Task 453

Geprüft: `git diff origin/main...HEAD` (alles committet: `package.json`, `pnpm-lock.yaml`, `.gitignore`,
`.gitignore.project`, Spec, Task). Dritter Lauf, diesmal auf dem committeten Stand. Die beiden vorigen Läufe
endeten mit APPROVED, es gab keine NEEDS_REWORK-Schleife; der Circuit Breaker greift also nicht.

## Kritische Findings (müssen behoben werden)
_Keine._

## Wichtige Findings (sollten behoben werden)
_Keine._ (Beide wichtigen Funde aus Lauf 2 sind erledigt: `AGENTS.md` wird seit 90915e5 ignoriert, die
`@serwist/next`-Drift ist im Task vermerkt und als Kleinfund für `PROJECT-CONTEXT.md` abgelegt, siehe unten.)

## Nitpicks (optional)
- [ ] `.gitignore:77-78` / `.gitignore.project:46-47` – Das Spec-Fehlerszenario sagt „vor Commit **entfernen**",
  umgesetzt ist „ignorieren". Das ist die robustere Lösung (die Datei kann bei keinem künftigen `next dev`
  versehentlich in einen Commit geraten) und in der Task-Datei begründet. Im PR-Body einen Satz dazu, weil es formal
  vom Spec-Wortlaut abweicht. Fragment und Ergebnis sind konsistent (`cat gitignore.factory .gitignore.project`
  ist byteweise gleich `.gitignore`), so wie `OPERATING.md` §„Projekt-Ignore-Eintrag" es verlangt.
- [ ] `pnpm-lock.yaml` – außerhalb der `next`-Familie hat der Re-Resolve verschoben: `@babel/parser`/`@babel/types`/
  `@babel/helper-string-parser` 7.29.7 → 7.29.11 (dedupliziert, drei Einträge weg) und ein `postcss`-Konsument
  `nanoid` 3.3.18 → 3.3.20 (beide Versionen standen schon im Lockfile). Nur Patch-Ebene, Gates grün. Im PR-Body
  nennen, die Task-Notiz erwähnt `nanoid` bisher nicht.
- [ ] Lokale Wegwerf-Dateien (`AGENTS.md`, `scripts/*453*.tmp.sh`, `tasks/telemetry-raw-453-*.tmp.txt`) sind ignoriert,
  beim Aufräumen nach dem Merge löschen.

## Out-of-Scope (abgelegt)
- `docs/factory/PROJECT-CONTEXT.md:72` nennt `@serwist/next`, das im Projekt nicht vorkommt. Das ist die Ursache
  der Spec-Drift in AK 3. Unter der Schwelle (eine Zeile Doku) → Eintrag in `docs/project/kleinfunde.md`
  (Datei laut `customization-points.txt` auf der Projekt-Seite).
- `eslint.config.test.ts` (`beforeAll`-Timeout unter Last) tritt auf `main` genauso auf, ist also vorbestehend. Kein
  reproduzierbarer Auslöser über „hohe Last" hinaus, deshalb kein Issue. Beobachtung bleibt in der Task-Datei.

## Positives
- **Runde 1 (Logik):** AK 1–8 und das Fehlerszenario sind mit nachvollziehbaren Belegen erfüllt: `pnpm why`
  zeigt eine Version, `pnpm audit --prod` ist sauber, alle 7 GHSAs enden bei `<= 16.4.4`. Build, Lint, Typecheck,
  1878 Vitest-Tests inkl. DB, Auth-E2E und Server-Action-E2E sind grün. Edge-Freiheit über die Manifeste belegt,
  `/_next/image` liefert für ico 200 und für SVG 400. AK 9 ist erst mit PR/Merge prüfbar.
- **Runde 2 (Qualität):** Minimaler Diff: zwei exakt gepinnte, versionsgleiche Versionen. Der Ignore-Eintrag ist
  kommentiert und hat einen Herkunftsverweis. Kein Produktionscode, daher zu Recht kein neuer Test.
- **Runde 3 (Architektur/Projektregeln):** Pin-Konvention (#443) und die Lesson zum versionsgleichen
  `eslint-config-next` sind eingehalten. Keine Routen-Änderung, also `docs/routes.md` unberührt. Keine
  `db/`-Mehrfach-Writes, also ist `runAtomic` nicht betroffen. Der Ignore-Eintrag läuft über das Projekt-Fragment
  plus das zusammengesetzte Ergebnis, nicht nur über `.gitignore`. Scope-Grenzen der Spec (keine
  `next.config.ts`-Härtung, kein Next 17) sind eingehalten.

## Empfehlung
APPROVED
