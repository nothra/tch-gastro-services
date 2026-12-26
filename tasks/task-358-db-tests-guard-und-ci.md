# Task 358: db-tests-guard-und-ci

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Gemeinsame Umsetzung von #358 und #357 in einem PR.

1. **Guard (#358, zuerst):** DB-Integrationstests brechen ab, wenn `DATABASE_URL` nicht auf eine lokale
   Datenbank zeigt.
2. **CI (#357, danach):** Der Job `test` in `.github/workflows/ci.yml` führt die DB-Integrationstests gegen
   einen Postgres-Service aus.

Guard und CI bekommen getrennte Commits. Wird der CI-Teil zäh (flaky Tests), wird der Guard allein gemergt
und #357 aus dem PR-Body genommen.

## Akzeptanzkriterien
Wortlaut: [`docs/specs/spec-358-db-tests-guard-und-ci.md`](../docs/specs/spec-358-db-tests-guard-und-ci.md)
- [ ] AK1 Nicht lokaler Host → Abbruch vor dem ersten Test
- [ ] AK2 URL nicht parsebar oder ohne Host → Abbruch
- [ ] AK3 Query-Parameter `host` → Abbruch
- [ ] AK4 Meldung ohne URL und Zugangsdaten
- [ ] AK5 Lokale URL → DB-Tests laufen
- [ ] AK6 Keine URL außerhalb von CI → DB-Tests übersprungen wie bisher
- [ ] AK7 CI-Job `test` führt die DB-Tests gegen migriertes Postgres aus, keiner übersprungen
- [ ] AK8 CI ohne `DATABASE_URL` → Abbruch
- [ ] AK9 Migration rot → Job rot, Tests starten nicht
- [ ] AK10 Job `test` ohne Secrets und ohne INT/PRD-Zugriff
- [ ] AK11 `app/nav-consistency.test.tsx` unabhängig von der Datenbank
- [ ] AK12 Volle Suite fünfmal grün gegen frische lokale DB

## Technische Notizen
- Guard als Vitest-`globalSetup`; Host aus der geparsten URL lesen, nicht per Textsuche. Test für den Guard.
- Betroffene Suiten: `db/catalog`, `db/veranstaltung`, `db/verzehr`, `db/auslage`, `db/teilnehmer` (`*.test.ts`).
- Bewusst nicht: `ALLOW_DESTRUCTIVE_DB_TESTS`, Test-Marker im DB-Namen, Änderungen an Cleanup und
  Umbenennungs-Test (siehe Kommentar in #358).
- CI: Service `postgres:18-alpine` wie lokal; `drizzle-kit migrate` direkt aufrufen (`pnpm db:migrate` lädt
  `.env.local`). `factory-ci.yml` bleibt unverändert (anders als in #357 beschrieben).

### Befund Probelauf (2026-12-26)
Volle Vitest-Suite, fünfmal gegen einen frischen, nur migrierten `postgres:18-alpine`:
- Alle DB-Integrationstests in allen Läufen grün, ohne Seed.
- `app/nav-consistency.test.tsx` in allen Läufen rot (1–2 Fälle, wechselnd): `Home` liest dort ungemockt
  `listOffeneVeranstaltungen()` aus der DB. Ohne offene Veranstaltung zeigt die Seite einen zusätzlichen Link
  auf `/veranstaltung`; grün wird der Fall nur, wenn ein paralleler DB-Test gerade eine offene angelegt hat.
  Muss vor dem CI-Schritt behoben werden (Data-Layer mocken wie in `app/page.test.tsx`), sonst ist der
  Required Check `test` rot.
- Der Guard muss daher für die ganze Suite gelten, nicht nur für `db/*.test.ts`.

## Abgrenzung
- **#483** (E2E am PR gegen eigene Postgres-DB) ist nicht Teil dieser Task. Postgres-Service und
  Migrationsschritt so anlegen, dass #483 sie unverändert übernehmen kann (gleiches Image, gleiche
  lokale URL, gleicher Migrationsaufruf).
- **#166** (PR-Preview mit Neon-Branch) ist die Alternative zu #483; die Wahl fällt in `/architecture` zu #483.

## Offene Fragen
_Keine._ (Seed geklärt: Migration genügt, siehe Befund.)

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `test/358-db-tests-guard-und-ci`
Erstellt: 2026-12-26 19:32
