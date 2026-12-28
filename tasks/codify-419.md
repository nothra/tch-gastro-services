## Codify-Report: Task 419

### Neue Regeln hinzugefügt
- `docs/project/lessons/factory-workflow.md` Rezidiv #419 – wegen: Zeilenverweis im Glossar nicht nachgezogen (drittes Mal)
- `docs/project/lessons/frontend-react.md` Rezidiv #419 – wegen: ausgelagerte Datei fehlte im Farb-Gate

### Keine Änderungen nötig
- Wegwerf-Testdatei eines Review-Agenten im Quellbaum: durch die Factory-Lesson zu Wegwerf-Artefakten abgedeckt.
- Unbelegter Nachweis bis zum PR-Lauf: E2E lief im PR-Job `e2e` und war grün.

### Empfehlung für nächste Features
- Drift-Check für `datei.tsx:<zeile>`-Verweise in `docs/ux/glossar.md` erwägen.
- Sub-Agenten meldeten zur E2E-Spec „nur Umgebungsvariable", obwohl ein Test-Ersatzwert danebensteht: Aussagen über
  Guardrail-Treffer selbst nachprüfen.
- Offen aus dem Review: Issue zum parallel entfernten Teilnehmer (als Aufgabenkarte vorgeschlagen).
