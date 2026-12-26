# Spec: DB-Integrationstests absichern (#358) und in CI ausführen (#357)

## Kontext

Die DB-Integrationstests (`db/{catalog,veranstaltung,verzehr,auslage,teilnehmer}.test.ts`) laufen gegen die
Datenbank, auf die `DATABASE_URL` zeigt. Einziges Gate ist `describe.skipIf(!hasDb)`. Daraus folgen zwei Lücken:

- **#358:** Zeigt die URL auf INT oder PRD, schreiben und löschen die Tests dort. Auslöser sind
  `pnpm dotenv -e .env.local -- vitest run` mit falscher URL oder eine in der Shell exportierte `DATABASE_URL`;
  `pnpm test` allein lädt `.env.local` nicht.
- **#357:** In CI ist keine `DATABASE_URL` gesetzt. Die Tests werden dort still übersprungen, der Job `test` ist
  grün, ohne sie ausgeführt zu haben.

**Probelauf (2026-12-26):** volle Vitest-Suite, fünfmal gegen einen frischen, nur migrierten
`postgres:18-alpine`. Alle DB-Integrationstests waren in jedem Lauf grün, ohne Seed. Rot war in jedem Lauf
`app/nav-consistency.test.tsx`: Der Test liest über die Startseite ungemockt aus der Datenbank, sein Ergebnis
hängt davon ab, ob gerade eine offene Veranstaltung existiert.

## Scope

**Inbegriffen:**
- Schutz der gesamten Vitest-Suite vor einer nicht lokalen Datenbank. Nicht nur `db/*.test.ts`, weil auch andere
  Tests die Datenbank erreichen können (siehe Probelauf).
- Ausführung der DB-Integrationstests im bestehenden CI-Job `test` (`.github/workflows/ci.yml`, Required Check).
- `app/nav-consistency.test.tsx` unabhängig von der Datenbank machen.
- Veraltete Aussagen „in CI ohne DB übersprungen" in den fünf Testdateien und die Beschreibung in
  `docs/project/betrieb.md` anpassen.

**Nicht inbegriffen:**
- Freigabe-Variable (`ALLOW_DESTRUCTIVE_DB_TESTS`) oder Test-Marker im Datenbanknamen: Die Host-Prüfung genügt.
- Zusätzliche Zusicherung in `cleanupCreatedRows()` und Umbau des Umbenennungs-Tests (`db/catalog.test.ts`): Mit
  dem Schutz trifft beides nur noch eine lokale Datenbank.
- Playwright/E2E. E2E am PR ist #483 (Alternative: #166). Der Schutz gilt nicht für E2E-Läufe; `test:e2e:int`
  bleibt möglich.
- `factory-ci.yml` (gehört der Factory; #357 nennt sie noch als Ort).
- Tests gegen den Neon-Treiber.

## Akzeptanzkriterien

**Schutz (#358)**
- [ ] **AK1** GIVEN eine `DATABASE_URL`, deren Host nicht `localhost` oder `127.0.0.1` ist WHEN Vitest
      startet THEN bricht der Lauf vor dem ersten Test mit Exit-Code ≠ 0 ab, und die Meldung nennt Grund und
      Abhilfe. (`::1` gehört nicht dazu: `pg` kann sich mit `[::1]` in der URL nicht verbinden, #484.)
- [ ] **AK2** GIVEN eine `DATABASE_URL`, die nicht parsebar ist oder keinen Host enthält WHEN Vitest startet THEN
      bricht der Lauf ebenso ab. Dasselbe gilt, wenn sie nicht mit `postgres://` oder `postgresql://` beginnt oder
      Leerzeichen enthält (`pg` liest sie dann anders, #484).
- [ ] **AK3** GIVEN eine `DATABASE_URL` mit lokalem Host und einem Query-Parameter `host` WHEN Vitest startet THEN
      bricht der Lauf ebenso ab (der `pg`-Treiber verbindet sich dann mit dem Host aus dem Parameter).
- [ ] **AK4** GIVEN ein Abbruch nach AK1–AK3 WHEN die Meldung ausgegeben wird THEN enthält sie weder die URL noch
      Benutzername oder Passwort.
- [ ] **AK5** GIVEN eine lokale `DATABASE_URL` ohne Query-Parameter `host` WHEN Vitest startet THEN laufen die
      DB-Integrationstests wie bisher.
- [ ] **AK6** GIVEN keine oder eine leere `DATABASE_URL` außerhalb von CI WHEN Vitest startet THEN läuft die Suite
      und überspringt die DB-Integrationstests wie bisher.

**CI (#357)**
- [ ] **AK7** GIVEN ein PR oder ein Push, der `ci.yml` auslöst WHEN der Job `test` läuft THEN laufen die
      DB-Integrationstests gegen eine frische, vollständig migrierte Postgres-Datenbank derselben Major-Version
      wie lokal, und keiner davon wird übersprungen.
- [ ] **AK8** GIVEN ein CI-Lauf ohne `DATABASE_URL` WHEN Vitest startet THEN bricht der Lauf ab, statt die
      DB-Integrationstests still zu überspringen.
- [ ] **AK9** GIVEN eine Migration schlägt im Job `test` fehl WHEN der Job weiterläuft THEN ist er rot, und die
      Tests starten nicht.
- [ ] **AK10** GIVEN der Job `test` WHEN er läuft THEN braucht er kein Repository-Secret und keinen Zugriff auf
      INT oder PRD.

**Testisolation**
- [ ] **AK11** GIVEN eine lokale Datenbank, mit und ohne offene Veranstaltung WHEN `app/nav-consistency.test.tsx`
      läuft THEN ist das Ergebnis in beiden Fällen grün und gleich wie ohne Datenbank.
- [ ] **AK12** GIVEN eine frische, migrierte lokale Datenbank WHEN die volle Suite fünfmal nacheinander läuft THEN
      ist jeder Lauf grün.

## Fehlerszenarien

- [ ] Host nur per Textsuche geprüft, z. B. `localhost` als Benutzername, Datenbankname oder Teil von
      `localhost.example.com` → muss abgelehnt werden (AK1).
- [ ] Datenbank im CI-Lauf noch nicht bereit, wenn die Migration startet → der Job wartet auf Bereitschaft, statt
      zufällig rot zu werden (AK7).
- [ ] DB-Tests in CI doch instabil → der Schutz (AK1–AK6) wird allein gemergt und #357 bleibt offen
      (`Closes #357` aus dem PR-Body entfernen).

## Umsetzungsreihenfolge

Getrennte Commits: erst Schutz (AK1–AK6), dann Testisolation (AK11), dann CI (AK7–AK10).

## Offene Fragen

Keine. Kein ADR nötig: keine neue Technologie, kein geänderter Produktionscode.
