# Review: Task 495

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)
- [x] [logik, qualitaet] `e2e/helpers/ohne-popover.ts:59` – `css.replaceAll(":popover-open", …)` ersetzt nicht nur den Selektor, sondern auch den Klassennamen des Rückfalls. Tailwind maskiert ihn als `.not-supports-\[selector\(\:popover-open\)\]…`, darin steckt `:popover-open`. Im CSS heißt die Klasse danach anders als im HTML, `hidden` und `z-30` greifen nicht. – Begründung: Das Menü bliebe in der Nachstellung trotz Korrektur sichtbar. Die Prüfungen auf ein geschlossenes Menü (AK1, AK3–AK5, AK7) und damit der Job `e2e` wären rot, und die Rot-Probe für AK9 belegte nichts, weil die Spec mit und ohne Korrektur scheitert. `pruefeNachstellung` bemerkt es nicht (`ersetzt.css` wird trotzdem `true`). Vorschlag: nur unmaskierte Vorkommen ersetzen, z. B. `css.replace(/(?<!\\):popover-open/g, UNBEKANNTER_SELEKTOR)`. **Nicht nachgeprüft:** Der Repro (Tailwind-Lauf) war nicht freigegeben; die Maskierung von `:` ist nur am Quelltext von Tailwind nachgelesen (`node_modules/tailwindcss/dist/chunk-5JIJA4QV.mjs`).

## Wichtige Findings (sollten behoben werden)
- [ ] [logik, architektur] `e2e/konto-menue-ohne-popover.spec.ts:41` – Die Spec ist laut Task-Datei nie gelaufen, auch die Rot-Probe gegen `KontoMenue.tsx` von `main` (AK9) fehlt. Das Ausblenden per CSS (AK1, AK7) und die Position (AK2) sieht jsdom nicht; diese Spec ist dafür der einzige automatisierte Beleg. Nach Behebung des kritischen Fundes beide Läufe nachholen und in der Task-Datei vermerken. Ein grüner CI-Job ersetzt die Rot-Probe nicht.

## Nitpicks (optional)
- [x] [qualitaet] `e2e/konto-menue-ohne-popover.spec.ts:112` – „jede Betätigung wechselt genau einmal" ist nicht belegt: Der Dreifachklick endet auch bei nur einem Wechsel offen, der Doppelklick auch bei keinem. Zusätzlich ein Doppelklick aus dem geschlossenen Zustand prüfte, dass zwei Wechsel nicht zu einem werden.
- [x] [architektur] `e2e/konto-menue-ohne-popover.spec.ts:44` – ADR-068 D3 verlangt, dass die Nachstellung sich selbst prüft. Die Tests zu AK3–AK7 rufen keine der beiden Prüfungen auf. Vorschlag: `pruefeFehlendeApi` nach dem Login in `beforeEach`.
- [x] [qualitaet] `e2e/konto-menue-ohne-popover.spec.ts:67` – `kontext.close()` (hier und Zeile 93) läuft bei fehlgeschlagener Prüfung nicht. `try/finally` oder ein kleiner Helfer für den Zweitkontext räumt immer auf und fasst den doppelten Aufbau zusammen.
- [x] [qualitaet] `app/components/KontoMenue.tsx:17` – Der Kommentar erklärt nur `z-30`, nicht die Aufgabe von `not-data-offen:hidden` und `data-offen:flex`. Ein Halbsatz genügt.
- [ ] [architektur] `app/components/KontoMenue.tsx:17` – Die Stapelreihenfolge (`z-10`/`z-30`/`z-40`) steht nur in Kommentar und ADR-068; eine Änderung in `AppNav.tsx` fiele nicht auf. Kein Handlungsbedarf in diesem Task.
- [ ] [logik] `app/components/KontoMenue.tsx:34` – Ein Seitenwechsel ohne Zeiger (Enter auf einem Link, Browser-Zurück) schließt das Rückfall-Menü nicht, solange die Kopfzeile gemountet bleibt. Die Spec begründet das Schließen nur mit dem Klick außerhalb; bei Bedarf dort klarstellen.
- [ ] [architektur] `docs/project/lessons/frontend-react.md:348` – Die Lesson schickt Öffnen und Escape beim Popover pauschal nach Playwright. Im Rückfall prüft jsdom beides jetzt. Ergänzung in `/codify`.

## Positives
- Das Ausblenden liegt im CSS und hängt nicht an JavaScript; AK1 ist damit auch vor der Hydration richtig angelegt.
- `useSyncExternalStore` mit Server-Wert vermeidet einen Hydration-Mismatch und folgt dem vorhandenen Muster. Der native Weg bleibt ohne eigenen `onClick` und ohne `aria-expanded` (AK8).
- Der Knopf gehört zum Container des Außenklicks, sodass `pointerdown` nicht schließt und der Klick wieder öffnet (AK3); der Unit-Test prüft genau diese Ereignisfolge.
- Außenklick und Escape sind als Hook `useMenueSchliessen` herausgezogen statt kopiert; die Lauf-Sperre in `AktionsMenue` bleibt erhalten, `AktionsMenue.test.tsx` ist unverändert.
- ADR-057 ist an allen betroffenen Stellen korrigiert, ADR-068 nennt Rückbau und bekannte Lücke.

## Out of Scope
- Weitere Kopie von `login(page)` in der neuen Spec (qualitaet): vorhandener Eintrag in `docs/project/kleinfunde.md` („E2E-Helfer `login` und `createVeranstaltung` …") ergänzt, kein neuer Eintrag.

## Empfehlung
NEEDS_REWORK
