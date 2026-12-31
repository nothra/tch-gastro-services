# Review: Task 273

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)
_Keine._

## Wichtige Findings (sollten behoben werden)
_Keine im Scope._ Ein außerhalb des Scopes liegender Defekt steht unter „Out-of-Scope".

## Nitpicks (optional)
- [ ] [logik, qualitaet, architektur] `app/veranstaltung/[id]/kassieren/page.test.tsx:1040` – Der Testname `should_updateSummenkarteButKeepFrozenOrder_when_zeileKassiert` nennt noch die eingefrorene Reihenfolge, die es nicht mehr gibt.
- [ ] [qualitaet, architektur] `app/veranstaltung/[id]/kassieren/page.test.tsx:705` – Der Kommentar „Server sortierte [Dora, Anna, Bernd, Carla]" ist überholt: Der Server liefert alphabetisch, die Blöcke bildet `KassierZeilenListe`.
- [ ] [qualitaet] `app/veranstaltung/[id]/kassieren/page.test.tsx:499` – Die Testnamen `should_keepServerOrder_…` (Z. 499), `…_when_serverReordersWithinSameSession` (Z. 616) und `should_reapplyServerOrder_…` (Z. 710) beschreiben ebenfalls das alte Modell.
- [ ] [qualitaet] `app/veranstaltung/KassierZeilenListe.tsx:78` – Der State `angezeigteIds` enthält nur die offen angezeigten Ids; `offenAngezeigteIds` wäre treffender.
- [ ] [qualitaet] `e2e/kassieren-reihenfolge.spec.ts:64` – Die Erwartung `/^1,00\s€$/` wiederholt den Wert von `SPENDE_CENTS` (Z. 34). Wer nur die Konstante ändert, bekommt einen schwer deutbaren Timeout.
- [ ] [architektur] `docs/specs/spec-223-kassieren-gesamtsumme-sortierung.md:49` – Der Hinweis, eine Client-Komponente halte die zuerst gerenderte Reihenfolge fest, stimmt seit spec-273 nicht mehr. spec-253 hat einen Ablöse-Hinweis bekommen, spec-223 nicht.
- [ ] [logik] `app/veranstaltung/KassierZeilenListe.tsx:52` – Rückt eine Zeile nach oben, während jemand in einer anderen tippt, könnte React deren `<li>` im DOM umhängen und das Feld den Fokus verlieren. Der Betrag bliebe erhalten. Aus dem Abgleich über `key` abgeleitet, nicht nachgeprüft; nur bei Parallelnutzung möglich, daher Nitpick.

## Out-of-Scope
- [logik] `app/veranstaltung/KassiereZeileForm.tsx:45` – Das Feld „Erhalten" übernimmt einen auf einem anderen Gerät geänderten Betrag nicht. Klickt man in der bereits bezahlten Zeile auf „Kassieren", wird ein leerer Wert gesendet und die Zahlung des anderen Geräts gelöscht. → **Issue #502** (`bug`).
  - **Nachgeprüft:** Ein Wegwerf-Komponententest (Rerender von `""` auf `"5,00"`) zeigt ein leeres Feld und sendet `""`. Dass `""` zu `null` wird und `setErhalten` den Betrag damit überschreibt, ist am Code abgelesen (`schema.ts:132`, `db/veranstaltung.ts:312`).
  - **Warum nicht hier:** Der Fehler besteht unverändert auf `main`, und spec-273 schließt Änderungen am Formular aus. Er zählt deshalb nicht in die Empfehlung.
- [qualitaet, architektur] `login` ist mit der neuen Spec 18-mal kopiert, `kassierZeile` liegt trotz des neuen Helfers noch in zwei weiteren Specs. → Bestehender Kleinfund „E2E-Helfer `login` und `createVeranstaltung` …" in `docs/project/kleinfunde.md` ergänzt.

## Positives
- Gemerkt werden nur noch die offen angezeigten Ids. Entfernte, neue und wieder offene Zeilen brauchen dadurch keine Sonderfälle.
- Die State-Ergänzung beim Rendern ist durch die Abfrage auf neue Ids begrenzt, und der Kommentar begründet, warum kein Effekt verwendet wird.
- `listZeilen` sortiert gleichnamige Zeilen eindeutig nach `id`. Das schließt eine Lücke, die das Einfrieren verdeckt hatte.
- Der Bezahlt-Status kommt weiter allein aus `kassierZeilen` (ADR-033); die Client-Komponente rechnet nichts nach.
- Die Tests für F1, F2 und den Abschluss weichen zuerst von der Neuaufruf-Reihenfolge ab und würden eine Regression daher erkennen.
- Die Kassier-Schritte der 371er-Spec wurden nach `e2e/helpers/kassieren.ts` verschoben statt kopiert.

**Prüfumfang:** Die Perspektive logik hat die zwei betroffenen Komponenten-Testdateien ausgeführt (74 Tests grün). DB-Integrationstests, E2E-Specs, Lint und Build liefen in diesem Review nicht.

## Empfehlung
APPROVED
