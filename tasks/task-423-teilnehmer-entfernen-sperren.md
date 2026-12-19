# Task 423: teilnehmer-entfernen-sperren

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Eine Teilnehmerzeile einer offenen Veranstaltung lässt sich nicht mehr entfernen, solange zu ihr
Verzehr (Menge > 0), ein kassierter Betrag (auch 0 €) oder eine Auslage des Teilnehmers in dieser
Veranstaltung erfasst ist. Der Entfernen-Dialog nennt die Gründe schon beim Öffnen und bietet dann
nur „Schließen“ an, und die Server-Action lehnt mit denselben Gründen ab.
Spec: [`docs/specs/spec-423-teilnehmer-entfernen-sperren.md`](../docs/specs/spec-423-teilnehmer-entfernen-sperren.md).

## Akzeptanzkriterien
<!-- Von /requirements befüllt; Volltext in der Spec -->
- [x] AK1: Zeile mit Verzehr → Dialog nennt beim Öffnen „Verzehr erfasst“, kein Entfernen-Button, nur „Schließen“
- [x] AK2: Zeile mit kassiertem Betrag (auch 0 €) → Dialog nennt „Geld kassiert“, nur „Schließen“
- [x] AK3: Auslage des Teilnehmers in dieser Veranstaltung → Dialog nennt „Auslage erfasst“, nur „Schließen“
- [x] AK4: Mehrere Gründe → alle, Reihenfolge Verzehr → Kassiert → Auslage
- [x] AK5: Verzehr nur mit Menge 0 sperrt nicht → Bestätigung wie bisher, Zeile entfernbar
- [x] AK6: Zeile ohne Fachdaten → Entfernen wie bisher, Toast „Teilnehmer entfernt“
- [x] AK7: Server lehnt bei Sperrgrund ab (auch manipulierter Request/veraltete Seite), keine Daten verändert
- [x] AK8: Sperrgrund entsteht nach dem Öffnen → Ablehnung mit Grund im Dialog (`role="alert"`), Dialog bleibt offen, kein Toast
- [x] AK9: Auslage in einer anderen Veranstaltung sperrt nicht
- [x] AK10: Texte nach Glossar („<Aktion> nicht möglich: <Grund>.“), mit Teilnehmernamen
- [x] FS1: Ladefehler der Sperrprüfung → keine Bestätigung angeboten (fail-closed)
- [x] FS2: Veranstaltung inzwischen abgeschlossen → bisherige Ablehnung im Dialog
- [x] FS3: Zeile schon anderswo entfernt → bisherige „nicht gefunden“-Ablehnung, Liste neu geladen
- [x] FS4: Langer Name im Sperrhinweis bricht um (375 px)
- [x] FS5: Sperrgrund zurückgenommen + neu geladen → Zeile entfernbar

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
- Kein ADR-Trigger erwartet (Spec OF2). Muster wie `app/veranstaltung/loeschSperren.ts`
  (ADR-058 D3: eine Quelle für Hinweis und Gate). Code-Kommentar „ADR-023 D7: fachlich
  bedingungslos“ an `removeZeileAction` anpassen.
- Umsetzung (/implement): `entfernenSperren` in `loeschSperren.ts` filtert Positionen/Auslagen der
  ganzen Veranstaltung auf die Zeile bzw. ihren Teilnehmer und nutzt dann `loeschSperren` – eine
  Regel für Detailseite (Hinweis) und `removeZeileAction` (Gate). Die Detailseite berechnet die
  Sperren je Zeile aus den ohnehin geladenen Listen (keine Zusatzabfrage); ein Ladefehler bricht die
  Seite ab (FS1). Die Action lädt Zeile (an die `veranstaltungId` gebunden), Positionen und Auslagen
  parallel und lehnt bei Sperre **ohne** `revalidatePath` ab, damit der offene Dialog mit der Meldung
  nicht gegen den Sperrhinweis getauscht wird (AK8). Der falsche Verweis auf „ADR-023 D7“ ist ersetzt.
- AK-Nachweis: Unit-Tests in `loeschSperren.test.ts`, `actions.test.ts` (AK2–AK9, FS2, FS3),
  `ZeilenMenue.test.tsx` (AK1–AK4, AK8, AK10), `ZeileRow.test.tsx`, `[id]/page.test.tsx`. Oberfläche:
  `e2e/teilnehmer-entfernen-sperren.spec.ts` (AK2, AK6, AK8, AK10, FS4, FS5 gegen lokalen Dev-Server,
  Opt-in `E2E_ENTFERNEN_423=1`) – 2/2 grün am 2026-12-19; Regression `veranstaltung-detailseite.spec.ts` 6/6 grün.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
- [x] OF1 (technisch, /implement): Race mit dem Theke-Link. Restrisiko wie spec-352 akzeptieren oder Sperre in die DELETE-Bedingung? Siehe Spec.
  → Entschieden 2026-12-19: Restrisiko akzeptiert, Vor-Checks wie `deleteVeranstaltungAction`.
  Ein `NOT EXISTS` im DELETE schlösse das Fenster unter READ COMMITTED nicht vollständig und
  dupliziert die Sperr-Regel in SQL; Verlust höchstens ein einzelner Theke-Strich. Begründung als
  Kommentar an `removeZeileAction`.

Nicht-ADR 2026-12-19: Entfernen-Sperre als Vor-Check – bewusst kein ADR (Begründung: Muster aus ADR-058 D3, keine Schema-/Abhängigkeitsänderung, Spec OF2).

## Review-Findings
<!-- Wird durch /review befüllt -->
- 2026-12-19, Durchlauf 1: **APPROVED**, 0 kritisch, 0 wichtig, 3 Nitpicks (Sperr-Dialog doppelt zu
  `VeranstaltungLoeschen` → `/refactor`; Glossar-Zeilenverweis `ZeilenMenue.tsx:34` → `:42`;
  veralteter Hinweis nach AK8-Ablehnung bewusst akzeptiert). Details: [`review-423.md`](review-423.md).

## Refactoring-Notizen
- 2026-12-19: Sperr-Dialog (`Dialog` + Beschreibung + „Schließen“) aus `ZeilenMenue` und
  `VeranstaltungLoeschen` in `app/veranstaltung/SperrHinweisDialog.tsx` zusammengeführt – kein neues
  Verhalten, Tests unverändert grün (794/794 in `app/veranstaltung`, tsc, Lint). Glossar-Zeilenverweis
  auf `ZeilenMenue.tsx:41` nachgezogen (Review-Nitpick 2). Nitpick 3 bewusst unverändert (im Code begründet).

## Codify-Notizen
- 2026-12-19: 1 neue Projekt-Lesson (Glossar-Zeilenverweise driften), Kleinfund bereits aus /security-review abgelegt. Details: [`codify-423.md`](codify-423.md).

## PR-Shepherd-Notizen
- PR-Shepherd 2026-12-19: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

---
Branch: `fix/423-teilnehmer-entfernen-sperren`
Erstellt: 2026-12-19 16:13
