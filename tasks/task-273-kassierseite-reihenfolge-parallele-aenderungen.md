# Task 273: kassierseite-reihenfolge-parallele-aenderungen

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Diese Task deckt zwei Issues ab (#273 und den offenen Rest von #271).

**#273 – eingefrorene Reihenfolge bei parallelen Änderungen.** Die Kassierseite friert die
Zeilenreihenfolge beim Mount ein (`app/veranstaltung/EingefroreneZeilenListe.tsx`). Bei paralleler
Nutzung auf zwei Geräten gilt:

- A: Eine extern wieder offen gewordene Zeile bleibt unterhalb bezahlter Zeilen stehen.
- B: Ein während der Sitzung angelegter Walk-in wird ganz ans Ende gehängt, unter alle Bezahlten.

**#271 – offener Rest der E2E-Abdeckung.** `e2e/kassieren-summe-abschluss.spec.ts` und
`e2e/wechsel-verzehr-kassieren.spec.ts` decken das Kassieren inzwischen ab. Es fehlt der Nachweis am
echten RSC-Zyklus (Server Action, `revalidatePath`, erhaltener Client-State):

- Die Zeile bleibt nach dem Kassieren an ihrer Position.
- Das Badge wechselt auf „bezahlt“.
- Nach `page.reload()` steht die Zeile in der Bezahlt-Gruppe.

## Akzeptanzkriterien
Details: `docs/specs/spec-273-kassierseite-reihenfolge-parallele-aenderungen.md`

- [ ] AK1: Kassierte Zeile bleibt stehen, Badge „bezahlt“
- [ ] AK2: Nach Neuladen Server-Reihenfolge (offen oben, je Block alphabetisch)
- [ ] AK3: Anderswo wieder offen gewordene Zeile rückt nach oben
- [ ] AK4: Neuer Teilnehmer mit offenem Verzehr steht oben
- [ ] AK5: Neuer Teilnehmer ohne Verzehr steht unten
- [ ] AK6: Nach oben gerückte Zeile bleibt beim Kassieren stehen
- [ ] AK7: Anderswo kassierte, offen angezeigte Zeile bleibt oben
- [ ] AK8: E2E weist AK1–AK3 am echten Server nach
- [ ] F1: Fehlgeschlagenes Kassieren ändert weder Block noch Status
- [ ] F2: Anderswo entfernte Zeile verschwindet, Rest bleibt in Reihenfolge

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->

## Offene Fragen
Keine. Entschieden am 2026-12-31: offene und neue Zeilen rücken nach oben (Variante b).

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/273-kassierseite-reihenfolge-parallele-aenderungen`
Erstellt: 2026-12-31 10:35
