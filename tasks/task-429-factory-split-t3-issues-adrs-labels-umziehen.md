# Task 429: factory-split-t3-issues-adrs-labels-umziehen

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
T3 des Epics #424: Die offenen `factory-pipeline`-Issues werden nach `nothra/dev-factory` übertragen, geschlossen oder in TCH belassen (Entscheidungsliste in der Spec). TCH bekommt das projekteigene Label `build-pipeline`. Unpräfixierte Factory-ADR-Verweise in lebenden projekteigenen Dateien werden zu `Factory-ADR-NNN` und von einem Check bewacht. Die Doku verweist für Factory-Arbeit auf dev-factory.

Spec: [`docs/specs/spec-429-factory-split-t3-issues-adrs-labels-umziehen.md`](../docs/specs/spec-429-factory-split-t3-issues-adrs-labels-umziehen.md). **Schritt A** (Transfers/Labels, manuell mit Freigabe) muss **vor** Phase 2 erledigt sein. **Schritt C** (Label in TCH löschen, v0.11.0) folgt nach dem Merge auf Epic-Ebene.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] AK429.1 Schritt A: 10 Issues in dev-factory mit `factory-pipeline`, #288/#290 geschlossen, #454/#357/#178 mit `build-pipeline`, Ziel-Nummern in der Spec-Tabelle
- [x] AK429.2 Neue dev-factory-Issues zu Factory-ADR-040 (Querverweis #321) und zu `factory-pipeline` in Skill-/OPERATING-Texten
- [x] AK429.3 `labels.aspects_extra: [build-pipeline]`, Config-Validierung grün, Projekt-Test belegt Label-Menge (`build-pipeline` ja, `factory-pipeline` nein); harte Ablehnung in `start-work.sh` ist dev-factory#124 (Präzisierung, siehe Spec)
- [x] AK429.4 `PROJECT-CONTEXT.md` → „Projekt-Labels" beschreibt `build-pipeline` (Bedeutung, Anker, Zweifelsregel), der `factory-pipeline`-Abschnitt entfällt
- [x] AK429.5 Keine projekteigene lebende Datei bietet `factory-pipeline` an oder erwartet es
- [x] AK429.6 `CLAUDE.md`, `README.md` und `CONTRIBUTING.md` verweisen für Factory-Arbeit auf `nothra/dev-factory` und den Update-PR, der GitLab-Verweis ist ersetzt
- [x] AK429.7 Neuer Präfix-Check (`scripts/project/checks/pre-push.d/`) mit Test und Mutationsbeleg, ~36 Stellen auf `Factory-ADR-NNN` umgeschrieben, grün
- [x] AK429.8 `adr-links-check.sh` grün in TCH und dev-factory, beide Lessons-Indizes lösen auf (Nachweis hier)
- [x] AK429.9 `factory-integrity` meldet eine Änderung an einer `factory.lock`-Datei (Nachweis hier)

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->

**Nachweise /implement (2026-12-13):**

- **AK429.1/429.2** (lesend per `gh`): nothra/dev-factory#113–#122 offen, alle mit `factory-pipeline` (plus ursprüngliche
  Labels). #123 (Factory-ADR-040 + Kollisions-Gate) verweist auf tch-gastro-services#321, #124 (Skill-/OPERATING-Texte)
  offen. TCH #288/#290 `CLOSED/NOT_PLANNED` mit Kommentar zu Factory-ADR-068. `build-pipeline`: genau #178, #357, #454.
  #321 kommentiert dev-factory#123.
- **AK429.3–429.6:** Projekt-Suite `run-project-tests.sh` 389 grün / 0 rot (Block `#429` in
  `scripts/project/tests/factory-split-t3-tests.sh`), inkl. `config-validation-check` und `label_drift_431`.
  Suche über alle projekteigenen lebenden Dateien (`ownership-check --list project` ohne historische Pfade) nach
  `factory-pipeline`: kein Treffer.
