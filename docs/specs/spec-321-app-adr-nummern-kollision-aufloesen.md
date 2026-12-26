# Spec: Doppelte App-ADR-Nummern auflösen (027, 032) + Kollisions-Gate

## Kontext

In `docs/adr/` sind die Nummern 027 und 032 je zweimal vergeben. Ein Verweis `ADR-027` oder `ADR-032` ist damit
mehrdeutig, und die Regel „PR ändert die Mechanik einer ADR → ADR mitpflegen" greift ins Leere. Ursache: Parallele
Branches leiten die Nummer aus „höchste vorhandene + 1" ab. Der zweite Merge erzeugt keinen Konflikt, weil sich
die Dateinamen im Slug unterscheiden. Kein Gate fängt das für `docs/adr/` ab.

Grundlage: Issue #321 samt den Kommentaren vom 2026-12-13 (Scope nach dem Factory-Split).

## Scope

**Inbegriffen:**

- Umnummerierung der je später auf `main` gelandeten ADR, Verweis-Sweep, datierter Nachtrag
- Kollisions-Check für `docs/adr/` als Projekt-Check, mit Tests
- `docs/adr/README.md`: Index und Nummerierungsregel
- Projekteigene Verweise auf den Idempotenz-Seam: Factory-ADR 040 → 069 (Entscheidung Entwickler 2026-12-26,
  Erweiterung gegenüber dem Issue-Kommentar vom 2026-12-13, weil es derselbe Verweis-Sweep ist)

**Nicht inbegriffen:**

