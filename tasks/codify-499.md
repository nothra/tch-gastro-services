## Codify-Report: Task 499

### Neue Regeln hinzugefügt
- [`docs/project/lessons/testing.md` + `INDEX.md`] E2E gegen Vercel-Previews: Toolbar per Header abschalten; lokal/CI
  grün belegt das Preview-Verhalten nicht – wegen: zwei Tests aus #495 erst im Deploy-Gate rot.

### Keine Änderungen nötig
- Review (APPROVED) und Security-Review (PASSED) ohne kritische oder wichtige Findings.
- Die zwei Review-Nitpicks sind optional und bleiben in `tasks/review-499.md`; kein Issue, kein Kleinfund.
- Keine Änderung an `CLAUDE.md`, Guidelines oder Gates.

### Empfehlung für nächste Features
- Nach dem Merge das Deploy-Gate prüfen (AK4). Bleibt „E2E gegen INT" rot, ist die Ursachenannahme falsch: neu
  untersuchen, die Lesson korrigieren und den Freeze nicht aufheben (#497, Freigabe durch einen Maintainer, ADR-064).
