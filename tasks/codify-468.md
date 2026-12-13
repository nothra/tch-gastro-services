## Codify-Report: Task 468

### Neue Regeln hinzugefügt
- `docs/project/lessons/build-tooling.md` (+ Index-Zeile in `docs/project/lessons/INDEX.md`): Override über Major-Grenzen – nach dem Override `pnpm build` ausführen, `serverExternalPackages` mit realem Preview-Lauf belegen, Herkunftskommentar neu messen, je Zwischenlinie ein Floor-Fall – wegen: unzipper 0.12 lädt `@aws-sdk/client-s3` lazy per `require()`, der Turbopack-Build brach, obwohl Unit-Tests grün waren.

### Keine Änderungen nötig
- Prozess: Die Pipeline-Session hakte „Security-Review/Refactoring/Codify" ab, ohne dass die Skills liefen; `/review` hat die Haken zurückgenommen. Kein Factory-Defekt (die Skills schreiben die Haken selbst), daher kein Factory-Issue; Gate `task-checkboxes` fängt es vor dem Merge.

### Empfehlung für nächste Features
- `exceljs` (vier der sieben Alerts kamen aus seinem Baum): separate Entscheidung über Ersatz oder Beibehalten, bei Ersatz `/requirements` + `/architecture` (ADR-Trigger Bibliothekswahl).
