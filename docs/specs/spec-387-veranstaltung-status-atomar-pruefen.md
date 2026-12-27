# Spec: Abgeschlossene Veranstaltung bleibt auch bei gleichzeitigen Zugriffen unverändert

> Issue #387. Gefunden im `/security-review` zu #369.
> Verschärft [spec-55](spec-55-kassieren-abschluss.md) (Abschluss) und ändert eine Festlegung aus
> [ADR-033](../adr/033-kassieren-abschluss-datenmodell.md) D3: Das dort für den MVP akzeptierte Restrisiko eines
> Strichs zwischen Prüfung und Abschluss wird nicht mehr akzeptiert.

## Kontext

Eine abgeschlossene Veranstaltung ist schreibgeschützt: Ihre Abrechnung steht fest. Die App prüft das vor jedem
Schreiben, schreibt aber in einem getrennten Schritt. Schließt ein zweites Gerät die Veranstaltung genau dazwischen
ab, landet die Änderung trotzdem in der abgeschlossenen Abrechnung, und die Beträge verschieben sich nachträglich.

Dieselbe Lücke besteht von der anderen Seite: Der Abschluss prüft erst, ob alle Zeilen bezahlt sind, und schließt
danach ab. Kommt dazwischen ein Strich hinzu, ist die Veranstaltung zu, obwohl jemand noch etwas schuldet.

Das Issue nennt drei Aktionen (Teilnehmer hinzufügen, neu anlegen, entfernen). Betroffen sind aber alle Schreibwege
unterhalb der Veranstaltung, auch die Verzehr-Erfassung über den öffentlichen Theke-Link ohne Anmeldung.

Primäre Nutzer: Rolle `veranstalter`, dazu Teilnehmer, die über den Theke-Link selbst erfassen.

## Begriff

**„Gerade abgeschlossen"** heißt in dieser Spec: Beim Vor-Check der Aktion war die Veranstaltung offen, beim
Schreiben ist sie abgeschlossen. Das schließt den Fall ein, dass Abschluss und Schreibvorgang gleichzeitig laufen und
einer auf den anderen warten muss.

## Scope

**Inbegriffen:**
- Teilnehmerzeilen: hinzufügen (auch mehrere), neu anlegen, entfernen.
- Verzehr: Strich setzen und zurücknehmen, als Veranstalter und über den Theke-Link.
- Kassieren: erhaltenen Betrag setzen und zurücknehmen.
- Auslagen: anlegen, ändern, löschen, als erstattet bzw. offen markieren.
- Abschluss: gelingt nur, wenn im Moment des Abschließens alle Zeilen bezahlt sind.
- Wiederöffnen: ein doppelter Aufruf hinterlässt keine Spuren.

**Nicht inbegriffen:**
- Metadaten ändern, Katalog wechseln und Veranstaltung löschen: prüfen den Status bereits beim Schreiben.
- Die Verzehr-/Auslagen-Sperren beim Löschen der Veranstaltung und beim Entfernen einer Zeile gegen gleichzeitige
  Striche **in einer offenen** Veranstaltung (akzeptiertes Restrisiko, spec-352 und spec-423 OF1).
- Die Sperre „Katalogwechsel nur ohne Verzehr" gegen gleichzeitige Striche.
- Bereinigung von Abrechnungen, die früher so verändert wurden.
- Neue Meldungstexte, Routen- und Layout-Änderungen.

## Akzeptanzkriterien

### Schreiben in eine gerade abgeschlossene Veranstaltung

In AK1 bis AK6 lautet die Meldung jeweils „Die Veranstaltung ist abgeschlossen und schreibgeschützt."

- [ ] **AK1 – Teilnehmer hinzufügen:** GIVEN eine gerade abgeschlossene Veranstaltung WHEN der Veranstalter einen
  oder mehrere Teilnehmer hinzufügt THEN erscheint die Meldung, und es entsteht keine einzige Zeile.
- [ ] **AK2 – Teilnehmer neu anlegen:** GIVEN eine gerade abgeschlossene Veranstaltung WHEN der Veranstalter darin
  einen neuen Teilnehmer anlegt THEN erscheint die Meldung, und es entsteht weder eine Zeile noch ein Teilnehmer in
  den Stammdaten.
- [ ] **AK3 – Teilnehmer entfernen:** GIVEN eine gerade abgeschlossene Veranstaltung WHEN der Veranstalter eine Zeile
  entfernt THEN erscheint die Meldung, und die Zeile bleibt erhalten.
- [ ] **AK4 – Verzehr:** GIVEN eine gerade abgeschlossene Veranstaltung WHEN ein Strich gesetzt oder zurückgenommen
  wird, als Veranstalter oder über den Theke-Link, THEN erscheint die Meldung, und die Menge bleibt unverändert – für
  eine bestehende Position ebenso wie für eine, die erst angelegt würde.
- [ ] **AK5 – Kassieren:** GIVEN eine gerade abgeschlossene Veranstaltung WHEN der Veranstalter einen erhaltenen
  Betrag setzt oder zurücknimmt THEN erscheint die Meldung, und der Betrag bleibt unverändert.
