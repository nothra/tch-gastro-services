# Lessons: Werkzeuge über die Repo-Historie (Projekt)

> Ausgelagerte `/codify`-Learnings (Volltext) – projektspezifische Learnings (TCH Gastro Services) zu
> **Werkzeugen, die Historie oder Inhalt des ganzen Repos umschreiben oder scannen** (Herauslösen der
> Factory per `scripts/project/factory-extract.sh`, Massen-Umschreibung, Secret-/PII-Gates vor einem
> öffentlichen Push). **Nicht** `@import`-geladen (Factory-ADR-037) – bei Bedarf gezielt lesen; im @import-Pfad
> (`PROJECT-CONTEXT.md`) steht nur eine Index-Zeile.

### Gate um einen fremden Scanner: alle Abschalt-Eingänge und alle Datenflächen vorab aufzählen (aus #427, Security-Review + Re-Review)

`factory-extract.sh scan` ist das einzige Gate vor einem nicht rückholbaren öffentlichen Push. Der erste
Entwurf rief `gitleaks git <ziel>` mit eigener Ignore-Datei auf und galt als fertig – der Security-Review
fand drei Fail-open-Pfade, und der Fix für einen davon führte zwei neue ein, die erst das Re-Review fand:

- **Abschalt-Eingänge, die nicht im Aufruf stehen:** gitleaks liest `.gitleaks.toml` und `.gitleaksignore`
  aus der Wurzel des gescannten Repos **und** eine `.gitleaksignore` aus dem Arbeitsverzeichnis des
  Aufrufers (auch neben `--gitleaks-ignore-path`), dazu `GITLEAKS_CONFIG`/`GITLEAKS_CONFIG_TOML` aus der
  Umgebung; ein Inline-`gitleaks:allow` unterdrückt Funde trotz gepinnter `--config`; ein Fingerprint
  ohne Commit (`datei:regel:zeile`, bei `stdin` `:regel:zeile`) gilt für alle Commits.
- **Datenflächen, die der Scan-Modus nicht abdeckt:** `gitleaks git` scannt Diffs, ein Blob-Scan nur
  Datei-Inhalte – **Commit- und Tag-Messages** prüft keiner von beiden (real gefunden:
  `Co-authored-by`-Trailer mit Firmenadresse und Personalnummer). `git clone --bare` übernimmt nur
  Branches und Tags; Commits, die nur über `refs/remotes`/`refs/notes` erreichbar sind, fallen heraus –
  während die übrigen Prüfungen mit `--all` auf dem Original arbeiten.

**Regel:** Bevor ein Gate um einen externen Scanner als fertig gilt, zwei Listen schreiben und je Eintrag
einen Test anlegen, der die **Messung** bricht (Stub bzw. echter Scanner in einem Wegwerf-Repo): (1) jeder
Weg, auf dem der Scanner Ausnahmen oder Konfiguration annimmt (Dateien im Ziel, im Arbeitsverzeichnis,
Umgebung, Inline-Marker, Ignore-Formate) – Ziel: Scanner im leeren Verzeichnis, gegen einen
`--mirror`-Klon ohne Arbeitsbaum, mit gepinnter `--config`, ohne Umgebungs-Konfiguration; Inline-Marker
zählen und rot melden; (2) jede Datenfläche, die öffentlich wird (Blobs, Diffs, Commit-/Tag-Messages,
alle Refs) – je Fläche eine Berichtszeile. Ein Fix an einem solchen Gate bekommt **vor** dem Commit einen
Gegenbeweis mit dem echten Scanner, nicht nur mit dem Stub: der Stub zeigt die Verdrahtung, nicht das
Verhalten des Scanners.

### Umschreibregel über Repo-Inhalt: alte gegen neue Regel auf dem echten Bestand vergleichen (aus #427, Review-Iteration 1)

Die Regel `#<nr>` → `nothra/tch-gastro-services#<nr>` war gegen ein Dutzend Fixture-Zeilen getestet und hätte
in `docs/factory/OPERATING.md` alle 21 Markdown-Sprunganker (`](#0-einmal-setup)`) zerstört; der erste
Gegenentwurf (`(?!-)` hinter der Nummer) hätte zusätzlich echte Verweise wie `#36-Gate` übersprungen.
Beides zeigte erst ein Vergleich über den **tatsächlichen** Bestand, nicht die Fixtures.

