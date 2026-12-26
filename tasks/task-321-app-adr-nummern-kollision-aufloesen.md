# Task 321: app-adr-nummern-kollision-aufloesen

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Die doppelt vergebenen App-ADR-Nummern 027 und 032 auflösen (→ 063, 064), alle Verweise nachziehen und eine
Wiederholung per Projekt-Check verhindern. Dazu projekteigene Verweise auf den Idempotenz-Seam von Factory-ADR 040
auf 069 nachziehen. Kein neues App-Verhalten.

Spec: [spec-321](../docs/specs/spec-321-app-adr-nummern-kollision-aufloesen.md) – dort auch die Zuordnung alter und
neuer Nummern und die Bedeutung jedes vorhandenen Verweises.

## Akzeptanzkriterien
- [x] **AK1 – Nummern eindeutig:** GIVEN die doppelten Nummern 027 und 032 WHEN die Task umgesetzt ist THEN trägt
      jede ADR in `docs/adr/` eine eigene Nummer gemäß Tabelle „Zuordnung", Dateiname und H1 stimmen überein, und
      die Git-Historie der umbenannten Dateien bleibt nachverfolgbar (als Umbenennung erkannt).
- [x] **AK2 – Verweise richtig:** GIVEN Verweise auf eine umnummerierte ADR (Pfad-Link, `ADR-NNN`, `ADR NNN`,
      Sammelform `ADR-NNN/NNN`) in getrackten Projektdateien, auch in Code, Workflows und Tests WHEN die Task
      umgesetzt ist THEN nennen sie die neue Nummer, Verweise auf die behaltene ADR sowie `Factory-ADR-NNN` sind
      unverändert, und kein Link ist verwaist. Nachweis: Grep-Belege im PR-Body, jeder verbliebene Treffer zu
      027/032 ist zugeordnet.
