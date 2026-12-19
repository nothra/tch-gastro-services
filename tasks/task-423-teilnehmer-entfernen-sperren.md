# Task 423: teilnehmer-entfernen-sperren

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Eine Teilnehmerzeile einer offenen Veranstaltung lässt sich nicht mehr entfernen, solange zu ihr
Verzehr (Menge > 0), ein kassierter Betrag (auch 0 €) oder eine Auslage des Teilnehmers in dieser
Veranstaltung erfasst ist. Der Entfernen-Dialog nennt die Gründe schon beim Öffnen und bietet dann
nur „Schließen“ an, und die Server-Action lehnt mit denselben Gründen ab.
Spec: [`docs/specs/spec-423-teilnehmer-entfernen-sperren.md`](../docs/specs/spec-423-teilnehmer-entfernen-sperren.md).

## Akzeptanzkriterien
<!-- Von /requirements befüllt; Volltext in der Spec -->
- [ ] AK1: Zeile mit Verzehr → Dialog nennt beim Öffnen „Verzehr erfasst“, kein Entfernen-Button, nur „Schließen“
- [ ] AK2: Zeile mit kassiertem Betrag (auch 0 €) → Dialog nennt „Geld kassiert“, nur „Schließen“
- [ ] AK3: Auslage des Teilnehmers in dieser Veranstaltung → Dialog nennt „Auslage erfasst“, nur „Schließen“
- [ ] AK4: Mehrere Gründe → alle, Reihenfolge Verzehr → Kassiert → Auslage
- [ ] AK5: Verzehr nur mit Menge 0 sperrt nicht → Bestätigung wie bisher, Zeile entfernbar
- [ ] AK6: Zeile ohne Fachdaten → Entfernen wie bisher, Toast „Teilnehmer entfernt“
- [ ] AK7: Server lehnt bei Sperrgrund ab (auch manipulierter Request/veraltete Seite), keine Daten verändert
- [ ] AK8: Sperrgrund entsteht nach dem Öffnen → Ablehnung mit Grund im Dialog (`role="alert"`), Dialog bleibt offen, kein Toast
- [ ] AK9: Auslage in einer anderen Veranstaltung sperrt nicht
- [ ] AK10: Texte nach Glossar („<Aktion> nicht möglich: <Grund>.“), mit Teilnehmernamen
- [ ] FS1: Ladefehler der Sperrprüfung → keine Bestätigung angeboten (fail-closed)
- [ ] FS2: Veranstaltung inzwischen abgeschlossen → bisherige Ablehnung im Dialog
- [ ] FS3: Zeile schon anderswo entfernt → bisherige „nicht gefunden“-Ablehnung, Liste neu geladen
- [ ] FS4: Langer Name im Sperrhinweis bricht um (375 px)
- [ ] FS5: Sperrgrund zurückgenommen + neu geladen → Zeile entfernbar

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
- Kein ADR-Trigger erwartet (Spec OF2). Muster wie `app/veranstaltung/loeschSperren.ts`
  (ADR-058 D3: eine Quelle für Hinweis und Gate). Code-Kommentar „ADR-023 D7: fachlich
  bedingungslos“ an `removeZeileAction` anpassen.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
- [ ] OF1 (technisch, /implement): Race mit dem Theke-Link. Restrisiko wie spec-352 akzeptieren oder Sperre in die DELETE-Bedingung? Siehe Spec.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/423-teilnehmer-entfernen-sperren`
Erstellt: 2026-12-19 16:13
