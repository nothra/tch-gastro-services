# Review: Task 495

Runde 3 (2026-12-29), geprüfter Stand `4478aee`. Circuit Breaker erreicht: keine weitere Runde `/implement`, Übergabe an
einen Menschen.

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)
- [ ] [logik, architektur] `tasks/task-495-konto-menue-safari-16-geschlossen.md:46` – Zwei Nachweise fehlen weiterhin: die Rot-Probe der neuen E2E-Spec mit `KontoMenue.tsx` von `main` (AK9) und die Abnahme auf dem gemeldeten iPad (AK10). – Begründung: Beides sind Akzeptanzkriterien. Die Ursache ist laut Spec nur vermutet, und die Nachstellung in Chromium ersetzt laut ADR-068 D3 das echte Gerät nicht. `architektur` führt den Punkt als Hinweis, `logik` als Wichtig; es gilt die höhere Stufe. Am Code ist dafür nichts zu ändern. **Nicht nachgeprüft:** Die Rot-Probe wurde in dieser Runde nicht ausgeführt (sie verändert den Arbeitsbaum, `pnpm test:e2e` war in früheren Runden nicht freigegeben); nach Lesart des Codes ist sie rot zu erwarten. Nötig ist ein Mensch mit Freigabe und Gerät.

## Nitpicks (optional)
- [ ] [qualitaet, architektur] `scripts/project/tests/e2e-ohne-popover.test.ts:11` – `RUECKFALL_KLASSE` bleibt eine Handkopie aus `KontoMenue.tsx`, die nur ein Kommentar synchron hält. Geringes Risiko, weil die E2E-Spec das echte Verhalten prüft; so belassen ist vertretbar.
- [ ] [qualitaet] `e2e/konto-menue-ohne-popover.spec.ts:47` – Der Kommentar nennt die zweite Seite „unverändert“, der Test „AK1: schon vor dem Ausführen von JavaScript geschlossen“ wendet darauf aber die Nachstellung an. Treffender: „Zweite Seite in eigenem Kontext mit derselben Anmeldung“.
- [ ] [qualitaet] `app/components/ui/useMenueSchliessen.ts:11` – Der Hook ruft `setOffen` nur mit `false` auf; `schliessen: () => void` wäre enger. Das jetzige Muster ist vertretbar, weil `setOffen` ohne `useCallback` stabil ist.
- [ ] [architektur] `docs/adr/068-konto-menue-rueckfall-ohne-popover.md:103` – ADR-061 verweist auf ADR-068 D2, die Liste „Geändert“ und der Statusblock nennen ADR-061 aber nicht. Der Rückverweis fehlt.
- [ ] [architektur] `docs/project/lessons/frontend-react.md:348` – „Unit-Tests prüfen nur Attribute und Verdrahtung“ gilt nur noch für den nativen Weg; im Rückfall testet jsdom auch Öffnen, Escape und Außenklick. Ebenso `docs/project/lessons/INDEX.md:29`. Gehört zu `/codify`.
- [ ] [logik] `e2e/header-startseite.spec.ts:37` – „Ohne JavaScript bedienbar“ (AK8) belegt nur der Unit-Test des Server-HTML. Ein kurzer Browser-Test ohne Nachstellung mit `javaScriptEnabled: false` in der neuen Spec würde die Lücke schließen.
- [ ] [logik] `app/components/KontoMenue.tsx:32` – Ein Seitenwechsel per Tastatur schließt das Rückfall-Menü nicht, solange die Kopfzeile gemountet bleibt. Die Spec meint ausdrücklich den Klick; bewusst so belassen (wie Runde 1 und 2).

## Positives
- Das Ausblenden liegt im CSS und wirkt vor der Hydration; der E2E-Fall ohne JavaScript prüft genau das (AK1).
- Der Knopf gehört zum Innenbereich des Außenklicks, der Unit-Test bildet `pointerdown` vor `click` nach (AK3).
- Der native Weg bleibt ohne eigenen `onClick`, ohne `aria-expanded` und ohne Listener (AK8).
- `useMenueSchliessen` ist route-neutral und ersetzt die Logik in `AktionsMenue` ohne Verhaltensänderung; `AktionsMenue.test.tsx` ist unverändert.
- Der E2E-Helfer weist selbst nach, dass die Nachstellung greift.
- Die Umsetzung folgt ADR-068 D1 bis D3, ADR-057 und der ADR-Index sind nachgezogen (AK11).
- Die Nacharbeit aus Runde 2 ist im Code und in der Doku umgesetzt.
- Nachgeprüft: CI-Job `e2e` am Stand `4478aee` (Lauf 52405293199) mit 58 bestandenen Tests, darunter alle 10 der neuen Spec und die 6 aus `header-startseite.spec.ts`. `qualitaet` hat 37 Unit-Tests der betroffenen Dateien lokal grün ausgeführt.

## Empfehlung
NEEDS_REWORK
