# Task 385: sqlstate-helfer-zentralisieren

## Status
- [x] In Bearbeitung
- [x] Review bestanden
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
Volltext: [`docs/specs/spec-385-sqlstate-helfer-zentralisieren.md`](../docs/specs/spec-385-sqlstate-helfer-zentralisieren.md).
„Beide Fehlerformen" = SQLSTATE direkt am Fehler und auf `cause`.

- [x] AK1 – Artikel anlegen, Duplikat: Meldung statt Fehler (beide Fehlerformen)
- [x] AK2 – Artikel ändern, Duplikat: Meldung statt Fehler (beide Fehlerformen)
- [x] AK3 – Katalogname vergeben (anlegen, umbenennen, duplizieren): Meldung statt Fehler (beide Fehlerformen)
- [x] AK4 – Unbekannter Katalog beim Artikel-Anlegen: „Katalog nicht gefunden." (beide Fehlerformen)
- [x] AK5 – SQLSTATE-Prüfung existiert genau einmal, Katalog- und Veranstaltungs-Actions nutzen sie
- [x] AK6 – Veranstaltungs-Actions verhalten sich unverändert (beide Fehlerformen)
- [ ] AK7 – DB-Integrationstest belegt die Erkennung am echten Fehler (`23505` und `23503`)
  – Test geschrieben, aber noch nicht gelaufen (siehe Notizen „Nachtest")
- [x] FS1 – Anderer SQLSTATE wird weitergeworfen
- [x] FS2 – Fehler ohne Code/`cause` und Nicht-Fehler werden weitergeworfen, kein Absturz der Prüfung
- [x] FS3 – `23503` und `23505` werden nie verwechselt

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
- Vorlage: `isUniqueViolation` in `app/veranstaltung/actions.ts` prüft seit #369 bereits `error` und `error.cause`.
- Die beiden Kopien sind nicht mehr byte-gleich, wie #118 noch beschreibt; der dort genannte Pfad
  `app/abrechnung/veranstaltung/` heißt heute `app/veranstaltung/`.
- Die Katalog-Tests (`actions.test.ts`, `catalog-management-actions.test.ts`) stellten nur die unumhüllte Form
  `{ code }` nach und blieben deshalb trotz Bug grün. Beide Formen liefert jetzt `lib/db-errors.fixtures.ts` an alle
  Action-Tests; Beleg gegen die echte DB: `db/veranstaltung.test.ts`, `db/catalog.test.ts`.
- RED-Beleg: mit der alten Katalog-Logik im neuen Helfer scheiterten genau die 8 Fälle der umhüllten Form.
- **Nachtest (offen, AK7):** Die DB-Tests in `db/catalog.test.ts` liefen in der /implement-Session nicht (Kommando mit
  `.env.local` nicht freigegeben). Vor dem Merge lokal ausführen (Kommando unten) oder am PR in der CI ablesen.
- In Produktion kommen beide Formen vor: Einzelabfragen umhüllt, `runAtomic` → `batch()` (Katalog duplizieren) direkt.
  Lokal ist auch dieser Weg umhüllt; die direkte Form braucht deshalb Unit-Tests.
- DB-Tests werden ohne `.env.local` still übersprungen: `pnpm dotenv -e .env.local -- vitest run db/catalog.test.ts`.

## Offene Fragen
<!-- Fragen, die noch geklärt werden müssen -->
Keine. `runWithUniqueCheck` bleibt in den Katalog-Actions (Spec Q1); kein ADR nötig (Spec Q2).

## Review-Findings
<!-- Wird durch /review befüllt -->

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/385-sqlstate-helfer-zentralisieren`
Erstellt: 2026-12-27 08:36
