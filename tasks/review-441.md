# Review: Task 441

> **Runde 2 (2026-12-06).** Diff `origin/main...HEAD` (5 Commits, reine Doku): Spec 441, Nachtrag spec-428,
> Task-Datei, `PROJECT-CONTEXT.md`, `docs/project/kleinfunde.md`, `docs/project/lessons/INDEX.md` und die Köpfe von
> `docs/project/lessons/{testing,code-style,build-tooling,factory-workflow}.md`. Kein Code, keine Route
> (→ `docs/routes.md` unberührt korrekt), keine Workflow-Datei, keine Datei aus `factory.lock`. Die drei Runden
> (Logik, Code-Qualität, Architektur) wurden wegen des reinen Doku-Diffs in einem Durchgang geprüft.
>
> **Runde 1 (NEEDS_REWORK)** – alle vier Findings behoben und nachgeprüft:
> - K1 Lesson-Köpfe als Schreibziel → alle vier Köpfe verweisen jetzt wortgleich mit `INDEX.md:10f.` auf
>   `git-workflow.md` → „Fund-Ablage: Factory oder Projekt"; Factory-Lesson → Issue `lesson-vorschlag`.
> - W1 AK441.5-Haken → nach dem Fix bestätigt, Beleg in der Task-Datei um die vier Dateien ergänzt.
> - N1 veraltete Zeile 5 (`PROJECT-CONTEXT.md` statt `INDEX.md`) → in den vier angefassten Köpfen korrigiert.
> - N2 `kleinfunde.md:4` → bestimmt die Seite nicht mehr selbst.

## Kritische Findings (müssen behoben werden)
_Keine._

## Wichtige Findings (sollten behoben werden)
_Keine._

## Nitpicks (optional)
_Keine im Scope._ Out-of-Scope abgelegt (Schritt B, Seite `project`): die Köpfe von `db-drizzle.md`,
`frontend-react.md`, `next-auth.md` (Zeile 5) und `repo-werkzeuge.md` (Zeile 6f.) nennen noch `PROJECT-CONTEXT.md` als
Ort der Index-Zeile (#428-Drift, kein Schreibziel, AK441.5 nicht berührt) → Eintrag in `docs/project/kleinfunde.md`.

## Positives
- AK441.5 jetzt vollständig belegt: `grep -rnE "factory\.lock|docs/factory/lessons|docs/factory/kleinfunde"` über
  `docs/project`, `CLAUDE.md`, `PROJECT-CONTEXT.md` liefert nur noch Lese-/Schema-Verweise („Factory-Anteil dieses
  Themas", Schema in `docs/factory/kleinfunde.md`, Besitzer-Kopfzeilen) – kein Schreibziel für Funde aus TCH.
- Die Verweise stimmen mit der Regel überein: Ablage-Tabelle in `git-workflow.md:221-225` nennt für Konsument/Seite
  `factory` genau `create_factory_issue` mit `kleinfund` bzw. `lesson-vorschlag` – so wie die Projekttexte.
- Einheitlicher Wortlaut in fünf Dateien (`INDEX.md` + vier Lesson-Köpfe) – keine zweite, abweichende Formulierung.
- Import-Deckel nachgemessen: `import-context-limit-check.sh` grün, 694/750 Zeilen, 37806/38000 Bytes.
- Schnitt eingehalten: keine Factory-Datei geändert (F441.1, AK441.1), keine Workflow-Datei (AK441.6 Required-Checks).
- Task-Datei trennt sauber zwischen Erledigtem (AK441.1/.5, F441.1) und menschlichen bzw. freigabepflichtigen
  Schritten (AK441.2–4, F441.2/3) – kein Haken ohne Beleg.

## Empfehlung
APPROVED