- [ ] **AK6 – Auslagen:** GIVEN eine gerade abgeschlossene Veranstaltung WHEN der Veranstalter eine Auslage anlegt,
  ändert, löscht oder ihren Erstattungsstatus wechselt THEN erscheint die Meldung, und die Auslagen bleiben
  unverändert.

### Abschluss

- [ ] **AK7 – Offene Zeile im letzten Moment:** GIVEN alle Zeilen waren beim Vor-Check bezahlt WHEN vor dem
  eigentlichen Abschluss eine Zeile offen wird (weiterer Strich, zurückgenommener oder verringerter Betrag) THEN wird
  der Abschluss mit „Abschluss nicht möglich: N Zeile(n) noch offen." abgelehnt, und die Veranstaltung bleibt offen.
- [ ] **AK8 – Abgelehnter Abschluss ohne Spuren:** GIVEN ein Abschluss wird beim Schreiben abgelehnt, weil eine Zeile
  offen ist oder ein anderes Gerät schon abgeschlossen hat, THEN entsteht kein Protokoll-Eintrag, und festgeschriebene
  Preise ändern sich nicht.
- [ ] **AK9 – Genau ein Ausgang:** GIVEN Abschluss und ein Schreibvorgang nach AK1 bis AK6 laufen wirklich
  gleichzeitig WHEN beide beendet sind THEN gilt genau eines: Die Änderung ist enthalten und wurde beim Abschluss
  berücksichtigt (bezahlt-Prüfung und Preisfestschreibung), oder sie wurde mit Meldung abgelehnt.

- [ ] **AK12 – Doppeltes Wiederöffnen:** GIVEN zwei Geräte öffnen dieselbe abgeschlossene Veranstaltung gleichzeitig
  wieder WHEN beide beendet sind THEN gibt es genau einen Protokoll-Eintrag, das zweite Gerät erhält die bestehende
  Meldung, dass die Veranstaltung bereits offen ist, und ein abgelehntes Wiederöffnen ändert keine festgeschriebenen
  Preise.

### Unverändertes Verhalten

- [ ] **AK10 – Offene Veranstaltung und Theke:** GIVEN eine offene Veranstaltung oder die stehende Theke WHEN die
  Schreibwege aus AK1 bis AK6 ohne gleichzeitigen Abschluss genutzt werden THEN verhalten sie sich wie bisher,
  einschließlich der bestehenden Meldungen; gleichzeitige Striche auf dieselbe Position gehen nicht verloren.
- [ ] **AK11 – Wieder geöffnet:** GIVEN eine wieder geöffnete Veranstaltung WHEN einer der Schreibwege genutzt wird
  THEN gelingt er wie bei jeder offenen Veranstaltung.

## Fehlerszenarien

- [ ] **FS1 – Richtige Ursache melden:** Trifft ein Schreibvorgang nichts, weil die Zeile oder Auslage schon weg ist,
  bleibt es bei „Teilnehmerzeile nicht gefunden." bzw. „Auslage nicht gefunden."; „abgeschlossen" erscheint nur, wenn
  die Veranstaltung wirklich abgeschlossen ist. Bei Anlagen zählt der Moment des Schreibens, auch wenn sie direkt danach
  wieder geöffnet wurde.
- [ ] **FS2 – Kein falscher Erfolg:** Keine der Aktionen meldet Erfolg, wenn nichts geschrieben wurde. Kassieren und
  Verzehr werten das Ergebnis des Schreibens heute nicht aus.
- [ ] **FS3 – Dublette bleibt Dublette:** Wird ein Teilnehmer gleichzeitig auf einem anderen Gerät hinzugefügt und die
  Veranstaltung ist offen, erscheint weiter die bestehende Meldung „Bereits erfasst: …".

## Nicht-funktionale Anforderungen

- Der Schutz gilt mit dem Datenbank-Treiber in Produktion (Neon-HTTP), der keine interaktiven Transaktionen kennt,
  nicht nur lokal und in CI.
- Nachweis durch DB-Integrationstests. Für AK9 braucht es mindestens einen Test mit zwei echten, überlappenden
  Verbindungen; nacheinander ausgeführte Aufrufe zeigen die Lücke nicht.

## Offene Fragen

- [x] **OF1 – Technischer Weg:** Zeilensperre auf der Veranstaltung im Schreib-Statement. Die Statusbedingung allein
  reicht nachweislich nicht. Siehe [ADR-066](../adr/066-schreibschutz-abgeschlossener-veranstaltungen-zeilensperre.md)
  D1 bis D3.
- [x] **OF2 – Bezahlt-Prüfung:** SQL-Fassung nur für die Schreibentscheidung, abgesichert durch einen Abgleichtest gegen
  `kassierSummen.ts` (ADR-066 D5).

## Entschieden (2026-12-27)

- Umfang: alle Schreibwege, nicht nur die drei aus dem Issue.
- Neuanlage in gerade abgeschlossener Veranstaltung: alles oder nichts (AK2).
- Der umgekehrte Fall beim Abschluss gehört zu dieser Task (AK7, AK8).
- Das Wiederöffnen gehört ebenfalls dazu (AK12).
