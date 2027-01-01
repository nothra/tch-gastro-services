# Task 504: db-tests-e2e-pipeline-ohne-freigabe

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
DB-Tests und einzelne E2E-Specs im automatischen Pipeline-Lauf ohne Freigabe ausführbar machen (#504).
Spec: `docs/specs/spec-504-db-tests-e2e-pipeline-ohne-freigabe.md`

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [ ] AK1 Vitest-Lauf über das Skript führt die DB-Integrationstests mit aus
- [ ] AK2 Benannte E2E-Specs laufen, auch datenanlegende
- [ ] AK3 Container wird gestartet, eigene Testdatenbank frisch angelegt und migriert (E2E: geseedet), `tch_dev` unverändert
- [ ] AK4 Nicht lokale `DATABASE_URL` führt zum Abbruch vor jeder Aktion
- [ ] AK5 Nicht lokale E2E-Ziel-URL führt zum Abbruch
- [ ] AK6 Skript gibt keine Werte aus `.env.local` aus
- [ ] AK7 Belegter Port 3000 führt bei E2E zum Abbruch
- [ ] AK8 Fehlschlag ergibt Exit-Code ungleich 0 mit genanntem Schritt
- [ ] AK9 `/test` läuft im Pipeline-Lauf ohne Freigabe durch
- [ ] AK10 Zwei Worktrees mit verschiedenen Migrationen stören sich nicht

## Technische Notizen
Entscheidung: [ADR-070](../docs/adr/070-lokale-tests-gegen-eigene-testdatenbank.md).

**Dateien:** `scripts/project/lokale-tests.sh` (nur Einstieg), `scripts/project/lokale-tests.ts` (Logik),
`scripts/project/tests/lokale-tests.test.ts`, `playwright.lokal.config.ts`; Doku in `docs/project/betrieb.md` und
`docs/factory/PROJECT-CONTEXT.md`. Keine Änderung an `.claude/` oder Factory-Dateien.

**Ablauf:** Argumente prüfen → `DATABASE_URL` vorhanden und lokal → Container → Testdatenbank neu anlegen → migrieren →
(E2E) seeden → Tests. Jeder Schritt bricht bei Fehler mit seinem Namen ab.

**Fallstricke:**
- `assertSafeTestDatabase` lässt eine fehlende `DATABASE_URL` außerhalb von CI durch: im Skript selbst abfangen.
- `docker compose up` im Worktree nimmt dessen Ordnernamen als Projektnamen, kollidiert dann mit
  `container_name: tch-gastro-db` und legt ein anderes Volume an. Deshalb: Datenbank erreichbar → nichts tun; Container
  vorhanden → `docker start`; sonst `docker compose --project-name tchgastroservices up -d`. Danach auf Bereitschaft warten.
- `pnpm db:migrate` und `pnpm db:seed` nicht verwenden, sondern `drizzle-kit migrate` und `tsx db/seed.ts` mit gesetzter
  Umgebung (wie in `ci.yml`).
- `DROP DATABASE … WITH (FORCE)` über eine Verbindung zu `tch_dev`; der Name wird vorher gegen das Muster geprüft.
- `playwright.lokal.config.ts` per Spread erweitern, nicht per `defineConfig(base, …)` (siehe `playwright.ci.config.ts`).
- Fehler von `pg` nicht ungefiltert ausgeben (AK6).

**Testen ohne Infrastruktur:** Argumentprüfung, Namens- und URL-Ableitung, Löschschutz und Schrittfolge als reine Funktionen
bzw. mit injiziertem Prozess-Starter. AK1–AK3, AK7 und AK10 zusätzlich einmal echt gegen Docker belegen.

## Offene Fragen
Keine.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/504-db-tests-e2e-pipeline-ohne-freigabe`
Erstellt: 2027-01-01 22:55
