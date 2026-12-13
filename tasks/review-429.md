# Review: Task 429

> Drei Runden (Logik, Code-Qualität, Architektur), 2026-12-13. Verifiziert: `adr-prefix-check.sh` auf dem Repo-Stand
> grün, `run-project-tests.sh` 389 grün / 0 rot, `import-context-limit-check.sh` grün (37 564 / 38 000 Bytes),
> `config-validation-check.sh` grün. Der Diff berührt keine Datei aus `factory.lock`.

## Kritische Findings (müssen behoben werden)

_Keine._

## Wichtige Findings (sollten behoben werden)

- [x] [CONTRIBUTING.md:84, :7–11 · README.md:234] **Doku-Drift zu AK429.6 im selben Abschnitt.** Der Einleitungssatz
  „Beiträge beziehen sich auf das **TCH-Produkt** oder auf den **Factory-Harness**" widerspricht dem neuen 🏭-Punkt
  direkt darunter („findet **nicht hier** statt"). Außerdem sprechen der Kopf von `CONTRIBUTING.md` („dm Development
  Factory", „Factory-Template") und die README-Überschrift „Entwicklung mit der dm-Factory (Werkzeug)" noch vom alten
  Template, während der Text darunter jetzt `nothra/dev-factory` nennt. Einleitungssatz auf „Beiträge beziehen sich auf
  das TCH-Produkt; Factory-Arbeit → `nothra/dev-factory`" umstellen, Überschrift und Kopf-Begriffe angleichen (der
  Anker in CONTRIBUTING verweist auf die README-Überschrift, beide zusammen ändern).
- [x] [scripts/project/tests/factory-split-t3-tests.sh:21–28 · adr-prefix-check.sh:9–10, :24–25] **Zwei zugesicherte
  Grenzen des Checks ohne Test/Mutationsbeleg.** Der Kopfkommentar verspricht, dass `App-ADR-NNN` nicht zählt und dass
  nur genau `docs/CHANGELOG.md` (Anker `$`) historisch ist. Die Fixture belegt nur `Factory-` und die Grenze
  `docs/specs-nicht.md`. Ergänzen: `App-ADR-998` in einer lebenden Datei → grün; `docs/CHANGELOG.md.bak` (oder
  `tasks-x/…`) mit `ADR-998` → rot. Sonst kann `HISTORICAL_PATHS` bzw. `[^A-Za-z0-9-]` gelockert werden, ohne dass ein
  Test rot wird (Lesson `docs/factory/lessons/testing.md`, Mutationsbelege).
- [x] [scripts/project/tests/factory-split-t3-tests.sh:35–79] **`TMP_429` ohne `trap`.** Bricht die Suite zwischen
  `mktemp -d` und `rm -rf` ab, bleibt ein Git-Repo mit 400+ Dateien unter `$TMPDIR` liegen. Vorhandenes Muster
  `test_group_trap` (`scripts/checks/tests/lib/test-groups.sh:147`) oder ein lokaler `trap … RETURN/EXIT` nutzen. (Die
  älteren Blöcke `TMP_RT`/`TMP_DF` haben dieselbe Schwäche – nicht in diesem PR.)
- [x] [scripts/project/tests/factory-split-t3-tests.sh:89–99] **`dead_md_links_429` – eigener Link-Checker, grün bei
  fehlender Datei.** Ist die Indexdatei nicht vorhanden, liefert der grep-Fehler eine leere Ausgabe und der Test meldet
  „keine toten Links". Vorher `[ -f … ]` assertieren. Zudem eine zweite Link-Regex neben `scripts/checks/adr-links-check.sh`
  ohne Zeilennummer in der Meldung: im Kommentar begründen, warum der Factory-Check hier nicht reicht (er prüft nur
  ADR-Ziele), und `Datei:Zeile` ausgeben.

## Nitpicks (optional)

- [x] [scripts/project/checks/pre-push.d/adr-prefix-check.sh:40] `--list project 2>&1` mischt stderr in die
  Dateiliste; im Erfolgsfall würden Warnzeilen als „Dateien" behandelt (von `grep -s` ignoriert). stderr nur im
  Fehlerzweig ausgeben.
