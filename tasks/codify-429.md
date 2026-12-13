## Codify-Report: Task 429

### Neue Regeln hinzugefügt
- `docs/project/lessons/repo-werkzeuge.md` – Lesson „Link-/Pfad-Gate über lebende Dateien" (Fixtures zur Laufzeit bauen,
  Notizen ohne Fixture-Pfad, verschobene Index-Links nachprüfen, Existenz-Assertion gegen „grün bei fehlender
  Eingabedatei", `trap` für Temp-Verzeichnisse) – wegen: kritisches Finding Iteration 2 (Rework-Notiz machte
  `adr-links-check` rot), 8 tote Links in `docs/project/lessons/INDEX.md`, `dead_md_links_429` grün bei fehlender
  Datei, `TMP_429` ohne `trap`.
- `docs/project/lessons/INDEX.md` und `docs/factory/PROJECT-CONTEXT.md` – Index-Zeile bzw. „Laden bei"-Trigger der
  Gruppe `repo-werkzeuge.md` um `scripts/project/checks/` erweitert.

### Keine Änderungen nötig
- Factory-Seite: keine Factory-Lesson. Die Lücke „`Factory-ADR-NNN` nicht gegen `docs/factory/adr/` geprüft" ist
  bereits als #461 angelegt; `TMP_RT`/`TMP_DF` ohne `trap` bleibt unter der Schwelle (in `review-429.md` notiert).
- Nitpicks 5–11 aus dem Review bleiben optional und werden nicht als Issue geführt (unter Schwelle, ADR-043).

### Empfehlung für nächste Features
- PR-Text: Hinweis zur pre-push-Grenze des `adr-prefix-check` mitgeben (aus Review-Iteration 1).
- Schritt C (Label `factory-pipeline` in TCH löschen, v0.11.0) folgt nach dem Merge auf Epic-Ebene; vorher
  `build-pipeline` für #429 erwägen (Entscheidung des Menschen).