**Regel:** Jede Änderung an einer Regel, die Inhalt oder Messages des ganzen Repos umschreibt, mit einem
Wegwerf-Vergleich prüfen: alte und neue Regel auf alle betroffenen Dateien bzw. alle Commit-Messages
anwenden und **jede abweichende Zeile** ansehen (Anzahl + Liste) – erst dann die Fixtures um die
gefundenen Formen ergänzen. Für Commit-Messages zusätzlich festhalten, ob das Ergebnis byte-identisch
zum letzten Probelauf ist (sonst ändern sich Commit-Hashes und daran hängende Fingerprints).

### Link-/Pfad-Gate über lebende Dateien: Fixtures zur Laufzeit bauen, Notizen ohne Fixture-Pfad, Eingabedatei auf Existenz prüfen (aus #429, Review-Iteration 2 + Rework)

Drei Formen desselben Musters beim neuen `adr-prefix-check` samt Test (#429):

- **Das Gate bewacht seine eigene Dokumentation.** Die Rework-Notiz der Task-Datei nannte den Fixture-Pfad
  (App-ADR-Verzeichnis + Nummer 014) als Markdown-Code; `adr-links-check.sh` las ihn als toten ADR-Link und wurde
  rot (1 toter Link von 359, AK429.8). Dasselbe galt für die Fixture-Zeile des Tests selbst.
- **Verschobene Indexdatei:** `docs/project/lessons/INDEX.md` (Auslagerung #428) hatte 8 tote Links, weil die
  Pfade noch relativ zum alten Ort standen. Kein Gate sah es, bis der Test die relativen Links der Indizes
  auflöste (RED vor dem Fix belegt).
- **Grün bei fehlender Eingabe:** `dead_md_links_429` meldete „kein toter Link", wenn die zu prüfende Datei gar
  nicht existierte.

**Regel:** (1) Eine Fixture, die wie ein Link-/ADR-Pfad aussieht, wird **zur Laufzeit zusammengesetzt**, nie als
Literal ins Repo; Task-/Rework-Notizen beschreiben sie in Worten statt als Code-Pfad. Nach einer Notiz über ein
Link-Gate dieses Gate einmal selbst laufen lassen. (2) Wer eine Datei in ein anderes Verzeichnis verschiebt,
prüft ihre relativen Links im selben Schritt. (3) Jeder Test, der eine Datei liest und bei „nichts gefunden"
grün wird, bekommt zuerst eine Existenz-Assertion; Mutationsbeleg: Pfad auf eine nicht vorhandene Datei umbiegen
muss rot werden. (4) Temp-Verzeichnisse in Test-Blöcken per `trap` (EXIT/INT/TERM) aufräumen und vorherige Traps
danach wiederherstellen.

## Gate mit mehreren Befund-Arten: Arten als Konstanten, Muster-Überhang per Fixture festschreiben (aus #461, Review-Nitpicks)

**Symptom:** `adr-prefix-check.sh` trennt Fehler und Warnungen über Art-Literale (`fehler`/`warnung`), die an vier
Stellen (Erzeuger + Filter) standen; ein Tippfehler hätte einen Fehler still verschluckt → Exit 0 (fail-open). Außerdem
griff das Treffer-Muster bewusst weiter als der AK-Wortlaut (auch ein ohne Bindestrich angeklebtes Präfix), ohne dass
ein Test den Überhang festschrieb – ein auf den Wortlaut zurückgestutztes Muster bliebe grün.

**Regel:** (1) Befund-Arten eines Bash-Gates einmal als Konstanten (`ERROR_KIND`/`WARNING_KIND`) führen; Erzeuger und
Filter nutzen nur diese. (2) Greift ein Muster bewusst weiter als der AK, kommt eine Fixture-Zeile für den Überhang in
den Test; Mutationsbeleg: Muster auf den AK-Wortlaut zurückstutzen muss rot werden.
