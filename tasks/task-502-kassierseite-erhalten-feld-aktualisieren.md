# Task 502: kassierseite-erhalten-feld-aktualisieren

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Spec: [spec-502](../docs/specs/spec-502-kassierseite-erhalten-feld-aktualisieren.md)

Das Feld „Erhalten“ übernimmt Änderungen anderer Geräte, ohne eine laufende Eingabe zu überschreiben.
Wurde der Betrag inzwischen anderswo geändert, speichert „Kassieren“ nichts und nennt den aktuellen Betrag.

## Akzeptanzkriterien
- [ ] AK1: GIVEN eine Zeile ohne laufende Eingabe WHEN ihr Betrag anderswo geändert wurde und die
  Seite neue Serverdaten erhält THEN zeigen Feld und Spende-Vorschau den neuen Stand; ein anderswo
  entfernter Betrag ergibt ein leeres Feld.
- [ ] AK2: GIVEN eine Zeile mit laufender Eingabe WHEN ihr Betrag anderswo geändert wurde und die
  Seite neue Serverdaten erhält THEN bleibt die Eingabe unverändert stehen.
- [ ] AK3: GIVEN ein leeres, unberührtes Feld auf Gerät A ohne neue Serverdaten WHEN B 5,00 €
  kassiert hat und A „Kassieren“ klickt THEN bleiben 5,00 € gespeichert und A sieht den
  Konflikt-Hinweis mit 5,00 €.
- [ ] AK4: GIVEN eine laufende Eingabe von 8,00 € auf Gerät A WHEN B inzwischen 5,00 € kassiert hat
  und A „Kassieren“ klickt THEN bleiben 5,00 € gespeichert und A sieht den Konflikt-Hinweis mit
  5,00 €. Das gilt auch, wenn A nach AK2 bereits neue Serverdaten erhalten hat.
- [ ] AK5: GIVEN B hat denselben Betrag kassiert, den A eingibt WHEN A „Kassieren“ klickt THEN
  erscheint ebenfalls der Konflikt-Hinweis, damit ein doppeltes Kassieren auffällt.
- [ ] AK6: GIVEN ein Konflikt-Hinweis WHEN er erscheint THEN bleibt eine laufende Eingabe im Feld
  stehen; ein unberührtes Feld zeigt den aktuellen Betrag.
- [ ] AK7: GIVEN ein Konflikt-Hinweis WHEN A erneut „Kassieren“ klickt und der Betrag sich seitdem
  nicht wieder geändert hat THEN wird der Feldinhalt gespeichert. Hat er sich wieder geändert, wird
  erneut angehalten.
- [ ] AK8: GIVEN kein Konflikt WHEN A kassiert, korrigiert oder das Feld leert und „Kassieren“ klickt
  THEN wird wie bisher gespeichert bzw. der Betrag entfernt, auch mehrmals nacheinander.
- [ ] AK9: GIVEN zwei Geräte mit demselben bekannten Betrag WHEN beide gleichzeitig kassieren THEN
  wird genau ein Betrag gespeichert und das andere Gerät erhält den Konflikt-Hinweis.
- [ ] AK10: GIVEN die Playwright-Suite mit Datenschalter WHEN sie läuft THEN weist sie AK1 und AK3 mit
  zwei parallelen Seiten am echten Server nach.
- [ ] F1: GIVEN eine ungültige Eingabe WHEN A „Kassieren“ klickt THEN erscheint die bisherige
  Feld-Meldung und nichts wird gespeichert.
- [ ] F2: GIVEN die Veranstaltung wurde inzwischen abgeschlossen oder die Zeile entfernt WHEN A
  „Kassieren“ klickt THEN erscheint die bisherige Meldung dafür, nicht der Konflikt-Hinweis.
- [ ] F3: GIVEN der bekannte Betrag fehlt in der Anfrage oder ist ungültig WHEN sie den Server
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

## Offene Fragen
Keine.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/502-kassierseite-erhalten-feld-aktualisieren`
Erstellt: 2026-12-31 17:38
