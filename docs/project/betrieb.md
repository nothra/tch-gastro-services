# Betrieb (TCH Gastro Services)

> **Besitzer: Projekt** (nicht in `factory.lock`, `docs/project/**`). Hier steht, was an der
> Betriebsumgebung **TCH-spezifisch** ist: Werkzeuge, lokale Umgebung, Deploy-Gate-Secrets, Vercel,
> Neon. Die generischen Abläufe der Pipeline stehen in [`docs/factory/OPERATING.md`](../factory/OPERATING.md).
>
> Kurzfassung für den Dauerkontext: `PROJECT-CONTEXT.md` → „Lokale Umgebung & Oberflächentests".

---

## Lokale Werkzeuge (TCH-Zeilen)

Zusätzlich zu den generischen Werkzeugen (`gh`, `yq`, `claude`) aus `OPERATING.md` → „Lokale Werkzeuge":

| Werkzeug | Zweck | Prüfen |
|----------|-------|--------|
| Node ≥ 24 + `pnpm` | Build/Test/DB-Scripts | `node -v`, `pnpm -v` |
| Docker (Compose v2) | lokale DEV-Postgres | `docker compose version` |

Projekt aufsetzen: siehe [README → DEV](../../README.md#dev--lokale-entwicklung)
(`pnpm install` · `install-hooks.sh` · `.env.local` · `pnpm db:up` · `db:migrate` · `db:seed` · `pnpm dev`).

## Lokale Tests ohne Freigabe (`lokale-tests.sh`)

`scripts/project/lokale-tests.sh` (#504, [ADR-070](../adr/070-lokale-tests-gegen-eigene-testdatenbank.md)) führt DB-Tests und
benannte E2E-Specs aus, auch im automatischen Pipeline-Lauf:

```bash
bash scripts/project/lokale-tests.sh db                    # ganze Vitest-Suite samt DB-Integrationstests
bash scripts/project/lokale-tests.sh db --coverage db/catalog.test.ts
bash scripts/project/lokale-tests.sh e2e e2e/auth.spec.ts  # eine oder mehrere Specs, auch datenanlegende
```

- **Was es vorbereitet:** Es startet bei Bedarf den Container `tch-gastro-db`, legt die Testdatenbank des Worktrees
  (`tch_test_<hash>`) neu an, migriert sie und seedet sie für E2E. Die Entwicklungsdatenbank `tch_dev` bleibt unverändert.
  Fehlt der Container, nutzt es die `docker-compose.yml` des Haupt-Checkouts, also dasselbe Volume wie `pnpm db:up` dort.
- **Voraussetzung:** Docker läuft und `.env.local` enthält eine lokale `DATABASE_URL`. Für E2E muss Port 3000 frei und
  Chromium installiert sein (`pnpm exec playwright install chromium`).
- **Abbruch statt Überspringen:** Bei nicht lokaler Datenbank oder Ziel-URL, belegtem Port, unbekanntem Argument oder einem
  gescheiterten Schritt endet es mit Exit-Code 1 und nennt den Grund. Ein übersprungener E2E-Test macht den Lauf rot.
- **Gleichzeitige Läufe:** nur einer je Worktree, E2E wegen Port 3000 nur einer je Rechner.
- **Aufräumen:** Testdatenbanken entfernter Worktrees bleiben liegen. Auflisten:
  `docker exec tch-gastro-db psql -U tch -d tch_dev -lqt`, löschen: `docker exec tch-gastro-db dropdb -U tch <name>`.

## DB-Integrationstests

Die Tests `db/{catalog,veranstaltung,verzehr,auslage,teilnehmer}.test.ts` schreiben und löschen auf der Datenbank,
auf die `DATABASE_URL` zeigt.

- **Lokal ausführen:** `bash scripts/project/lokale-tests.sh db` (siehe oben). `pnpm test` lädt `.env.local` nicht; ohne
  `DATABASE_URL` werden diese Tests übersprungen.
- **Schutz vor INT/PRD (#358):** Vitest bricht vor dem ersten Test ab, wenn der Host in `DATABASE_URL` nicht
  `localhost` oder `127.0.0.1` ist, nicht lesbar ist, nicht mit
  `postgres://` bzw. `postgresql://` beginnt, Leerzeichen enthält oder per Query-Parameter `host` überschrieben wird
  (`db/test-database-guard.ts`, eingebunden über `vitest.global-setup.ts`). Das gilt für die ganze Vitest-Suite, nicht
  für Playwright.
- **In CI (#357):** Der Job `test` (`.github/workflows/ci.yml`) startet einen Postgres-Service mit dem Image aus
  `docker-compose.yml`, migriert ihn und führt die Tests dagegen aus. Fehlt dort `DATABASE_URL`, bricht der Lauf ab,
  statt sie zu überspringen.

## E2E am PR

Der Job `e2e` (`.github/workflows/ci.yml`, #483, [ADR-065](../adr/065-e2e-am-pr-gegen-wegwerf-postgres.md)) baut die App,
migriert und seedet eine frische Postgres-Datenbank im Job und führt alle Specs unter `e2e/` dagegen aus. Einzige Ausnahme
ist die Capture-Spec `anleitung-veranstalter.spec.ts`. Er braucht kein Secret und erreicht weder INT noch PRD.

- **Was er nicht prüft:** Vercel-Build, Neon-Treiber und produktionsnahe Daten. Das bleibt beim Deploy-Gate.
- **Übersprungener Test = roter Check:** Der Skip-Wächter (`e2e/ci/skip-waechter.ts`) nennt jeden übersprungenen
  oder nicht gestarteten Test. Steht darüber ein Fehlschlag, ist der die Ursache.
- **Keine Wiederholung:** Ein Test, der erst im zweiten Anlauf grün würde, macht den Check rot.
- **Fehlschlag untersuchen:** Report und Trace liegen als Artefakt `playwright-report` am Lauf (7 Tage).

**Neue Spec, die Daten anlegt:** `nurMitDatenSchalter()` aus `e2e/helpers/daten.ts` aufrufen, auf Dateiebene oder zu Beginn
von `test.describe`. Sie läuft dann am PR mit, im Deploy-Gate und beim einfachen `pnpm test:e2e` nicht. Mehr ist nicht nötig.

**Neue Spec, die nur liest:** in `scripts/project/tests/e2e-daten-schalter.test.ts` unter `OHNE_DATENSCHALTER` eintragen. Sie
läuft auch im Deploy-Gate gegen INT. Fehlt einer neuen Spec beides, Schalter und Eintrag, ist der Check `test` rot.

**Datenanlegende Specs lokal starten:** `bash scripts/project/lokale-tests.sh e2e e2e/<name>.spec.ts` (siehe oben). Der direkte
Aufruf `E2E_DATEN=1 pnpm test:e2e e2e/<name>.spec.ts` schreibt dagegen in die Datenbank aus `.env.local`. Zeigt die Ziel-URL
nicht auf `localhost` oder `127.0.0.1`, bricht er ab. `DATABASE_URL` prüft er nicht: Ein lokaler Server mit INT-Datenbank
wird nicht erkannt, also vorher in `.env.local` nachsehen.

**PR-Lauf lokal nachstellen:** eine leere Postgres-Datenbank starten, die Umgebungsvariablen des Jobs setzen und dessen
Schritte ab „App bauen" ausführen. Port 3000 muss frei sein.

## Lokale Umgebung & Oberflächentests

Die TCH-Details zu Schritt 4 von `/implement` (ausgelagert aus `.claude/commands/implement.md`
und `coding-agent.md`, #432):

**Oberflächentests bei UI-berührenden Tasks (zusätzlich, nicht als Ersatz):**
Sobald eine Task die Oberfläche berührt, wird das Verhalten gegen einen **lokal
gestarteten Dev-Server** verifiziert – Unit-grün ≠ UI-/Proxy-grün (vgl. #63, wo ein
Handler-Direktaufruf die `proxy.ts`-Ebene umging):
1. Voraussetzung: lokale DB hochfahren (`pnpm db:up`) + `.env.local`.
2. Automatisiert: je Akzeptanzkriterium eine Playwright-Spec unter `e2e/*.spec.ts`;
   `pnpm test:e2e` startet den Dev-Server via `webServer`-Config selbst
   (`reuseExistingServer` außerhalb CI).
3. Interaktiv: `pnpm dev` (bzw. Preview-Config `dev`) starten und die betroffene
   Oberfläche im Browser durchklicken/screenshotten (deckt sich mit `/verify`).

Oberflächentests sind **nicht** in den pre-push-Gates verankert (Gates = Lint + `pnpm test`);
sie laufen zusätzlich und werden in der Task-Datei als erledigt vermerkt. Am PR führt sie der Job `e2e` aus (siehe oben).

**Automatische Betriebsart (`FACTORY_RUN_MODE=AUTOMATIC`, nicht-interaktiv):** Die interaktive Browser-Verifikation
entfällt. DB-Tests und die betroffenen E2E-Specs laufen über `scripts/project/lokale-tests.sh` (siehe oben), das Datenbank
und Dev-Server selbst startet. Bricht es ab, weil eine Voraussetzung fehlt (z. B. Docker läuft nicht),
die offene Verifikation als Blocker/Nachtest in der Task-Datei
protokollieren (Nachweis später über `/post-merge-verify`) – nicht still überspringen.

---

## GitHub-Repository-Secrets (für das Deploy-Gate)

Das Deploy-Gate (`.github/workflows/deploy-gate.yml`) migriert und promotet **fail-closed** –
fehlt ein Pflicht-Secret, bricht es ab (nie stilles Überspringen). Setzen unter
**Repo → Settings → Secrets and variables → Actions → Secrets**:

| Secret | Wofür | Pflicht? |
|--------|-------|----------|
| `VERCEL_AUTOMATION_BYPASS_SECRET` | E2E dürfen an Vercels Deployment-Protection vorbei (INT) | **Pflicht** |
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` | INT-Admin-Login der E2E-Tests | **Pflicht** |
| `PRD_DATABASE_URL` | Prod-Neon-Connection-String (Auto-Migration, ADR-017) | **Pflicht** |
| `PRD_ADMIN_EMAIL` / `PRD_ADMIN_PASSWORD` | Prod-Login idempotent seeden | **Pflicht** |
| `NEON_API_KEY`, `NEON_PROJECT_ID`, `NEON_INT_BRANCH_ID`, `NEON_PRD_BRANCH_ID`, `INT_DATABASE_URL` | INT-Refresh von PRD (Reset → anonymisieren → migrieren) | **Pflicht** — Absicherungs-Vorstufe der PRD-Migration (seit ADR-017) |

> Warum die Neon-Secrets **Pflicht** sind: Der INT-Refresh migriert dieselbe Migration zuerst
> gegen prod-nahe, anonymisierte Daten und fährt E2E dagegen. Solange das Gate PRD **automatisch**
> migriert, darf diese Vorstufe nicht fehlen – sonst liefe die Prod-Migration ohne den bewiesenen
> INT-Lauf (die Lücke, die ADR-017 schließt). Details: [README → Deploy-Gate](../../README.md#deploy-gate-e2e-vor-production).

## Vercel Production-Branch (Scharfschalten – Reihenfolge zwingend)

Production ist vom `main`-Push **entkoppelt** und hängt am `production`-Branch, den nur das Gate
bewegt. Aktivierungsreihenfolge (aus README/ADR-017):

1. **Alle Pflicht-Secrets** aus „GitHub-Repository-Secrets" setzen.
2. Das Gate **einmal grün** laufen lassen (ein `main`-Push) → es legt/aktualisiert den `production`-Branch.
3. **Erst danach** in **Vercel → Project → Settings → Git → Production Branch = `production`** setzen.

Ab jetzt: `main`-Push → nur INT-Preview; **Prod deployt ausschließlich** über den vom Gate
promoteten `production`-Branch (nur bei grünem INT-E2E **und** grüner PRD-Migration).

Vercel-Env je Scope: `NEXT_PUBLIC_STAGE`, `DATABASE_URL`, `AUTH_SECRET` für *Preview/int* und
*Production* getrennt setzen (siehe [README → Stages](../../README.md#umgebungen-stages)).

---

## Was nach dem Merge automatisch passiert (Deploy-Details)

Kein Handgriff mehr – der Merge auf `main` löst die Kette nach Production aus:

```
Merge auf main
   └─▶ Deploy-Gate (.github/workflows/deploy-gate.yml)
        INT auf Commit → INT-DB von PRD auffrischen (Reset→anonymisieren→migrieren→seed)
        → auf INT-Build warten → Playwright-E2E gegen INT
        → (nur grün) PRD-DB migrieren + seeden  → Promote main→production
        → Vercel deployt Production → /api/health-Check (DB-Read)
```

E2E **oder** Prod-Migration rot → **kein** Promote → Production bleibt auf dem letzten Stand.

**Roten E2E-Lauf im Gate untersuchen:** Das Gate zeichnet weder Trace noch Report auf und lädt kein Artefakt
hoch (#487), weil Artefakte dieses öffentlichen Repos nicht vertraulich sind. Erst das Job-Log lesen. Reicht
das nicht, den Lauf mit `pnpm test:e2e:int --trace=retain-on-failure` lokal nachstellen; Report und Trace
entstehen dann auf dem eigenen Rechner. Die dafür nötige `.env.int` beschreibt das [README](../../README.md).
Lokale Traces und Reports enthalten Zugangsdaten und gehören nicht in Issues oder Pull Requests.

---

## Destruktive Produktions-Migrationen

Automatisch im Gate laufen nur **additive/geprüfte** Migrationen (auf INT gegen prod-nahe,
anonymisierte Daten bewiesen, dann PRD, ADR-017). **Nicht** dem Automatismus überlassen:

- `DROP`/`TRUNCATE`/Spalten-Umbenennung/Typ-Wechsel mit **echtem Prod-Datenbestand**.
- Alles, was Daten verliert oder nicht idempotent rückspielbar ist.

→ Solche Migrationen als **eigene ADR** entscheiden, Datensicherung/Rücklaufplan festhalten und
**manuell** kontrolliert fahren (`.env.prd` ist ausdrücklich für solche Sonderfälle gedacht,
README). Der drop-and-recreate-Trick aus den Migrations-Learnings gilt nur, **solange kein
Prod-Datenbestand betroffen ist** (PROJECT-CONTEXT).
