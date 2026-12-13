# Security Review: Task 429

**Geprüfter Umfang:** `git diff origin/main...HEAD` (28 Dateien). Im Detail gelesen: `scripts/project/checks/pre-push.d/adr-prefix-check.sh`
(neu), `scripts/project/tests/factory-split-t3-tests.sh` (neu), `scripts/project/tests/run-project-tests.sh`,
`scripts/project/factory-extract.sh`, `scripts/project/tests/factory-extract-tests.sh`, `.github/workflows/deploy-gate.yml`,
`app/api/health/route.ts`, `factory.config.yml`, `tasks/telemetry-429-20261213T054126Z.csv`; Doku-Dateien per Muster-Suche
auf Secrets/Tokens/E-Mail/interne Hosts. Zum Kontext gelesen: Aufruf in `scripts/checks/pre-push.sh` und die
`FACTORY_DIR`-Auflösung in `scripts/checks/ownership-check.sh`.

**Prüfkatalog (Persona-Reihenfolge):**

| # | Bereich | Ergebnis |
|---|---------|----------|
| 1 | Input-Validierung & Injection | Bash geprüft: kein `eval` auf Fremddaten, alle Variablen quotiert, `grep … --` gegen Dateinamen mit führendem `-`, NUL-getrennte Übergabe an `xargs -0`, die ADR-Nummer im Glob ist per Regex auf Ziffern beschränkt. Kein Befund. Das `eval "$PREV_TRAPS_429"` im Test wertet nur die Ausgabe von `trap -p` der eigenen Shell aus (übliches Muster), keine Fremddaten. |
| 2 | AuthN/AuthZ | n/a: in `app/api/health/route.ts` ändert sich nur ein Kommentar, an Routen und Rollen ändert sich nichts. |
| 3 | Sensitive Data | Die Telemetrie-CSV enthält nur Zeitstempel, Task-ID, Schritt, Metrik, Modell, `query_source`, ein leeres `agent_name` und Zahlen. Keine E-Mail, keine Account-ID, keine Namen, keine Secrets. Die Doku-Diffs enthalten keine Tokens oder Secrets. Der Verweis auf den internen GitLab-Host fällt aus `README.md` weg, das ist ein Plus fürs öffentliche Repo. |
| 4 | Dependencies | n/a: keine Änderung an Paketen oder Lockfiles. |
| 5 | Error Handling / Fail-closed | Das Gate ist fail-closed, wenn die Projektwurzel nicht erreichbar ist, `ownership-check` scheitert oder eine leere Menge liefert und wenn `mktemp` scheitert (die Umleitung schlägt dann fehl, der Zweig gilt als gescheitert). Eine Restlücke steht unter „Hinweise“. |
| 6 | Konfiguration / Workflow | In `deploy-gate.yml` ändert sich nur eine Kommentarzeile: keine Änderung an `permissions`, keine neuen `${{ }}`-Ausdrücke in `run:`, keine Secrets. `factory.config.yml` tauscht nur einen Label-Wert, ohne Sicherheitsbezug. |

## Kritische Findings (Blocker)
Keine.

## Wichtige Findings
Keine.

## Hinweise
- [ ] [Error Handling / Fail-open, gering] `scripts/project/checks/pre-push.d/adr-prefix-check.sh:65-67,80`: Der Exit-Status von
  `unprefixed_hits` (`xargs … grep`) wird nicht ausgewertet. Normal und gewollt ist Exit 1 bzw. 123, wenn es keinen Treffer gibt.
  Kann aber `grep` oder `xargs` nicht laufen (Exit 126/127) oder bricht `xargs` ab (124/125), ist `HITS` leer und der Check meldet
  grün. Weil `grep` und `xargs` Basiswerkzeuge sind, ist das praktisch kaum zu erreichen, und das Gate ist ohnehin nur ein Doku-Drift-Guard
  ohne Sicherheitsgrenze. Optional: den Exit-Code von `xargs` festhalten und bei `>= 124` fail-closed abbrechen; 1 und 123 bleiben „kein Treffer“.
- [ ] [Robustheit Test-Temp, gering] `scripts/project/tests/factory-split-t3-tests.sh:35-41`: Nach `TMP_429="$(mktemp -d)"` prüft
  nichts, ob das Verzeichnis entstanden ist. Scheitert `mktemp`, ist `TMP_429` leer, und `mk_adr_fixture_429 ""` schreibt nach `/docs/…`,
  `/tasks/…` und `/factory.lock`. Ohne Root-Rechte scheitert das, das `rm -rf ""` im Trap ist harmlos. Optional:
  `[ -d "$TMP_429" ] || { echo "mktemp fehlgeschlagen"; exit 1; }`.
- [ ] [Konfiguration, Info] Das Gate übernimmt `FACTORY_DIR` (und über `ownership-check.sh` die Variablen `OWNERSHIP_FILE_LIST` und
  `FACTORY_LOCK_FILE`) aus der Umgebung. Wer diese Variablen setzt, kann das Gate grün machen. Das ist kein Risiko, denn wer die Umgebung
  steuert, steuert auch den Hook, und der pre-push-Hook ist laut FACTORY.md ohnehin nur umgehbares lokales Feedback. Nur zur Einordnung.

## Out of Scope
Keine. Kein Fund außerhalb des Diffs, der ein Issue oder einen Kleinfund rechtfertigt.

## Ergebnis
PASSED