- Die Factory-ADRs selbst und alles unter `docs/factory/` (erledigt in nothra/dev-factory#123); Dateien aus
  `factory.lock` bleiben unverändert
- Inhaltliche Änderungen an den ADRs, neues App-Verhalten
- Schließen von Lücken in der Nummernfolge
- Alte PR-/Issue-Kommentare und Commit-Messages auf GitHub (dafür der Nachtrag, AK4)

## Zuordnung

Die zuerst auf `main` gelandete ADR behält ihre Nummer.

| Bisher | ADR | Auf `main` seit | Neu |
|---|---|---|---|
| 027 | Verzehr-Zusammenfassung – drei Kategorien (#138) | 2026-07-17 (`fb0e2b9`) | bleibt 027 |
| 027 | Größe anzeigen & gleichnamige Artikel gruppieren (#137) | 2026-07-18 (`8d28f88`) | **063** |
| 032 | Session-Rotation nur bei mutierenden Requests (#170) | 2026-07-19, 16:07 UTC (`488ce70`) | bleibt 032 |
| 032 | Deploy-Freeze bei rotem Gate (#173) | 2026-07-19, 18:54 UTC (`031a268`) | **064** |

063 und 064 sind Stand 2026-12-26 auf keinem Branch belegt. Landet vor dem Merge eine andere ADR mit einer dieser
Nummern auf `main`, rücken die neuen Nummern auf die dann nächsten freien.

**Bedeutung der vorhandenen Verweise** (Stand 2026-12-26, vor der Umsetzung erneut suchen):

| Verweis | Wird neu nummeriert | Bleibt |
|---|---|---|
| ADR-027 | `app/_verzehr/ArtikelListe.test.tsx`, `app/_verzehr/artikel-anzeige.ts`, ADR-050, `spec-137`, `tasks/*-137*`, `tasks/review-59.md` und `tasks/task-59-*` (Form `ADR-026/027`) | `app/_verzehr/summen*.ts`, `app/veranstaltung/kassierSummen.ts`, ADR-025, ADR-033, `tasks/*-138*` |
| ADR-032 | `deploy-gate.yml`, `deploy-freeze-release.yml`, `README.md`, `scripts/project/deploy-freeze*.sh`, `run-project-tests.sh`, `spec-426` (Form `ADR-015/017/032-deploy-freeze`), `spec-429` (Zeile #178), `tasks/*-173*`, `tasks/*-432*` | `proxy.ts`, `lib/prefetch-session.ts` (je mit Test), `docs/project/lessons/next-auth.md`, `spec-297`, `tasks/*-170*`, `tasks/task-297-*` |
| ADR-040 (Factory) | `tasks/*-207*`, `tasks/task-286-*` → 069 | alle übrigen: `spec-212/-239/-261/-298/-334`, `tasks/*-212*`, `-214`, `-261`, `-298`, `-310`, `-312`, `-319`, `-365`; ebenso Texte über die Dublette (`spec-426`, `spec-429`, `spec-461`, `tasks/task-429-*`) |

## Akzeptanzkriterien

- [ ] **AK1 – Nummern eindeutig:** GIVEN die doppelten Nummern 027 und 032 WHEN die Task umgesetzt ist THEN trägt
      jede ADR in `docs/adr/` eine eigene Nummer gemäß Tabelle „Zuordnung", Dateiname und H1 stimmen überein, und
      die Git-Historie der umbenannten Dateien bleibt nachverfolgbar (als Umbenennung erkannt).
- [ ] **AK2 – Verweise richtig:** GIVEN Verweise auf eine umnummerierte ADR (Pfad-Link, `ADR-NNN`, `ADR NNN`,
      Sammelform `ADR-NNN/NNN`) in getrackten Projektdateien, auch in Code, Workflows und Tests WHEN die Task
      umgesetzt ist THEN nennen sie die neue Nummer, Verweise auf die behaltene ADR sowie `Factory-ADR-NNN` sind
      unverändert, und kein Link ist verwaist. Nachweis: Grep-Belege im PR-Body, jeder verbliebene Treffer zu
      027/032 ist zugeordnet.
- [ ] **AK3 – Historie bleibt lesbar:** GIVEN Dokumente zu abgeschlossenen Vorgängen (`tasks/**`, `docs/specs/**`)
      WHEN dort eine umnummerierte ADR gemeint ist THEN ändert sich nur die Nummer, nicht der beschriebene Vorgang.
      Stellen, die die Dublette selbst beschreiben (`spec-426` Bestandsaufnahme und Seitentabelle, `spec-429` zu
      #321), bleiben unverändert.
- [ ] **AK4 – Nachtrag:** GIVEN eine umnummerierte ADR WHEN jemand über einen alten PR-Kommentar kommt THEN steht
      in der ADR ein datierter Nachtrag „vormals ADR-0NN, umnummeriert wegen Nummernkollision (#321)". Der übrige
      Inhalt ist bis auf H1 und Verweise unverändert.
- [ ] **AK5 – Gate rot bei Kollision:** GIVEN zwei getrackte ADRs mit derselben Nummer in `docs/adr/` WHEN der
      Push-Gate läuft THEN schlägt er fehl und nennt die Nummer und alle betroffenen Dateien.
- [ ] **AK6 – Gate grün ohne Kollision:** GIVEN eindeutige Nummern, auch mit Lücken WHEN der Push-Gate läuft THEN
      besteht der Check. Dieselbe Nummer in `docs/adr/` und `docs/factory/adr/` ist keine Kollision
      (Factory-ADR-063 D8).
- [ ] **AK7 – Auch in CI wirksam:** GIVEN der Hook wurde umgangen (`--no-verify`) WHEN CI für einen PR mit doppelter
      Nummer in `docs/adr/` läuft THEN wird der Required Check `test` rot.
- [ ] **AK8 – Tests mit Mutationsbeleg:** GIVEN die Projekt-Suite WHEN sie läuft THEN deckt sie AK5, AK6 und die
      Fehlerszenarien ab, und ein testweise angelegtes Duplikat macht sie nachweislich rot.
- [ ] **AK9 – Regel und Index:** GIVEN `docs/adr/README.md` WHEN jemand eine ADR anlegt THEN benennt die Datei die
      Kollisionsgefahr bei parallelen Worktrees, den Check und das Vorgehen (die später gemergte ADR rückt auf die
      nächste freie Nummer). Der Index führt 063 und 064 in Nummernfolge, der Hinweis auf bekannte Dubletten entfällt.
- [ ] **AK10 – Factory-ADR 040 → 069:** GIVEN Verweise in projekteigenen Dateien auf den Idempotenz-Seam, den die
      Factory seit v0.12.0 als 069 führt WHEN die Task umgesetzt ist THEN nennen sie 069, Verweise auf die
      Endzustands-Verifikation bleiben bei 040, und `scripts/checks/adr-links-check.sh` meldet keinen toten Link
      (heute zwei, beide in `tasks/task-207-*`, Zeile 44). Keine Datei aus `factory.lock` ändert sich.

## Fehlerszenarien

- [ ] **FS1:** Die ADR-Dateien sind nicht bestimmbar (kein Git-Repo, Verzeichnis fehlt, keine ADR gefunden) → Check
      schlägt fehl (fail-closed), kein „0 ADRs, alles gut".
- [ ] **FS2:** Eine Nummer ist mehr als zweimal vergeben oder mehrere Nummern kollidieren → alle werden in einem
      Lauf gemeldet.
- [ ] **FS3:** Dateien ohne Nummernpräfix (`README.md`) und ungetrackte Entwürfe lösen keinen Fehler aus.

## Offene Fragen

Keine.

> **Bekannte Grenze:** Zwei parallele PRs mit derselben Nummer sind jeder für sich grün. Der Check meldet die
> Kollision erst, wenn der zweite Branch auf den neuen `main` rebast ist bzw. CI gegen diesen Stand läuft.
