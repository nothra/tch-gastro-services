# Security Review: Task 441

> **Umfang (2026-12-06):** Diff `origin/main...HEAD`, 11 Dateien, +270/−24, **nur Markdown**: Spec 441, Nachtrag
> spec-428, Task-Datei, `review-441.md`, `docs/factory/PROJECT-CONTEXT.md` (Seite `project`, nicht in `factory.lock`),
> `docs/project/kleinfunde.md`, `docs/project/lessons/{INDEX,testing,code-style,build-tooling,factory-workflow}.md`.
> Kein App-Code, kein Skript, keine Workflow-Datei, keine Dependency, keine Datei aus `factory.lock`.

## Prüfkatalog

| Bereich | Ergebnis |
|---|---|
| Input-Validierung & Injection (SQL, Command, XSS, JSON) | nicht betroffen – kein ausführbarer Code im Diff |
| Authentifizierung & Autorisierung (BOLA/IDOR) | nicht betroffen – keine Route, keine Server Action, `docs/routes.md` unberührt |
| Hartkodierte Credentials / Secrets | keine – der Diff nennt `FACTORY_SYNC_TOKEN` nur als **Name** eines Environment-Secrets, nie einen Wert |
| Sensible Daten / personenbezogene Daten | keine E-Mail-Adressen, keine Account-IDs; Herkunftsangaben sind Repo-Namen und Issue-Nummern |
| Kryptographie / Zufallszahlen | nicht betroffen |
| Dependencies | keine neuen (kein `package.json`/Lockfile im Diff) |
| Error Handling | nicht betroffen |

## Kritische Findings (Blocker)
_Keine._

## Wichtige Findings
_Keine._

## Hinweise
- [ ] [Least Privilege] **AK441.2** erweitert `FACTORY_SYNC_TOKEN` um *issues:write* auf `nothra/dev-factory`. Beim
  menschlichen Schritt das Recht auf genau dieses Repo und genau *Issues* begrenzen (fine-grained Token, keine
  zusätzlichen Repo- oder Contents-Schreibrechte), das Ablaufdatum unverändert lassen und in `OPERATING.md`
  dokumentieren, und sicherstellen, dass das Environment `factory-update` weiterhin nur von den vorgesehenen Workflows
  genutzt wird. Gehört zur Ausführung von AK441.2 selbst, kein eigener Task.
- [ ] [Datenabfluss] **AK441.3** legt ein Issue im **öffentlichen** Repo `nothra/dev-factory` an. Der Probe-Fund
  darf nur generischen Text enthalten (Dateipfad + Satz), keine Secrets, keine E-Mail, keinen Inhalt aus `.env.local`.
  Der Seam prüft das zwar (F441.3, AK2.13a/b), soll hier aber nicht absichtlich ausgelöst werden. Die Anlage
  erfolgt erst nach Freigabe im Chat, wie in der Spec vorgesehen.
- [ ] [Wegwerf-Artefakt] Das in der Task-Datei genannte `scripts/probe-f8.tmp.sh` (AK441.4) steht nicht im Diff, der
  Arbeitsbaum ist sauber. Nach dem Probelauf löschen, nicht committen.

## Out-of-Scope
_Keine Funde._ Es wurden weder ein Issue noch ein Kleinfund angelegt.

## Ergebnis
PASSED