- [x] **AK3 – Historie bleibt lesbar:** GIVEN Dokumente zu abgeschlossenen Vorgängen (`tasks/**`, `docs/specs/**`)
      WHEN dort eine umnummerierte ADR gemeint ist THEN ändert sich nur die Nummer, nicht der beschriebene Vorgang.
      Stellen, die die Dublette selbst beschreiben (`spec-426` Bestandsaufnahme und Seitentabelle, `spec-429` zu
      #321), bleiben unverändert.
- [x] **AK4 – Nachtrag:** GIVEN eine umnummerierte ADR WHEN jemand über einen alten PR-Kommentar kommt THEN steht
      in der ADR ein datierter Nachtrag „vormals ADR-0NN, umnummeriert wegen Nummernkollision (#321)". Der übrige
      Inhalt ist bis auf H1 und Verweise unverändert.
- [x] **AK5 – Gate rot bei Kollision:** GIVEN zwei getrackte ADRs mit derselben Nummer in `docs/adr/` WHEN der
      Push-Gate läuft THEN schlägt er fehl und nennt die Nummer und alle betroffenen Dateien.
- [x] **AK6 – Gate grün ohne Kollision:** GIVEN eindeutige Nummern, auch mit Lücken WHEN der Push-Gate läuft THEN
      besteht der Check. Dieselbe Nummer in `docs/adr/` und `docs/factory/adr/` ist keine Kollision
      (Factory-ADR-063 D8).
- [x] **AK7 – Auch in CI wirksam:** GIVEN der Hook wurde umgangen (`--no-verify`) WHEN CI für einen PR mit doppelter
      Nummer in `docs/adr/` läuft THEN wird der Required Check `test` rot.
- [x] **AK8 – Tests mit Mutationsbeleg:** GIVEN die Projekt-Suite WHEN sie läuft THEN deckt sie AK5, AK6 und die
      Fehlerszenarien ab, und ein testweise angelegtes Duplikat macht sie nachweislich rot.
- [x] **AK9 – Regel und Index:** GIVEN `docs/adr/README.md` WHEN jemand eine ADR anlegt THEN benennt die Datei die
      Kollisionsgefahr bei parallelen Worktrees, den Check und das Vorgehen (die später gemergte ADR rückt auf die
      nächste freie Nummer). Der Index führt 063 und 064 in Nummernfolge, der Hinweis auf bekannte Dubletten entfällt.
- [x] **AK10 – Factory-ADR 040 → 069:** GIVEN Verweise in projekteigenen Dateien auf den Idempotenz-Seam, den die
      Factory seit v0.12.0 als 069 führt WHEN die Task umgesetzt ist THEN nennen sie 069, Verweise auf die
      Endzustands-Verifikation bleiben bei 040, und `scripts/checks/adr-links-check.sh` meldet keinen toten Link
      (heute zwei, beide in `tasks/task-207-*`, Zeile 44). Keine Datei aus `factory.lock` ändert sich.

### Fehlerszenarien

- [x] **FS1:** Die ADR-Dateien sind nicht bestimmbar (kein Git-Repo, Verzeichnis fehlt, keine ADR gefunden) → Check
      schlägt fehl (fail-closed), kein „0 ADRs, alles gut".
- [x] **FS2:** Eine Nummer ist mehr als zweimal vergeben oder mehrere Nummern kollidieren → alle werden in einem
      Lauf gemeldet.
- [x] **FS3:** Dateien ohne Nummernpräfix (`README.md`) und ungetrackte Entwürfe lösen keinen Fehler aus.

## Technische Notizen
- Kein ADR-Trigger: Umbenennung plus Check nach vorhandenem Muster, `/architecture` entfällt.
- Ablageorte laut Issue-Kommentar 2026-12-13: Check unter `scripts/project/checks/pre-push.d/`, Tests unter
  `scripts/project/tests/`. Vorbild: `scripts/checks/adr-number-collision-check.sh` (Factory, prüft fest nur
  `docs/factory/adr/`, hier nicht änderbar).

### Implementierung (2026-12-26)
- **Check:** `app-adr-number-check.sh` (Exit 1 = Kollision, 2 = ADRs nicht bestimmbar). Strenger als das Factory-Vorbild:
  „keine ADR gefunden" ist rot (FS1). Dieselbe Datei in mehreren Konflikt-Stages (Rebase) zählt nicht als Kollision.
- **CI (AK7):** `app-adr-number-tests.sh` fährt den Check in der Projekt-Suite auch gegen den echten Baum; die Suite läuft
  im Required Check `test`.
- **Mutationsbeleg (AK8):** Mit den noch vorhandenen echten Dubletten 027 und 032 war die Projekt-Suite rot (488 grün,
  2 rot: Kollision und Index), der Push-Gate ebenso; er nannte beide Nummern und alle vier Dateien.
- **Verbliebene Treffer 027/032 (AK2):** Verzehr-Summen (`app/_verzehr/summen*`, `kassierSummen.ts`, ADR-025, ADR-033,
  Task 138), Session-Rotation (`proxy.ts`, `lib/prefetch-session.ts` je mit Test, `next-auth.md`, `spec-297`, Tasks 170
  und 297), Texte über die Dublette (`spec-426`, `spec-429`, `docs/adr/README.md`) sowie die Nachträge in 063 und 064.
- **Mehrdeutigkeit im Archiv:** Ältere Specs und Tasks (#424–#441) schreiben die Factory-ADR 063 ohne Präfix. Seit es
  eine App-ADR 063 gibt, ist das nur noch am Link bzw. Kontext erkennbar. Bewusst unverändert (nicht im Scope).

- **Nacharbeit nach Review-Runde 1:** Altdateien 027 „Größe anzeigen" und 032 „Deploy-Freeze" entfernt, Git erkennt beide
  Umbenennungen (96 % und 97 %). Fixture-Pfade im Test setzen sich zur Laufzeit zusammen, sonst hätte
  `adr-links-check.sh` sie nach dem Tracken als tote Links gemeldet. Projekt-Suite im Zielzustand: 490 grün, 0 rot.
- **Nicht übernommen:** `ls-files -z` im Check (Nitpick). Das Verhalten ist auch so fail-closed und getestet.

## Offene Fragen
Keine.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

Coverage (2026-12-26): 93,21 % Zeilen, 98,18 % Branches (`pnpm test:coverage`, 112 Tests übersprungen). Offen: Die
Mutationsläufe zu den in `/test` ergänzten Assertions sind nicht ausgeführt (fehlende Freigabe), nur durch Lesen geprüft.

## Refactoring
Check und Tests unverändert in Code und Verhalten. Nur Lesbarkeit: Absatz in `docs/adr/README.md` umbrochen und
geteilt, Warum-Kommentar zum Link-Check in `app-adr-number-tests.sh`. Projekt-Suite vorher und nachher 498 grün, 0 rot.

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->
Report: [codify-321](codify-321.md).

PR-Shepherd 2026-12-26: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

---
Branch: `fix/321-app-adr-nummern-kollision-aufloesen`
Erstellt: 2026-12-26 17:40
