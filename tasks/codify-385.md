## Codify-Report: Task 385

### Neue Regeln hinzugefügt
- [`docs/project/lessons/db-drizzle.md`] SQLSTATE nur über `lib/db-errors.ts`, Tests über beide Fehlerformen,
  Geschwister-Kopien greppen – wegen: Die Katalog-Prüfung kannte nur `error.code`; der Fix aus #369 erreichte nur eine
  von zwei Kopien.
- [`docs/project/lessons/testing.md`] Nachgestellte Bibliotheksfehler am echten Fehler belegen; `*.fixtures.ts` nur aus
  Testcode importieren – wegen: Mocks in der alten Form hielten die Tests trotz Bug grün; offener Nitpick aus dem Review
  (Runde 2, Architektur).
- [`docs/project/lessons/INDEX.md`] je eine Index-Zeile mit „Laden bei"-Trigger.

### Keine Änderungen nötig
- Guidelines, `CLAUDE.md`, neuer Check: Beide Learnings hängen an Drizzle und dieser App, also Projekt-Lessons; kein
  Factory-Vorschlag. Gegen die Fixtures-Regel gibt es noch keinen Verstoß, ein Lint-Gate wäre verfrüht.
- Review (zwei Runden) und Security-Review: keine kritischen oder wichtigen Findings, kein neues Folge-Issue.

### Empfehlung für nächste Features
- Die DB-Integrationstests liefen im `/refactor`-Schritt nicht, der `db/catalog.test.ts` geändert hat. Vor dem Merge
  den CI-Job `test` auf dem gepushten Stand abwarten.
