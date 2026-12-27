# Review: Task 385

Geprüfter Stand: `efa7fb2` (Runde 1)

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)

Keine. Die Perspektive logik hatte hier gemeldet, dass der DB-Nachweis zu AK7 noch nie gelaufen sei (so steht es in der
Task-Datei). Das Nachprüfen hat das widerlegt: Der CI-Job `test` am PR #490 lief auf genau diesem Commit gegen
Postgres, `db/catalog.test.ts` mit 44 und `db/veranstaltung.test.ts` mit 43 Tests, alle grün und keiner übersprungen
([Job-Log](https://github.com/nothra/tch-gastro-services/actions/runs/52078294140/job/161028765526)).

## Nitpicks (optional)
- [ ] [koordinator] `tasks/task-385-sqlstate-helfer-zentralisieren.md` (AK7 und Notiz „Nachtest") – Der Stand ist überholt: AK7 ist durch den CI-Lauf oben belegt. Checkbox abhaken und die Notiz anpassen, sonst bleibt ein erfülltes Kriterium vor dem Merge offen.
- [ ] [qualitaet] `lib/db-errors.fixtures.ts:8-9` – Der Kommentar nennt `db/catalog.test.ts` als Beleg für die umhüllte Form. Dort werden nur die Prädikate geprüft, die auch bei direkter Form grün wären. Die Form selbst belegt nur `db/veranstaltung.test.ts:323-324`; den Verweis darauf beschränken.
- [ ] [qualitaet] `app/verwaltung/katalog/actions.test.ts:170-177` – Der Testtitel erklärt nicht, warum der Text `"23505"` geprüft wird (ein Text, der wie ein SQLSTATE aussieht, gilt nicht als Duplikat). Fall benennen wie in `lib/db-errors.test.ts:29-36`.
- [ ] [qualitaet] `app/verwaltung/katalog/actions.ts:34-37` – Der Kommentar an `runWithUniqueCheck` nennt nur `UNIQUE(catalog_id, name, size)`. Die Funktion deckt auch den Katalognamen ab (anlegen, umbenennen, duplizieren).
- [ ] [architektur] `lib/db-errors.ts:14-16` – Die direkte Fehlerform sichern nur Unit-Tests ab, weil lokal und in der CI kein Neon-Treiber läuft. Ein kurzer Hinweis würde davor schützen, dass der Zweig später als scheinbar tot entfernt wird.
- [ ] [architektur] `lib/db-errors.fixtures.ts:1` – Erste `*.fixtures.ts` im Repo, also ein neues Ablagemuster. Falls es Schule machen soll, in der Projekt-Lesson `testing.md` festhalten (Kandidat für `/codify`).

## Positives
- Der Helfer deckt beide Fehlerformen ab. Am installierten Paketcode nachgeprüft: Einzelabfragen laufen in `drizzle-orm/neon-http/session.js` über `queryWithCache`, `batch()` ruft `client.transaction` ohne diese Hülle auf; `NeonDbError` trägt den SQLSTATE auf `code`.
- Die SQLSTATE-Prüfung gibt es im Produktionscode nur noch in `lib/db-errors.ts` (AK5). Das Modul hat keine Imports, und die Fangstellen der Veranstaltungs-Actions sind unverändert (AK6).
- `23505` und `23503` sind sauber getrennt (FS3); `null`, `undefined` und Texte bringen die Prüfung nicht zum Absturz (FS2).
- Die Action-Tests laufen über beide Fehlerformen und prüfen genaue Meldung, ausbleibendes `revalidatePath` und Weiterwurf desselben Fehlerobjekts.
- Die DB-Tests prüfen den Helfer am echten Fehler statt mit pauschalem `toThrow()`. `geworfenerFehler` schlägt fehl, wenn die Operation unerwartet gelingt.
- Die betroffenen Unit-Tests liefen im Review lokal grün (354 Tests in 14 Dateien).

## Empfehlung
APPROVED
