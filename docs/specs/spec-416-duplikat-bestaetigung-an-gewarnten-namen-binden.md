# Spec: Duplikat-Bestätigung an den gewarnten Namen binden

## Kontext
Beim Anlegen eines Teilnehmers warnt die App, wenn ein aktiver Teilnehmer gleichen Namens existiert; „Trotzdem
anlegen" überstimmt die Warnung (ADR-022, spec-404 AK4.3). Die Bestätigung gilt heute pauschal: Wer nach der Warnung
zu „Müller" den Namen auf das ebenfalls vorhandene „Schmidt" ändert und bestätigt, legt „Schmidt" ohne eigene Warnung
doppelt an. Das betrifft die Verwaltung und das Anlegen aus der Veranstaltung. Gefunden im Review zu #404.

**Nutzer:** `verwalter` (Verwaltung) und `veranstalter` (Dialog „Teilnehmer hinzufügen" → „Teilnehmer anlegen").

## Scope
**Inbegriffen:**
- Eine Bestätigung gilt nur für den Namen, vor dem gewarnt wurde – in beiden Anlege-Wegen, serverseitig durchgesetzt.
- Weicht der Name im Feld vom gewarnten ab, verschwinden Warnung und „Trotzdem anlegen" sofort.
- Die Warnung nennt den betroffenen Namen.

**Nicht inbegriffen:**
- Duplikat-Warnung beim Bearbeiten oder Reaktivieren eines Teilnehmers.
- Andere Regel für „gleicher Name": weiterhin exakter Vergleich des getrimmten Namens mit aktiven Teilnehmern
  (Groß-/Kleinschreibung zählt); kein Unique-Constraint (ADR-022).
- Schutz gegen gleichzeitiges Anlegen desselben Namens durch zwei Nutzer.

## Akzeptanzkriterien
„Beide Wege" = Verwaltung und Anlegen aus einer offenen Veranstaltung. „Name" ist stets der getrimmte Name.

- [ ] **AK1 – Geänderter Name, wieder Duplikat:** GIVEN aktive Teilnehmer „Müller" und „Schmidt" und eine Warnung zu
  „Müller" WHEN der Nutzer den Namen auf „Schmidt" ändert und absendet THEN wird nichts angelegt und es erscheint eine
  Warnung zu „Schmidt" (beide Wege).
- [ ] **AK2 – Bestätigung des gewarnten Namens:** GIVEN eine Warnung zu „Müller" WHEN der Nutzer den Namen unverändert
  lässt und „Trotzdem anlegen" wählt THEN wird „Müller" angelegt, in der Veranstaltung zusätzlich hinzugefügt
  (beide Wege). Das gilt auch, wenn nur Typ, Mitglied oder Leerzeichen am Rand des Namens geändert wurden.
- [ ] **AK3 – Geänderter Name, kein Duplikat:** GIVEN eine Warnung zu „Müller" WHEN der Nutzer den Namen auf einen
  nicht vorhandenen ändert und absendet THEN wird der Teilnehmer ohne weitere Warnung angelegt (beide Wege).
- [ ] **AK4 – Sofort zurücksetzen:** GIVEN eine sichtbare Warnung zu „Müller" WHEN der Name im Feld davon abweicht THEN
  verschwindet die Warnung ohne Absenden und der Button heißt wieder „Anlegen"; die übrigen Eingaben bleiben stehen
  (beide Wege).
- [ ] **AK5 – Zurück zum gewarnten Namen:** GIVEN der Name wurde nach der Warnung geändert WHEN der Nutzer wieder
  „Müller" einträgt THEN erscheinen Warnung und „Trotzdem anlegen" erneut (beide Wege).
- [ ] **AK6 – Warntext nennt den Namen:** GIVEN ein aktiver Teilnehmer „Schmidt" WHEN vor ihm gewarnt wird THEN lautet
  der Text „Ein aktiver Teilnehmer „Schmidt“ existiert bereits. Zum Anlegen erneut bestätigen." (beide Wege).

## Fehlerszenarien
- [ ] **FS1 – Pauschale oder fremde Bestätigung:** GIVEN ein Name, der bereits existiert WHEN die Anfrage eine
  Bestätigung enthält, die nicht zu diesem Namen gehört (auch der bisherige Wert `true`) THEN wird gewarnt und nichts
  angelegt. Der Server entscheidet, unabhängig von der Oberfläche (beide Wege).
- [ ] **FS2 – Ungültiger Name nach der Warnung:** GIVEN eine Warnung zu „Müller" WHEN der Nutzer den Namen leert oder
  über die Längengrenze ändert und absendet THEN erscheint die bisherige Validierungsmeldung und nichts wird angelegt.

## Entscheidungen (2026-12-27)
- [x] **Q1** Bei Namensänderung wird sofort zurückgesetzt, nicht erst beim Absenden (AK4).
- [x] **Q2** Die Warnung nennt den Namen, damit eine zweite Warnung als neue erkennbar ist (AK6).
- [x] **Q3** Annahme: Kehrt der Nutzer zum gewarnten Namen zurück, gilt die Warnung wieder (AK5).

## Hinweise für die Folgeschritte
- Umsetzung: ADR-022, Nachtrag #416 (Bestätigung trägt den gewarnten Namen).
- Bestehende Tests, die mit `confirmDuplicate: "true"` überstimmen, prüfen das alte Verhalten und sind anzupassen.
- Oberflächentest: `e2e/teilnehmer-anlegen.spec.ts` deckt den Fall AK4.3 aus spec-404 bereits ab.

## Offene Fragen
_Keine._
