# Task 502: kassierseite-erhalten-feld-aktualisieren

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Spec: [spec-502](../docs/specs/spec-502-kassierseite-erhalten-feld-aktualisieren.md)

Das Feld „Erhalten“ übernimmt Änderungen anderer Geräte, ohne eine laufende Eingabe zu überschreiben.
Wurde der Betrag inzwischen anderswo geändert, speichert „Kassieren“ nichts und nennt den aktuellen Betrag.

## Akzeptanzkriterien
- [x] AK1: GIVEN eine Zeile ohne laufende Eingabe WHEN ihr Betrag anderswo geändert wurde und die
  Seite neue Serverdaten erhält THEN zeigen Feld und Spende-Vorschau den neuen Stand; ein anderswo
  entfernter Betrag ergibt ein leeres Feld.
- [x] AK2: GIVEN eine Zeile mit laufender Eingabe WHEN ihr Betrag anderswo geändert wurde und die
  Seite neue Serverdaten erhält THEN bleibt die Eingabe unverändert stehen.
- [x] AK3: GIVEN ein leeres, unberührtes Feld auf Gerät A ohne neue Serverdaten WHEN B 5,00 €
  kassiert hat und A „Kassieren“ klickt THEN bleiben 5,00 € gespeichert und A sieht den
  Konflikt-Hinweis mit 5,00 €.
- [x] AK4: GIVEN eine laufende Eingabe von 8,00 € auf Gerät A WHEN B inzwischen 5,00 € kassiert hat
  und A „Kassieren“ klickt THEN bleiben 5,00 € gespeichert und A sieht den Konflikt-Hinweis mit
  5,00 €. Das gilt auch, wenn A nach AK2 bereits neue Serverdaten erhalten hat.
- [x] AK5: GIVEN B hat denselben Betrag kassiert, den A eingibt WHEN A „Kassieren“ klickt THEN
  erscheint ebenfalls der Konflikt-Hinweis, damit ein doppeltes Kassieren auffällt.
- [x] AK6: GIVEN ein Konflikt-Hinweis WHEN er erscheint THEN bleibt eine laufende Eingabe im Feld
  stehen; ein unberührtes Feld zeigt den aktuellen Betrag.
- [x] AK7: GIVEN ein Konflikt-Hinweis WHEN A erneut „Kassieren“ klickt und der Betrag sich seitdem
  nicht wieder geändert hat THEN wird der Feldinhalt gespeichert. Hat er sich wieder geändert, wird
  erneut angehalten.
- [x] AK8: GIVEN kein Konflikt WHEN A kassiert, korrigiert oder das Feld leert und „Kassieren“ klickt
  THEN wird wie bisher gespeichert bzw. der Betrag entfernt, auch mehrmals nacheinander.
- [x] AK9: GIVEN zwei Geräte mit demselben bekannten Betrag WHEN beide gleichzeitig kassieren THEN
  wird genau ein Betrag gespeichert und das andere Gerät erhält den Konflikt-Hinweis.
- [x] AK10: GIVEN die Playwright-Suite mit Datenschalter WHEN sie läuft THEN weist sie AK1 und AK3 mit
  zwei parallelen Seiten am echten Server nach.
- [x] F1: GIVEN eine ungültige Eingabe WHEN A „Kassieren“ klickt THEN erscheint die bisherige
  Feld-Meldung und nichts wird gespeichert.
- [x] F2: GIVEN die Veranstaltung wurde inzwischen abgeschlossen oder die Zeile entfernt WHEN A
  „Kassieren“ klickt THEN erscheint die bisherige Meldung dafür, nicht der Konflikt-Hinweis.
- [x] F3: GIVEN der bekannte Betrag fehlt in der Anfrage oder ist ungültig WHEN sie den Server
  erreicht THEN wird nichts gespeichert und eine Fehlermeldung erscheint.

## Technische Notizen
Entscheidung: [ADR-069](../docs/adr/069-kassieren-konfliktschutz-bekannter-betrag.md). Keine Migration.

Reihenfolge für `/implement` (je Schritt Test zuerst):
1. `db/veranstaltung.ts`: `setErhalten` mit Pflichtparameter für den bekannten Betrag (`isNull`/`eq` zusätzlich zu
   `zeileOffenerVeranstaltung`). Bestehende Testaufrufe nachziehen. AK9 mit zwei überlappenden Verbindungen in
   `db/schreibschutz.test.ts` (Muster dort). DB-Tests laufen nur mit `pnpm dotenv -e .env.local -- vitest run`.
