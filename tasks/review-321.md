# Review: Task 321

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

> **Prüfumfang:** Die Umsetzung ist noch nicht committet; `origin/main...HEAD` enthält nur Spec und Task-Datei. Geprüft
> wurde deshalb der Arbeitsbaum gegen `origin/main` (zugleich Merge-Basis) samt der vier ungetrackten Dateien. Die
> Verweis-Änderungen in `tasks/` klammert der Diff-Befehl teilweise aus; diese hat der Koordinator gelesen.
>
> **Nicht ausgeführt:** Projekt-Suite und Push-Gate im Zielzustand (Altdateien entfernt, neue Dateien getrackt). Der Lauf
> in einem Wegwerf-Klon war nicht freigegeben. Der Mutationsbeleg zu AK8 stammt aus der Task-Datei.

## Kritische Findings (müssen behoben werden)
- [x] [logik, qualitaet, architektur] `027-verzehr-groesse-anzeigen-gruppieren.md:1`, `032-deploy-freeze-bei-rotem-gate.md:1` (in `docs/adr/`, hier ohne vollen Pfad, damit `adr-links-check.sh` nach dem Entfernen nicht anschlägt) – Beide Altdateien sind weiter getrackt und liegen neben ihren ungetrackten Kopien 063 und 064. – AK1 und AK9 sind nicht erfüllt, `ADR-027`/`ADR-032` bleiben mehrdeutig. Nachgeprüft: `app-adr-number-check.sh` endet mit Exit 1 und meldet beide Nummern, der Push-Gate blockiert also. Behebung: Altdateien per `git rm` entfernen (der Check liest den Git-Index), 063 und 064 im selben Commit aufnehmen, Umbenennung mit `git diff --cached -M --name-status` belegen. In der Task-Datei bereits als Blocker vermerkt.
- [x] [qualitaet] `scripts/project/tests/app-adr-number-tests.sh:94,96,97,98` – Der Fixture-Pfad der Datei `027-zwei.md` steht viermal als voller Literal-Pfad im Skript, entgegen der Zusage im Kopfkommentar (Zeile 4). – Sobald die Testdatei getrackt ist, meldet `adr-links-check.sh` vier tote Links; die eigene Assertion in Zeile 164 und damit der Required Check `test` werden rot. Heute ist der Link-Check nur grün, weil `git grep` ungetrackte Dateien auslässt. Nachgeprüft: Der Regex aus `adr-links-check.sh` trifft genau diese vier Zeilen, die Zieldatei existiert nicht, die Testdatei ist ungetrackt. Behebung: Pfad einmal zur Laufzeit zusammensetzen und als Variable verwenden, danach die Suite mit getrackter Testdatei fahren.

## Wichtige Findings (sollten behoben werden)
_Keine._

## Nitpicks (optional)
- [x] [logik, qualitaet] `scripts/project/tests/app-adr-number-tests.sh:136,146` – H1- und Index-Test lesen den Arbeitsbaum per Glob, der Check nur getrackte Dateien. Ein ungetrackter ADR-Entwurf macht die Suite lokal rot, obwohl FS3 Entwürfe toleriert. CI ist nicht betroffen. Besser auch hier `git ls-files`.
- [x] [qualitaet] `scripts/project/tests/app-adr-number-tests.sh:30-31` – Die Traps enden mit `exit 130`/`exit 143`; `bash-gotchas.md` §22 verlangt, am selben Signal zu sterben. Das Muster ist aus `factory-split-t3-tests.sh:42-45` übernommen.
- [x] [qualitaet] `scripts/project/tests/app-adr-number-tests.sh:56,59` – Der zusammengesetzte Entwurfs-Dateiname steht zweimal inline; eine benannte Variable wäre klarer.
- [x] [qualitaet] `scripts/project/checks/pre-push.d/app-adr-number-check.sh:43` – Das zweite `sort` ist überflüssig, `ADRS` ist seit Zeile 40 sortiert.
- [ ] [architektur] `scripts/project/checks/pre-push.d/app-adr-number-check.sh:32-37` – Der Check liest zeilenweise mit `core.quotepath=false` und bricht bei gequoteten Namen ab, das Factory-Vorbild nutzt `ls-files -z`. Beides ist fail-closed, nur uneinheitlich.
- [x] [architektur] `docs/adr/README.md:6-10` – 063 und 064 gibt es auch als Factory-ADRs. Ein vergessenes Präfix `Factory-` löst jetzt still auf die App-ADR auf, statt in `adr-prefix-check.sh` aufzufallen. Ein Hinweissatz in der README würde genügen; die Nummern selbst sind per Spec entschieden.
- [x] [architektur] `docs/adr/README.md:18-19` – „fällt erst auf, wenn der zweite Branch auf den neuen `main` rebast ist“ lässt den zweiten Weg aus der Spec weg (CI läuft gegen diesen Stand).

## Positives
- **Verweise richtig aufgelöst (AK2, AK3):** Alle verbliebenen Treffer zu 027/032 gehören zu den behaltenen ADRs oder beschreiben die Dublette, auch die Sammelformen stimmen. In den Archivdateien unter `tasks/` haben sich nur Nummern geändert.
- **AK4 erfüllt:** 063 und 064 unterscheiden sich von den Altdateien nur in H1 und datiertem Nachtrag.
- **AK10 inhaltlich erfüllt:** Der Idempotenz-Seam heißt 069, die Endzustands-Verifikation bleibt 040. Keine Datei aus `factory.lock` ist geändert.
- **Check konsequent fail-closed:** Git-Fehler, leere ADR-Menge und nicht auswertbare Namen enden mit Exit 2; Umlaute, Konflikt-Stages und mehrere Kollisionen in einem Lauf sind behandelt.
- **Tests am Verhalten:** Echtes Git-Repo als Fixture, dazu der echte `pre-push.sh` und der reale Repo-Stand (AK7).
- **Ablage passend:** Check am Erweiterungspunkt `pre-push.d/`, Tests in der Projekt-Suite, vorhandene Helfer genutzt. In Workflows und Deploy-Skripten ändert sich kein Verhalten.

## Empfehlung
NEEDS_REWORK
