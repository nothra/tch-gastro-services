# Spec: GitHub Actions in TCH-eigenen Workflows auf Node-24-Versionen heben

> Tech-Debt · Issue #454 · Label `build-pipeline`

## Kontext

GitHub schaltet Node 20 als Laufzeit für JavaScript-Actions auf den Runnern ab
(<https://github.blog/changelog/2025-09-19-deprecation-of-node-20-on-github-actions-runners/>).
Actions, deren `action.yml` noch `runs.using: node20` deklariert, werden derzeit zwangsweise
unter Node 24 ausgeführt und erzeugen die Warnung „Node.js 20 is deprecated …". Wenn GitHub
Node 20 ganz entfernt, ist der Ausgang dieser Steps nicht mehr gesichert. Das betrifft die
CI (`ci.yml`), das Deploy-Gate (`deploy-gate.yml`) und die Freeze-Freigabe
(`deploy-freeze-release.yml`).

#233 hob die Node-Version **der Anwendung** in den CI-Jobs an (`node-version: 24`), nicht die
Laufzeit der Actions selbst. Darum geht es hier.

### Bestand und Ziel-Major (Stand 2026-12-13, je Action am `action.yml` des Tags belegt)

| Action | Ist | `runs.using` Ist | Ziel | `runs.using` Ziel | Vorkommen |
|---|---|---|---|---|---|
| `actions/checkout` | `@v4` | `node20` | `@v7` | `node24` | `ci.yml` (2x), `deploy-gate.yml` (1x), `deploy-freeze-release.yml` (1x) |
| `actions/setup-node` | `@v4` | `node20` | `@v7` | `node24` | `ci.yml` (2x), `deploy-gate.yml` (1x) |
| `actions/upload-artifact` | `@v4` | `node20` | `@v7` | `node24` | `deploy-gate.yml` (1x) |
| `pnpm/action-setup` | `@v4` | `node20` | `@v6` | `node24` | `ci.yml` (2x), `deploy-gate.yml` (1x) |

Ziel ist jeweils der **aktuelle** Major mit `node24`, nicht der kleinste. `actions/checkout@v7` und
`actions/upload-artifact@v7` nutzt die Factory bereits in ihren eigenen Workflows, damit bleiben
TCH und Factory auf demselben Stand.

`pnpm/action-setup` nennt das Issue nicht. Es läuft aber ebenfalls auf `node20` und würde die
Warnung in `ci.yml`/`deploy-gate.yml` am Leben halten. **Entscheidung (Ralf, 2026-12-13):** gehört
in den Scope dieser Task.

## Scope

**Inbegriffen:**
- `actions/checkout`, `actions/setup-node`, `actions/upload-artifact` und `pnpm/action-setup` in
  `.github/workflows/ci.yml`, `deploy-gate.yml` und `deploy-freeze-release.yml` auf den Ziel-Major
  aus der Tabelle heben (Referenz als Major-Tag `@vN`, wie bisher).
- Breaking Changes der übersprungenen Majors (v4→v7 bzw. v4→v6) je Action in den Release-Notes
  prüfen und, wo sie die heutigen `with:`-Parameter oder das Verhalten betreffen, im Workflow
  nachziehen (z. B. Cache-Verhalten von `setup-node`, Versionsermittlung von `pnpm/action-setup`
  über `packageManager: pnpm@11.10.0` in `package.json`, `fetch-depth`/Credentials-Verhalten
  von `checkout`, Artefakt-Namen/-Retention von `upload-artifact`).
- Tests/Guards im Projekt-Besitz, die Versionen dieser Actions als Text erwarten, anpassen
  (Stand der Analyse: keine gefunden; bei der Umsetzung erneut prüfen).

**Nicht inbegriffen:**
- **Factory-eigene Workflows** (`factory-update.yml`, `factory-ci.yml`, `factory-poll.yml`,
  `factory-task-checkboxes.yml`; alle in `factory.lock`). Sie kommen per Factory-Update aus
  `nothra/dev-factory` (dort: nothra/dev-factory#43). Ihre Warnung verschwindet erst mit dem
  nächsten Factory-Release.
- Factory-Tests (`scripts/checks/tests/run-tests.sh`, `factory-lock-41-tests.sh`), die
  `@v4`/`@v7` als Mutations-/Fixture-Text enthalten. Sie gehören der Factory und prüfen deren
  Workflows, nicht die TCH-eigenen.
- Pinning auf Commit-SHA statt Major-Tag (eigene Härtungsentscheidung, nicht Teil dieses Issues).
- Änderungen an `node-version: 24` der Anwendung oder an Job-Logik ohne Bezug zur Action-Hebung.

## Akzeptanzkriterien

- [ ] **AK1** GIVEN die vier Actions aus der Tabelle WHEN der Ziel-Major gewählt wird THEN ist für jede Action belegt (Tag + `runs.using` aus dessen `action.yml`, im PR-Body oder der Task-Datei), dass der Ziel-Major `node24` deklariert.
- [ ] **AK2** GIVEN `ci.yml`, `deploy-gate.yml` und `deploy-freeze-release.yml` WHEN nach `actions/checkout@`, `actions/setup-node@`, `actions/upload-artifact@` und `pnpm/action-setup@` gesucht wird THEN referenziert jede Fundstelle den Ziel-Major aus der Tabelle, und es gibt keine `@v4`-Referenz dieser Actions mehr.
- [ ] **AK3** GIVEN die Release-Notes der übersprungenen Majors je Action WHEN sie gegen die heutigen `with:`-Parameter und das genutzte Verhalten abgeglichen sind THEN ist jede relevante Breaking Change im Workflow nachgezogen oder als „nicht betroffen" mit Begründung in der Task-Datei vermerkt.
- [ ] **AK4** GIVEN Tests/Guards im Projekt-Besitz WHEN sie die Versionen dieser Actions als Text erwarten THEN sind sie angepasst, und `scripts/checks/pre-push.sh` ist grün.
- [ ] **AK5** GIVEN der PR WHEN `ci.yml` auf dem PR läuft THEN sind alle Jobs grün, und das Log/die Annotations enthalten keine Node-20-Deprecation-Warnung.
- [ ] **AK6** GIVEN `deploy-gate.yml` (läuft nur auf `push: main`, also nicht am PR) WHEN seine Action-Referenzen mit denen von `ci.yml` verglichen werden THEN nutzt es für `actions/checkout`, `pnpm/action-setup` und `actions/setup-node` dieselben Ziel-Majors, deren warnungsfreier Lauf über AK5 belegt ist, und `actions/upload-artifact` (nur bei Fehler) ist über AK1 statisch belegt.
- [ ] **AK7** GIVEN `deploy-freeze-release.yml` (nur `workflow_dispatch`, hebt einen Deploy-Freeze auf) WHEN die Task abgeschlossen wird THEN ist die Node-24-Fähigkeit statisch über AK1/AK2 belegt; der Workflow wird **nicht** eigens zum Nachweis ausgelöst.

Alle AKs sind vor dem Merge abhakbar (Guardrail: keine offene Checkbox beim Merge, nothra/tch-gastro-services#63).

## Nachtest nach dem Merge (ohne Checkbox)

`/post-merge-verify`: Der erste `deploy-gate.yml`-Lauf auf `main` nach dem Merge ist grün und enthält
keine Node-20-Deprecation-Warnung in Log/Annotations. Weicht er ab → Folge-Issue bzw. Fix-PR, nicht
diese Task wieder öffnen.

## Fehlerszenarien

- [ ] Ein neuer Major ändert Default-Verhalten so, dass die CI zwar grün ist, aber anders arbeitet (z. B. Cache greift nicht mehr, Checkout ohne volle Historie, wo `fetch-depth` gebraucht wird) → in AK3 abgedeckt; im PR-Lauf Cache-Treffer und Promote-relevante Git-Schritte im Log prüfen.
- [ ] `pnpm/action-setup@v6` ermittelt die pnpm-Version anders als v4 und kollidiert mit `packageManager` → CI bricht bei „Abhängigkeiten installieren"; Fix im Workflow, nicht durch Pinnen auf v4.
- [ ] Deploy-Gate bricht nach dem Merge wegen eines Action-Verhaltenswechsels → Deploy blockiert (fail-closed); Fix per Folge-PR, Freeze-Mechanik bleibt unberührt.

## Offene Fragen

- [x] Gehört `pnpm/action-setup` in den Scope? → **Ja** (Ralf, 2026-12-13).
- [x] Ziel-Major: kleinster mit `node24` oder aktueller? → **aktueller** (v7/v7/v7/v6), gleicher Stand wie die Factory.

## ADR-Bedarf

Kein ADR-Trigger: reine Versionsanhebung bestehender Abhängigkeiten ohne Architektur- oder
Werkzeugwechsel. `/architecture` entfällt.
