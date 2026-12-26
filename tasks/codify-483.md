## Codify-Report: Task 483

### Neue Regeln hinzugefügt
- `docs/project/lessons/testing.md` + Index-Zeile – ein Test mit `playwright test --list` braucht `--reporter=list` und
  prüft den Exit-Code – wegen: Review-Runde 1, der Test überschrieb den HTML-Report und endete unbemerkt mit Exit 1.
- nothra/dev-factory#151 (`lesson-vorschlag`, Testing) – Guard über eine Pflicht-Konvention zählt die Ausnahmen auf –
  wegen: Review-Runde 1, eine neue Spec ohne Datenschalter wäre nicht aufgefallen.
- nothra/dev-factory#152 (`lesson-vorschlag`, Workflow) – Logs früherer CI-Versuche mit `--attempt` lesen.

### Keine Änderungen nötig
- Datenschalter prüft `DATABASE_URL` nicht: als #486 erfasst; die Lesson zu Guards über Verbindungs-URLs (#358) besteht.
- Die Nitpicks aus Review-Runde 2 sind optional; kein Issue und kein Kleinfund angelegt.

### Offen beim Maintainer
- Das Security-Review nennt einen vorbestehenden Fund außerhalb des Scopes, der bewusst weder im Repo noch im Tracker
  steht. Er muss über den vertraulichen Kanal nach `SECURITY.md` erfasst werden.

### Empfehlung für nächste Features
Nachweise, die erst am PR möglich sind (mehrfacher Lauf, roter Check, Artefakt), in `/implement` früh einplanen.
