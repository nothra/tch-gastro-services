## Codify-Report: Task 321

### Neue Regeln hinzugefügt
- Keine Datei mit Regeln geändert (Factory-Dateien sind im Konsumenten gesperrt).
- Lesson-Vorschlag nothra/dev-factory#148: Gates über getrackte Dateien erst im getrackten Zielzustand als Beleg
  werten – wegen: Altdateien noch getrackt und Fixture-Pfade als künftige tote Links (Review-Runde 1).

### Kleinfunde
- `docs/project/kleinfunde.md`, zwei Einträge aus den Review-Nitpicks: Präfix-Filter in `app-adr-number-check.sh`,
  Kopfkommentar von `adr-prefix-check.sh`.
- Der Nitpick zu `adr-links-check.sh` in der Projekt-Suite ist im `/refactor`-Kommentar erledigt.

### Keine Änderungen nötig
- **Security-Review:** keine Findings.
- **Zweites Prüf-Verzeichnis für den Factory-Kollisions-Check:** schon als nothra/dev-factory#147 abgelegt.

### Was gut funktioniert hat
- Der Kollisions-Check wurde an den echten Dubletten rot, bevor sie aufgelöst waren.
- Der Check ist fail-closed und über den echten `pre-push.sh` getestet.

### Empfehlung für nächste Features
- **Offene Nachweise:** Die Mutationsläufe zu den in `/test` ergänzten Assertions und die Probe mit feindlichen
  Dateinamen (`/security-review`) liefen nicht (fehlende Freigabe), beides ist nur durch Lesen geprüft. Der Weg über
  ein `scripts/*.tmp.sh`-Skript (Lesson nothra/tch-gastro-services#291) ist als Versuch nicht dokumentiert.
- **PR 481:** Die Grep-Belege aus AK2 gehören noch in den PR-Body, sofern sie dort fehlen.
- **Heredoc in `$(…)`:** Bei der Lesson-Anlage brach er ab, und der Seam legte das Issue mit leerem Body an
  (nachgetragen). Issue-Texte aus einer Datei lesen und die Anlage danach prüfen.
