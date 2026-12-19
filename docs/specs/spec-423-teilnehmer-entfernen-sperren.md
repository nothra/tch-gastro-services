# Spec: Teilnehmer entfernen sperren, solange Fachdaten erfasst sind (#423)

## Kontext

Der Veranstalter kann eine Teilnehmerzeile aus einer offenen Veranstaltung entfernen
(`ZeilenMenue` → `removeZeileAction`). Heute prüft die Action nur die Rolle und ob die
Veranstaltung offen ist. Danach löscht sie die Zeile, egal was zu ihr erfasst ist. Das hat Folgen:

- **Verzehr** der Zeile wird still mitgelöscht. Im Dialog steht dazu nur „„X“ wird aus dieser
  Veranstaltung entfernt.“
- Ein **bar kassierter Betrag** (`Erhalten`, samt Spende) steht an der Zeile und verschwindet mit
  ihr aus der Kassenabrechnung.
- **Auslagen** hängen am Teilnehmer, nicht an der Zeile, und bleiben deshalb erhalten. Ihr
  Teilnehmer fehlt danach aber in der Auswahl von „Auslage bearbeiten“. Ist keine Zeile mehr übrig,
  lässt sich die Auslage gar nicht mehr bearbeiten. Das war der ursprüngliche Fund in #423
  (aus /review #420).

spec-51 hat schon verlangt, dass das Entfernen eines Teilnehmers mit erfassten Positionen
„verhindert wird oder eine **bewusste Bestätigung** erfordert (kein Datenverlust aus Versehen)“.
Gebaut wurde nur eine allgemeine Rückfrage, die die betroffenen Daten nicht nennt. Diese Spec
entscheidet: Das Entfernen wird **verhindert**.

Vorbild ist die Löschsperre der Veranstaltung (spec-352 AK5/AK6/AK12, spec-372 AK9). Dort nennt
der Dialog die Sperrgründe schon beim Öffnen, und die Server-Action lehnt mit denselben Gründen ab.

## Entscheidungen aus der Klärung

- **E1: Sperren statt Anpassen.** Hat eine Zeile Fachdaten, kann man sie nicht entfernen. Es gibt
  keine Sonderbehandlung „Auslage ohne Zeile“ in „Auslage bearbeiten“ (ursprünglicher Zuschnitt
  von #423 verworfen).
- **E2: Drei Sperrgründe**, gleiche Bedeutung wie bei „Veranstaltung löschen“, nur auf die eine
  Zeile bzw. den einen Teilnehmer bezogen:
  - **Verzehr:** Die Zeile hat mindestens eine Verzehr-Position mit Menge > 0. Eine auf 0
    zurückgezählte Position ist kein Verzehr (gleiche Regel wie spec-352 FS1).
  - **Kassiert:** An der Zeile ist ein Betrag „Erhalten“ gespeichert, auch 0 €.
  - **Auslage:** In dieser Veranstaltung gibt es mindestens eine Auslage für den Teilnehmer der
    Zeile, egal ob erstattet oder nicht.
- **E3: Hinweis schon beim Öffnen.** Ist die Zeile gesperrt, nennt der Dialog nach Antippen von
  „Entfernen“ sofort den Grund und bietet keine Bestätigung an. Der Server prüft trotzdem selbst
  und hat das letzte Wort.

## Scope

**Inbegriffen:**
- Serverseitige Sperre in der Entfernen-Action für die drei Gründe aus E2.
- Der Entfernen-Dialog im Zeilenmenü nennt die Sperrgründe beim Öffnen und bietet dann nur
  „Schließen“ an.
- Ablehnungen, wenn sich der Stand seit dem Laden der Seite geändert hat (z. B. ein anderes Gerät
  erfasst Verzehr), erscheinen im Dialog.
- Texte nach dem Wording-Glossar (`docs/ux/glossar.md`).

**Nicht inbegriffen:**
- Änderungen an „Auslage bearbeiten“ (`AuslageForm`/`AuslageRow`). Bestandsfälle „Auslage ohne
  Teilnehmerzeile“, die schon vor dieser Änderung entstanden sind, werden nicht migriert und nicht
  repariert.
- Ein Weg, eine gesperrte Zeile trotzdem zu entfernen (kein Erzwingen, keine Admin-Ausnahme). Wer
  eine Zeile entfernen will, nimmt erst Verzehr, Kassiertes und Auslagen zurück.
- Änderungen an „Veranstaltung löschen“, „Abschließen“ oder der öffentlichen Theke-Seite.
- Abgeschlossene Veranstaltungen: Dort ist Entfernen schon heute nicht möglich, das bleibt so.

## Akzeptanzkriterien

### Sperre beim Öffnen des Dialogs

- [ ] **AK1:** GIVEN eine offene Veranstaltung und eine Teilnehmerzeile mit Verzehr (Menge > 0)
  WHEN der Veranstalter im Zeilenmenü „Entfernen“ antippt THEN nennt der Dialog beim Öffnen den
  Grund „Verzehr erfasst“, zeigt **keinen** Entfernen-Button und bietet nur „Schließen“ an.
- [ ] **AK2:** GIVEN eine offene Veranstaltung und eine Teilnehmerzeile mit kassiertem Betrag
  (auch 0 €) WHEN der Veranstalter „Entfernen“ antippt THEN nennt der Dialog den Grund
  „Geld kassiert“ und bietet nur „Schließen“ an.
- [ ] **AK3:** GIVEN eine offene Veranstaltung und eine Auslage (erstattet oder nicht) für den
  Teilnehmer einer Zeile WHEN der Veranstalter „Entfernen“ antippt THEN nennt der Dialog den Grund
  „Auslage erfasst“ und bietet nur „Schließen“ an.
- [ ] **AK4:** GIVEN mehrere Sperrgründe treffen auf eine Zeile zu WHEN der Dialog öffnet THEN
  nennt er **alle** zutreffenden Gründe in der Reihenfolge Verzehr → Kassiert → Auslage.
- [ ] **AK5:** GIVEN eine Teilnehmerzeile, deren Verzehr-Positionen alle auf Menge 0 stehen, ohne
  Kassiertes und ohne Auslage WHEN der Veranstalter „Entfernen“ antippt THEN erscheint die
  Bestätigung wie bisher, und nach „Entfernen“ ist die Zeile weg.
- [ ] **AK6:** GIVEN eine Teilnehmerzeile ohne Verzehr, ohne Kassiertes und ohne Auslage WHEN der
  Veranstalter „Entfernen“ bestätigt THEN wird die Zeile entfernt, und es erscheint der Toast
  „Teilnehmer entfernt“ (Verhalten wie bisher).

### Serverseitige Sperre

- [ ] **AK7:** GIVEN eine Teilnehmerzeile mit mindestens einem Sperrgrund aus E2 WHEN die
  Entfernen-Action aufgerufen wird (auch mit manipuliertem Request oder veralteter Seite) THEN
  lehnt der Server ab. Die Zeile, ihr Verzehr, ihr kassierter Betrag und die Auslagen des
  Teilnehmers bleiben unverändert.
- [ ] **AK8:** GIVEN der Dialog wurde ohne Sperre geöffnet, und danach entsteht ein Sperrgrund
  (z. B. ein anderes Gerät erfasst Verzehr über den Theke-Link) WHEN der Veranstalter „Entfernen“
  bestätigt THEN lehnt der Server ab. Die Ablehnung nennt den Grund und steht als Meldung
  (`role="alert"`) im Dialog, der Dialog bleibt offen, und es erscheint kein Erfolgs-Toast.
- [ ] **AK9:** GIVEN eine Auslage eines Teilnehmers in einer **anderen** Veranstaltung WHEN seine
  Zeile in dieser Veranstaltung entfernt werden soll THEN sperrt diese Auslage **nicht** (die
  Sperre bezieht sich nur auf die eigene Veranstaltung).

### Texte

- [ ] **AK10:** GIVEN die Sperrgründe im Dialog und die Ablehnungsmeldungen der Action WHEN sie
  ausgegeben werden THEN folgen sie dem Glossar (Muster „<Aktion> nicht möglich: <Grund>.“, Anrede
  Du) und nennen den Teilnehmernamen, damit klar ist, welche Zeile gemeint ist.

## Fehlerszenarien

- [ ] **FS1:** Die Prüfung der Sperrgründe beim Laden der Seite schlägt fehl (DB-Fehler): Die
  Seite verhält sich wie bei jedem Ladefehler. Im Zweifel bietet der Dialog **keine** Bestätigung
  an (fail-closed).
- [ ] **FS2:** Die Veranstaltung wurde inzwischen abgeschlossen, während der Dialog offen ist: Es
  erscheint die bisherige Abgeschlossen-Ablehnung im Dialog, und die Zeile bleibt.
- [ ] **FS3:** Die Zeile wurde schon auf einem anderen Gerät entfernt: Es erscheint die bisherige
  „nicht gefunden“-Ablehnung, und die Liste wird neu geladen (Verhalten aus #369 bleibt).
- [ ] **FS4:** Sehr langer Teilnehmername im Sperrhinweis: Er bricht um und verschiebt weder
  Buttons noch Seitenrand (375 px).
- [ ] **FS5:** Ein Sperrgrund wird zurückgenommen (Verzehr auf 0, Kassiertes zurückgesetzt,
  Auslage gelöscht), danach wird die Seite neu geladen: Jetzt lässt sich die Zeile entfernen.

## Offene Fragen

> Für /architecture bzw. /implement. Es sind keine fachlichen Fragen mehr offen.

- [ ] **OF1: Race mit dem Theke-Link.** Wie bei spec-352 sind die Sperren am einfachsten als
  Vor-Checks umzusetzen. Zwischen Prüfung und DELETE könnte der öffentliche Theke-Link noch
  Verzehr eintragen, den der Cascade dann mitlöscht. Ist das Restrisiko akzeptiert, wie bei
  spec-352 dokumentiert, oder gehört die Sperre in die Lösch-Bedingung selbst? Das ist eine
  technische Entscheidung, AK7/AK8 gelten in jedem Fall.
- [ ] **OF2: ADR-Bedarf.** Es gibt voraussichtlich keinen ADR-Trigger: keine neue Abhängigkeit,
  keine Schemaänderung, und das Muster stammt aus ADR-058 D3 (Sperrgründe aus einer Quelle für
  Hinweis und Gate). Der Code-Kommentar an `removeZeileAction` beruft sich auf „ADR-023 D7:
  fachlich bedingungslos“. ADR-023 D7 enthält diese Aussage aber nicht, der Kommentar wird
  angepasst. /architecture nur, falls die Lösung für OF1 das erfordert.
