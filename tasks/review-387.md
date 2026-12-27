# Review: Task 387

Stand: 2026-12-27, Runde nach der Auslagerung des Statuswechsels (`a1148d0`). Die beiden früheren Runden stehen in der
Git-Historie dieser Datei.

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)

Keine.

## Nitpicks (optional)
- [ ] [logik] `app/veranstaltung/actions.ts:147-151` – Ist die Veranstaltung beim Nachlesen schon wieder offen, meldet die Action „… nicht gefunden.", obwohl Zeile oder Auslage noch da sind. Verlangt Abschluss und Wiederöffnen innerhalb eines Requests; geschrieben wird nichts Falsches.
- [ ] [qualitaet] `app/veranstaltung/actions.ts:483` – `removeZeileAction` entscheidet über `revalidatePath` durch Vergleich des Meldungstexts.
- [ ] [qualitaet] `app/veranstaltung/actions.test.ts:2191` – Ob der Vor-Check per Id lädt, wird über `action !== verzehrPerToken` abgeleitet statt über eine Eigenschaft am Fall.
- [x] [qualitaet, architektur] `tasks/codify-387.md:20-23` – Abschnitt „Offen vor dem PR" war überholt. Berichtigt.
- [ ] [architektur] `db/veranstaltung.ts:245` – `createTeilnehmerMitZeile` schreibt `teilnehmer` außerhalb von `db/teilnehmer.ts`; in ADR-066 D2 und im Kopfkommentar benannt.
- [x] [architektur] `docs/adr/023-veranstaltung-datenmodell.md:138` – Nennt noch das entfernte `addZeile` (außerhalb des Scopes, in den Kleinfund zu ADR-022/025 aufgenommen).

## Positives
- Kein Weg gefunden, auf dem eine Änderung in eine abgeschlossene Veranstaltung gelangt.
- Die Auslagerung nach `db/veranstaltung-status.ts` ist ein sauberer Schnitt; die Kommentarverweise sind mitgezogen.
- Die Sperrlogik steht an einer Stelle (`db/schreibschutz.ts`); Mehrfach-Writes laufen über `runAtomic`.

**Grenzen dieses Reviews:** reine Leseprüfung der drei Perspektiven. Die Testläufe stehen in der Task-Datei.

## Empfehlung
APPROVED
