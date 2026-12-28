# Review: Task 419

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

> Lauf nach dem Circuit Breaker (vom Menschen freigegebene Nacharbeit), Stand `71ea593`, 2026-12-28.

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)
- [x] [architektur] `docs/ux/glossar.md:208` – Verweis `app/veranstaltung/ZeilenMenue.tsx:41` („Entfernen“) ist veraltet, der Eintrag steht jetzt in Zeile 58. Die Lesson aus #423 (`docs/project/lessons/factory-workflow.md`) verlangt das Nachziehen im selben PR. Fix: `:41` durch `:58` ersetzen. (Nachgeprüft; behoben in `64621ce`, Gegenprüfung durch die Perspektive architektur ohne wichtige Findings.)

## Nitpicks (optional)
- [ ] [logik] `app/veranstaltung/actions.ts:469` und `:484` (Out-of-Scope) – Wurde die Zeile schon auf einem anderen Gerät entfernt, gehen Meldung und Fokus verloren. Die Spec nimmt Ablehnungen aus. Issue noch anzulegen (als Aufgabenkarte vorgeschlagen).
- [ ] [qualitaet] `app/components/useBestaetigung.ts:14` – Der neue JSDoc-Satz ist schwer zu lesen.
- [ ] [qualitaet] `e2e/teilnehmer-entfernen-fokus.spec.ts:33` – Weitere `login`-Kopie, bereits in `docs/project/kleinfunde.md` erfasst.

- [ ] [architektur] `docs/ux/glossar.md:173` – Der Einleitungssatz der Abweichungsliste nennt für die `ZeilenMenue`-Zeilen noch den Prüfstand #406.

## Positives
- Die Nachbar-Regel steht als benannte Funktion `nachbarZeile` dort, wo die Reihenfolge bekannt ist, und stimmt an den Rändern.
- Der bestehende Vertrag `useBestaetigung`/`useErsatzFokus` wird optional erweitert statt dupliziert; ADR-058/061 sind nachgetragen.
- AK1–AK5 und das Fehlerszenario haben Unit-Tests, AK1–AK3 zusätzlich eine Playwright-Spec.

## Empfehlung
APPROVED