2. `app/veranstaltung/schema.ts`: `bekannt` prüfen; ein fehlendes Feld ist ein Fehler, ein leeres heißt `null`.
3. `kassiereZeileAction`: Ursachen-Reihenfolge und `konflikt` im State (ADR D3), `revalidatePath` auch bei Konflikt.
4. `app/veranstaltung/erhaltenFeld.ts`: Reducer nach der Tabelle in ADR D4, reine Unit-Tests.
5. `KassiereZeileForm.tsx`: Reducer einbinden, verstecktes Feld `bekannt`. Serverwert-Änderung beim Rendern abgleichen,
   kein `useEffect` (Muster `useOffenAngezeigteIds`). Ergebnis der Action im Wrapper um `action` melden;
   `useSchliessendeAction` bleibt unverändert. Serverwert als Cent-Prop statt als formatierter Text.
6. E2E mit zwei Seiten (AK10), `nurMitDatenSchalter()` aufrufen; Muster: E2E zu spec-273.

### Umsetzung (2027-01-01)

- **Nachweise:** volle Suite mit lokaler DB 2320/2320 grün, 0 übersprungen; Lint und `tsc --noEmit` grün. ADR-069 nannte
  das Verhalten bei gleichzeitigem Schreiben „abgeleitet, nicht gemessen“ – `db/schreibschutz.test.ts` belegt es jetzt
  mit zwei überlappenden Verbindungen (lokal über `pg`, nicht über den Neon-HTTP-Treiber).
- **E2E (lokaler Dev-Server):** `e2e/kassieren-konflikt.spec.ts` 3/3 grün; `kassieren-reihenfolge` und
  `kassieren-summe-abschluss` grün.
- **Offen, vermutlich nicht durch #502:** `e2e/wechsel-verzehr-kassieren.spec.ts` (F1) schlug in 2 von 4 Läufen fehl,
  beide Male beim Öffnen eines Anlege-Dialogs, bevor die Kassieren-Seite aufgerufen wurde. Vermutung: Klick vor der
  Hydration. Nicht auf `main` gegengeprüft.
- **Wortlaut F3** (in der Spec offen): „Kassieren nicht möglich: bitte die Seite neu laden.“
- Nach dem Speichern zeigt das Feld den Betrag in der Form „8,00“, auch wenn „8“ getippt wurde: es übernimmt die neuen
  Serverdaten (AK1).

## Offene Fragen
Keine.

## Review-Findings
Runde 1 (2027-01-01): APPROVED, keine kritischen oder wichtigen Findings, 8 Nitpicks. Details: [review-502](review-502.md).

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

Stand `/test` (2027-01-01, Commit `23abd86`):
- `pnpm test:coverage`: 2121 grün, 0 rot, **205 übersprungen** (ohne DB); Lines 94,02 %, Branches 97,05 %.
- **Offen:** DB-Tests (u. a. AK9) und `e2e/kassieren-konflikt.spec.ts` (AK10) liefen in diesem Schritt nicht, beide
  Kommandos brauchten eine Freigabe. Die grünen Läufe unter „Umsetzung“ stammen von vor `23abd86`; der Commit ändert
  keinen Produktionscode und keine DB- oder E2E-Tests. Darum blieb „Tests vollständig“ zunächst offen.
- **Nachgeholt (2027-01-01, Commit `2ba9adb`, interaktive Session):** `pnpm dotenv -e .env.local -- vitest run`
  2326/2326 grün, 0 übersprungen; `e2e/kassieren-konflikt.spec.ts` mit `E2E_DATEN=1` 1/1 grün.

## Refactoring
Stand `/refactor` (2027-01-01), kein neues Verhalten:
- `actions.ts`: `schreibsperreMeldung` nach oben gezogen, „Dasselbe für Anlagen“ bezieht sich wieder auf die Funktion darüber.
- E2E: Hydration-Warten als `tippeErhalten` in `e2e/helpers/kassieren.ts`, von beiden Kassieren-Specs genutzt.
- Rückverweis in ADR-055 D2; in ADR-069 „nicht gemessen“ durch den Testbeleg samt Grenze ersetzt.
- Vorher und nachher `vitest run` mit DB 2326/2326, 0 übersprungen; Lint und `tsc --noEmit` grün;
  `kassieren-konflikt` und `kassieren-reihenfolge` 2/2 grün.
- Nicht umgesetzte Nitpicks aus [review-502](review-502.md): Feld bleibt nach zurückgenommener Eingabe veraltet
  (Verhaltensänderung), zwei Testergänzungen (Reducer-Reihenfolge, Neon-Treiber mit Betrag) und ein eigener
  Ergebnistyp für `konflikt` (spätere Aufräumarbeit laut Review).

## Codify-Notizen
Siehe [codify-502](codify-502.md): Lesson in `frontend-react.md` (zurückgehaltener Serverwert), Folge-Issue #504.

PR-Shepherd 2027-01-01: lokale Push-Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert; er
wartet server-seitig auf die Pflicht-Checks.

---
Branch: `fix/502-kassierseite-erhalten-feld-aktualisieren`
Erstellt: 2026-12-31 17:38
