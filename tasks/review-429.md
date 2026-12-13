# Review: Task 429

> **Iteration 2** (2026-12-13), drei Runden (Logik, Code-Qualität, Architektur) auf dem Stand `0fae812`.
> Iteration 1 (NEEDS_REWORK, 4 wichtige Findings) steht in der Git-Historie dieser Datei; alle 4 wichtigen Findings und
> die Nitpicks 1–4 sind **als behoben bestätigt**. Offene Nitpicks 5–11 aus Iteration 1 bleiben optional (siehe unten).
>
> Verifiziert: `adr-prefix-check.sh` grün, `routes-doc-check.sh` grün, `run-project-tests.sh` 401 grün / 0 rot,
> `import-context-limit-check.sh` grün (37 564 / 38 000 Bytes), `config-validation-check.sh` grün,
> `factory-integrity-check.sh` grün (139 übernommene Dateien unverändert), keine Diff-Datei in `factory.lock`.
> **Rot:** `adr-links-check.sh` (Exit 1, 1 toter Link von 359) – siehe kritisches Finding.

## Kritische Findings (müssen behoben werden)

- [ ] [tasks/task-429-factory-split-t3-issues-adrs-labels-umziehen.md:73] **Die Rework-Notiz erzeugt selbst einen toten
  ADR-Link.** Der Satz zum Zusatzfund nennt den Pfad der Fixture-ADR 014 (unter `docs/adr/`) wörtlich; `adr-links-check.sh`
  durchsucht auch `tasks/` und meldet für Z. 73 „toter ADR-Link" (Exit 1).
  **Begründung:** AK429.8 verlangt den Check grün; der Nachweis „`adr-links-check` grün (358)" in der Task-Datei stimmt
  nicht mehr (359 geprüft, 1 tot). Im CI-Job `factory-self-test` prüft `run-tests.sh` (Assertion „#426 AK-B3: im ganzen
  Repo zeigt kein ADR-Link ins Leere") den echten Baum → der PR würde rot. **Fix:** Pfad in der Notiz so umschreiben,
  dass das Muster `docs/(factory/)?adr/NNN-x.md` nicht greift (z. B. „Fixture-ADR 014 unter `docs/adr/`"), Check erneut
  laufen lassen, Nachweis-Zahl korrigieren.

## Wichtige Findings (sollten behoben werden)

_Keine im Scope._ Runde 3 fand eine Lücke gegenüber Factory-ADR-063 D8 („ein Verweis-Check prüft beides":
`Factory-ADR-NNN` wird nie gegen `docs/factory/adr/` geprüft, die Fixture `gut.md` schreibt `Factory-ADR-998` als
zulässig fest). Die Spec hat den Scope in E3/AK429.7 bewusst auf die unpräfixierte Richtung begrenzt → **Out of Scope,
als #461 angelegt** (`enhancement` + `build-pipeline`, Schwelle: reproduzierbarer Auslöser).

## Nitpicks (optional)

- [ ] [scripts/project/checks/pre-push.d/adr-prefix-check.sh:24–25] Jedes Bindestrich-Präfix gilt als präfixiert
  (`Factroy-ADR-998` bleibt grün); Test 3c schreibt das für `App-` fest. Heute kein Treffer. Mit #461 erledigen oder die
  Grenze im Kopfkommentar benennen.
- [ ] [adr-prefix-check.sh:73] `[[ "$hit" =~ $HIT_PARTS ]] || continue` verwirft einen Treffer unerwarteter Form
  stillschweigend – fail-open im Widerspruch zum Kopfkommentar („fail-closed"). Rohtreffer als Fund melden.
- [ ] [scripts/project/tests/factory-split-t3-tests.sh, Tests 1–3c] Mutationslücke: keine Fixture mit Buchstabe/Ziffer
  direkt vor `ADR-` (`xADR-998`); die Mutation `[^A-Za-z0-9-]` → `[^-]` überlebt die Suite.
- [ ] [factory-split-t3-tests.sh:124] Meldung von `dead_md_links_429` setzt den Dateinamen nur vor den ersten Treffer
  (`INDEX.md:12:x.md 13:y.md`) statt `Datei:Zeile:Ziel` je Treffer.
- [ ] [factory-split-t3-tests.sh:11, :21] App-ADR-Nummer `14` doppelt (Verweis und Fixture-Dateiname) – eine Konstante.
- [ ] [factory-split-t3-tests.sh:50–91] Sechsmal derselbe Ablauf (schreiben → `git add` → Check → assert → aufräumen);
  ein Helfer `check_with_file_429` verhindert vergessenes Aufräumen.
- [ ] [factory-split-t3-tests.sh:143] `config-validation-check.sh > /dev/null 2>&1` verwirft die Ausgabe; bei Rot fehlt
  der Grund (wie Test 5 festhalten und ausgeben).
- [ ] Offen aus Iteration 1 (5–11): AK429.5-Test nur über fünf Dateien; AK429.4-Nadeln nicht auf den Abschnitt
  begrenzt; „u. ä." als Label-Anker; `─`-Rahmen in `factory.config.yml`; Kurzschreibweise `ADR-007/017`;
  `ownership-check --list project` ohne Konsumenten-Vertrag; PR-Text-Hinweis zur pre-push-Grenze.

**Außerhalb des Scopes (unter Schwelle, nur notiert):** `TMP_RT`/`TMP_DF` in `run-project-tests.sh:102`, `:174` ohne
`trap` (seit Iteration 1 bekannt). Prozess: #429 trägt nur `enhancement` + `factory-pipeline`; nach Schritt C hätte es
kein Aspekt-Label mehr – `build-pipeline` vor dem Löschen erwägen (Entscheidung des Menschen).

## Positives

- Alle Iteration-1-Findings sauber umgesetzt, jeweils mit RED-Beleg bzw. Mutationsbeleg in der Task-Datei; `trap`
  inklusive Wiederherstellung vorheriger Traps korrekt.
- Ownership-Schnitt sauber: keine `factory.lock`-Datei berührt, geänderte Konfig-/Doku-Dateien sind Anpassungsstellen;
  der Check hängt am Erweiterungspunkt `pre-push.d/` im Muster von `routes-doc-check.sh`.
- `app/api/health/route.ts` ändert nur einen Kommentar → `docs/routes.md` korrekt unverändert; `ADR-017` bleibt zu
  Recht App-ADR, alle neuen `Factory-ADR-`-Verweise lösen auf.
- Sprechende Namen, kleine Funktionen, Konstanten im Kopf; `@import`-Deckel eingehalten.

## Empfehlung

NEEDS_REWORK
