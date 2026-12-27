# Task 385: sqlstate-helfer-zentralisieren

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Gemeinsame Umsetzung von #385 (Bug) und #118 (Tech-Debt); beide Issues schließt derselbe PR.

- **#385:** `hasSqlState` in `app/verwaltung/katalog/actions.ts` prüft nur `error.code`. Drizzle (≥ 0.44) umhüllt
  Treiberfehler in `DrizzleQueryError` und legt den SQLSTATE auf `cause`. Duplikat- (`23505`) und
  FK-Meldung (`23503`) der Katalog-Actions greifen dadurch vermutlich nie; der Fehler schlägt unbehandelt durch.
- **#118:** Die SQLSTATE-Prüfung liegt doppelt vor (`app/veranstaltung/actions.ts`,
  `app/verwaltung/katalog/actions.ts`) und soll in einen gemeinsamen Helfer, Vorschlag `lib/db-errors.ts`.

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [ ] GIVEN ... WHEN ... THEN ...

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
- Vorlage: `isUniqueViolation` in `app/veranstaltung/actions.ts` prüft seit #369 bereits `error` und `error.cause`.
- Die beiden Kopien sind nicht mehr byte-gleich, wie #118 noch beschreibt; der dort genannte Pfad
  `app/abrechnung/veranstaltung/` heißt heute `app/veranstaltung/`.
- Die Katalog-Tests (`actions.test.ts`, `catalog-management-actions.test.ts`) stellen nur die unumhüllte Form
  `{ code }` nach und bleiben deshalb trotz Bug grün. Umhüllte Form: `umhuellterDbFehler` in
  `app/veranstaltung/actions.test.ts`; Beleg gegen die echte DB: `db/veranstaltung.test.ts`.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
- `runWithUniqueCheck` mitvereinheitlichen? In #118 nur optional; genutzt wird es allein in den Katalog-Actions.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/385-sqlstate-helfer-zentralisieren`
Erstellt: 2026-12-27 08:36
