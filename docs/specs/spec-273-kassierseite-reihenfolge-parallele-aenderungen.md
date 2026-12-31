# Spec: Kassierseite – wieder offene und neue Zeilen stehen oben

## Kontext

[spec-253](spec-253-kassieren-position-bis-reload-behalten.md) friert die Zeilenreihenfolge der
Kassierseite beim ersten Anzeigen ein, damit eine gerade kassierte Zeile nicht nach unten springt.
Sie nimmt an, dass sich Zeilen nicht von außen ändern. Bei Nutzung auf zwei Geräten stimmt das
nicht: Eine wieder offene oder neue Zeile kann unter bezahlten Zeilen stehen, obwohl offene Zeilen
laut [spec-223](spec-223-kassieren-gesamtsumme-sortierung.md) oben stehen sollen.

Quelle: Issue #273, dazu der offene Rest von #271 (E2E-Nachweis am echten Server).

**Entscheidung aus dem Requirements-Gespräch (2026-12-31):** Offene Zeilen rücken nach oben;
kassierte Zeilen bleiben weiterhin stehen. „So lassen und dokumentieren“ wurde verworfen.

## Begriffe und Regel

**Sitzung:** vom Öffnen der Kassierseite bis zum Neuladen oder Verlassen der Seite.

**Regel:** Im oberen Block steht jede Zeile, die offen ist oder in dieser Sitzung schon einmal als
offen angezeigt wurde. Alle übrigen Zeilen stehen im unteren Block. Beide Blöcke sind alphabetisch.

Die Regel gilt unabhängig davon, auf welchem Gerät kassiert wurde: Eine offen angezeigte Zeile, die
anderswo bezahlt wird, bleibt ebenfalls oben stehen.

## Scope

**Inbegriffen:**
- Reihenfolge der Kassierseite nach obiger Regel, sobald die Seite neue Serverdaten anzeigt.
- E2E-Nachweis (Playwright) für das Stehenbleiben, das Neuladen und die parallele Änderung.

**Nicht inbegriffen:**
- Keine automatische Aktualisierung: Änderungen eines anderen Geräts erscheinen wie heute erst,
  wenn die Seite neue Serverdaten erhält (eigenes Kassieren oder Neuladen).
- Keine Änderung daran, wann eine Zeile als bezahlt gilt (ADR-033 D1). Eine Zeile ohne Verzehr gilt
  als bezahlt. Ein neuer Gast ohne Verzehr steht daher unten und rückt erst mit dem ersten Verzehr
  nach oben (Abweichung von der Annahme in Szenario B des Issues).
- Keine Änderung an Summen, Badge, Formular, Aufschlüsselung oder an der Hervorhebung einer Person
  (spec-308).
- Kein Hinweis oder Markierung für verschobene Zeilen.

## Akzeptanzkriterien

- [ ] AK1: GIVEN eine Kassierseite mit mehreren offenen Zeilen WHEN eine davon kassiert wird THEN
  bleibt sie an ihrer Position und ihr Badge wechselt auf „bezahlt“.
- [ ] AK2: GIVEN eine in dieser Sitzung kassierte, oben stehende Zeile WHEN die Seite neu geladen
  wird THEN steht sie im unteren Block, offene Zeilen stehen oben, je Block alphabetisch.
- [ ] AK3: GIVEN eine beim Öffnen bezahlte Zeile im unteren Block WHEN sie durch Nachbuchen auf
  einem anderen Gerät offen wird und die Seite neue Serverdaten erhält THEN steht sie alphabetisch
  im oberen Block mit Badge „offen“.
- [ ] AK4: GIVEN eine geöffnete Kassierseite WHEN anderswo ein Teilnehmer mit offenem Verzehr
  hinzukommt und die Seite neue Serverdaten erhält THEN steht er alphabetisch im oberen Block.
- [ ] AK5: GIVEN eine geöffnete Kassierseite WHEN anderswo ein Teilnehmer ohne Verzehr hinzukommt
  und die Seite neue Serverdaten erhält THEN steht er alphabetisch im unteren Block.
- [ ] AK6: GIVEN eine nach AK3 nach oben gerückte Zeile WHEN sie kassiert wird THEN bleibt sie oben
  an ihrer Position.
- [ ] AK7: GIVEN eine offen angezeigte Zeile WHEN sie auf einem anderen Gerät kassiert wird und die
  Seite neue Serverdaten erhält THEN bleibt sie im oberen Block und zeigt „bezahlt“.
- [ ] AK8: GIVEN die Playwright-Suite mit Datenschalter WHEN sie läuft THEN weist sie AK1, AK2 und
  AK3 am echten Server nach (AK3 mit zwei parallelen Seiten).

## Fehlerszenarien

- [ ] F1: GIVEN das Kassieren schlägt fehl WHEN die Fehlermeldung erscheint THEN wechselt die Zeile
  weder Block noch Status.
- [ ] F2: GIVEN eine angezeigte Zeile wird anderswo entfernt WHEN die Seite neue Serverdaten erhält
  THEN verschwindet sie, die Reihenfolge der übrigen bleibt erhalten.

## Technische Notizen

- Betroffen ist `app/veranstaltung/KassierZeilenListe.tsx`. Sie braucht dafür den Bezahlt-Status je
  Zeile, den sie heute nicht erhält.
- Kein ADR-Trigger.

## Offene Fragen

Keine.
