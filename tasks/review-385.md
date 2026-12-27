# Review: Task 385

Geprüfter Stand: `788181c` (Runde 2; Report der Runde 1 zu `efa7fb2`: `git show 163c55d:tasks/review-385.md`)

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)

Keine.

## Nitpicks (optional)
- [ ] [qualitaet] `lib/db-errors.fixtures.ts:8-9` – Der Kommentar nennt `db/catalog.test.ts` als Beleg für die umhüllte Form. Dort laufen nur die Prädikate, die beide Formen akzeptieren; die Form selbst belegt allein `db/veranstaltung.test.ts:323-324`. Verweis darauf beschränken. (Schon in Runde 1 gemeldet, noch offen.)
- [ ] [qualitaet] `app/verwaltung/katalog/actions.ts:54-61` – Im Kommentar über `createItemOrCatalogNotFound` fehlt „Nur hier erreichbar“ der Bezug. Vorschlag: „Die FK-Violation ist nur hier erreichbar: …“, abgesetzt vom Absatz zum eng gefassten Catch.
- [ ] [qualitaet] `db/catalog.test.ts:170` – `async` an `geworfenerFehler` ist überflüssig, die Funktion gibt das Ergebnis von `operation.then(...)` direkt zurück.
- [ ] [qualitaet] `app/verwaltung/katalog/catalog-management-actions.test.ts:90,102,159,174,297,315` und `app/veranstaltung/actions.test.ts:1541,1550` – Je zwei `it.each(DB_FEHLER_FORMEN)` hintereinander, an anderen Stellen ein `describe.each`. Durchgehend `describe.each` spart die Wiederholung.
- [ ] [architektur] `lib/db-errors.fixtures.ts:1` – Erste `*.fixtures.ts` der App; keine Regel verhindert einen Import aus Produktionscode (heute gibt es keinen). Kommen weitere dazu, die Konvention festhalten (Kandidat für `/codify`).

## Positives
- Der Helfer erkennt beide Fehlerformen (AK1–AK4). Zwei Perspektiven haben das unabhängig am installierten `drizzle-orm` bestätigt: Einzelabfragen laufen über `queryWithCache` und werden umhüllt, `batch()` ruft `client.transaction` ohne Hülle auf.
- Die SQLSTATE-Prüfung steht im Produktionscode nur noch in `lib/db-errors.ts` (AK5). Das Modul hat keine Abhängigkeiten; die Übersetzung in Nutzermeldungen bleibt in den Actions.
- Die Fangstellen der Veranstaltungs-Actions sind unverändert, die Logik entspricht der bisherigen Kopie (AK6).
- Andere Fehler werden je Fangstelle und in beiden Formen als dasselbe Objekt weitergeworfen (`rejects.toBe(error)`, FS1). `null`, `undefined` und Text bringen die Prüfung nicht zum Absturz (FS2); `23505` und `23503` sind getrennt (FS3).
- `DB_FEHLER_FORMEN` gibt allen Action-Tests beide Formen und schließt damit die Lücke, durch die der Bug unbemerkt blieb.
- `db/catalog.test.ts` prüft den Helfer am echten Fehler statt mit pauschalem `toThrow()` (AK7). Der Import von `lib/` steht nur im Test, der Produktionscode in `db/` bleibt frei davon.
- Testlauf der Perspektive logik: 362 Tests in 14 Dateien grün (`lib/db-errors.test.ts`, `app/verwaltung/katalog`, `app/veranstaltung/actions.test.ts`). Die DB-Integrationstests liefen in dieser Runde nicht; dafür gilt der in der Task-Datei notierte Lauf (44 von 44 grün).

## Empfehlung
APPROVED
