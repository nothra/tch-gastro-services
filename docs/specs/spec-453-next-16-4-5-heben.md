# Spec: next auf ≥ 16.4.5 heben — 7 Medium-Advisories (14 Dependabot-Alerts)

## Kontext

Dependabot meldet offene Alerts auf `next` (installiert `16.4.3`, `package.json` + `pnpm-lock.yaml`),
alle **medium**, alle gefixt in **16.4.5**. Jedes Advisory wird doppelt gemeldet (Manifest + Lockfile):

| Alerts | GHSA | Beschreibung | Betroffen |
|---|---|---|---|
| #101/#102 | GHSA-mfr8-8qww-v76h | Root-Params-Preisgabe bei `use cache` über `unstable_cache()` | `>= 16.3.0, <= 16.4.4` |
| #103/#104 | GHSA-vc7v-qv4w-wrv8 | Cache-Leak über Root-Params in verschachtelten `use cache`-Funktionen | `>= 16.2.0, <= 16.4.4` |
| #105/#106 | GHSA-vvgp-ww4w-46vf | Cache Poisoning geteilter Fallback-Shells (Cache Components) | `>= 16.4.0, <= 16.4.4` |
| #107/#112 | GHSA-rhh4-g77r-r9qj | Cross-User-Cache-Disclosure/-Poisoning bei `use cache` mit Binärargumenten | `>= 16.0.0, <= 16.4.4` |
| #108/#113 | GHSA-pc58-hwjq-p385 | Cross-Client-Response-Injection bei Self-hosted-Apps, die gefetchte Responses weiterleiten | `>= 16.0.0, <= 16.4.4` |
| #109/#114 | GHSA-f3mh-rxg3-f5g2 | HttpOnly-Cookie-Preisgabe über internen Response-Header auf Edge-Runtime-Routen | `>= 16.0.0, <= 16.4.4` |
| #110/#115 | GHSA-7qx7-33qx-rqx2 | Umgehung der SVG-Ablehnung in der Bildoptimierung | `>= 16.0.0, <= 16.4.4` |

**Erreichbarkeit (gegen den Code geprüft, Stand `main` d6b4ad5):**

- **Cache-Advisories (GHSA-mfr8, -vc7v, -vvgp, -rhh4): nicht erreichbar.** Weder `use cache` noch
  `unstable_cache` noch `cacheComponents` kommen in `app/`, `lib/`, `proxy.ts` oder `next.config.ts` vor.
- **GHSA-pc58 (Response-Injection, self-hosted): nicht erreichbar.** Betrieb auf Vercel, nicht
  self-hosted; die App leitet keine gefetchten Responses weiter.
- **GHSA-f3mh (Edge-Cookie): voraussichtlich nicht erreichbar.** Keine Route setzt
  `runtime = "edge"` (einzige explizite Angabe: `app/api/veranstaltung/[id]/bericht/route.ts` →
  `nodejs`); `proxy.ts` läuft in Next 16 auf der Node-Runtime. Die Auth.js-Session-Cookies sind
  HttpOnly – bei einer Edge-Route wäre der Fall also relevant. Nachweis im Build-Output (AK 6).