- **AK429.7 Mutationsbeleg:** (a) `app_adr_exists … ||` → `true ||` (Check meldet nie): 6 Tests rot;
  (b) Ausnahme `docs/specs/` → `docs/specs` (zu weit): 1 Test rot (`docs/specs-nicht.md`). Beide zurückgesetzt, grün.
  Check auf dem echten Repo-Stand grün.
- **AK429.8:** `adr-links-check.sh` TCH: 358 Links, kein toter. dev-factory (`main`, frischer Clone): 79 Links, kein
  toter; `docs/factory/lessons/INDEX.md` dort löst auf. **Fund:** `docs/project/lessons/INDEX.md` (Auslagerung #428) hatte
  8 tote Links (`../project/lessons/x.md` aus `docs/project/lessons/`) → auf `x.md` korrigiert; neuer Test prüft die
  relativen Links beider Indizes und der PROJECT-CONTEXT-Tabelle (RED vor dem Fix belegt).
- **AK429.9:** lokaler Lauf `factory-integrity-check.sh`: unverändert rc=0; nach Anhängen einer Zeile an
  `docs/factory/OPERATING.md` rc=1 mit `✗ docs/factory/OPERATING.md: geändert (Hash weicht vom Lock ab)`; danach
  wiederhergestellt.
- **@import-Deckel:** Der neue „Projekt-Labels"-Abschnitt riss den Deckel zunächst um 303 Bytes; verdichtet auf
  37 564 / 38 000 Bytes.

## Offene Fragen
Keine – E1–E4 am 2026-12-13 entschieden (siehe Spec).

## Review-Findings
<!-- Wird durch /review befüllt -->

**Iteration 1 (2026-12-13): NEEDS_REWORK** – 0 kritisch, 4 wichtig, 11 Nitpicks; Details in
[`review-429.md`](review-429.md). Wichtig: (1) Doku-Drift CONTRIBUTING-Einleitung/README-Überschrift vs. dev-factory,
(2) fehlende Tests für `App-ADR-` und CHANGELOG-Anker, (3) `TMP_429` ohne `trap`, (4) `dead_md_links_429` grün bei
fehlender Datei. Out-of-Scope (unter Schwelle, nur notiert): `TMP_RT`/`TMP_DF` in `run-project-tests.sh` ebenfalls ohne `trap`.

**Rework Iteration 1 (/implement, 2026-12-13):** alle 4 wichtigen Findings behoben, dazu Nitpicks 1–4 (stderr von
`ownership-check` getrennt, Exit-2-Grenze kommentiert, `HIT_PARTS` in den Kopf, Kommentar gekürzt). Neue Tests:
Rest-Begriffe des alten Templates in README/CONTRIBUTING (RED vor dem Doku-Fix belegt), 3b `docs/CHANGELOG.md.bak`,
3c `App-ADR-998`, Existenz der Indexdateien; `dead_md_links_429` meldet `Datei:Zeile:Ziel`; `TMP_429` per
`trap` (EXIT/INT/TERM, vorherige Traps danach wiederhergestellt). **Mutationsbelege:** `$`-Anker aus
`HISTORICAL_PATHS` entfernt → 3b rot; `-` aus der Präfix-Klasse entfernt → 3c (und 1, 5) rot; nicht existierende
Indexdatei → Existenz-Assertion rot. Alle zurückgesetzt. **Zusatzfund:** `adr-links-check.sh` meldete die
App-ADR-Fixture-Zeile des Präfix-Check-Tests (Nummer 014 unter dem App-ADR-Verzeichnis) als toten Link (schon im Commit `10cefb5`; läuft nicht im lokalen pre-push, AK429.8 verlangt ihn
aber grün) → Pfad zur Laufzeit gebaut. Stand: `run-project-tests.sh` 401 grün / 0 rot, `adr-prefix-check` grün, `adr-links-check` grün
(358), `import-context-limit` grün (37 564 / 38 000 Bytes). Offen gelassene Nitpicks (5–11): bewusst nicht in diesem
Rework (Scope/optional), PR-Text-Hinweis zur pre-push-Grenze folgt beim PR.

**Iteration 2 (2026-12-13): NEEDS_REWORK** – 1 kritisch, 0 wichtig, 7 neue Nitpicks; Iteration-1-Findings alle als
behoben bestätigt. Kritisch: die Rework-Notiz oben nennt den Fixture-Pfad wörtlich und macht `adr-links-check` selbst
rot (1 toter Link von 359, AK429.8). Out of Scope angelegt: #461 (`Factory-ADR-NNN` gegen `docs/factory/adr/` prüfen,
Factory-ADR-063 D8).

