# Review: Task 495

Runde 4 (2026-12-29), geprüfter Stand `084bf80`. Der Produktivcode ist seit Runde 3 (`4478aee`) unverändert. Der Circuit
Breaker war in Runde 3 erreicht; über das weitere Vorgehen entscheidet ein Mensch.

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)
- [ ] [logik, architektur] `e2e/konto-menue-ohne-popover.spec.ts:42` – Gegen den Dev-Server (`pnpm test:e2e`, der dokumentierte lokale Weg) scheitern laut Task-Datei 7 Tests der neuen Spec trotz Korrektur, weil das Menü nach dem Klick nicht öffnet. – Begründung: Die Spec gehört zum Standardlauf, der damit für jede folgende UI-Task lokal rot wäre. Vermutete Ursache: `oeffneMenue` klickt einmal, ohne auf die Hydration zu warten; vorher hat der Knopf im Rückfall keine Funktion. Dazu passt, dass genau 7 Tests `oeffneMenue` im Rückfall aufrufen, während AK7 zuerst auf `aria-expanded="false"` wartet (Ableitung aus dem Code; welche 7 Tests scheiterten, steht nicht in der Task-Datei). Vorschlag: im Rückfall vor dem ersten Klick auf `aria-expanded="false"` warten, nicht auf den nativen Seiten (AK2-Vergleich, AK8), wo das Attribut fehlt. Danach gegen den Dev-Server wiederholen; bleibt er rot, die Ursache klären oder die Einschränkung in Spec-Kopf und `docs/project/betrieb.md` festhalten. **Nicht nachgeprüft:** `pnpm test:e2e` war in dieser Sitzung nicht freigegeben.

## Nitpicks (optional)
- [ ] [logik] `docs/adr/068-konto-menue-rueckfall-ohne-popover.md:104` – „Bekannte Lücke“ nennt nur den Fall ohne JavaScript. Auch mit JavaScript bleibt ein Tippen vor der Hydration im Rückfall wirkungslos; ein Halbsatz genügt.
- [ ] [architektur] `docs/specs/spec-495-konto-menue-safari-16.md:12` – „Vermutete Ursache … nicht auf dem Gerät bestätigt“ ist seit der bestandenen iPad-Abnahme (AK10) überholt; ein kurzer Nachtrag hielte Spec und ADR-068 konsistent.
- [ ] [qualitaet] `e2e/konto-menue-ohne-popover.spec.ts:100` – Der native AK8-Test liegt im `describe` „ohne Popover-Unterstützung“ und durchläuft dessen Nachstellung im `beforeEach`. Ein eigener `describe` mit bloßem Login wäre klarer.
- [ ] [qualitaet] `scripts/project/tests/e2e-ohne-popover.test.ts:11` – `RUECKFALL_KLASSE` bleibt eine Handkopie aus `KontoMenue.tsx`. Bewusst so belassen (Runde 3), die E2E-Spec prüft das echte Verhalten.
- [ ] [qualitaet] `app/components/ui/useMenueSchliessen.ts:12` – `setOffen` wird nur mit `false` aufgerufen; `(offen: false) => void` wäre enger. Bewusst so belassen (Runde 3).
- [ ] [logik] `app/components/ui/useMenueSchliessen.ts:25` – Ein Seitenwechsel per Tastatur schließt das Rückfall-Menü nicht, solange die Kopfzeile gemountet bleibt. Kein Verstoß, die Spec meint den Klick; bewusst so belassen (Runde 1 bis 3).

## Positives
- Das Ausblenden liegt im CSS und wirkt vor der Hydration; `display: none` nimmt „Abmelden“ zugleich aus Tab-Reihenfolge und Accessibility-Baum (AK1, AK7).
- Der Knopf gehört zum Innenbereich des Außenklicks, schnelle Klicks zählen einzeln (AK3).
- Der native Weg bleibt ohne eigenen `onClick` und ohne `aria-expanded`; `useSyncExternalStore` mit Server-Wert folgt dem Muster im Bestand (AK8).
- Außenklick und Escape liegen in einem gemeinsamen Hook statt in einer Kopie; `AktionsMenue.test.tsx` ist unverändert.
- Der E2E-Helfer weist selbst nach, dass die Nachstellung greift.
- Umsetzung und Doku folgen ADR-068 D1 bis D3, ADR-057 und ADR-061 sind nachgezogen (AK11).
- Der wichtige Fund aus Runde 3 ist erledigt: Rot-Probe (AK9) und iPad-Abnahme (AK10) sind in der Task-Datei eingetragen.
- Nachgeprüft: CI-Job `e2e` am Stand `084bf80` (Lauf 52481963990, Produktions-Build) mit 59 bestandenen Tests, darunter alle 11 der neuen Spec samt dem neuen AK8-Test ohne JavaScript. Auch `lint` und `test` sind am PR grün.

## Empfehlung
NEEDS_REWORK