- **GHSA-7qx7 (SVG-Bypass): erreichbar.** `/_next/image` ist ein Framework-Default und ohne
  `images`-Config aktiv (gleiche Lage wie #337/#443); unauthentifiziert erreichbar, weil der
  `proxy.ts`-Matcher `_next/image` ausnimmt.

Der Bump ist unabhängig von der Erreichbarkeit fällig: Alerts offen, Fix ist ein Patch-Bump.
Auf npm sind `16.4.5` und `16.4.6` verfügbar (für `next` und `eslint-config-next`).

## Scope

**Inbegriffen:**
- `next`: `16.4.3` → neueste 16.4.x-Patch-Version `≥ 16.4.5` (Stand heute `16.4.6`), weiter
  **exakt gepinnt** (kein Caret, Konvention aus #443).
- `eslint-config-next` **versionsgleich** mitziehen (Lesson `build-tooling.md`, aus #443).
- `pnpm-lock.yaml` neu auflösen; `pnpm why next` zeigt genau eine `next`-Version.
- Verifikation, dass keines der 7 Advisories mehr gegen die aufgelöste Version greift.

**Nicht inbegriffen:**
- Kein Durchgang über andere Pakete; andere offene Alerts bekommen eigene Issues.
- Keine Härtung von `next.config.ts` (z. B. `images.unoptimized`, `dangerouslyAllowSVG`) – das
  ginge als Verhaltensänderung über den Security-Patch hinaus.
- Kein Einführen von `use cache`/Cache Components und keine Edge-Runtime-Routen.
- Kein Wechsel auf Next 17.

## Akzeptanzkriterien

- [ ] AK 1: GIVEN `package.json` mit `next: 16.4.3` und `eslint-config-next: 16.4.3` WHEN der Bump
      durchgeführt wird THEN stehen beide auf **derselben** exakten Version `≥ 16.4.5`, und
      `pnpm-lock.yaml` löst beide auf genau diese auf (`pnpm why next`: eine Version).
- [ ] AK 2: GIVEN das neue Lockfile WHEN der Advisory-Abgleich (`pnpm audit` bzw.
      Registry-Fallback) für `next` läuft THEN ist keines der 7 GHSAs aus der Tabelle für die
      aufgelöste Version mehr einschlägig.
- [ ] AK 3: GIVEN der Bump WHEN `pnpm build` läuft THEN ist der Build grün (inkl.
      `@serwist/next`-PWA).
- [ ] AK 4: GIVEN der Bump WHEN Lint, Typecheck und Unit-/Integrationstests (Gates, inkl. der
      DB-Integrationstests mit `.env.local`) laufen THEN sind sie grün.
- [ ] AK 5: GIVEN Auth via next-auth v5 (beta) WHEN die Auth-E2E-Suite (Login, Rollen-Gate,
      Logout) gegen die neue Version läuft THEN sind alle Auth-E2E-Tests grün.
- [ ] AK 6: GIVEN der Build-Output WHEN die Routen-Runtimes geprüft werden THEN läuft keine Route
      und nicht `proxy.ts` auf der Edge-Runtime; das Ergebnis steht im PR (belegt „GHSA-f3mh nicht
      erreichbar").
- [ ] AK 7: GIVEN die laufende App WHEN `/_next/image` mit `/favicon.ico` abgefragt wird THEN
      antwortet die Route mit 200 und Bild-Content-Type; eine SVG-Quelle (z. B. `/icon.svg`) wird
      weiterhin **abgelehnt** (400 = gewollt, Lesson `next-auth.md`, aus #443).
- [ ] AK 8: GIVEN eine Server Action (z. B. Login oder Erfassen) WHEN sie im Dev-/E2E-Lauf
      aufgerufen wird THEN funktioniert sie unverändert.
- [ ] AK 9: GIVEN der PR WHEN er gemergt wird THEN steht `Closes #453` im PR-Body; das Schließen
      der Alerts #101–#110 und #112–#115 (14 Alerts) wird nach dem Merge auf `main` geprüft
      (vorher nicht prüfbar).

## Fehlerszenarien

- [ ] GIVEN der Bump bricht next-auth v5-beta, `@serwist/next` oder ESLint WHEN Build, Lint oder
      Auth-E2E rot werden THEN wird das als Blocker in der Task-Datei dokumentiert statt mit rotem
      Gate zu mergen.
- [ ] GIVEN `16.4.6` zeigt eine Regression, die `16.4.5` nicht hat WHEN die Gates laufen THEN wird
      auf `16.4.5` (beide Pakete) zurückgegangen und das im PR begründet.
- [ ] GIVEN `pnpm audit` scheitert am bekannten Gzip-Decoding-Bug WHEN die Alert-Freiheit geprüft
      wird THEN wird der Registry-Fallback (`lessons/build-tooling.md`) genutzt statt die Prüfung
      auszulassen.
- [ ] GIVEN `next dev` legt im Worktree ein untracked `AGENTS.md` an bzw. hängt einen
      Regelblock an `CLAUDE.md` WHEN committet wird THEN wird beides vorher entfernt.

## Offene Fragen

- [ ] Keine – Zielversion ist die neueste 16.4.x (heute `16.4.6`) statt exakt `16.4.5` (wie bei
      #443). Wer eine andere Wahl will, meldet sich bitte vor `/implement`.
