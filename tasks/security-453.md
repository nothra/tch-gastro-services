# Security Review: Task 453

**Datum:** 2026-11-29 · **Stand:** `d68a3ed` (Diff `origin/main...HEAD`)
**Scope:** `package.json`, `pnpm-lock.yaml`, `.gitignore`, `.gitignore.project`, Doku (`docs/specs/spec-453…`,
`docs/project/kleinfunde.md`, `tasks/*-453*`). Kein Produktions- oder Testcode geändert.

## Kritische Findings (Blocker)

_Keine._

## Wichtige Findings

_Keine._

## Hinweise

- [x] **[Dependencies] Ziel des Bumps erreicht.** `next` und `eslint-config-next` exakt auf `16.4.6` gepinnt
  (kein `^`, also keine ungewollten Patch-Sprünge). `pnpm audit --prod` → „No known vulnerabilities found". Alle 7 GHSAs
  haben `<= 16.4.4` als Obergrenze; `16.4.6` liegt außerhalb.
- [x] **[Dependencies] Keine neuen Pakete.** Der Lockfile-Diff enthält nur die `next`-Familie (`@next/*`,
  `eslint-config-next`, Peer-Keys von `next-auth`/`@vercel/speed-insights`) und zwei transitive Patch-Hebungen auf
  bereits im Lockfile vorhandene Versionen: `@babel/parser`/`@babel/types` 7.29.7 → 7.29.11 (nur Dev/Lint-Toolchain) und
  `nanoid` 3.3.18 → 3.3.20 (über `postcss`, Build-Zeit). Beides Patch-Level im selben Major, ohne neue Angriffsfläche.
- [x] **[Konfiguration] Der SVG-Bypass in `/_next/image` ist nicht erreichbar.** `next.config.ts` hat keinen `images`-Block,
  also gelten die Defaults: `dangerouslyAllowSVG: false`, keine `remotePatterns`. In `/implement` belegt:
  `/_next/image?url=/favicon.ico` → `200 image/x-icon`, SVG-Quelle → `400`.
- [x] **[Konfiguration] Keine Edge-Runtime.** Laut Build-Manifest läuft `proxy.ts` auf `nodejs`, es gibt keine
  Edge-Funktion. Die Edge-spezifischen Advisories greifen deshalb nicht, und das Auth-Gate (`proxy.ts`) läuft unverändert
  auf Node.
- [x] **[AuthN/AuthZ] Unverändert.** Login, Fehl-Login, Logout und die Sperre geschützter Seiten sind per E2E grün
  (`auth.spec.ts`). Server Actions (`authenticate`, Anlegen/Bearbeiten) sind ebenfalls grün. `lib/authz.ts`,
  `lib/credentials.ts` und `proxy.ts` sind nicht im Diff.
- [x] **[Secrets] Keine Secrets im Diff.** Die neuen Doku-Zeilen enthalten weder Verbindungs-Strings noch
  Credential-Zuweisungen. Die Wegwerf-Dateien `AGENTS.md` und `scripts/verify-453.tmp.sh` sind nicht getrackt. `/AGENTS.md`
  steht in `.gitignore`, damit der von `next dev` erzeugte Agenten-Regelblock nicht unbemerkt eingecheckt und als
  Agenten-Instruktion wirksam wird. Das ist eine kleine Härtung gegen das unkontrollierte Einschleusen von Regeln.
- [ ] **[Dependencies] Nicht unabhängig geprüft: Integritäts-Hashes gegen die Registry.** `npm view … dist.integrity`
  war in dieser Session nicht freigegeben. Die `sha512`-Hashes im Lockfile stammen aus `pnpm install`, das sie beim
  Download gegen die Registry verifiziert. CI installiert mit Lockfile und prüft sie dort erneut. Restrisiko gering,
  kein Finding.
- [ ] **[Folgearbeit, kein Security-Finding] AK 9:** Nach dem Merge die 14 Dependabot-Alerts (#101–#110, #112–#115) auf
  `main` als geschlossen prüfen.

Out-of-Scope-Funde mit Sicherheitsrelevanz: _keine_. Es wurde weder ein Issue noch ein `kleinfunde.md`-Eintrag angelegt.

## Prüfkatalog (Kurzfassung)

| Bereich | Ergebnis |
|---|---|
| Input-Validierung / Injection (SQL, Command, XSS, JSON) | n/a, kein Code geändert |
| Authentifizierung / Autorisierung / IDOR | unverändert, E2E grün |
| Hartkodierte Credentials / Secrets / Logs | keine |
| Kryptographie / Zufallszahlen | n/a |
| Neue Dependencies / bekannte Vulnerabilities | keine neuen Pakete; Audit sauber |
| Error Handling / Information Disclosure | n/a, kein Code geändert |

## Ergebnis

PASSED
