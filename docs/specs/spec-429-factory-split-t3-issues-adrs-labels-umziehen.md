# Spec: Factory-Issues, ADR-Verweise und Labels umziehen (T3)

> **Teil-Spec zu T3** des Epics #424 ([spec-424](spec-424-factory-in-eigenes-repo-auslagern.md), AK3.1–AK3.10, F6).
> Sie verfeinert die Epic-Kriterien, widerspricht ihnen nicht. Technische Grundlage: Factory-ADR-063 D3/D8
> (`docs/factory/adr/063-…`) und Factory-ADR-068 §6 (Einordnung der Issues, liegt in `nothra/dev-factory`).

## Kontext

T1a hat die Factory-ADRs nach `docs/factory/adr/` und die Lessons nach `docs/factory/lessons/` bzw.
`docs/project/lessons/` getrennt; T1b/T2 haben `nothra/dev-factory` zur Quelle gemacht, TCH ist Konsument
(v0.10.0). Offen sind noch:

- **19 offene TCH-Issues mit `factory-pipeline`** (Stand 2026-12-13). Factory-ADR-068 §6 entscheidet nur
  sechs davon (#288, #290, #336, #342, #275, #359) und #323.
- **Labels:** `factory-pipeline` gibt es nur in TCH, nicht in dev-factory. `build-pipeline` gibt es noch nicht.
  `factory.config.yml` → `labels.aspects_extra` führt noch `[factory-pipeline]`.
- **Unpräfixierte Factory-ADR-Verweise:** Nach D8 schreiben projekteigene Texte eine Factory-ADR als
  `Factory-ADR-NNN`. Rund 36 Stellen in lebenden projekteigenen Dateien und rund 230 in historischen Specs bzw.
  im CHANGELOG schreiben noch `ADR-NNN` ohne Präfix, obwohl unter `docs/adr/` keine ADR mit dieser Nummer liegt.
  `scripts/checks/adr-links-check.sh` prüft nur Datei-Links und ist grün.
- **Doku (AK3.4):** `README.md` verweist für die Factory noch auf das alte GitLab-Template. `CONTRIBUTING.md`
  bietet `factory-pipeline` an.
- **Übernommene Factory-Dateien** (`.claude/commands/review.md`, `codify.md`, `security-review.md`,
  `docs/factory/OPERATING.md`) nennen `factory-pipeline` als Aspekt-Label. TCH darf sie nicht ändern
  (`factory-integrity`).

## Entscheidungen (mit dem Entwickler, 2026-12-13)

- **E1 · Issue-Einordnung:** wie in der Tabelle unten. Abweichend vom ersten Vorschlag wird auch #177 übertragen:
  Ein generisches Injection-Gate über alle Workflows ist eine Factory-Funktion.
- **E2 · #321:** Das Issue bleibt in TCH und behandelt die App-ADRs 027/032 plus ein Kollisions-Gate für
  `docs/adr/`. Für die Factory-ADR 040 plus ein Gate für `docs/factory/adr/` entsteht ein **neues Issue in
  dev-factory**. Beide Issues verweisen aufeinander. T3 löst keine Nummern auf.
- **E3 · ADR-Präfix:** Die lebenden projekteigenen Dateien werden auf `Factory-ADR-NNN` umgeschrieben. Ein Check
  verhindert neue unpräfixierte Verweise. `docs/specs/`, `tasks/` und `docs/CHANGELOG.md` gelten als
  **historisch** und sind ausgenommen.
- **E4 · AK3.7, Factory-Seite:** Ein **neues dev-factory-Issue** entfernt `factory-pipeline` aus den übernommenen
  Skill- und OPERATING-Texten. Es wird im ohnehin geplanten Release v0.11.0 umgesetzt. #429 belegt den
  projekteigenen Teil. Den Endnachweis bringt der TCH-Update-PR auf v0.11.0 (Epic-Ebene #424).

## Ablauf (drei Schritte, Reihenfolge strikt)

Nach außen sichtbare GitHub-Aktionen (Issues übertragen oder schließen, Labels anlegen oder löschen, Issues in
dev-factory anlegen) führt **nicht** die Pipeline aus. Sie laufen als manueller Schritt mit ausdrücklicher
Freigabe des Entwicklers im Chat.

1. **Schritt A – Umzug (manuell, vor Phase 2):**
   1. Label `factory-pipeline` in dev-factory anlegen (gleiche Farbe/Beschreibung wie in TCH). Das muss **vor**
      dem Übertragen geschehen, sonst entfernt GitHub das Label beim Transfer.
   2. Label `build-pipeline` in TCH anlegen.
   3. Die zehn Issues aus „übertragen" mit `gh issue transfer` nach dev-factory übertragen. GitHub leitet die
      alte URL weiter. Ins übertragene Issue kommt ein Kommentar mit der alten Nummer und dem Verweis auf #429.
   4. #288 und #290 mit Kommentar (Verweis auf Factory-ADR-068 §2) schließen, als „not planned".
   5. Die zwei neuen dev-factory-Issues aus E2 und E4 anlegen, über den Seam `create_factory_issue` oder mit
      gleichem Inhalt. Im TCH-Issue #321 einen Querverweis kommentieren.
   6. #454, #357 und #178 in TCH zusätzlich mit `build-pipeline` labeln.
   7. Das Ergebnis (neue Nummern in dev-factory) unten in die Tabelle eintragen und als `docs:`-Commit festhalten.
2. **Schritt B – Repo-Änderungen (Phase 2, `run-pipeline.sh 429`):** AK429.3 bis AK429.9.
3. **Schritt C – nach dem Merge (manuell, Epic-Ebene #424):** Label `factory-pipeline` in TCH löschen (AK3.6);
   dev-factory-Issue aus E4 im Release v0.11.0, TCH-Update-PR (AK3.7 Factory-Seite). Diese Nachweise sind
   **keine** Checkboxen von #429 (sie lassen sich vor dem Merge nicht belegen), sondern werden in spec-424 abgehakt.

## Entscheidungsliste der offenen `factory-pipeline`-Issues (AK3.1)

| TCH-Issue | Thema | Entscheidung | Begründung | Ziel (nach Schritt A) |
|---|---|---|---|---|
| #131 | `start-work.sh --help` | übertragen | Factory-Skript | nothra/dev-factory#113 |
| #177 | generisches Actions-Injection-Gate | übertragen | generisches Gate = Factory-Funktion (E1) | nothra/dev-factory#114 |
| #198 | Umsetzungs-Empfehlung am Ende von Phase 1 | übertragen | Pipeline-Prozess | nothra/dev-factory#115 |
| #275 | `run_skill()`-Retry `/refactor` | übertragen | Factory-ADR-068 §6 | nothra/dev-factory#116 |
| #316 | `pipeline.md` an `run-pipeline.sh` angleichen | übertragen | Factory-Skill | nothra/dev-factory#117 |
| #323 | Statusausgabe zwischen Pipeline-Schritten | übertragen | Factory-ADR-068 §6 | nothra/dev-factory#118 |
| #328 | @import-Deckel als eigener CI-Check | übertragen | Factory-Gate | nothra/dev-factory#119 |
| #336 | Telemetrie-Werte-Whitelist | übertragen | Factory-ADR-068 §6 | nothra/dev-factory#120 |
| #342 | Circuit-Breaker vs. Stale-Verdict-Guard | übertragen | Factory-ADR-068 §6 | nothra/dev-factory#121 |
| #359 | `tasks/INTERRUPT-*.md` gitignoren | übertragen | Factory-ADR-068 §6 | nothra/dev-factory#122 |
| #288 | factory-poll hinter der Phasengrenze | schließen | factory-poll entfällt (Factory-ADR-068 §2) | – |
| #290 | claude-CLI im Poll-Workflow pinnen | schließen | factory-poll entfällt (Factory-ADR-068 §2) | – |
| #321 | doppelte ADR-Nummern | in TCH belassen | App-ADRs 027/032; Factory-ADR 040 → neues dev-factory-Issue (E2) | nothra/dev-factory#123 (neu) |
| #454 | Actions in TCH-Workflows auf Node 24 | in TCH, `build-pipeline` | TCH-eigene Workflows | – |
| #357 | DB-Integrationstests in CI | in TCH, `build-pipeline` | TCH-Testdatenbank, Fix im TCH-eigenen `ci.yml` | – |
| #178 | `refs/factory/*`-Push live verifizieren | in TCH, `build-pipeline` | TCH-Deploy-Gate/Deploy-Freeze (ADR-032) | – |
| #396 | braces-Override | in TCH, ohne Aspekt-Label | App-Abhängigkeit (Lint), keine Pipeline | – |
| #424 | Epic Factory-Split | in TCH | Epic dieses Umzugs | – |
| #429 | T3 (diese Task) | in TCH | Task dieses Umzugs | – |
| (neu) | `factory-pipeline` aus Skill-/OPERATING-Texten entfernen | dev-factory | E4 | nothra/dev-factory#124 (neu) |

**Schritt A erledigt (2026-12-13, Freigabe des Entwicklers im Chat):** Label `factory-pipeline` in dev-factory
angelegt (vor den Transfers), Label `build-pipeline` in TCH angelegt. Die zehn Transfers haben alle Labels behalten,
inklusive `factory-pipeline`, und tragen einen Herkunfts-Kommentar. #288 und #290 sind als „not planned“ mit Kommentar
geschlossen. #454, #357 und #178 tragen `build-pipeline`. #321 verweist auf nothra/dev-factory#123.

## Scope

**Inbegriffen:** Schritt A (manuell, mit Freigabe), Schritt B (Pipeline) und die Dokumentation von Schritt C.

**Nicht inbegriffen:**
- Inhaltliche Bearbeitung der übertragenen oder belassenen Issues, auch keine Auflösung der ADR-Dubletten (#321).
- Änderungen an übernommenen Factory-Dateien (Pfadmenge `factory.lock`). Was dort nötig ist, geht als
  dev-factory-Issue (E2, E4).
- Umschreiben historischer Texte (`docs/specs/`, `tasks/`, `docs/CHANGELOG.md`) (E3).
- Release v0.11.0 und TCH-Update-PR (eigene Arbeit im Epic).
- Verschieben von Factory-ADRs oder Lessons: Das hat T1a erledigt. T3 **belegt** nur, dass die Verweise auflösen.

## Akzeptanzkriterien

> AK429.1/AK429.2 belegt Schritt A, AK429.3–AK429.9 die Pipeline. Den Nachweis von A liest die Pipeline
> nur lesend über `gh` (keine Schreibaktion).

- [ ] **AK429.1** (AK3.1, AK3.10) GIVEN Schritt A ist erledigt WHEN man die Issues der Tabelle über `gh` abfragt
  THEN sind die zehn „übertragen"-Issues in dev-factory offen und tragen dort `factory-pipeline`. #288 und #290
  sind in TCH geschlossen und tragen einen Verweis-Kommentar. #454, #357 und #178 tragen in TCH `build-pipeline`.
  Die Spalte „Ziel" der Tabelle nennt jede neue Nummer.
- [ ] **AK429.2** (E2, E4) GIVEN Schritt A ist erledigt WHEN man dev-factory abfragt THEN gibt es das Issue
  zu Factory-ADR-040/Kollisions-Gate (mit Verweis auf TCH #321) und das Issue zu `factory-pipeline` in Skill-
  und OPERATING-Texten. TCH #321 verweist per Kommentar auf das erste.
- [ ] **AK429.3** (AK3.8, AK3.9) GIVEN `factory.config.yml` WHEN man `labels.aspects_extra` liest THEN steht dort
  `[build-pipeline]` und nicht mehr `factory-pipeline`. `config-validation-check` ist grün.
  **Präzisiert (Ralf, 2026-12-13):** `start-work.sh`/`create-issue.sh` prüfen Labels nicht gegen die Konfiguration
  und gehören der Factory (`factory.lock`); die harte Ablehnung ist ein dev-factory-Punkt (Kommentar an
  nothra/dev-factory#124, Endnachweis im Update-PR auf Epic-Ebene). In TCH belegt ein Projekt-Test in
  `run-project-tests.sh` die Datenquelle: die zulässige Label-Menge (`labels.aspects` + `labels.aspects_extra`)
  enthält `build-pipeline` und nicht `factory-pipeline`; Drift-Guard `label_drift_431` und
  `config-validation-check` sind grün.
- [ ] **AK429.4** (AK3.9) GIVEN ein Entwickler oder Skill klassifiziert ein TCH-Issue WHEN er
  `docs/factory/PROJECT-CONTEXT.md` → „Projekt-Labels" liest THEN findet er `build-pipeline` mit Bedeutung,
  Pfad-/Subsystem-Ankern und Zweifelsregel. Anker sind TCH-eigene Workflows unter `.github/workflows/`
  außerhalb von `factory.lock` (`ci.yml`, `deploy-gate.yml`, `deploy-freeze-release.yml`), Deploy-/Freeze-/
  INT-DB-Skripte unter `scripts/project/`, `vercel.json` u. ä. Die Abgrenzung: Arbeit an Dateien aus
  `factory.lock` ist Factory-Arbeit und gehört nach `nothra/dev-factory`. Der `factory-pipeline`-Abschnitt
  dort entfällt.
- [ ] **AK429.5** (AK3.7, projekteigener Teil) GIVEN T3 ist gemergt WHEN man die projekteigenen Dateien (alle
  getrackten Dateien außerhalb `factory.lock`, ausgenommen die historischen aus E3) nach `factory-pipeline`
  durchsucht THEN bietet keine Datei es als Label an und kein projekteigener Test erwartet es. Das betrifft
  mindestens `factory.config.yml`, `PROJECT-CONTEXT.md` und `CONTRIBUTING.md`. Treffer in übernommenen Dateien
  deckt E4 ab und sind hier keine Verletzung.
- [ ] **AK429.6** (AK3.4) GIVEN ein Entwickler will in TCH die Factory ändern WHEN er `CLAUDE.md`, `README.md`
  oder `CONTRIBUTING.md` liest THEN steht dort, dass Factory-Arbeit in `nothra/dev-factory` stattfindet und per
  Release + Update-PR (`factory-update.yml`, `factory.lock`) nach TCH gelangt. Der Verweis auf das alte
  GitLab-Template in `README.md` ist ersetzt. `git-workflow.md` (übernommen) beschreibt das bereits.
- [ ] **AK429.7** (AK3.2, F6, E3) GIVEN eine lebende projekteigene Datei (außerhalb `factory.lock`, außerhalb
  `docs/specs/`, `tasks/`, `docs/CHANGELOG.md`) WHEN sie `ADR-NNN` ohne Präfix `Factory-` nennt THEN existiert
  `docs/adr/NNN-*.md`. Ein neuer projekteigener Check unter `scripts/project/checks/pre-push.d/` erzwingt das
  fail-closed. Er meldet Datei:Zeile und Verweis und hat einen Test mit Mutationsbeleg. Die heute ~36 Treffer
  sind auf `Factory-ADR-NNN` umgeschrieben, der Check ist auf dem Branch grün.
- [ ] **AK429.8** (AK3.2, AK3.3) GIVEN beide Repos WHEN man `adr-links-check.sh` in TCH und in dev-factory
  (dort lesend am Stand von `main`) ausführt und die Links beider Lessons-Indizes
  (`docs/factory/lessons/INDEX.md`, `docs/project/lessons/INDEX.md`, PROJECT-CONTEXT-Tabelle) prüft THEN zeigt
  jeder Verweis auf ein existierendes Ziel. Das Ergebnis steht als Nachweis in der Task-Datei.
- [ ] **AK429.9** (AK3.5) GIVEN T3 ist gemergt WHEN man in TCH eine Datei aus `factory.lock` ändert THEN meldet
  `factory-integrity` die Datei (Nachweis: bestehender Gate-Test bzw. ein lokaler Lauf, in der Task-Datei
  vermerkt).

### Nachweise auf Epic-Ebene (Schritt C, nicht Teil des Merge-Gates von #429)

- AK3.6: Nach dem Merge ist `factory-pipeline` in TCH gelöscht, in dev-factory vorhanden.
- AK3.7 Factory-Seite: Das E4-Issue ist in v0.11.0 erledigt, der TCH-Update-PR ist gemergt, kein übernommener
  Text bietet `factory-pipeline` mehr an.

## Fehlerszenarien

- [ ] **F429.1** Ein Transfer scheitert (Rechte, Rate-Limit) → Schritt A stoppt bei diesem Issue. Die Tabelle
  zeigt, was schon übertragen ist. Kein Issue wird doppelt in dev-factory angelegt (vor einer Wiederholung per
  `gh issue view` prüfen, ob das Issue schon dort ist).
- [ ] **F429.2** `factory-pipeline` fehlt beim Transfer in dev-factory → GitHub verwirft das Label still. Deshalb
  wird es in A.1 zuerst angelegt; AK429.1 prüft es je Issue.
- [ ] **F429.3** (F6) Eine projekteigene Datei verweist auf eine nicht existierende ADR → `adr-links-check` bzw.
  der neue Präfix-Check werden rot (AK429.7/429.8).
- [ ] **F429.4** Das Label `factory-pipeline` wird in TCH vor dem Merge gelöscht, während `aspects_extra` es noch
  führt → Config-Validierung bzw. `start-work.sh --labels` laufen auf einen Fehler. Deshalb wird erst in Schritt C
  gelöscht.

## Offene Fragen

_Keine._ E1–E4 wurden am 2026-12-13 mit dem Entwickler entschieden. Kein ADR-Trigger: Label-Mechanik
(`aspects_extra`) und Verweis-Regel (D8) legt Factory-ADR-063 bereits fest.
