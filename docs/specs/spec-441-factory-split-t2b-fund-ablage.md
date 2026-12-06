# Spec: Factory-Funde ins Factory-Repo und Neuprojekt (T2b)

> **Teil-Spec zu T2** des Epics #424 ([spec-424](spec-424-factory-in-eigenes-repo-auslagern.md)).
> Der Kriterien-Volltext für die Factory-Seite steht unverändert in
> [spec-428](spec-428-factory-versioniert-per-factory-lock-einbinden.md) (Abschnitte „Factory-Funde aus
> Projekt-Arbeit" und „Neues Projekt aufsetzen"); hier stehen der **Schnitt** von T2b und die Kriterien
> der **TCH-Einbindung**. Technische Grundlage: ADR-063 D7, D10 (Factory-ADR, `docs/factory/adr/063-…`).

## Kontext

Seit #428 ist TCH Konsument: Alle Dateien der Seite `factory` (Pfadmenge in `factory.lock`) kommen aus
`nothra/dev-factory` und dürfen in TCH nicht mehr geändert werden – `factory-integrity` würde rot, der
nächste Sync würde die Änderung still überschreiben (Änderungsstopp, spec-428 Q2). Fast alles, was #441
verlangt – Seam `create_factory_issue`, die fünf Skill-Texte, `factory-sync.sh --init`, `templates/`,
`docs/factory/NEW-PROJECT.md` – sind solche Dateien. T2b wird deshalb **wie T2a** geschnitten
(Entscheidung des Entwicklers, 2026-12-04): Die Factory-Arbeit läuft als Tasks im Factory-Repo, #441
bindet danach in TCH ein.

## Schnitt

