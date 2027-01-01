# Spec: Kassierseite – Feld „Erhalten“ bei Änderung auf einem anderen Gerät

## Kontext

Das Feld „Erhalten“ übernimmt den gespeicherten Betrag nur beim ersten Anzeigen. Kassiert ein
anderes Gerät dieselbe Zeile, bleibt das Feld leer oder zeigt den alten Betrag. Ein Klick auf
„Kassieren“ löscht oder überschreibt dann die fremde Zahlung, ohne dass es jemand merkt.

Quelle: Issue #502, gefunden im `/review` zu #273
([spec-273](spec-273-kassierseite-reihenfolge-parallele-aenderungen.md)).

**Entscheidung aus dem Requirements-Gespräch (2026-12-31):** Wurde der Betrag inzwischen anderswo
geändert, speichert die App nichts und zeigt den aktuellen Betrag. „Nur das Löschen verhindern“
wurde verworfen, weil ein eigener Betrag die fremde Zahlung weiter still ersetzen würde.

## Begriffe

- **Bekannter Betrag:** der gespeicherte Betrag (oder „nicht kassiert“), von dem die Eingabe ausgeht.
  Das ist der zuletzt ins Feld übernommene, selbst gespeicherte oder per Konflikt-Hinweis genannte
  Betrag.
- **Laufende Eingabe:** Der Feldinhalt weicht vom bekannten Betrag ab und ist noch nicht gespeichert.
- **Konflikt:** Beim Kassieren weicht der gespeicherte Betrag vom bekannten Betrag ab.

## Scope

**Inbegriffen:**
- Feld „Erhalten“ und Spende-Vorschau folgen neuen Serverdaten, solange keine Eingabe läuft.
- Kassieren wird bei jedem Konflikt angehalten, auch wenn die Seite noch keine neuen Serverdaten hat.
- Hinweis mit dem aktuellen Betrag; danach ist bewusstes Kassieren möglich.

**Nicht inbegriffen:**
- Keine automatische Aktualisierung: Neue Serverdaten kommen wie heute nur durch eigenes Kassieren
  oder Neuladen (spec-273).
- Keine Anzeige, wer den Betrag geändert hat, und keine Änderungshistorie.
- Kein Konflikt bei geändertem Verzehr; geprüft wird allein der Betrag „Erhalten“.
- Keine Änderung an Reihenfolge, Badge, Summen und am gewollten Löschen durch ein geleertes Feld.
- Kein Konfliktschutz für andere Formulare (Auslagen, Verzehr, Stammdaten).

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

**Wortlaut** (Muster „Abgelehnte Aktion“, [Glossar](../ux/glossar.md)):
- Betrag vorhanden: „Kassieren nicht möglich: Der Betrag wurde inzwischen auf 5,00 € geändert.“
- Betrag entfernt: „Kassieren nicht möglich: Der Betrag wurde inzwischen entfernt.“

## Fehlerszenarien

- [ ] F1: GIVEN eine ungültige Eingabe WHEN A „Kassieren“ klickt THEN erscheint die bisherige
  Feld-Meldung und nichts wird gespeichert.
- [ ] F2: GIVEN die Veranstaltung wurde inzwischen abgeschlossen oder die Zeile entfernt WHEN A
  „Kassieren“ klickt THEN erscheint die bisherige Meldung dafür, nicht der Konflikt-Hinweis.
- [ ] F3: GIVEN der bekannte Betrag fehlt in der Anfrage oder ist ungültig WHEN sie den Server
  erreicht THEN wird nichts gespeichert und eine Fehlermeldung erscheint.

## Technische Notizen

- Betroffen: `app/veranstaltung/KassiereZeileForm.tsx`, `kassiereZeileAction`, `kassiereSchema`,
  `setErhalten` (`db/veranstaltung.ts`).
- AK9 verlangt eine Prüfung, die zusammen mit dem Schreiben erfolgt; ein Vor-Check genügt nicht
  (vgl. ADR-066).
- Muster und Vertrag: [ADR-069](../adr/069-kassieren-konfliktschutz-bekannter-betrag.md).

## Offene Fragen

Keine.
