# Task 273: kassierseite-reihenfolge-parallele-aenderungen

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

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
Runde 1 (2026-12-31): APPROVED, nur Nitpicks – siehe `tasks/review-273.md`. Außerhalb des Scopes: Issue #502
(Feld „Erhalten" bleibt nach Änderung auf einem anderen Gerät veraltet).

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

Lauf 2026-12-31 unvollständig: drei Komponententests ergänzt, ohne DB 2066 grün und 196 übersprungen. Offen:
`pnpm dotenv -e .env.local -- vitest run db/veranstaltung.test.ts` (fehlende Freigabe). E2E in diesem Lauf nicht
erneut ausgeführt. Testdatei noch nicht committet (`repro273.tmp.test.tsx` liegt untracked im Baum).

## Refactoring
Ohne Verhaltensänderung, aus den Nitpicks in `tasks/review-273.md`: veraltete Testnamen und ein Kommentar in
`kassieren/page.test.tsx`, `angezeigteIds` → `offenAngezeigteIds`, Spende-Erwartung der E2E-Spec aus
`SPENDE_CENTS` abgeleitet, Ablöse-Hinweis in spec-223. Der Fokus-Nitpick bleibt (wäre Verhaltensänderung).
`pre-commit.sh` und `pre-push.sh` grün (2067 Tests, 196 DB-Tests übersprungen; die Zahl enthält noch den
Repro-Test). E2E und DB-Integrationstest nicht ausgeführt (Freigabe fehlt).

Der Wegwerf-Repro zu #502 (`repro273.tmp.test.tsx`) liegt nicht mehr im Baum. DB-Integrationstest und E2E
werden über die CI-Jobs `test` und `e2e` am gepushten Stand nachgewiesen.

## Abschluss
CI-Nachweis am Stand `fda69a2`: Job `test` 142 von 142 Testdateien grün (darunter `db/veranstaltung.test.ts`,
45 Tests), Job `e2e` 60 Tests grün (darunter die drei Kassier-Specs). Damit sind die oben offenen Läufe erbracht.

PR-Shepherd 2026-12-31: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

## Codify-Notizen
Drei Projekt-Lessons (Formular-State aus Server-Wert, Sortier-Tie-Breaker, Server-HTML-Test) – siehe
`tasks/codify-273.md`.

---
Branch: `feature/273-kassierseite-reihenfolge-parallele-aenderungen`
Erstellt: 2026-12-31 10:35
