# Task 273: kassierseite-reihenfolge-parallele-aenderungen

## Status
- [x] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Diese Task deckt zwei Issues ab (#273 und den offenen Rest von #271).

**#273 – eingefrorene Reihenfolge bei parallelen Änderungen.** Die Kassierseite friert die
Zeilenreihenfolge beim Mount ein (`app/veranstaltung/KassierZeilenListe.tsx`). Bei paralleler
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

- [x] AK1: Kassierte Zeile bleibt stehen, Badge „bezahlt“
- [x] AK2: Nach Neuladen Server-Reihenfolge (offen oben, je Block alphabetisch)
- [x] AK3: Anderswo wieder offen gewordene Zeile rückt nach oben
- [x] AK4: Neuer Teilnehmer mit offenem Verzehr steht oben
- [x] AK5: Neuer Teilnehmer ohne Verzehr steht unten
- [x] AK6: Nach oben gerückte Zeile bleibt beim Kassieren stehen
- [x] AK7: Anderswo kassierte, offen angezeigte Zeile bleibt oben
- [x] AK8: E2E weist AK1–AK3 am echten Server nach
- [x] F1: Fehlgeschlagenes Kassieren ändert weder Block noch Status
- [x] F2: Anderswo entfernte Zeile verschwindet, Rest bleibt in Reihenfolge

## Technische Notizen
- ADR-Trigger-Check: keine Kategorie trifft zu (reine Anzeigelogik im Client).
- `KassierZeilenListe` merkt sich nur, welche Zeilen in dieser Sitzung offen angezeigt wurden, und
  teilt danach in zwei Blöcke. Die Seite liefert die Zeilen alphabetisch und sortiert nicht mehr
  selbst; so gibt es keinen Namensvergleich im Client, der von der DB-Sortierung abweichen könnte.
- `listZeilen` sortiert bei gleichem Namen zusätzlich nach `id`. Ohne das konnte Postgres
  gleichnamige Zeilen nach dem Kassieren vertauschen; bisher verdeckte das der Freeze (AK1).
- Oberflächentest: `e2e/kassieren-reihenfolge.spec.ts` (AK1, AK2, AK3, AK6), am 2026-12-31 lokal
  grün, ebenso `kassieren-summe-abschluss` und `wechsel-verzehr-kassieren`. AK4, AK5, AK7, F1 und F2
  sind durch Komponententests belegt, nicht durch E2E. Kein manuelles Durchklicken.
- Bedienschritte aus der 371er-Spec liegen jetzt gemeinsam in `e2e/helpers/kassieren.ts`.

## Offene Fragen
Keine. Entschieden am 2026-12-31: offene und neue Zeilen rücken nach oben (Variante b).

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/273-kassierseite-reihenfolge-parallele-aenderungen`
Erstellt: 2026-12-31 10:35