| Task | Repo | Kriterien (spec-428) |
|---|---|---|
| T2b-1 Fund-Ablage | dev-factory [#91](https://github.com/nothra/dev-factory/issues/91) | AK2.9, AK2.10, AK2.11, AK2.12, AK2.13a, AK2.13b, F8 |
| T2b-2 Neuprojekt | dev-factory [#92](https://github.com/nothra/dev-factory/issues/92) | AK2.7a, AK2.7b, AK2.7c, AK2.7d |
| **T2b-3 TCH-Einbindung = diese Task (#441)** | TCH | AK441.1–AK441.6 (unten) |

**Reihenfolge strikt:** T2b-1 → T2b-2 → **ein** Release mit beiden (nächste freie Nummer, voraussichtlich
`v0.10.0`, festgelegt im Release-PR) → Update-PR in TCH → #441. **Phase 2 von #441 startet erst nach diesem
Release.** In #441 wird nur die Zeile T2b-3 umgesetzt; die übrigen Kriterien gehören den Factory-Tasks und
werden dort in deren eigene Specs übernommen. Den Schnitt hält ein ADR-063-Nachtrag fest, den T2b-1 im
Factory-Repo schreibt (die ADR ist Factory-Datei, in TCH nicht änderbar).

**`v0.9.0` ist nicht Teil von T2b.** Das Release vom 2026-12-04 enthält keine T2b-Inhalte; TCH erhält es
über den regulären Update-PR des Workflows *Factory Update* (täglicher Schedule, T2a-3). Die dort genannten
menschlichen Schritte (Required Checks `factory-integrity` und `task-checkboxes` in `protect-main`,
`OPERATING.md` §0.7/§0.8) gehören zu diesem Update-PR, nicht zu #441. Voraussetzung für #441 ist nur, dass
`v0.9.0` vor dem T2b-Release eingebunden ist.

## Scope

**Inbegriffen (T2b-3):**
- Einbindung des T2b-Release in TCH über den Update-PR
- Token-Recht für die Fund-Ablage aus CI/Stage 3
- Ende-zu-Ende-Nachweis der Fund-Ablage aus einem TCH-Kontext (echt und Fallback)
- Angleichung der projekteigenen Texte an die Zuordnungsregel

**Nicht inbegriffen:**
- Seam, Skill-Texte, `--init`, `templates/`, `NEW-PROJECT.md`, Labels im Factory-Repo (→ dev-factory #91, #92)
- Echtes Wegwerf-Repo für AK2.7c (→ dev-factory #92)
- Einbindung von `v0.9.0` (→ regulärer Update-PR)
- Übertragung vorhandener Issues und Labels `factory-pipeline`/`build-pipeline` (→ T3, #429)
- Bestand von `docs/factory/kleinfunde.md` (Factory-Datei; ob Einträge zu Issues werden, entscheidet #91)

## Akzeptanzkriterien

- [ ] **AK441.1 · Einbindung** GIVEN das T2b-Release ist veröffentlicht WHEN der Update-PR in TCH gemergt ist
  THEN trägt `factory.lock` diese Version, `factory-integrity` ist grün, und TCH hat keine eigene Änderung an
  einer Datei der Seite `factory` (Beleg: Lock-Diff + grüner Check im PR).
- [ ] **AK441.2 · Token-Recht** GIVEN Stage 3 oder CI legt einen Factory-Fund an WHEN `create_factory_issue`
  läuft THEN steht ein Token mit *issues:write* auf `nothra/dev-factory` bereit: **`FACTORY_CREATE_ISSUE_TOKEN`**
  (Environment-Secret `factory-update`, Fine-grained, nur `nothra/dev-factory`, nur Issues) (menschlicher Schritt;
  Beleg: Rechte-Ansicht des Tokens). *Nachtrag 2026-12-06 (Entscheidung Entwickler):* nicht `FACTORY_SYNC_TOKEN` –
  Fine-grained-Rechte gelten für alle gewählten Repos gleich, der Sync-Token bekäme sonst Code-/Workflow-Schreibrecht
  im Factory-Repo. Die Verdrahtung in Seam und `factory-poll.yml` samt `OPERATING.md`-Doku ist Factory-Arbeit:
  [nothra/dev-factory#103](https://github.com/nothra/dev-factory/issues/103).
- [ ] **AK441.3 · Ende-zu-Ende, echt** GIVEN ein Probe-Fund an einer Datei aus `factory.lock` WHEN er aus dem
  TCH-Worktree über `create_factory_issue` abgelegt wird THEN entsteht das Issue in `nothra/dev-factory` mit
  Herkunftsblock (`nothra/tch-gastro-services`, Task-ID 441, PR-Link), die Task-Datei 441 verweist darauf, und
  das Probe-Issue wird danach geschlossen (Anlage nur nach Freigabe des Entwicklers im Chat).
- [ ] **AK441.4 · Fallback in TCH** GIVEN die Factory-Anlage scheitert (z. B. ohne Recht auf `nothra/dev-factory`)
  WHEN ein Skill in TCH einen Factory-Fund ablegt THEN steht der Fund mit Warnung im Abschnitt
  „Factory-Funde (nicht übertragen)" der Task-Datei, der Aufruf endet mit Exit 0 und leerem stdout, und
  **nichts** landet in einer Datei aus `factory.lock` (Beleg: Probelauf mit entzogenem Recht oder Stub, Ausgabe im PR).
- [ ] **AK441.5 · Projekttexte** GIVEN die Zuordnungsregel steht an einer Stelle im Factory-Teil WHEN
  projekteigene Texte (`CLAUDE.md`, `docs/factory/PROJECT-CONTEXT.md`, `docs/project/kleinfunde.md`,
  `docs/project/lessons/INDEX.md`) über die Ablage von Funden oder Learnings sprechen THEN verweisen sie auf diese
  Stelle, und keiner nennt mehr `docs/factory/kleinfunde.md` oder `docs/factory/lessons/` als Schreibziel für
  Funde aus TCH (Beleg: `grep` vorher/nachher im PR).
- [ ] **AK441.6 · Gates unverändert** GIVEN die Einbindung WHEN Pipeline, ausgelieferte Self-Test-Suite und
  App-Gates in TCH laufen THEN sind sie grün, inklusive der neuen Fälle aus #91/#92, und die Namen der
  Required Checks bleiben unverändert.

## Fehlerszenarien

- [ ] **F441.1** Das T2b-Release fehlt noch oder ist nicht eingebunden → `/implement` für #441 startet nicht
  (Preflight-Hinweis in der Task-Datei); kein lokaler Nachbau von Factory-Dateien in TCH.
- [ ] **F441.2** Zwischen Update-PR und Merge von #441 ändert ein anderer TCH-PR eine Datei der Seite
  `factory` → `factory-integrity` rot; die Änderung geht als Issue ins Factory-Repo, nicht in TCH (vgl. FS-T2.5).
- [ ] **F441.3** Der Probe-Fund aus AK441.3 enthält einen Credential-Treffer oder eine E-Mail-Adresse → der Seam
  lehnt ab, nichts wird gesendet (Verhalten aus AK2.13a/b, hier nur nicht absichtlich auslösen).

## Offene Fragen

- [x] **Q1 · Schnitt** → entschieden 2026-12-04: wie T2a (zwei Factory-Tasks #91/#92, #441 = TCH-Einbindung).
- [x] **Q2 · `v0.9.0`** → nicht Teil von T2b, kommt über den regulären Update-PR (siehe „Schnitt").
- [ ] **Q3 · Release-Nummer** des T2b-Release – festgelegt im Release-PR von dev-factory (MINOR, voraussichtlich `v0.10.0`).
- [ ] **Q4 · Wegwerf-Repo (AK2.7c)** – öffentlich oder privat, Freigabe im Chat; wird in #92 entschieden, nicht hier.

## Zuordnung zum Epic

| Epic-AK | Ort |
|---|---|
| AK2.7 | spec-428 AK2.7a–d → dev-factory #92 |
| AK2.9–AK2.13, F8 | spec-428 AK2.9–AK2.13b, F8 → dev-factory #91 |
| neu | AK441.1–AK441.6, F441.1–F441.3 (diese Spec) |
