# Spec: Fokus nach erfolgreichem Teilnehmer-Entfernen (#419)

## Kontext

Auf der Veranstaltungs-Detailseite verschwindet nach ⋯ → „Entfernen“ die Teilnehmerzeile samt
⋯-Knopf. Die Fokus-Rückgabe zielt dann ins Leere, der Fokus fällt auf `<body>`: Wer per Tastatur
oder Screenreader arbeitet, verliert die Position und beginnt wieder am Seitenanfang
(Lesson #371/#373, gefunden im Review von #406).

## Scope

**Inbegriffen:** Fokusziel nach **erfolgreichem** Entfernen eines Teilnehmers auf der Detailseite
einer offenen Veranstaltung.

**Nicht inbegriffen:** Abbrechen, Escape, Ablehnung durch die Action, Sperr-Hinweis
(„Entfernen nicht möglich“) – ihr Verhalten bleibt unverändert. Andere Listen und Löschaktionen.
Texte, Optik, Berechtigungen, Server-Actions und Routen.

## Akzeptanzkriterien

„Nächste Zeile“ meint die Reihenfolge der Liste, wie sie vor dem Entfernen angezeigt wurde.
Fokusziel in einer Zeile ist ihr ⋯-Knopf („Aktionen für <Name>“).

- [ ] **AK1** GIVEN eine entfernbare Zeile mit einer nachfolgenden Zeile WHEN das Entfernen
      bestätigt wird und gelingt THEN liegt der Fokus auf dem ⋯-Knopf der nachfolgenden Zeile.
- [ ] **AK2** GIVEN die letzte Zeile der Liste und mindestens eine davor WHEN sie erfolgreich
      entfernt wird THEN liegt der Fokus auf dem ⋯-Knopf der vorherigen Zeile.
- [ ] **AK3** GIVEN die einzige Zeile WHEN sie erfolgreich entfernt wird THEN liegt der Fokus auf
      der Überschrift „Teilnehmer (0)“.
- [ ] **AK4** GIVEN der Nutzer hat den Fokus bis zum Verschwinden der Zeile bewusst woanders
      hingesetzt THEN wird er nicht weggezogen.
- [ ] **AK5** GIVEN Abbrechen, Escape oder eine Ablehnung der Action THEN bleibt das bisherige
      Verhalten (Fokus-Rückgabe an den ⋯-Knopf beim Schließen, Fehlermeldung im Dialog).

## Fehlerszenarien

- [ ] GIVEN die vorgesehene Nachbarzeile ist nach dem Aktualisieren ebenfalls nicht mehr
      vorhanden (parallel auf anderem Gerät entfernt) THEN liegt der Fokus auf der
      Teilnehmer-Überschrift, nie auf `<body>`.

## Offene Fragen

Keine. Festgelegt am 2026-12-28: Ziel ist die nächste Zeile (Alternativen Überschrift und
Hinzufügen-Knopf verworfen).

## Nachweis

Unit-Tests je Kriterium; dazu eine Playwright-Spec für AK1–AK3 im echten Browser, weil erst dort
sichtbar wird, in welcher Reihenfolge Zeile und Dialog ausgehängt werden.
