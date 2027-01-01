# ADR 070: Lokale DB- und E2E-Läufe ohne Freigabe gegen eine eigene Testdatenbank je Worktree

## Status

Accepted

## Date

2027-01-01

## Kontext

Im automatischen Pipeline-Lauf ist nur `bash scripts/*` freigegeben. DB-Integrationstests und E2E brauchen direkte
`pnpm`-Aufrufe, deshalb hält `/test` dort an (#504, Spec:
[`spec-504`](../specs/spec-504-db-tests-e2e-pipeline-ohne-freigabe.md)). Ein Skript soll beides ausführen und die Datenbank
selbst vorbereiten.

Alle Worktrees teilen die Entwicklungsdatenbank `tch_dev`. Drizzle vergleicht beim Migrieren nur mit dem Zeitstempel der
jüngsten eingetragenen Migration (`drizzle-orm/pg-core/dialect.js`, `migrate`). Hat Branch A eine jüngere Migration
eingetragen, wird die ältere aus Branch B ohne Fehler ausgelassen, und B testet gegen das falsche Schema.

## Entscheidung

**1 – Eigene Testdatenbank je Worktree.** Das Skript legt im vorhandenen Container `tch-gastro-db` die Datenbank
`tch_test_<hash>` an (8 Hex-Zeichen aus dem Worktree-Pfad). Jeder Lauf verwirft sie, legt sie neu an und migriert sie.
`tch_dev` wird nie verändert. Gelöscht wird nur, was vollständig auf `^tch_test_[0-9a-f]{8}$` passt.
Ist die Datenbank nicht erreichbar, startet das Skript den Container (`docker start`). Fehlt er, legt es ihn mit der
`docker-compose.yml` des Haupt-Checkouts an: Compose leitet Projekt und Volume aus deren Ordner ab, es entsteht also kein
zweites Volume neben dem von `pnpm db:up`.

**2 – Ein Einstieg, zwei Modi:** `bash scripts/project/lokale-tests.sh db [--coverage] [testdatei …]` und
`bash scripts/project/lokale-tests.sh e2e <spec> …`. Das Bash-Skript lädt `.env.local` über `dotenv` und ruft nur
`scripts/project/lokale-tests.ts` auf. Dort liegt die Logik, damit Vitest sie prüfen kann. Erlaubt sind nur
`--coverage` und vorhandene Dateien (`*.test.ts(x)` bzw. `e2e/*.spec.ts`); Unterprozesse starten ohne Shell.

**3 – Schutz vor INT/PRD.** Vor jeder Aktion prüft das Skript die wirksame `DATABASE_URL` mit `assertSafeTestDatabase`
(`db/test-database-guard.ts`); fehlt sie, bricht es ab. Daraus leitet es die URL der Testdatenbank ab und gibt allen
Unterprozessen nur diese weiter. Vorhandene Umgebungswerte haben Vorrang vor `.env.local`, auch im Dev-Server.

**4 – Eigene Zugangsdaten je E2E-Lauf.** `AUTH_SECRET`, `SEED_ADMIN_EMAIL` und `SEED_ADMIN_PASSWORD` erzeugt das Skript
zufällig wie der CI-Job (ADR-065 §2). Aus `.env.local` braucht es nur `DATABASE_URL`.

**5 – Eigene `playwright.lokal.config.ts`**, die `playwright.config.ts` erweitert: `reuseExistingServer: false` (ein
belegter Port 3000 führt zum Abbruch) und der Skip-Wächter aus ADR-065 §4. `E2E_DATEN=1` ist gesetzt; der bestehende
Ziel-Schutz `verlangeLokalesZiel` greift damit.

## Alternativen

### A: Datenbank

**A1 – eigene Testdatenbank je Worktree (gewählt).** Vorteile: Schema entspricht immer dem Branch, parallele Tasks stören
sich nicht, Entwicklungsdaten bleiben unberührt, gleiche Ausgangslage wie in CI. Nachteile: Anlegen und Migrieren bei jedem
Lauf; Testdatenbanken entfernter Worktrees bleiben liegen.

**A2 – gemeinsame `tch_dev` mit Prüfung auf ausgelassene Migrationen.** Vorteil: keine zweite Datenbank. Nachteile: Bei
parallelen Tasks hält die Pipeline wieder an; Testdaten sammeln sich in der Entwicklungsdatenbank.

**A3 – Wegwerf-Container je Lauf.** Vorteil: volle Trennung. Nachteile: eigener Port und Aufräumen nach Abbrüchen, ohne
Gewinn gegenüber A1.

### B: Freigabe

**B1 – Skript unter `scripts/` (gewählt).** Keine neue Berechtigung, Schutz und Argumentprüfung an einer Stelle.

**B2 – `pnpm`-Kommandos in `.claude/settings.json` freigeben.** Kein neuer Code. Nachteil: `pnpm dotenv -e … -- <kommando>`
erlaubt beliebige Kommandos mit beliebiger Umgebungsdatei, auch gegen INT und PRD.

## Begründung

A1 beseitigt die Ursache, statt sie zu melden. B1 hält die Freigabe eng, wo B2 sie praktisch aufheben würde. Die
vorhandenen Schutzfunktionen werden wiederverwendet, damit es keine zweite Definition von „lokal" gibt.

## Konsequenzen

- `/test` und `/implement` können DB-Tests und einzelne E2E-Specs im automatischen Lauf ausführen, sofern Docker läuft.
- E2E läuft lokal gegen den Dev-Server; den Produktions-Build prüft weiter der PR-Job.
- Zwei gleichzeitige Läufe im selben Worktree stören sich. E2E ist wegen Port 3000 auf einen Lauf je Rechner begrenzt.
- Liegengebliebene Testdatenbanken sind klein und werden bei Bedarf von Hand gelöscht.
- Rückbau: Skript, Konfiguration und Doku-Absatz entfernen; an App und CI ändert sich nichts.
