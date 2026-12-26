# ADR 065: E2E am PR gegen eine Wegwerf-Postgres im CI-Job

## Status

Accepted

## Date

2026-12-26

## Kontext

E2E läuft heute nur nach dem Merge gegen INT (`deploy-gate.yml`). Ein Fehler steht damit schon auf `main` und friert die
Produktion ein (ADR-064). Die datenanlegenden Specs laufen in keinem Gate, weil sie an zwölf einzelnen Schaltern hängen und
Playwright übersprungene Tests als Erfolg wertet (Exit 0). Spec:
[`spec-483`](../specs/spec-483-e2e-am-pr-gegen-eigene-postgres-db.md).

Ein Probelauf mit allen Specs gegen Produktions-Build und frisches Postgres war viermal grün (1, 2, 4 und 4 Worker).

## Entscheidung

**1 – Eigener Job `e2e` in `.github/workflows/ci.yml`** mit Postgres-Service nach dem Muster des Jobs `test` (#357). Die
Schritte Build, Migration, Seed und E2E sind getrennt und haben weder `if` noch `continue-on-error`; einzige Ausnahme ist
der Report-Upload bei Fehlschlag. Der Job hat keinen Pfadfilter und ein `timeout-minutes`. Er heißt `e2e`; dieser Name wird
Required Check in `protect-main`.

**2 – Keine Secrets.** Datenbank mit `trust`, `AUTH_SECRET` und Admin-Login erzeugt der Job je Lauf zufällig.

**3 – Eigene Playwright-Konfiguration `playwright.ci.config.ts`**, die `playwright.config.ts` erweitert und nur
überschreibt, was am PR anders ist:

| Einstellung | Wert | Grund |
|---|---|---|
| `webServer` | `next start`, kein Wiederverwenden | testet den Produktions-Build (AK1), Start mit Zeitgrenze (FS2) |
| `testIgnore` | Capture-Spec | einzige erlaubte Ausnahme (AK6) |
| `workers` | 2 | fest, damit AK8 lokal nachstellbar ist |
| `retries` | 0 | siehe 5 |
| `trace` | `retain-on-failure` | `on-first-retry` liefe ohne Wiederholung nie |
| `reporter` | bestehende plus Skip-Wächter | siehe 4 |

Deploy-Gate und lokales `pnpm test:e2e` nutzen weiter `playwright.config.ts` und bleiben unverändert.

**4 – Skip-Wächter als Playwright-Reporter.** Er sammelt Tests mit Status `skipped`, nennt sie und setzt das Gesamtergebnis
auf `failed`. Eine Ausnahmeliste gibt es nicht; die Capture-Spec ist über `testIgnore` gar nicht Teil des Laufs.
(Prototyp 2026-12-26: 5 übersprungene Tests ergeben mit Wächter Exit 1, ohne ihn Exit 0.)

**5 – Keine Wiederholung am PR.** Ein roter Test macht den Check rot, auch wenn er im zweiten Anlauf grün wäre.

**6 – Ein Schalter `E2E_DATEN=1` statt zwölf.** Ein gemeinsamer Helfer unter `e2e/helpers/` überspringt datenanlegende Specs
ohne den Schalter. Ist der Schalter gesetzt und das Ziel nicht lokal, bricht der Lauf ab. Die Variable `CI` ist kein
Auslöser, weil sie auch im Deploy-Gate gesetzt ist. `CAPTURE_ANLEITUNG` bleibt eigenständig.

## Alternativen

### A: Zielumgebung

**A1 – Wegwerf-Postgres im CI-Job (gewählt).** Vorteile: keine Secrets, kein Aufräumen, parallele PRs stören sich nicht,
lokal nachstellbar. Nachteile: prüft weder Vercel-Build noch Neon-Treiber noch produktionsnahe Daten.

**A2 – Vercel-Preview mit ephemerem Neon-Branch (#166).** Vorteile: näher an der Produktion. Nachteile: Neon- und
Vercel-Token am PR, Aufräum-Logik, offenes Branch-Limit im Free-Tarif, Wartezeit auf das Deployment.

### B: Ort des Laufs

**B1 – eigener Job (gewählt).** Vorteile: läuft parallel zu `test`, eigener Check-Name, Fehlschlag sofort zuzuordnen.
Nachteil: Installation und Postgres-Block sind doppelt.

**B2 – weitere Schritte im Job `test`.** Vorteil: keine Ruleset-Änderung. Nachteile: verlängert `test` seriell und vermischt
Vitest- und E2E-Daten in einer Datenbank.

### C: Übersprungene Tests erkennen

**C1 – Reporter (gewählt).** Vorteile: greift bei jeder Skip-Ursache, auch bei fehlenden Login-Daten und `test.fixme`; keine
Zahl zu pflegen. Nachteil: eigener Code (klein).

**C2 – JSON-Report im Workflow auswerten.** Gleiche Wirkung, aber Logik in YAML/Shell und lokal nicht im selben Lauf.

**C3 – Tags mit `--grep-invert`.** Weggefilterte Tests erscheinen in keinem Ergebnis, eine Lücke bliebe unsichtbar.

### D: Wackelige Tests

**D1 – keine Wiederholung (gewählt).** Wackelige Tests fallen am PR auf, nicht erst im Deploy-Gate. Nachteil: Ein Ausreißer
kostet einen manuellen Neustart des Jobs und hält einen Auto-Merge auf.

**D2 – eine Wiederholung wie bisher.** Weniger Störung, aber der Test bleibt unbemerkt wackelig. Ein flaky-grünes Gate hat
schon einmal einen Defekt nach Produktion gebracht (ADR-064).

### E: Freischaltung der datenanlegenden Specs

**E1 – ein Schalter (gewählt).** Neue Specs laufen ohne Workflow-Änderung mit.

**E2 – zwölf Schalter im Workflow setzen.** Kein Umbau der Specs, aber jede neue Spec braucht eine Workflow-Zeile.

## Begründung

A1 deckt den häufigen Fall (Fehler im App-Code) vor dem Merge ab, ohne neue Zugangsdaten. Die Lücke zu Vercel und Neon
schließt weiterhin die INT-Probe; beide Stufen ergänzen sich. Skip-Wächter und Verzicht auf Wiederholung folgen derselben
Regel: Ein Gate, das grün ist, ohne geprüft zu haben, ist schlechter als ein rotes.

Der Abbruch bei nicht lokalem Ziel (6) gehört dazu, weil ein einziger Schalter alle datenanlegenden Specs zugleich
freigibt: Gegen INT gestartet schriebe er dort in großem Umfang.

## Konsequenzen

- Jeder PR bekommt einen weiteren Job; `ci.yml` läuft auch auf `push` nach `main`, dort zusätzlich zur INT-Probe.
- E2E-Specs werden Teil des Merge-Gates. Wer Oberfläche ändert, zieht betroffene Specs im selben PR nach.
- Die Schalter `E2E_404`, `E2E_DETAILSEITE_369` usw. entfallen. Historische Specs und Task-Dateien, die sie nennen, bleiben
  unverändert.
- Der Required Check wird erst mit dem Merge eingetragen. Offene PRs ohne den Job sind danach bis zum Rebase blockiert.
- #166 wird als „nicht geplant" geschlossen.
- Rückbau ist einfach: Required Check entfernen, dann den Job.
