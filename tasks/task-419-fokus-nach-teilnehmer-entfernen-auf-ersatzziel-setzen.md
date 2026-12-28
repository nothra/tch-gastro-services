# Task 419: fokus-nach-teilnehmer-entfernen-auf-ersatzziel-setzen

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Nach erfolgreichem Teilnehmer-Entfernen auf der Detailseite den Fokus auf die nächste Zeile legen,
statt ihn auf `<body>` fallen zu lassen.
Spec: `docs/specs/spec-419-fokus-nach-teilnehmer-entfernen.md`

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] AK1: Nachfolgende Zeile vorhanden → Fokus auf deren ⋯-Knopf
- [x] AK2: Letzte Zeile entfernt → Fokus auf ⋯-Knopf der vorherigen Zeile
- [x] AK3: Einzige Zeile entfernt → Fokus auf Überschrift „Teilnehmer (0)“
- [x] AK4: Bewusst verschobener Fokus wird nicht weggezogen
- [x] AK5: Abbrechen, Escape und Ablehnung verhalten sich wie bisher
- [x] Fehlerfall: Nachbarzeile ebenfalls weg → Fokus auf Überschrift, nie `<body>`
- [x] Nachtest E2E (AK1–AK3): `e2e/teilnehmer-entfernen-fokus.spec.ts` lief am 2026-12-28 im PR-Job `e2e` auf
      `4a86a75` (nicht übersprungen, grün)

## Technische Notizen
- Kein ADR-Trigger: bestehender Vertrag `useBestaetigung(ersatzFokusId)` / `useErsatzFokus` (Vorbild `AuslageRow.tsx`).
- `useErsatzFokus` lenkt erst beim Aushängen um; `ZeilenMenue` hängt mit der Zeile aus. Im echten Browser nachweisen (E2E).

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->

## Review-Findings
<!-- Wird durch /review befüllt -->
Nacharbeit zu `tasks/review-419.md` (2026-12-28):
- Behoben: `ZeilenListe.tsx` im Farb-Gate; Rückfall-Test in `useErsatzFokus.test.tsx` (ohne Rückfall rot);
  AK5-Ablehnung prüft jetzt den Fokus nach „Abbrechen“; Kommentar zu `entferne`; Nachträge in ADR-058/061.
- Nicht geändert: die zwei optionalen String-Parameter (Nitpick) – ein Umbau der Hook-Signaturen lohnt hier nicht.
- Nach dem Circuit Breaker (Runde 3), vom Menschen freigegeben: Wegwerf-Testdatei gelöscht; Überschriften-Test in
  `page.test.tsx` (ohne `tabIndex` rot); E2E-Nachweis erbracht.
- Offen: Issue-Anlage zum Out-of-Scope-Fund (Details im Review-Report).
- Telemetrie: Die Schritte ab hier laufen ohne `run-pipeline.sh` und werden nicht erfasst.

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

## Refactoring
- `ZeilenListe.tsx`: Nachbar-Regel aus dem JSX in die benannte Funktion `nachbarZeile` gezogen; kein neues Verhalten.
- Unverändert: die übrigen Nitpicks aus `tasks/review-419.md` (Hook-Signatur, Test-Variable `entferne`, Test-Überschneidung).
- Vorher und nachher `pnpm test`: 2012 bestanden, 195 übersprungen; Lint, Prettier und `tsc --noEmit` ohne Befund.

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->
Siehe `tasks/codify-419.md`.

PR-Shepherd 2026-12-28: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

---
Branch: `fix/419-fokus-nach-teilnehmer-entfernen-auf-ersatzziel-setzen`
Erstellt: 2026-12-28 04:30
