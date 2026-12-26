# Review: Task 321

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

> **Runde 2**, geprüft am committeten Stand `1af4bdc` gegen `origin/main`. Die beiden kritischen Findings aus Runde 1
> (Altdateien 027/032 noch getrackt, Fixture-Pfade als tote Links) sind behoben.
>
> **Vom Koordinator ausgeführt:** Projekt-Suite 490 grün, 0 rot; `app-adr-number-check.sh` grün (37 ADRs); Git erkennt
> beide Umbenennungen (96 % und 97 %). Einen eigenen Mutationsversuch am echten Baum gab es nicht; der Beleg zu AK8
> stützt sich auf die Fixture-Tests und die Angabe in der Task-Datei.

## Kritische Findings (müssen behoben werden)
_Keine._

## Wichtige Findings (sollten behoben werden)
_Keine._

## Nitpicks (optional)
- [ ] [logik, qualitaet] `scripts/project/checks/pre-push.d/app-adr-number-check.sh:40` – Der Filter `[0-9]{3,}-` übergeht getrackte Dateien mit abweichendem Präfix (`27-x.md`, `063_x.md`) still, lokal bleibt der Push-Gate grün. Der Test (`app-adr-number-tests.sh:139-140`) nimmt dagegen `[0-9]*.md`, obwohl sein Kommentar „Wie der Check“ sagt; die Suite fängt den Fall in CI über den Index-Vergleich ab. Nitpick, weil heute keine solche Datei existiert. Behebung: solche Namen mit Exit 2 melden oder den Unterschied im Kommentar begründen.
- [ ] [architektur] `scripts/project/tests/app-adr-number-tests.sh:170` – Die Projekt-Suite fährt `adr-links-check.sh` jetzt dauerhaft über das ganze Repo. Benennt ein Factory-Release eine ADR um (wie 040 → 069), kann der Factory-Update-PR im Required Check `test` rot werden, bis die Verweise nachgezogen sind; der lokale Push-Gate meldet tote Links nicht. Sinnvolle Wirkung, aber nirgends erwähnt; ein Satz im Kommentar oder in `docs/adr/README.md` genügt.
- [ ] [architektur] `scripts/project/checks/pre-push.d/adr-prefix-check.sh:2` – Für 063 und 064 erkennt dieser Check ein vergessenes `Factory-` nicht mehr, weil es jetzt gleichnamige App-ADRs gibt. `docs/adr/README.md:9-11` nennt die Grenze, der Kopfkommentar des Checks nicht.
- [ ] [qualitaet, architektur] `docs/adr/README.md:10` – Die Zeile ist nicht umbrochen und deutlich länger als der übrige Absatz; Präfix-Falle und Nummernvergabe folgen ohne Absatz aufeinander.
- [ ] [qualitaet] `scripts/project/tests/app-adr-number-tests.sh:36-114` – Alle Szenarien teilen ein Fixture-Repo, das zwischendurch zurückgebaut wird; die Fälle hängen dadurch an ihrer Reihenfolge. Entspricht dem Muster in `factory-split-t3-tests.sh`.
- [ ] [qualitaet] `scripts/project/tests/app-adr-number-tests.sh:157-167` – Die Prüfungen auf feste Textstellen (`Worktrees`, `nächste freie Nummer`, Nachtrag-Wortlaut) machen auch eine harmlose Umformulierung rot. Entspricht der Konvention der Suite.
- [ ] [logik] `docs/specs/spec-321-app-adr-nummern-kollision-aufloesen.md:59-61` – AK2 verlangt Grep-Belege im PR-Body. Die Zuordnung steht in den Technischen Notizen der Task-Datei und muss beim Anlegen des PR übernommen werden.

**Out of scope, als Kleinfund im Factory-Repo abgelegt:** nothra/dev-factory#147
- `scripts/checks/adr-number-collision-check.sh` prüft nur `docs/factory/adr/`; ein konfigurierbares Verzeichnis würde den zweiten Check mit eigenem Parsing ersparen (Fund architektur, auch in Runde 1).
- `docs/factory/adr/063-factory-eigenes-repo-vendored-manifest.md:319` nennt die Deploy-Freeze-ADR noch 032 (Fund architektur). Die Datei ist über `factory.lock` gesperrt.

## Positives
- **Zuordnung richtig (AK1):** Jeweils die später gelandete ADR ist umnummeriert, belegt an der Git-Historie.
- **Verweise richtig aufgelöst (AK2, AK3, AK10):** Alle verbliebenen Treffer zu 027/032 meinen die behaltenen ADRs, die Dublette selbst oder die Nachträge. Sammelformen sind nachgezogen, kein toter ADR-Link.
- **Check fail-closed (FS1):** Git-Fehler, leere ADR-Menge und nicht auswertbare Namen enden mit Exit 2. Umlaute, Konflikt-Stages, Entwürfe und Mehrfachkollisionen sind behandelt und getestet.
- **Wirksam in Gate und CI (AK5, AK7):** Getestet über den echten `pre-push.sh`; die Projekt-Suite prüft zusätzlich den echten Baum.
- **Besitzgrenze eingehalten:** Keine Datei aus `factory.lock` ist geändert. In Code, Workflows und Skripten ändern sich nur ADR-Nummern, kein Verhalten.

## Empfehlung
APPROVED
