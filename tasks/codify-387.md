## Codify-Report: Task 387

### Neue Regeln hinzugefügt
- `docs/project/lessons/db-drizzle.md`: Writes unterhalb der Veranstaltung sperren im selben Statement, inkl.
  Prüfpunkt für `/review` – wegen: Schutz ist nur Konvention (Security-Hinweis), FK-Fehler bei gleichzeitig
  entfernter Zeile (Review Iteration 1).
- `docs/project/lessons/db-drizzle.md`: Gleichzeitigkeit mit zwei Verbindungen testen – wegen: Wettlauf-Test konnte
  ohne gelungenen Abschluss grün sein.
- `docs/project/lessons/db-drizzle.md`: Regel zum guarded UPDATE berichtigt – `undefined` belegt nicht mehr
  „bereits im Zielzustand"; wer der alten Regel folgte, baute die falsche Meldung wieder ein.
- `docs/project/lessons/INDEX.md`: zwei Index-Zeilen.
- `docs/factory/PROJECT-CONTEXT.md`: Kern-Kurzregel 5 (Schreibsperre).

### Unterhalb der Schwelle
- Drei Einträge in `docs/project/kleinfunde.md` aus den offenen Review-Nitpicks.

### Keine Änderungen
- Keine Factory-Lesson und kein neuer Check: kein wiederholtes Muster an Factory-Dateien.

### Offen vor dem PR
- `Tests vollständig`: Die Ergänzungen in `db/schreibschutz.test.ts` und `db/veranstaltung.test.ts` sind nie
  gelaufen und nicht committet.
- `Refactoring abgeschlossen`: wartet auf denselben DB-Lauf.

### Empfehlung für nächste Features
- Die Freigabe für den DB-Testlauf vor `/test` klären; hier fehlte sie in `/test` und `/refactor`.
