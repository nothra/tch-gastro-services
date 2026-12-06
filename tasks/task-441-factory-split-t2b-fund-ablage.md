# Task 441: factory-split-t2b-fund-ablage

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [ ] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Teil-Task T2b des Epics #424, **T2b-3 · TCH-Einbindung** (Schnitt wie T2a, Entscheidung 2026-12-04).
Die Factory-Arbeit läuft vorher in `nothra/dev-factory`: [#91](https://github.com/nothra/dev-factory/issues/91)
(Fund-Ablage, AK2.9–AK2.13b, F8) und [#92](https://github.com/nothra/dev-factory/issues/92) (Neuprojekt, AK2.7a–d),
danach **ein** Release. **Phase 2 / `/implement` erst nach diesem Release und seinem Update-PR in TCH.**
Spec: [spec-441](../docs/specs/spec-441-factory-split-t2b-fund-ablage.md); Kriterien-Volltext der Factory-Seite:
[spec-428](../docs/specs/spec-428-factory-versioniert-per-factory-lock-einbinden.md); Technik: ADR-063 D7, D10.

## Akzeptanzkriterien
> Volltext in spec-441. **Nur T2b-3**; die Factory-Kriterien gehören dev-factory #91/#92.
- [x] AK441.1 Einbindung: `factory.lock` trägt das T2b-Release, `factory-integrity` grün, keine TCH-Änderung an Factory-Dateien
- [ ] AK441.2 Token-Recht: `FACTORY_SYNC_TOKEN` (Environment `factory-update`) hat *issues:write* auf `nothra/dev-factory` (menschlich)
- [ ] AK441.3 Ende-zu-Ende echt: Probe-Fund aus TCH landet mit Herkunftsblock in dev-factory, Task-Datei verweist, Probe-Issue geschlossen (Freigabe im Chat)
- [ ] AK441.4 Fallback: gescheiterte Anlage → Abschnitt „Factory-Funde (nicht übertragen)", Exit 0, leeres stdout, nichts in Lock-Dateien
- [x] AK441.5 Projekttexte verweisen auf die eine Zuordnungsregel; kein TCH-Text nennt Factory-Dateien als Schreibziel für Funde
- [ ] AK441.6 Pipeline, ausgelieferte Self-Tests und App-Gates grün; Required-Check-Namen unverändert
- [x] F441.1 Ohne eingebundenes T2b-Release kein `/implement`, kein lokaler Nachbau
- [ ] F441.2 Factory-Datei-Änderung eines anderen PR vor dem Merge → Issue ins Factory-Repo
- [ ] F441.3 Probe-Fund mit Credential/E-Mail wird vom Seam abgelehnt

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
- **ADR-Trigger-Check (2026-12-06):** keiner – reine Einbindung + Projekttexte; Technik steht in Factory-ADR-063 D7/D10
  und dessen Nachtrag 2026-12-05 (E42–E50).
- **F441.1 / Q3 (2026-12-06):** T2b-Release = **`v0.10.0`** (dev-factory #91 geschlossen 2026-12-05, #92 2026-12-06);
  eingebunden über den Update-PR #459 (gemergt 2026-12-06), vor Beginn von `/implement`. Kein lokaler Nachbau.
- **AK441.1:** `factory.lock` → `"version": "v0.10.0"`, Commit `62afb53`. PR #459 berührt nur Dateien aus `factory.lock`
  (60 Dateien, alle Seite `factory`); `factory-integrity`, `factory-self-test`, `task-checkboxes`, `lint`, `test` grün.
- **AK441.5 – grep vorher/nachher** (`grep -nE "docs/factory/kleinfunde|docs/factory/lessons|factory\.lock → Factory"`
  über `CLAUDE.md`, `docs/factory/PROJECT-CONTEXT.md`, `docs/project/kleinfunde.md`, `docs/project/lessons/INDEX.md`):
  - vorher: `docs/project/kleinfunde.md:8` nannte `docs/factory/kleinfunde.md` als Ort für Factory-Funde;
    `PROJECT-CONTEXT.md:190f.` und `docs/project/lessons/INDEX.md:10` leiteten die Ablage selbst her
    („Datei in `factory.lock` → Factory[-Lesson]") statt auf die Regel zu verweisen.
  - nachher: alle drei verweisen auf `docs/factory/guidelines/git-workflow.md` → „Fund-Ablage: Factory oder Projekt"
    und nennen für die Factory-Seite das Issue im Factory-Repo (`kleinfund` / `lesson-vorschlag`). Verbleibende
    Nennungen von `docs/factory/kleinfunde.md`/`docs/factory/lessons/` sind Lese-/Schema-Verweise, kein Schreibziel.
    `CLAUDE.md` spricht nicht über Fund-Ablage (keine Änderung). Import-Deckel danach: 694/750 Zeilen, 37806/38000 Bytes.
  - **Nachtrag Review-Runde 1:** die Köpfe der vier Projekt-Lessons
    `docs/project/lessons/{testing,code-style,build-tooling,factory-workflow}.md:6-8` leiteten die Ablage ebenfalls selbst
    her („Datei in `factory.lock` → `docs/factory/lessons/`") – jetzt gleicher Verweis-Wortlaut wie `INDEX.md:10f.`;
    Zeile 5 zeigt auf `INDEX.md` statt auf `PROJECT-CONTEXT.md` (#428). `kleinfunde.md:4f.` bestimmt die Seite nicht mehr
    selbst. grep `in .factory\.lock. steht|→ .docs/factory/lessons` über `docs/project`, `CLAUDE.md`, `PROJECT-CONTEXT.md`:
    **0 Treffer**. Nicht angefasst (kein Schreibziel, nur veraltete #428-Formulierung in Zeile 5/7):
    `db-drizzle.md`, `frontend-react.md`, `next-auth.md`, `repo-werkzeuge.md`.
- **AK441.6 (lokal, 2026-12-06):** `pre-commit.sh` und `pre-push.sh` grün (1769 Tests, Typecheck, Format, Routen-Doku,
  Ownership 1341 Dateien); ausgelieferte Self-Test-Suite `run-tests.sh`: **3330 grün, 0 rot** inkl. Gruppen
  `factory-lock-91-tests` und `factory-lock-92-tests`. Keine Workflow-Datei geändert → Required-Check-Namen unverändert.
  Offen: CI-Lauf auf dem PR.
- **Offen, menschlich / Freigabe:** AK441.2 (Token-Recht `FACTORY_SYNC_TOKEN` → *issues:write* auf `nothra/dev-factory`),
  AK441.3 (echte Probe-Anlage erst nach Freigabe im Chat und sobald der PR existiert – sonst steht im Herkunftsblock
  `unbekannt` statt PR-Link), AK441.4 (Fallback-Probelauf mit `gh`-Stub, Skript `scripts/probe-f8.tmp.sh`, wartet auf
  Ausführungs-Freigabe).

- **/test (2026-12-06):** kein Produktionscode geändert (nur Doku/Lock) → keine neuen Tests nötig. `pnpm test:coverage`:
  1769 grün, 112 übersprungen (DB-Tests ohne dotenv, bekannt), Coverage Stmts 93,4 % / Branches 98,17 % / Lines 93,16 % (≥ 80 %).
  AK441.5-grep: 0 Treffer; `import-context-limit-check` 694/750 Zeilen; `factory-integrity` grün (139 Dateien, v0.10.0).
  AK441.2/.3/.4 bleiben menschlich bzw. Freigabe-pflichtig (kein Testthema).

- **/refactor (2026-12-06):** Diff ist reine Doku/Lock (kein Code) → kein Refactoring nötig, kein neues Verhalten. Die vier
  Lesson-Köpfe (`testing`/`code-style`/`build-tooling`/`factory-workflow`) sind wortgleich zu `INDEX.md`; keine Duplikation
  oder Drift im Diff. Out-of-Scope-Fund (#428-Drift in vier weiteren Köpfen) steht bereits in `docs/project/kleinfunde.md`.

## Offene Fragen
- ~~Release-Nummer des T2b-Release~~ → `v0.10.0` (siehe Technische Notizen)
- `v0.9.0` kommt vorher über den regulären Update-PR (nicht Teil dieser Task)

## Review-Findings
<!-- Wird durch /review befüllt -->
- **Runde 1 (2026-12-06): NEEDS_REWORK** – 1 kritisch, 1 wichtig, 2 Nitpicks; Details in [`review-441.md`](review-441.md).
  Kern: die Köpfe der vier Projekt-Lessons (`docs/project/lessons/{testing,code-style,build-tooling,factory-workflow}.md:6-8`)
  nennen noch `docs/factory/lessons/` als Schreibziel (AK441.5).
  - Behoben 2026-12-06: kritisches Finding, wichtiges Finding (AK441.5-Haken nach Fix bestätigt) und beide Nitpicks.
- **Runde 2 (2026-12-06): APPROVED** – Runde-1-Fixes nachgeprüft, keine neuen Findings im Scope. Out-of-Scope:
  #428-Drift in den Köpfen von `db-drizzle`/`frontend-react`/`next-auth`/`repo-werkzeuge` → `docs/project/kleinfunde.md`.

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/441-factory-split-t2b-fund-ablage`
Erstellt: 2026-12-04 20:49
