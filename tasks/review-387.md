# Review: Task 387

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)
- [x] [architektur] `app/veranstaltung/kassierSummen.ts:3-6` – Der Kommentar nennt das Modul „SINGLE SOURCE" für Anzeige und Abschluss-Gate, „kein doppelter Wahrheitspfad". Seit ADR-066 D5 entscheidet aber die SQL-Fassung `alleZeilenBezahlt` (`db/veranstaltung.ts`) verbindlich über den Abschluss, und nur sie verweist auf die andere Fassung. Wer die Regel hier ändert, erfährt nichts von der zweiten Stelle; der Abgleichtest wird ohne `DATABASE_URL` übersprungen. **Besser:** Kommentar anpassen, auf `alleZeilenBezahlt` und den Abgleichtest verweisen; ebenso `kassierSummen.ts:98-99` und `app/veranstaltung/actions.ts:492-494`. ADR-033 D5 braucht einen Nachtrag wie D3, und ADR-066 „Konsequenzen" sagt bisher, außer D3 gelte dort alles weiter. – Wichtig, weil es um die Wartbarkeit einer Geld-Regel mit zwei Fassungen geht.
- [x] [architektur] `docs/project/kleinfunde.md:40` – Der Eintrag „`createWalkInAction`: Anlegen und Hinzufügen nicht atomar" ist durch `createTeilnehmerMitZeile` behoben, steht aber noch als offen da. **Besser:** im selben PR löschen. – Wichtig, weil der Kopf der Datei das Löschen erledigter Einträge vorschreibt und die Liste sonst zu bereits erledigter Arbeit anleitet.
- [x] [qualitaet] `db/schreibschutz.test.ts:413` – Der Wettlauf-Test für AK9 will „in beiden Ausgängen konsistent" zeigen, verlangt aber nicht, dass der Abschluss je gelingt. Würde er in allen 25 Runden abgelehnt, liefen die Prüfungen im Zweig `if (closed)` nie und der Test bliebe grün. Den gelungenen Abschluss nach einem abgewarteten Schreiber deckt der deterministische Test direkt davor ab, nicht aber den echten Wettlauf. **Besser:** gelungene Abschlüsse zählen und am Ende mindestens einen verlangen. – Wichtig, weil es die Aussagekraft des AK9-Nachweises betrifft.
- [x] [qualitaet] `db/veranstaltung.ts:378` – `wechsleStatus` ist rund 60 Zeilen lang (Orientierung in `clean-code.md`: ~20) und baut Status-UPDATE, Preis-UPDATE, Protokoll-INSERT und Sperre in einem Callback. Die entscheidende Reihenfolge (erst sperren, dann ein Statement) steht erst ganz unten. **Besser:** benannte Helfer für die Teilausdrücke, etwa für Preise und Protokoll, damit im Callback nur der Ablauf steht. – Wichtig, weil es der heikelste Codepfad der Task ist.

