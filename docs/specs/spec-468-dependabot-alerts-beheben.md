# Spec: Offene Dependabot-Alerts beheben (Stand 2026-12-13)

## Kontext

Das GitHub-Repo meldet 7 offene Dependabot-Alerts (1 critical, 4 high, 2 medium). Ein Fix je Paket ist
veröffentlicht; im Lockfile stehen noch die verwundbaren Versionen. Betroffen sind Test-/Lint-Werkzeuge
(dev) und – über `exceljs` (Bericht-Export) – zwei Laufzeit-Pakete.

| Alert | Paket | Scope | Schwere | Aufgelöst heute | Behoben ab | Herkunft im Baum |
|---|---|---|---|---|---|---|
| #116 | cross-spawn (GHSA-ghv9-86vm-4v8m) | dev | critical | 7.0.6 | 7.1.0 | `dotenv-cli`, `eslint` |
| #118 | cross-spawn (GHSA-m6qr-m48x-3xhh) | dev | high | 7.0.6 | 7.1.0 | wie oben |
| #119 | cross-spawn (GHSA-w3gc-668g-rf8f) | dev | high | 7.0.6 | 7.1.1 | wie oben |
| #123 | minimatch (GHSA-cf2h-pxjq-68xw, Linie 11) | dev | high | 11.0.3 | 11.0.7 | `@typescript-eslint/typescript-estree` |
| #117 | minimatch (GHSA-c859-jr93-m5j4, ab 7.4.0 bis 11.0.7) | dev | medium | 5.1.9, 11.0.3 | 11.0.8 | `readdir-glob` (5.x, runtime via exceljs), estree (11.x) |
| #122 | unzipper (GHSA-2756-j7rr-9464) | **runtime** | high | 0.10.14 | 0.12.5 | `exceljs@4.4.0` |
| #120 | glob (GHSA-c6wh-w8c3-cv3g) | **runtime** | medium | 7.2.3 | 14.0.6 | `exceljs` → `archiver-utils`/`rimraf` |

Hinweis: Die Advisories nennen für minimatch 5.x (Alert #117) keinen Fix in der 5er-Linie; für glob und
unzipper liegen die Fixes mehrere Major-Versionen über den von `exceljs` deklarierten Ranges.

## Scope

**Inbegriffen:**
- Alle 7 offenen Alerts auflösen **oder** je Alert bewusst begründet akzeptieren (siehe Offene Fragen).
- Dokumentation jeder Maßnahme (Override-Begründung in `pnpm-workspace.yaml`, Floor-Guard-Fälle).

**Nicht inbegriffen:**
- `braces` (Issue #396, kein Fix veröffentlicht).
- Ersatz von `exceljs` durch eine andere Bibliothek – nur falls als Ergebnis der offenen Frage beschlossen
  (eigene Task) – entschieden: nicht in dieser Task.
- Funktionale Änderungen am Bericht-Export.

## Akzeptanzkriterien

- [ ] GIVEN das Lockfile nach der Änderung WHEN alle aufgelösten `cross-spawn`-Versionen geprüft werden THEN ist keine unter 7.1.1.
- [ ] GIVEN das Lockfile nach der Änderung WHEN alle aufgelösten `minimatch`-Versionen der Linie 11 geprüft werden THEN ist keine unter 11.0.8; und die 5.x-Kopie ist entweder auf eine behobene Version gehoben oder als akzeptiert begründet (Alert #117).
- [ ] GIVEN das Lockfile nach der Änderung WHEN `unzipper` geprüft wird THEN ist die aufgelöste Version mindestens 0.12.5 – oder Alert #122 ist begründet akzeptiert.
- [ ] GIVEN das Lockfile nach der Änderung WHEN `glob` geprüft wird THEN ist keine Kopie unter 14.0.6 – oder Alert #120 ist begründet akzeptiert.
- [ ] GIVEN jede neue Untergrenze WHEN `scripts/project/tests/dependency-floor-tests.sh` läuft THEN bewacht ein Floor-Guard-Fall sie (rot bei Rückfall).
- [ ] GIVEN ein neuer Override WHEN er in `pnpm-workspace.yaml` steht THEN trägt er Advisory, Floor, Herkunft im Baum und No-op-Messung als Kommentar und nutzt die Caret-Form innerhalb der Fix-Linie.
- [ ] GIVEN der Bericht-Export über `exceljs` WHEN die vorhandenen Tests und ein Export mit Beispieldaten laufen THEN bleibt das Ergebnis unverändert (Tests grün).
- [ ] GIVEN `pnpm lint`, `pnpm test`, `pnpm build` WHEN sie nach der Änderung laufen THEN sind alle grün.
- [ ] GIVEN der gemergte Stand auf `main` WHEN die Dependabot-Alerts abgefragt werden THEN sind alle 7 Alerts geschlossen (gefixt oder mit Begründung abgelehnt).

## Fehlerszenarien

- [ ] Ein Override hebt ein Paket über eine Major-Grenze, und der Parent bricht (z. B. `glob` 7→14 in `archiver-utils`) → Fix wird nicht ausgeliefert, Alert wird begründet akzeptiert oder die Parent-Abhängigkeit ersetzt.
- [ ] Die Pakete verwenden die geänderte API nicht mehr kompatibel (z. B. `unzipper` 0.10→0.12 in `exceljs`) → Export-Tests schlagen fehl; kein Merge ohne grüne Tests.
- [ ] Ein Override ist nach einer Neuauflösung ein No-op → gemessen, nicht vermutet (Methode in `pnpm-workspace.yaml`-Kommentarkopf).

## Offene Fragen

- [x] **Entschieden (Ralf, 2026-12-13):** Für `glob` (#120) und `unzipper` (#122) wird zuerst gemessen, ob ein kompatibler Override möglich ist (Export-Tests grün). Wenn nicht: Alert **begründet akzeptieren** (Erreichbarkeit + Begründung in `pnpm-workspace.yaml` und im Dismissal-Kommentar), **kein** `exceljs`-Ersatz in dieser Task.
- [ ] Ist ein ADR nötig, falls ein Alert bewusst akzeptiert wird? (Vorschlag: nein, Begründung in `pnpm-workspace.yaml` + Alert-Dismissal-Kommentar.)
