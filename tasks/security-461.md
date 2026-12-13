# Security Review: Task 461

**Umfang:** `git diff origin/main...HEAD` – `scripts/project/checks/pre-push.d/adr-prefix-check.sh` (Logik),
`scripts/project/tests/factory-split-t3-tests.sh` (Tests), Spec, Task- und Review-Datei. Keine App-Änderung
(`app/`, `db/`, `lib/`), keine neuen Dependencies, keine Workflow- oder Secret-Dateien.

**Threat Surface:** lokaler Pre-Push-Check eines Entwicklers über getrackte Repo-Dateien. Eingaben sind
Dateinamen (`git ls-files` über `ownership-check.sh`) und Dateiinhalte des eigenen Repos; keine Netz-, Nutzer- oder
Laufzeit-Eingaben. Der Check ist eine Doku-Konsistenz-Regel, keine Sicherheitskontrolle.

## Kritische Findings (Blocker)

_Keine._

## Wichtige Findings

_Keine._

## Hinweise

- [x] [Command Injection – geprüft, kein Fund] Dateinamen gehen NUL-getrennt an `xargs -0 grep … --`; das `--`
  verhindert Optionsinjektion über Dateinamen mit führendem `-`. Das Grep-Muster ist eine Konstante. Der Glob in
  `adr_file_exists` setzt nur Verzeichnis-Konstanten und eine per Regex auf Ziffern (`[0-9]+`) beschränkte Nummer ein –
  keine Pfad-Traversal über Verweistexte.
- [x] [Befund-Fälschung – geprüft, kein Fund] Befund-Zeilen tragen das Art-Präfix `fehler|`/`warnung|` am
  Zeilenanfang, gesetzt aus den Konstanten `ERROR_KIND`/`WARNING_KIND`; Dateiname und Verweis folgen danach. Ein
  Dateiname mit `|` oder `warnung|` kann einen Fehler daher nicht in den Warnungs-Block verschieben (der Filter
  `^<art>|` greift nur am Zeilenanfang). `sed`/`grep` erhalten nur die Konstanten als Muster.
- [x] [Fail-closed-Abschwächung – bewusst] `Factory-ADR-NNN` ohne Datei warnt nur (Spec #461 E1, Versionslücke zur
  Factory-Kopie). Keine Sicherheitsrelevanz: es geht um Verweis-Konsistenz, nicht um Zugriffsschutz. Die übrigen Fälle
  (unpräfixiert, `App-`, unzulässiges Präfix, nicht bestimmbare Dateimenge) bleiben fail-closed.
- [x] [Ausgabe – geprüft, kein Fund] Meldungen werden über `printf '%s'` ausgegeben, nicht über `echo -e`; Dateinamen
  und Treffer werden also nicht als Escape-Sequenzen interpretiert. Keine Secrets, Umgebungsvariablen oder Stack
  Traces in der Ausgabe.
- [x] [Dependencies] Keine neuen oder geänderten Abhängigkeiten.

Kein Out-of-Scope-Fund, daher weder Issue noch Kleinfund angelegt.

**Verifikation:** `adr-prefix-check.sh` auf dem echten Repo-Stand → grün ohne Warnung.
`shellcheck` konnte in dieser Session nicht laufen (Freigabe nicht erteilt); das Skript ist Bash ohne `eval` und
ohne unquotierte Expansionen in den geänderten Zeilen (manuell geprüft).

## Ergebnis

PASSED