## Nitpicks (optional)
- [x] [logik] `db/verzehr.ts:40` – Wird dieselbe Teilnehmerzeile echt gleichzeitig entfernt, kann der Strich in der FK-Prüfung scheitern (23503). `applyVerzehrAdjust` (`app/veranstaltung/actions.ts:636`) fängt das nicht ab: Serverfehler statt „Teilnehmerzeile nicht gefunden." (FS1). Es wird nichts falsch geschrieben, und den FK-Fehler gab es schon vorher. Aus dem SQL hergeleitet, nicht nachgestellt. Vorschlag: `isForeignKeyViolation` auf `ZEILE_NOT_FOUND` abbilden oder als Restrisiko vermerken.
- [x] [logik, qualitaet] `app/veranstaltung/actions.test.ts:1409-1411` – Kommentar veraltet: `undefined` heißt beim Abschluss nicht mehr nur „bereits abgeschlossen", sondern auch „Zeile wieder offen"; maßgeblich ist ADR-066 D6 statt ADR-033 D3.
- [x] [logik] `app/veranstaltung/actions.ts:390` (auch `:422`, `:751`) – Trifft eine Anlage nichts und ist die Veranstaltung beim Nachlesen wieder offen, meldet die Action „abgeschlossen". In der Task-Datei begründet und getestet, weicht aber vom Wortlaut von FS1 ab. Ein Halbsatz in der Spec löst das auf.
- [x] [qualitaet] `app/veranstaltung/actions.ts:148` – `ursacheNichtGeschrieben(id, NOT_OFFEN)` liefert für jede vorhandene Veranstaltung `NOT_OFFEN`; das ist an den drei Anlage-Stellen schwer lesbar. Ein eigener kleiner Helfer wäre klarer.
- [x] [qualitaet, architektur] `db/veranstaltung.ts:215` – `addZeile` hat in der App keinen Aufrufer mehr, nur noch Tests und Fixture. `zeileAnlegen` könnte `addZeilen` nutzen, dann entfiele ein exportierter Schreibweg.
- [x] [qualitaet] `db/verzehr.ts:60` – Die Bedingung „diese Zeile, nur in dieser offenen Veranstaltung" steht gleichlautend in `zeileOffenerVeranstaltung` (`db/veranstaltung.ts:274`). Der Helfer könnte nach `db/schreibschutz.ts` wandern.
- [ ] [qualitaet] `db/verzehr.ts:40` – `adjustMenge` hat vier Parameter, davon drei gleichartige `string`-IDs; eine Vertauschung fängt der Compiler nicht. Ein Parameter-Objekt wäre sicherer.
- [x] [qualitaet] `db/veranstaltung.ts:258` (auch `db/auslage.ts:49`) – Startwerte wie `active: true` stehen jetzt ausdrücklich im `INSERT … SELECT`. Drizzle meldet eine fehlende Spalte, aber keinen geänderten Default. Ein Hinweis bei `wert` in `db/schreibschutz.ts` würde helfen.
- [ ] [qualitaet] `db/veranstaltung.test.ts:545` – Der Aufbau verwirft das Ergebnis von `createAuslage`, das jetzt still `undefined` sein kann. Dafür gibt es `auslageAnlegen` in `db/veranstaltung.fixtures.ts`.
- [x] [architektur] `docs/adr/066-schreibschutz-abgeschlossener-veranstaltungen-zeilensperre.md:117` – Beschreibt rohes SQL, umgesetzt ist der typisierte Builder. In der Tabellenliste fehlen `teilnehmer` und `veranstaltung_ereignis`.
- [x] [architektur] `docs/adr/066-schreibschutz-abgeschlossener-veranstaltungen-zeilensperre.md:66` – Dass auch das Wiederöffnen vorab mit `FOR UPDATE` sperrt, steht nur in der Task-Datei. Ein Halbsatz in D4 genügt.
- [ ] [architektur] `docs/adr/066-schreibschutz-abgeschlossener-veranstaltungen-zeilensperre.md:119` – Die Prüfregel für neue Schreibfunktionen steht nur hier und im Kopf von `db/schreibschutz.ts`, nicht in `CLAUDE.md` oder `docs/project/lessons/db-drizzle.md`. Kandidat für `/codify`, samt Ergänzung der Lesson zu #50 (ein bedingtes `INSERT … SELECT` liefert `T | undefined`).
- [x] [architektur] `db/schreibschutz.test.ts:4` – Import aus `app/` unterhalb von `db/`, gegen die übliche Abhängigkeitsrichtung. Für den Abgleichtest nötig; ein kurzer Kommentar würde die Ausnahme kenntlich machen.

## Positives
- Alle Schreibwege auf Zeilen, Positionen und Auslagen nutzen denselben benannten Ausdruck `offeneVeranstaltungGesperrt`; zwei Perspektiven haben unabhängig gesucht und keinen ungeschützten Weg gefunden.
- Der Abschluss sperrt in einem eigenen Statement und schreibt dann in einem zweiten. Preise und Protokoll hängen am `RETURNING`, ein abgelehnter Wechsel hinterlässt deshalb keine Spuren (AK8).
- Die Sperr-Reihenfolge aus ADR-066 D7 ist durchgehend eingehalten; beide Mehrfach-Writes laufen über `runAtomic`.
- Die Tests erzeugen echte Überlappung mit einer zweiten Verbindung und prüfen je Schreibweg Commit und Rollback. Der Treibertest deckt den Neon-Pfad mit abgefangener HTTP-Anfrage ab.
- Der Abgleichtest hält die SQL- und die TypeScript-Fassung der Bezahlt-Regel zusammen, auch in Grenzfällen (ein Cent zu wenig, Betrag über `int4`).
- Jede Action wertet den Rückgabewert aus (FS2); der IDOR-Schutz über den Parent-Key gilt jetzt auch für `adjustMenge`.

**Grenzen dieses Reviews:** reine Leseprüfung. Die Wichtig-Findings sind am Code nachgelesen; keines behauptet Shell- oder Sprachverhalten, ein Repro war daher nicht nötig. Tests liefen in diesem Schritt nicht (Aufruf nicht freigegeben); die grünen Läufe und Mutationsbelege der Task-Datei sind nicht nachgestellt. Der `batch()`-Zweig gegen echtes Neon bleibt für `/post-merge-verify`.

## Empfehlung
NEEDS_REWORK
