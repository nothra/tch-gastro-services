# Review: Task 495

Runde 5 (2026-12-29), geprüfter Stand `d8e4431`. Seit Runde 4 (`084bf80`) kam die Wartezeit auf die Hydration in der
E2E-Spec hinzu.

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)

Keine.

## Nitpicks (optional)
- [ ] [logik, architektur] `tasks/task-495-konto-menue-safari-16-geschlossen.md:98` – Der Nachtest `pnpm test:e2e` gegen den Dev-Server steht weiter aus; vor der Hydration-Wartezeit waren dort 7 Tests der neuen Spec rot. Vor dem Merge nachholen oder die Einschränkung in `docs/project/betrieb.md` festhalten. – Einstufung: Runde 4 führte das als wichtig. Die dort vorgeschlagene Korrektur ist umgesetzt, beide Perspektiven stufen den Rest als Nitpick ein. **Nicht nachgeprüft:** Das Kommando war auch in dieser Sitzung nicht freigegeben; die Wirkung gegen den Dev-Server ist nicht belegt.
- [ ] [logik] `app/components/KontoMenue.tsx:20` – Kein Test prüft `z-30` im Rückfall. Ohne die Klasse läge ein klebendes Seitenteil mit `z-10` (`app/_verzehr/VerzehrEinzelansicht.tsx:83`) über dem offenen Menü; AK2 vergleicht nur die Position. Eine Prüfung des berechneten `z-index` im AK2-Test genügt.
- [ ] [logik] `app/components/ui/useMenueSchliessen.ts:27` – Ein Seitenwechsel per Tastatur schließt das Rückfall-Menü nicht, solange die Kopfzeile gemountet bleibt. Kein Verstoß, die Spec meint den Klick; bewusst so belassen (Runde 1 bis 4).
- [ ] [logik] `tasks/task-495-konto-menue-safari-16-geschlossen.md:74` – Tailwind liest laut Perspektive auch die Task-Datei ein und erzeugt aus der Kurzform `not-supports-[…]:z-30` eine wirkungslose CSS-Regel. Klasse ausschreiben oder umformulieren.
- [ ] [qualitaet, architektur] `scripts/project/tests/e2e-ohne-popover.test.ts:11` – `RUECKFALL_KLASSE` bleibt eine Handkopie aus `KontoMenue.tsx`. Bewusst so belassen (Runde 3 und 4), die E2E-Spec prüft das echte CSS.
- [ ] [qualitaet] `e2e/helpers/ohne-popover.ts:4` – „weil jede für sich das Menü weiter verbergen würde“ stimmt nur für die Attribute. Bliebe `:popover-open` im CSS stehen, wäre das Menü laut ADR-068 D3 sichtbar; bliebe die API, fehlte der Klick-Handler. Je Schicht die Wirkung nennen oder auf D3 verweisen.
- [ ] [qualitaet] `e2e/konto-menue-ohne-popover.spec.ts:56` – Der Kommentar „ohne Nachstellung“ passt nicht zum zweiten AK1-Test, der sie im Ablauf selbst aktiviert. Klarer: „Nachstellung bei Bedarf im Ablauf aktivieren“.
- [ ] [qualitaet] `e2e/konto-menue-ohne-popover.spec.ts:29` – `kontoKnopf` und `abmelden` gibt es fast wortgleich in `e2e/header-startseite.spec.ts`; ein gemeinsamer Helfer unter `e2e/helpers/` wäre möglich. Die `login`-Kopie ist bereits in `docs/project/kleinfunde.md` erfasst.
- [ ] [architektur] `e2e/helpers/ohne-popover.ts:17` – Die Spec läuft auch im Deploy-Gate gegen INT. Leitet INT einen Dokumentaufruf um, greift `page.route` für das Ziel womöglich nicht, und `pruefeNachstellung` schlüge laut fehl. Vermutung aus dem Lesen, nicht nachgestellt; den ersten INT-Lauf beobachten.
- [ ] [architektur] `docs/project/lessons/frontend-react.md:348` – Die Lesson aus #374 („Öffnen, Escape und Expanded-Zustand gehören in Playwright“) gilt für `KontoMenue` nur noch im nativen Weg; in jsdom läuft jetzt der Rückfall. In `/codify` ergänzen, samt Zeile in `INDEX.md`.

## Positives
- Nativer Weg und Rückfall sind sauber getrennt: Mit Popover-API gibt es weder `onClick` noch `aria-expanded` noch eigene Listener (AK8).
- Das Ausblenden liegt im CSS und wirkt vor der Hydration; der Server-Wert „unterstützt“ vermeidet einen Hydration-Konflikt (AK1).
- Der Knopf gehört zum Innenbereich des Außenklicks, schnelle Klicks zählen einzeln (AK3).
- Außenklick und Escape liegen in einem gemeinsamen Hook statt in einer Kopie; `AktionsMenue.test.tsx` ist unverändert.
- Der E2E-Helfer weist selbst nach, dass die Nachstellung greift; `oeffneMenueImRueckfall` wartet auf ein beobachtbares Signal statt auf eine feste Zeit.
- Umsetzung und Doku folgen ADR-068 D1 bis D3, ADR-057 und ADR-061 sind nachgezogen (AK11).
- Nachgeprüft: CI-Lauf 52483380739 am Stand `d8e4431` (Produktions-Build) ist grün: `e2e` mit 59 bestandenen Tests, darunter alle 11 der neuen Spec, dazu `test` (2249 Tests) und `lint`.

## Empfehlung
APPROVED
