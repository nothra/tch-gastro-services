# Task 419: fokus-nach-teilnehmer-entfernen-auf-ersatzziel-setzen

## Status
- [x] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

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
- [ ] Nachtest E2E (AK1–AK3): `e2e/teilnehmer-entfernen-fokus.spec.ts` ist geschrieben, aber noch nicht gelaufen
      (Freigabe für DB-Start und Playwright fehlte). Lokal ausführen oder im PR-Job `e2e` prüfen.

## Technische Notizen
- Kein ADR-Trigger: bestehender Vertrag `useBestaetigung(ersatzFokusId)` / `useErsatzFokus` (Vorbild `AuslageRow.tsx`).
- `useErsatzFokus` lenkt erst beim Aushängen um; `ZeilenMenue` hängt mit der Zeile aus. Im echten Browser nachweisen (E2E).

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/419-fokus-nach-teilnehmer-entfernen-auf-ersatzziel-setzen`
Erstellt: 2026-12-28 04:30
