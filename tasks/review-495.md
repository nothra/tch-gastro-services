# Review: Task 495

Runde 2 (2026-12-29), geprüfter Stand `5878367`.

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)
- [ ] [logik, architektur] `tasks/task-495-konto-menue-safari-16-geschlossen.md:87` – Zwei Nachweise fehlen: die Rot-Probe der neuen E2E-Spec mit `KontoMenue.tsx` von `main` (AK9) und die Abnahme auf dem gemeldeten iPad (AK10). – Begründung: Beides sind Akzeptanzkriterien, und der CI-Job `e2e` deckt sie nicht ab. Dass die Spec am alten Stand scheitert, ist nach dem Code zu erwarten (dort verbirgt ohne Popover-API nichts das Menü), aber nicht belegt. **Nicht nachgeprüft:** `pnpm test:e2e` war auch in dieser Session nicht freigegeben. Vorschlag: Rot-Probe einmal ausführen (rot am sichtbaren Menü, nicht an der Prüfung des Helfers), iPad-Abnahme durch einen Menschen vor dem Merge, beide Ergebnisse in die Task-Datei. **Widerlegter Teil:** Beide Perspektiven übernahmen aus der Task-Datei, die Spec sei nie gelaufen. Das ist überholt: Im CI-Lauf 52404209250 (PR #496, Stand `5878367`, Produktions-Build) liefen alle 10 Tests der neuen Spec und die 6 aus `header-startseite.spec.ts` grün, gesamt 58 bestanden. AK1–AK8 sind damit in Chromium belegt; der Hinweis „noch nie gelaufen“ in der Task-Datei (auch in „Review-Findings“) ist zu korrigieren.

## Nitpicks (optional)
- [ ] [qualitaet] `scripts/project/tests/e2e-ohne-popover.test.ts:10` – `RUECKFALL_KLASSE` ist eine Handkopie aus `app/components/KontoMenue.tsx:20`, ohne es zu sagen. Ändert sich die Klasse dort, prüft der Test unbemerkt den alten Stand. Ein Kommentar mit der Quelle reicht.
- [ ] [qualitaet] `app/components/ui/AktionsMenue.tsx:68` – Der Kommentar begründet das Lauschen am Dokument mit dem laufenden Zustand, in dem der Hook wegen `aktiv: offen && !laeuft` abgemeldet ist. Gemeint ist die Zeit nach dem Lauf, wenn der Fokus schon verloren ist.
- [ ] [architektur] `docs/project/kleinfunde.md:290` – Der Verweis `e2e/konto-menue-ohne-popover.spec.ts:15` ist veraltet, `login` steht in Zeile 21.
- [ ] [architektur] `docs/adr/061-aktionsmenue-baustein-listenzeile-kennzeichen-auslagen.md:38` – ADR-068 D2 verlagert Escape und Außenklick in `useMenueSchliessen`, ADR-061 verweist nicht darauf. Eine Zeile Nachtrag wie bei ADR-057 wäre konsistent.
- [ ] [logik] `app/components/ui/useMenueSchliessen.ts:35` – Ein Seitenwechsel per Tastatur (Tab, Enter auf einen Link) schließt das Rückfall-Menü nicht, solange die Kopfzeile gemountet bleibt. Die Spec begründet das Schließen nur mit dem Klick außerhalb; bewusst so belassen (wie Runde 1).

## Positives
- Das Ausblenden liegt im CSS und hängt nicht an der Hydration; der E2E-Fall ohne JavaScript prüft genau diesen Stand (AK1).
- Der Knopf gehört zum Innenbereich des Außenklicks, und der Unit-Test stellt mit `pointerdown` vor `click` die echte Ereignisfolge nach (AK3).
- Der native Weg bleibt ohne eigenen `onClick` und ohne `aria-expanded`; der Server-Wert in `useSyncExternalStore` hält HTML und Hydration gleich (AK8).
- `useMenueSchliessen` vermeidet eine zweite Kopie der Menü-Logik, `AktionsMenue.test.tsx` ist unverändert.
- Der E2E-Helfer weist selbst nach, dass die Nachstellung greift. Der kritische Fund aus Runde 1 (maskierter Klassenname) ist behoben und gegen echtes Tailwind-CSS getestet.
- ADR-057, ADR-068 und der ADR-Index sind im selben PR nachgezogen (AK11).
- Nachgeprüft: Unit-Tests unter `app/components` und der Helfer-Test sind lokal grün (27 Dateien, 345 Tests).

## Out of Scope
- Weitere Kopie von `login(page)` in der neuen Spec (qualitaet): bereits in `docs/project/kleinfunde.md` erfasst, kein neuer Eintrag.

## Empfehlung
NEEDS_REWORK