- [x] [adr-prefix-check.sh:61, :77] `grep -s` + nicht ausgewerteter `xargs`-Exit verschlucken Lesefehler (Exit 2) einer
  getrackten Datei → diese Datei bliebe ungeprüft. Exit 2 von Exit 1 trennen oder als bewusste Grenze kommentieren.
- [x] [adr-prefix-check.sh:66] Konstante `HIT_PARTS` zu den anderen Mustern in den Kopf (Z. 24–25) ziehen.
- [x] [adr-prefix-check.sh:57–59] Kommentar zum verworfenen read-Schleifen-Ansatz auf einen Satz mit Verweis auf
  Regressionstest 2b kürzen (die Historie steht dort schon).
- [ ] [scripts/project/tests/factory-split-t3-tests.sh:121–124] AK429.5-Test prüft nur fünf benannte Dateien, die Spec
  meint alle projekteigenen lebenden Dateien. Optional über `ownership-check --list project` (ohne historische Pfade)
  iterieren; heute ist der Stand händisch geprüft sauber.
- [ ] [scripts/project/tests/factory-split-t3-tests.sh:127–131] AK429.4-Nadeln laufen über die ganze
  `PROJECT-CONTEXT.md` statt nur über den Abschnitt „Projekt-Labels" (`scripts/project/` trifft z. B. auch die
  Routen-Zeile). Auf den Abschnitt begrenzen.
- [ ] [docs/factory/PROJECT-CONTEXT.md → „Projekt-Labels"] „u. ä." als Zuordnungsanker ist vage; z. B. „weitere
  TCH-eigene Dateien unter `.github/workflows/` außerhalb `factory.lock`".
- [ ] [factory.config.yml, Kopfzeilen `# ── Knopf: … Factory-ADR-038/063 D3 ───`] Trennlinien sind durch den Präfix
  länger als der Rahmen; `─`-Füllung kürzen.
- [ ] [adr-prefix-check.sh – Regelgrenze, kein Fix in T3] Kurzschreibweise `ADR-007/017` (zweiter Teil) und
  zweistellige Nummern werden nicht erkannt; heute keine Fehltreffer (alle 12 `NNN/NNN`-Stellen liegen in `docs/adr/`
  und sind App-ADRs). Nummernkollision App 063 vs. Factory 063 in Zukunft hängt an #321.
- [ ] [adr-prefix-check.sh:22, :39] Abhängigkeit von `ownership-check.sh --list project`, das nicht als
  Konsumenten-Vertrag (Factory-ADR-064 / `customization-points.txt`) festgeschrieben ist. Scheitert fail-closed (laut),
  ein Hinweis an nothra/dev-factory#124 wäre trotzdem sinnvoll.
- [ ] [PR-Text] Der Check läuft wie `routes-doc-check` nur im lokalen pre-push (in CI mittelbar über Test 5 von
  `run-project-tests.sh`); als bekannte Grenze im PR erwähnen.

## Positives

- Saubere Trennung Factory/Projekt: der Check hängt am Erweiterungspunkt `scripts/project/checks/pre-push.d/`
  (Modus 100755), keine Datei aus `factory.lock` ist berührt; `factory.config.yml` ist projekteigen.
- Fail-closed-Design mit Belegen: ungültige Dateimenge → Exit 1 (Test 4), Regressionstest 2b mit 400 Dateien gegen den
  stillen Abbruch der früheren read-Schleifen, Mutationsbeleg in der Task-Datei.
- Fixture-Verweise werden zur Laufzeit gebaut (`printf 'ADR-%03d'`), damit die Testdatei den Check nicht selbst
  auslöst – mit Begründung im Kopf.
- D8 korrekt umgesetzt: alle neu präfixierten Nummern (007, 009, 011, 037, 038, 043, 051, 063) liegen in
  `docs/factory/adr/` und passen inhaltlich; `ADR-017` in `app/api/health/route.ts` bleibt zu Recht App-ADR. Der
  Link-Fund in `docs/project/lessons/INDEX.md` (8 tote Links) wurde mitbehoben und per RED-Test belegt.
- `PROJECT-CONTEXT.md` wurde kürzer und hält den `@import`-Deckel ein.

## Empfehlung

NEEDS_REWORK
