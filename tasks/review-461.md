# Review: Task 461

> Diff `origin/main...HEAD` (4 Dateien: Spec, `adr-prefix-check.sh`, `factory-split-t3-tests.sh`, Task-Datei).
> Verifiziert: Projekt-Suite 423 grün / 0 rot; `adr-prefix-check.sh` auf dem echten Repo grün, ohne Warnung.
> Drei Runden (Logik, Code-Qualität, Architektur) inline durchgeführt – der Diff ist klein (~150 Zeilen Skript/Test).

## Kritische Findings (müssen behoben werden)

_Keine._

## Wichtige Findings (sollten behoben werden)

_Keine._

## Nitpicks (optional)

- [ ] [scripts/project/checks/pre-push.d/adr-prefix-check.sh:29] Das Treffer-Muster `[A-Za-z0-9-]*ADR-` erfasst auch
  ein **ohne Bindestrich angeklebtes** Präfix (`XADR-014`, `FooADR-123`) und meldet es als „unzulässiges Präfix" –
  bisher zählte so ein Text gar nicht. Das ist im Kopfkommentar dokumentiert und fail-closed sinnvoll, geht aber über
  den Wortlaut von AK461.4 (`<Wort>-ADR-NNN`) hinaus und ist **ungetestet**; eine Mutation, die das Muster auf
  `([A-Za-z0-9]+-)?ADR-` zurückstutzt, bliebe grün. Vorschlag: eine Zeile `XADR-…` in die Fixture 3f aufnehmen, damit
  die Absicht festgeschrieben ist.
- [ ] [scripts/project/checks/pre-push.d/adr-prefix-check.sh:89] Die Befund-Arten `fehler`/`warnung` stehen als
  String-Literale an vier Stellen (zwei `printf` in `classify_adr_refs`, zwei Aufrufe von `findings_of`). Zwei
  Konstanten (`ERROR_KIND`, `WARNING_KIND`) würden einen Tippfehler zwischen Erzeuger und Filter ausschließen
  (ein Tippfehler würde einen Fehler still verschlucken → Exit 0).
- [ ] [scripts/project/tests/factory-split-t3-tests.sh:134] `errors_part_461`/`warnings_part_461` sind klein
  geschrieben, alle übrigen Suite-Variablen groß (`ADR_OUT_429`, `REAL_OUT_429`, `FACTORY_REF_461`).

## Positives

- Alle AK461.1–AK461.9 und die vier Fehlerszenarien der Spec sind abgedeckt, inkl. fehlendem `docs/factory/adr/`
  (3e), gemischter Zeile mit Doppelpunkt-/Slash-Grenzen (3f/3g) und getrennter Fehler-/Warnungs-Ausgabe (AK461.6).
- **Ein** grep-Lauf für alle Verweisarten statt eines zweiten Durchgangs: die Regression #429 Test 2b (keine stille
  Teilprüfung bei 400+ Dateien) gilt damit automatisch auch für die neuen Treffer-Arten.
- Das Präfix als „alles vor `ADR-` bis zur letzten Nicht-Wortgrenze" zu fassen, schließt mehrteilige Präfixe
  (`Foo-Bar-`, `Sub-App-`) ein, die ein `[A-Za-z]+-`-Muster durchgelassen hätte – fail-closed im Sinne von E2.
- `adr_file_exists` generalisiert sauber auf beide Verzeichnisse; fehlendes Verzeichnis ergibt „nein" statt Abbruch.
- Test 3c aus #429 wurde bewusst und begründet umgedreht (E3), statt ihn stillschweigend zu löschen; `gut.md`
  verweist nur noch auf existierende ADRs (AK461.8).
- Mutationsbeleg M1–M3 mit konkreten roten Asserts in der Task-Datei (AK461.9).
- AK461.7 ist als Test verankert (`assert_absent … "Warnung"` auf dem echten Repo), nicht nur einmalig geprüft.
- Projektregeln: keine Routen-Änderung (`docs/routes.md` nicht betroffen), keine Factory-Datei aus `factory.lock`
  angefasst (E4/Scope), Kopfkommentar und Meldungstexte passen zur neuen Regel.

## Out-of-Scope

Keine Funde oberhalb der Schwelle. Die D8-inhärente Mehrdeutigkeit `Factory ADR-063` (Leerzeichen statt Bindestrich →
wird als App-ADR gelesen) besteht seit #429 und ist kein Gegenstand dieser Task.

## Empfehlung
APPROVED
