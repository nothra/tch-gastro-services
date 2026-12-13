# Spec: ADR-Präfix-Check prüft auch `Factory-ADR-NNN` gegen `docs/factory/adr/`

> Issue: nothra/tch-gastro-services#461 · Epic: #424 · Herkunft: /review zu #429 (Iteration 2)

## Kontext

Factory-ADR-063 D8 trennt die Nummernräume: `ADR-NNN` in projekteigenen Texten meint eine App-ADR (`docs/adr/`),
`Factory-ADR-NNN` eine Factory-ADR (seit v0.11.0 übernommen unter `docs/factory/adr/`). D8 verlangt: „Ein
Verweis-Check prüft beides."

`scripts/project/checks/pre-push.d/adr-prefix-check.sh` (aus #429, AK429.7) prüft heute nur die erste Richtung:
unpräfixiertes `ADR-NNN` → `docs/adr/`. Daraus folgen drei Lücken:

1. `Factory-ADR-099` (existiert nicht) in einer lebenden projekteigenen Datei → pre-push grün. `adr-links-check.sh`
   prüft nur Datei-Links, keinen Fließtext.
2. **Jedes** Bindestrich-Präfix zählt als „präfixiert" (`Factroy-ADR-998`, `#155-ADR-029`), weil die Treffer-Regel
   jedes `-` vor `ADR-` ausschließt. Ein Tippfehler im Präfix fällt also auch durch.
3. Die Test-Fixture (`scripts/project/tests/factory-split-t3-tests.sh`, `gut.md`) legt `Factory-ADR-998` sogar als
   zulässig fest.

Der heutige Bestand ist sauber: Alle 51 `Factory-ADR`-Verweise in lebenden projekteigenen Dateien lösen gegen
`docs/factory/adr/` auf (13 verschiedene Nummern, geprüft am 2026-12-13), `App-ADR-NNN` kommt nicht vor.

## Entscheidungen (mit dem Entwickler, 2026-12-13)

- **E1 · Versionslücke → Warnung.** Ein `Factory-ADR-NNN` ohne Datei unter `docs/factory/adr/` lässt den Check **nicht**
  scheitern. Der Check gibt eine gelbe Warnung mit `Datei:Zeile: Factory-ADR-NNN` aus. Grund: Die ADR kann upstream in
  `nothra/dev-factory` schon existieren, aber noch nicht in der übernommenen Kopie liegen. Das sauber von einem
  Tippfehler zu trennen, wäre unverhältnismäßig aufwendig. Die Warnung macht beides sichtbar, ohne den Push zu
  blockieren.
- **E2 · Präfix-Form bleibt fail-closed.** Zulässig sind **genau** die Präfixe `Factory-` und `App-` (Groß- und
  Kleinschreibung exakt). Jedes andere Wort direkt vor `-ADR-NNN` (`Factroy-ADR-…`, `factory-ADR-…`, `155-ADR-…`) ist
  ein Verstoß und blockiert. Das ist eine Formfrage und hat mit der Versionslücke nichts zu tun.
- **E3 · `App-ADR-NNN` ist eine App-ADR.** Der Verweis wird wie das unpräfixierte `ADR-NNN` gegen `docs/adr/`
  geprüft, also fail-closed. App-ADRs haben keine Versionslücke, weil sie im Repo selbst entstehen.
- **E4 · Dateimenge unverändert.** Geprüft werden wie bisher die lebenden projekteigenen Dateien: `--list project`
  ohne `docs/specs/`, `tasks/` und `docs/CHANGELOG.md` (E3 der Spec #429). Übernommene Factory-Dateien bleiben
  ungeprüft; für sie gilt D8 ortsabhängig.

## Scope

**Inbegriffen:**
- `adr-prefix-check.sh` prüft zusätzlich `Factory-ADR-NNN` (Warnung, E1), `App-ADR-NNN` (fail-closed, E3) und
  unzulässige Präfixe (fail-closed, E2).
- Kopfkommentar und Meldungstexte des Checks passen zur neuen Regel.
- Tests in `scripts/project/tests/factory-split-t3-tests.sh`: Die Fixture legt eine Factory-ADR unter
  `docs/factory/adr/` an, `gut.md` verweist nur noch auf existierende ADRs. Neue Fälle decken E1–E3 ab. Dazu kommt
  ein Mutationsbeleg.

**Nicht inbegriffen:**
- Änderungen an übernommenen Factory-Dateien (`factory.lock`, z. B. `adr-links-check.sh`, `docs/factory/**`).
- Abgleich gegen den upstream-Stand von `nothra/dev-factory` (Netzzugriff) – E1 löst das über die Warnung.
- Umschreiben historischer Texte (`docs/specs/`, `tasks/`, `docs/CHANGELOG.md`).
- Die doppelten ADR-Nummern (#321, Factory-ADR 040) – eigene Issues.
- Präfix-Prüfung in Code-Kommentaren über die bestehende Dateimenge hinaus.

## Akzeptanzkriterien

- [ ] **AK461.1** (E1) GIVEN eine lebende projekteigene Datei nennt `Factory-ADR-NNN` und `docs/factory/adr/NNN-*.md`
  existiert WHEN `adr-prefix-check.sh` läuft THEN meldet der Check diesen Verweis weder als Fehler noch als Warnung
  (Exit 0, sofern sonst nichts vorliegt).
- [ ] **AK461.2** (E1) GIVEN eine lebende projekteigene Datei nennt `Factory-ADR-NNN` und es gibt **keine**
  `docs/factory/adr/NNN-*.md` WHEN der Check läuft THEN endet er mit Exit 0 (sofern es keinen Fehler gibt) und gibt
  eine Warnung aus, die `Datei:Zeile: Factory-ADR-NNN` nennt und auf ein ausstehendes Factory-Update bzw. einen
  Tippfehler hinweist.
- [ ] **AK461.3** (E3) GIVEN eine lebende projekteigene Datei nennt `App-ADR-NNN` WHEN der Check läuft THEN ist der
  Verweis zulässig, wenn `docs/adr/NNN-*.md` existiert. Fehlt die Datei, endet der Check mit Exit 1, und die Meldung
  nennt `Datei:Zeile: App-ADR-NNN`.
- [ ] **AK461.4** (E2) GIVEN eine lebende projekteigene Datei nennt `<Wort>-ADR-NNN`, wobei `<Wort>` weder genau
  `Factory` noch genau `App` ist (z. B. `Factroy-ADR-998`, `factory-ADR-998`, `155-ADR-029`) WHEN der Check läuft
  THEN endet er mit Exit 1, und die Meldung nennt `Datei:Zeile` und den Verweis mit seinem Präfix.
- [ ] **AK461.5** (Regression AK429.7) GIVEN ein unpräfixiertes `ADR-NNN` WHEN der Check läuft THEN gilt das
  bisherige Verhalten unverändert: zulässig bei `docs/adr/NNN-*.md`, sonst Exit 1. Die Ausnahmen (Lock-Dateien,
  historische Pfade) und das fail-closed-Verhalten bei nicht bestimmbarer Dateimenge bleiben bestehen. Alle
  bestehenden #429-Tests laufen weiter grün.
- [ ] **AK461.6** GIVEN dieselbe Datei enthält Fehler (AK461.3/AK461.4 oder unpräfixiert) **und** Warnungen
  (AK461.2) WHEN der Check läuft THEN endet er mit Exit 1 und gibt Fehler und Warnungen getrennt erkennbar aus.
- [ ] **AK461.7** GIVEN der Repo-Stand nach dem Merge WHEN `adr-prefix-check.sh` gegen das echte Repo läuft THEN
  endet er mit Exit 0 **ohne** Warnung.
- [ ] **AK461.8** GIVEN die Fixture `gut.md` in `factory-split-t3-tests.sh` WHEN die Suite läuft THEN verweist
  `gut.md` nur auf existierende ADRs (Factory-ADR unter `docs/factory/adr/` der Fixture). Kein Test legt mehr einen
  nicht existierenden `Factory-ADR`-Verweis als stillschweigend zulässig fest.
- [ ] **AK461.9** GIVEN die neuen Tests zu AK461.2–AK461.4 WHEN die jeweilige Prüfung im Check testweise
  ausgeschaltet wird (Mutation) THEN wird der zugehörige Test rot. Der Beleg (Mutation + rotes Ergebnis) steht in der
  Task-Datei.

## Fehlerszenarien

- [ ] `docs/factory/adr/` fehlt im Repo ganz → jeder `Factory-ADR`-Verweis erzeugt eine Warnung (E1). Kein Abbruch,
  kein Fehlalarm als Fehler.
- [ ] Mehrere Verweise in einer Zeile mit gemischten Präfixen (`ADR-014/Factory-ADR-099/Factroy-ADR-001`) → jeder
  wird einzeln bewertet, `Datei:Zeile` bleibt korrekt. Ein Doppelpunkt direkt vor dem Verweis verfälscht `Datei:Zeile`
  nicht (wie in #429 Test 2).
- [ ] Viele Dateien (400+), der Verstoß in der letzten → keine stille Teilprüfung (Regression #429 Test 2b gilt
  auch für die neuen Treffer-Arten).
- [ ] `ownership-check.sh --list project` scheitert oder liefert nichts → weiterhin Exit 1 (fail-closed).

## Offene Fragen

- [x] Versionslücke: Warnung oder fail-closed? → **Warnung** (E1, Entwickler 2026-12-13).
