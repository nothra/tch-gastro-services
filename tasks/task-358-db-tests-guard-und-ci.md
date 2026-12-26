# Task 358: db-tests-guard-und-ci

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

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
- [x] AK1 Nicht lokaler Host → Abbruch vor dem ersten Test
- [x] AK2 URL nicht parsebar oder ohne Host → Abbruch
- [x] AK3 Query-Parameter `host` → Abbruch
- [x] AK4 Meldung ohne URL und Zugangsdaten
- [x] AK5 Lokale URL → DB-Tests laufen
- [x] AK6 Keine URL außerhalb von CI → DB-Tests übersprungen wie bisher
- [x] AK7 CI-Job `test` führt die DB-Tests gegen migriertes Postgres aus, keiner übersprungen
- [x] AK8 CI ohne `DATABASE_URL` → Abbruch
- [x] AK9 Migration rot → Job rot, Tests starten nicht
- [x] AK10 Job `test` ohne Secrets und ohne INT/PRD-Zugriff
- [x] AK11 `app/nav-consistency.test.tsx` unabhängig von der Datenbank
- [x] AK12 Volle Suite fünfmal grün gegen frische lokale DB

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

### Umsetzung (2026-12-26)
- **AK7 offen bis zum ersten CI-Lauf am PR:** `ci.yml` läuft nur bei PR und Push auf `main`. Lokal belegt mit
  gleichem Image, gleichen Service-Optionen (anderer Host-Port) und `CI=true`. Am PR im Log des Jobs `test` prüfen: 0 skipped.
- **AK12:** fünf Läufe der vollen Suite gegen eine frische, migrierte DB, je 1942 Tests grün, 0 übersprungen.
- **AK9:** `drizzle-kit migrate` endet bei SQL-Fehler und bei nicht erreichbarer DB mit Exit 1.
- **AK8 liegt im CI-Commit**, nicht im Guard-Commit: Allein gemergt würde die Bedingung den Job `test` ohne
  Postgres-Service rot machen.
- **CI-URL ohne Passwort:** Der Service nutzt `POSTGRES_HOST_AUTH_METHOD=trust`. Host, Port, Benutzer und
  Datenbank sind wie lokal, nur das Passwort fehlt. So steht kein Credential in `ci.yml`; #483 kann das übernehmen.
- **`pg_isready -h 127.0.0.1`:** Über den Unix-Socket meldet sich schon der temporäre Init-Server des Images bereit.
- **AK11:** Der Mock allein genügt nicht, weil der Leer-Hinweis auch auf `/veranstaltung` verlinkt. Verglichen wird
  jetzt nur die Navigation „Bereiche".
- Keine UI-Änderung, daher keine Oberflächentests.

## Abgrenzung
- **#483** (E2E am PR gegen eigene Postgres-DB) ist nicht Teil dieser Task. Postgres-Service und
  Migrationsschritt so anlegen, dass #483 sie unverändert übernehmen kann (gleiches Image, gleiche
  lokale URL, gleicher Migrationsaufruf).
- **#166** (PR-Preview mit Neon-Branch) ist die Alternative zu #483; die Wahl fällt in `/architecture` zu #483.

## Offene Fragen
_Keine._ (Seed geklärt: Migration genügt, siehe Befund.)

## Testunabhängigkeit
- Tests: Sub-Agent factory-test
- Tests: Sub-Agent factory-test
- Tests: Sub-Agent factory-test

### Befund dritter Testlauf (2026-12-26, nach der Schema-Prüfung)
- 128/128 Testdateien, 1964/1964 Tests grün (fünfmal, eigene lokale DB); Coverage Lines 98,88 %. Kein Fehler im
  Produktionscode, keine offene Rückfrage.

### Befund zweiter Testlauf (2026-12-26, nach dem `[::1]`-Fix)
- 128/128 Testdateien, 1945/1945 Tests grün, keine übersprungen (eigene lokale DB); Coverage Lines 98,87 %.
- **Führendes Leerzeichen:** Der Guard liest bei `" postgresql://localhost/…"` den Host `localhost`, `pg` dagegen
  `base`. INT/PRD werden nicht erreicht, der Wortlaut von AK1 ist aber verletzt. **Behoben** nach Entscheidung des Nutzers
  (Schema- und Leerzeichen-Prüfung, AK2 ergänzt).

### Befund Testlauf (2026-12-26)
- **AK7 belegt:** CI-Lauf 51995917852 (Stand `8f4c6c3`): Migration erfolgreich, 128/128 Testdateien und
  1942/1942 Tests grün, keine übersprungen.
- **`[::1]`:** Der Guard lässt die Schreibweise wie in AK1 vorgesehen durch, `pg` verbindet sich damit aber nicht
  (`ENOTFOUND [::1]`, vom Test-Agenten nachgestellt). Die DB-Tests schlagen dann laut fehl; eine fremde Datenbank
  wird nicht erreicht. **Behoben** nach Entscheidung des Nutzers: Der Guard lehnt `[::1]` ab, AK1 ist angepasst.
  Die Schema-Prüfung aus #484 wurde danach ebenfalls umgesetzt.

### Refactoring (2026-12-26)
- Guard-Test: Muster der Vitest-Zusammenfassung als Konstante `PASSED_TESTS_SUMMARY`.
- `ci.yml`: veralteten Kopfkommentar („Inhalt unverändert“) korrigiert.
- Die entleerte Wegwerf-Datei `db/zz-ipv6-probe.tmp.test.ts` war versehentlich in `a22841f` committet und ist
  wieder entfernt.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->
Report: [`codify-358.md`](codify-358.md). Zwei Projekt-Lessons (`testing.md`), `nothra/dev-factory#150`, Folge-Issue
#484.

---
Branch: `test/358-db-tests-guard-und-ci`
Erstellt: 2026-12-26 19:32

PR-Shepherd 2026-12-26: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.
