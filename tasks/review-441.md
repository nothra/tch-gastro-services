# Review: Task 441

> Diff `origin/main...HEAD` (6 Dateien, reine Doku: Spec 441, Nachtrag spec-428, Task-Datei,
> `PROJECT-CONTEXT.md`, `docs/project/kleinfunde.md`, `docs/project/lessons/INDEX.md`). Kein Code, keine Route,
> keine Workflow-Datei, keine Datei aus `factory.lock` geändert. Die drei Runden (Logik, Code-Qualität,
> Architektur) wurden wegen des reinen Doku-Diffs in einem Durchgang geprüft.

## Kritische Findings (müssen behoben werden)
- [x] [docs/project/lessons/testing.md:6-8, docs/project/lessons/code-style.md:6-8, docs/project/lessons/build-tooling.md:6-8, docs/project/lessons/factory-workflow.md:6-8] Die Köpfe der vier Projekt-Lesson-Dateien leiten die Ablage weiter selbst her („betrifft das Learning eine Datei, die in `factory.lock` steht, → `docs/factory/lessons/`, sonst → `docs/project/lessons/`; siehe `/codify` + ADR-037"). Sie nennen damit `docs/factory/lessons/` als **Schreibziel** für Learnings aus TCH – genau das, was AK441.5 abschaffen soll („kein TCH-Text nennt Factory-Dateien als Schreibziel", Task-Datei). Ein `/codify`-Lauf, der diesen Kopf liest, schreibt in eine gesperrte Datei → `factory-integrity` rot. Die Regel ist außerdem inhaltlich überholt: „Fund-Ablage" Schritt 1 entscheidet bei Learnings nach „betrifft die Factory und ist generisch", nicht nach Dateibezug. Fix: in allen vier Köpfen die Klammer durch den Verweis ersetzen, gleicher Wortlaut wie in `docs/project/lessons/INDEX.md:10f.` (Regel allein in `git-workflow.md` → „Fund-Ablage: Factory oder Projekt"; hier nur Projekt-Lessons; Factory-Lesson → Issue `lesson-vorschlag` ins Factory-Repo). Die Zeile 9 „Factory-Anteil dieses Themas: …" bleibt als Lese-Verweis. Danach den grep-Beleg in der Task-Datei (AK441.5) um diese vier Dateien ergänzen – die Spec zählt nur vier Dateien auf, die Task-Datei behauptet „kein TCH-Text".

## Wichtige Findings (sollten behoben werden)
- [x] [tasks/task-441-factory-split-t2b-fund-ablage.md:20] AK441.5 ist abgehakt, obwohl das kritische Finding oben die Aussage des Hakens widerlegt. Haken erst nach dem Fix wieder setzen bzw. bestehen lassen, wenn der Fix im selben Zug kommt.

## Nitpicks (optional)
- [x] [docs/project/lessons/testing.md:5 (und die drei anderen Projekt-Lessons, Zeile 5)] „im @import-Pfad (`PROJECT-CONTEXT.md`) steht nur eine Index-Zeile" – seit #428 steht die Index-Zeile in `docs/project/lessons/INDEX.md`, in `PROJECT-CONTEXT.md` nur noch die Übersichtszeile je Datei. Lässt sich beim Fix oben mitnehmen.
- [x] [docs/project/kleinfunde.md:4] „laut `factory.lock`: Datei nicht gelistet, also Seite `project`" beschreibt die Seitenbestimmung noch einmal selbst. Als Zweckbeschreibung vertretbar und deckungsgleich mit Schritt 1 der Regel; streng nach „regelt allein" könnte der Satz auf „an Projekt-Dateien (Seite `project`)" schrumpfen.

## Positives
- Schnitt sauber umgesetzt: keine einzige Datei aus `factory.lock` im Diff, keine Workflow-Datei → Required-Check-Namen unverändert (AK441.6, F441.1 eingehalten, kein lokaler Nachbau).
- Die drei geänderten Projekttexte verweisen einheitlich auf die eine Regel (`git-workflow.md` → „Fund-Ablage: Factory oder Projekt", Anker existiert ab Zeile 206) und nennen das konkrete Ziel im Konsumenten (Issue `kleinfund` / `lesson-vorschlag`) – deckungsgleich mit der Ablage-Tabelle.
- Import-Deckel geprüft: 694/750 Zeilen, 37806/38000 Bytes – die Änderung an `PROJECT-CONTEXT.md` passt noch (knapp, 194 Bytes Puffer).
- Task-Datei dokumentiert Belege nachvollziehbar (Lock-Version, PR #459, grep vorher/nachher, Testzahlen) und trennt offene menschliche Schritte (AK441.2–4) klar ab.
- Spec-428-Nachtrag hält den Schnitt fest, ohne die Volltext-Kriterien zu verändern.

## Empfehlung
NEEDS_REWORK
