# Review: Task 429

> **Iteration 3** (2026-12-13) auf dem Stand `4513c4e`, letzte Runde vor dem Circuit Breaker. Seit Iteration 2
> (`0fae812`) hat sich nur die Task-Datei geändert (Rework-Notiz umformuliert); Code, Tests und Doku sind gleich
> geblieben. Die drei Runden (Logik, Code-Qualität, Architektur) prüfen daher die Behebung des kritischen Findings und
> wiederholen die Gates auf dem ganzen Diff. Iteration 1 und 2 stehen in der Git-Historie dieser Datei.
>
> Verifiziert: `adr-links-check.sh` grün (358 geprüft, kein toter Link), `adr-prefix-check.sh` grün,
> `routes-doc-check.sh` grün, `import-context-limit-check.sh` grün (694 / 750 Zeilen, 37 564 / 38 000 Bytes),
> `factory-integrity-check.sh` grün (139 übernommene Dateien unverändert), `run-project-tests.sh` 401 grün / 0 rot.

## Kritische Findings (müssen behoben werden)

_Keine._ Das kritische Finding aus Iteration 2 (toter ADR-Link in der Rework-Notiz der Task-Datei) ist **behoben**:
die Notiz nennt den Fixture-Pfad nicht mehr wörtlich, `adr-links-check.sh` ist grün, der Nachweis „358" in der
Task-Datei stimmt wieder (AK429.8).

## Wichtige Findings (sollten behoben werden)

_Keine._ Die Lücke zu Factory-ADR-063 D8 (`Factory-ADR-NNN` wird nicht gegen `docs/factory/adr/` geprüft) bleibt
Out of Scope und ist als #461 angelegt.

## Nitpicks (optional)

Unverändert aus Iteration 2, weiter optional:

- [ ] [scripts/project/checks/pre-push.d/adr-prefix-check.sh:24–25] Jedes Bindestrich-Präfix gilt als präfixiert
  (`Factroy-ADR-998` bleibt grün); mit #461 erledigen oder die Grenze im Kopfkommentar benennen.
- [ ] [adr-prefix-check.sh:73] `[[ "$hit" =~ $HIT_PARTS ]] || continue` verwirft einen Treffer unerwarteter Form
  still (fail-open gegenüber dem Kopfkommentar).
- [ ] [scripts/project/tests/factory-split-t3-tests.sh, Tests 1–3c] Mutationslücke: keine Fixture `xADR-998`; die
  Mutation `[^A-Za-z0-9-]` → `[^-]` überlebt.
- [ ] [factory-split-t3-tests.sh:124] `dead_md_links_429` setzt den Dateinamen nur vor den ersten Treffer.
- [ ] [factory-split-t3-tests.sh:11, :21] App-ADR-Nummer `14` doppelt – eine Konstante.
- [ ] [factory-split-t3-tests.sh:50–91] Sechsmal derselbe Ablauf; Helfer `check_with_file_429`.
- [ ] [factory-split-t3-tests.sh:143] `config-validation-check.sh > /dev/null 2>&1` verwirft den Grund bei Rot.
- [ ] Offen aus Iteration 1 (5–11): AK429.5-Test nur über fünf Dateien; AK429.4-Nadeln nicht auf den Abschnitt
  begrenzt; „u. ä." als Label-Anker; `─`-Rahmen in `factory.config.yml`; Kurzschreibweise `ADR-007/017`;
  `ownership-check --list project` ohne Konsumenten-Vertrag; **PR-Text-Hinweis zur pre-push-Grenze** (beim PR mitgeben).

**Außerhalb des Scopes (unter Schwelle, nur notiert):** `TMP_RT`/`TMP_DF` in `run-project-tests.sh:102`, `:174` ohne
`trap`. Prozess: #429 trägt nur `enhancement` + `factory-pipeline`; vor Schritt C (Label löschen) `build-pipeline`
erwägen (Entscheidung des Menschen).

## Positives

- Das kritische Finding wurde minimal und gezielt behoben, ohne neuen Scope; der Wächter ist der Check selbst.
- Alle Gates auf dem ganzen Diff grün, `factory.lock` unberührt, `@import`-Deckel eingehalten.
- Über drei Iterationen jede Behebung mit RED- bzw. Mutationsbeleg in der Task-Datei nachvollziehbar.

## Empfehlung

APPROVED