**Rework Iteration 2 (/implement, 2026-12-13):** Rework-Notiz umformuliert, sie nennt den Fixture-Pfad nicht mehr als
Markdown-Code mit ADR-Pfad. `adr-links-check` danach grün (358 geprüft, kein toter Link). Kein neuer Test: der Check selbst
ist der Wächter (AK429.8); die 7 Nitpicks aus Iteration 2 bleiben bewusst offen (optional, siehe `review-429.md`).

**Iteration 3 (2026-12-13): APPROVED** – 0 kritisch, 0 wichtig; kritisches Finding aus Iteration 2 als behoben
bestätigt. Gates grün: `adr-links-check` (358), `adr-prefix-check`, `routes-doc-check`, `import-context-limit`,
`factory-integrity`, `run-project-tests.sh` 401 grün / 0 rot. Nitpicks bleiben optional.

**/test (2026-12-13):** Keine Testlücke gefunden, keine neuen Tests nötig. `run-project-tests.sh` 401 grün / 0 rot;
`adr-prefix-check`, `adr-links-check` (358) und `factory-integrity` (139 Dateien) grün. AK429.3–429.8 sind durch den
Block `#429` in `factory-split-t3-tests.sh` abgedeckt (Happy Path, Fail-closed, Grenzfälle, Mutationsbelege oben).
AK429.1/429.2/429.9 sind GitHub-Zustand bzw. Factory-Gate und stehen als manuelle Nachweise oben. Coverage: einzige
App-Änderung ist ein Kommentar in `app/api/health/route.ts`, keine Logik, daher kein App-Coverage-Lauf nötig.

**/refactor (2026-12-13):** Diff gegen Checkliste geprüft (Naming, Funktionslänge, Duplikation, Magic Strings –
Regexe und Pfade stehen bereits als benannte Konstanten im Kopf von `adr-prefix-check.sh`). Einzige Änderung: Fehlermeldung
„ownership-check … gescheitert“ → „… ist gescheitert“ (Wortlaut, kein Verhalten). `run-project-tests.sh` 401 grün / 0 rot,
`adr-prefix-check` und `adr-links-check` (358) grün. Kein Fund außerhalb des Diffs.

**/security-review (2026-12-13): PASSED** – 0 kritisch, 0 wichtig, 3 optionale Hinweise (Exit-Codes ≥ 124 von
`xargs`/`grep` im `adr-prefix-check`, fehlende `mktemp`-Prüfung in der Test-Fixture, Gate-Steuerung über Env-Vars nur
lokal relevant). Kein Out-of-Scope-Fund. Details in [`security-429.md`](security-429.md).

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

**/codify (2026-12-13):** Eine neue Projekt-Lesson (`docs/project/lessons/repo-werkzeuge.md`, Link-/Pfad-Gate über
lebende Dateien) samt Index-Zeile und erweitertem Trigger; keine Factory-Lesson, kein neues Issue. Report:
[`codify-429.md`](codify-429.md).

**PR-Shepherd (2026-12-13):** Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

---
Branch: `feature/429-factory-split-t3-issues-adrs-labels-umziehen`
Erstellt: 2026-12-13 06:05
