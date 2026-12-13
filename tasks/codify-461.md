## Codify-Report: Task 461

### Neue Regeln hinzugefügt
- `docs/project/lessons/repo-werkzeuge.md` + Index-Zeile in `docs/project/lessons/INDEX.md` – Befund-Arten eines
  Bash-Gates als Konstanten; Muster-Überhang über den AK-Wortlaut per Fixture + Mutationsbeleg festschreiben –
  wegen: zwei Review-Nitpicks (Tippfehler-Risiko → stilles Exit 0; ungetestetes angeklebtes Präfix).

### Keine Änderungen nötig
Review und Security-Review ohne kritische/wichtige Findings (APPROVED / PASSED); kein Out-of-Scope-Fund, daher
weder Issue noch Kleinfund. Der Nitpick zur Variablen-Schreibweise (Suite-Konvention) ist durch /refactor erledigt.

### Empfehlung für nächste Features
Bei Gates, die ein Vorgänger-Test festgeschrieben hat (hier #429 Test 3c), die Umkehrung samt Begründung in Spec und
Task-Datei dokumentieren – das lief hier vorbildlich (E3).
