# Review: Task 416

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

_Keine._

## Wichtige Findings (sollten behoben werden)

_Keine._

## Nitpicks (optional)
- [ ] [logik] `app/verwaltung/teilnehmer/useGewarnterName.ts:16` – AK5 gilt nur für die letzte Action-Antwort: Nach einem weiteren Absenden dazwischen (Warnung zu einem anderen Namen, Validierungsfehler) erscheint die Warnung zum ersten Namen erst nach erneutem Absenden. Priorität: fail-closed, kostet einen Klick; ein klärender Halbsatz in der Spec genügt.
- [ ] [logik] `app/verwaltung/teilnehmer/useGewarnterName.ts:16` – Wird der Name geändert, während die Action noch läuft, passt die eintreffende Duplikat-Antwort nicht mehr zum Feld: keine Rückmeldung, der Button heißt wieder „Anlegen", angelegt wurde nichts. Priorität: mit AK4 vereinbar, kein falscher Datensatz.
- [ ] [qualitaet, architektur] `app/veranstaltung/actions.ts:405` – Kommentarzeile nach dem Einschub nicht neu umbrochen, deutlich länger als der übrige Block; Prettier meldet das nicht. Priorität: nur Lesbarkeit.
- [ ] [qualitaet] `app/verwaltung/teilnehmer/actions.test.ts:168`, `app/veranstaltung/actions.test.ts:1114` – `"x".repeat(201)` ist eine Magic Number; `TEILNEHMER_NAME_MAX + 1` aus `schema.ts` hielte den Grenzwert an einer Quelle. Priorität: Wartbarkeit der Tests.
- [ ] [qualitaet] `app/verwaltung/teilnehmer/actions.test.ts:169`, `app/veranstaltung/actions.test.ts:1115`, `app/verwaltung/teilnehmer/DuplikatWarnung.test.tsx:40` – `%#` ergibt nur einen Index im Testnamen; ein Fallname („leer", „zu lang") macht einen Fehlschlag sofort lesbar. Priorität: Lesbarkeit der Tests.
- [ ] [qualitaet] `app/verwaltung/teilnehmer/actions.test.ts:142`, `app/veranstaltung/actions.test.ts:1086` – Die Falltabelle der Vergleichsregel steht fast gleich in beiden Suiten; alternativ ein `duplikatPruefung.test.ts` für die Varianten und je Action ein Verdrahtungsfall. Priorität: vertretbar, weil die Spec beide Wege verlangt.
- [ ] [architektur] `docs/ux/glossar.md:189-191` – Dieser Diff verschiebt die dort genannten Zeilen: `TeilnehmerAnlegen.tsx` 42 → 44, `schema.ts` 20/21 → 15/16. Priorität: über den zitierten Text weiter auffindbar.

## Positives
- Bindung serverseitig durchgesetzt: `istUnbestaetigtesDuplikat` vergleicht exakt mit dem validierten Namen; `true`, fremder Name, leerer Wert und fehlendes Feld überstimmen nichts (FS1). Zod läuft davor (FS2).
- Eine Regel, ein Hook und eine Warnkomponente für beide Wege; die Prüffunktion liegt bewusst nicht in einer `"use server"`-Datei.
- Abgeleiteter Zustand statt Effekt: Warnung, Button-Text und Bestätigungswert hängen an einem Wert und können nicht auseinanderlaufen (AK4, AK5).
- Der vorbelegte Suchtext, der kein Änderungsereignis auslöst, ist berücksichtigt und eigens getestet.
- Prüfreihenfolge in `createWalkInAction` (Rolle → offen → Zod → Duplikat) unverändert; Umsetzung entspricht dem ADR-022-Nachtrag #416.
- Der alte Vertrag (`needsConfirm`, `warning`, `TEILNEHMER_DUPLIKAT_WARNUNG`) ist aus Code und Tests vollständig entfernt.

## Testnachweis
- Perspektive logik hat die betroffenen Vitest-Suiten ausgeführt: 330 Tests grün.
- **Offen:** Die erweiterte `e2e/teilnehmer-anlegen.spec.ts` ist nur gelesen, nicht gelaufen. Nachweis über den Job `e2e` am PR (siehe Task-Datei, „Nachtest offen").

## Empfehlung
APPROVED
