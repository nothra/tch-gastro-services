# Task 387: veranstaltung-status-atomar-pruefen

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Eine abgeschlossene Veranstaltung darf sich auch dann nicht mehr ändern, wenn ein zweites Gerät gleichzeitig schreibt.
Gilt für alle Schreibwege (Teilnehmerzeilen, Verzehr samt Theke-Link, Kassieren, Auslagen). Umgekehrt gelingt der
Abschluss nur, wenn in diesem Moment wirklich alle Zeilen bezahlt sind.

## Akzeptanzkriterien
Volltext: `docs/specs/spec-387-veranstaltung-status-atomar-pruefen.md`

- [x] AK1 – Teilnehmer hinzufügen
- [x] AK2 – Teilnehmer neu anlegen
- [x] AK3 – Teilnehmer entfernen
- [x] AK4 – Verzehr
- [x] AK5 – Kassieren
- [x] AK6 – Auslagen
- [x] AK7 – Offene Zeile im letzten Moment
- [x] AK8 – Abgelehnter Abschluss ohne Spuren
- [x] AK9 – Genau ein Ausgang
- [x] AK12 – Doppeltes Wiederöffnen
- [x] AK10 – Offene Veranstaltung und Theke
- [x] AK11 – Wieder geöffnet
- [x] FS1 – Richtige Ursache melden
- [x] FS2 – Kein falscher Erfolg
- [x] FS3 – Dublette bleibt Dublette

## Technische Notizen
Entscheidung: `docs/adr/066-schreibschutz-abgeschlossener-veranstaltungen-zeilensperre.md`. Hinweise für `/implement`:

- **Gemeinsamer Ausdruck** (`offen` + `FOR SHARE`) einmal in `db/`, genutzt von `addZeile`, `addZeilen`, `removeZeile`,
  `setErhalten`, `adjustMenge`, `createAuslage`, `updateAuslage`, `setAuslageStatus`, `removeAuslage`.
- **Signaturen:** `adjustMenge` braucht die `veranstaltungId`; `addZeile` und `createAuslage` liefern künftig
  `T | undefined`, `addZeilen` bei Ablehnung eine leere Liste. Die Neuanlage bekommt eine eigene Funktion (D2).
- **Actions:** Rückgabewert überall auswerten, auch in `kassiereZeileAction` und `applyVerzehrAdjust` (FS2).
- **Abschluss und Wiederöffnen gemeinsam mit D1 umstellen,** nicht nacheinander: Die alte Sperr-Reihenfolge kann mit D1
  zu Deadlocks führen (D7).
- **Drizzle:** `insert(...).select(sql`…`)` verlangt alle Spalten in Schema-Reihenfolge. `menge × preis` in SQL als
  `bigint` rechnen, sonst läuft `int4` über.
- **Bestehender Test** `should_returnUndefined_when_abschliessenAlreadyClosed` (`db/veranstaltung.test.ts`) erwartet zwei
  Protokoll-Einträge. Künftig ist es einer (AK8); Kommentar mit anpassen.
- **Tests mit zwei Verbindungen:** eigener `pg`-Pool im Test hält eine offene Transaktion, die Data-Layer-Funktion läuft
  dagegen. DB-Tests laufen lokal nur mit `pnpm dotenv -e .env.local -- vitest run` und laufender DB (`pnpm db:up`).
- **Nach dem Merge auf INT prüfen:** Abschluss und Neuanlage (`batch()`-Zweig, lokal nicht abgedeckt).

### Umsetzung (2026-12-27)
- **Gemeinsamer Ausdruck:** `offeneVeranstaltungGesperrt` in `db/schreibschutz.ts`. INSERTs nutzen den typisierten
  Builder statt rohem SQL: Drizzle wirft, wenn eine Spalte fehlt oder die Reihenfolge nicht stimmt.
- **Wiederöffnen** sperrt ebenfalls vorab. ADR-066 D4 verlangt nur die CTE-Form; so teilen sich beide Richtungen
  `wechsleStatus`.
- **`addZeile`** ist entfernt: Die App hatte keinen Aufrufer mehr (Walk-in nutzt `createTeilnehmerMitZeile`).
- **Meldungen, die die Spec nicht festlegt:** Ist beim Nachzählen nach einem abgelehnten Abschluss schon wieder alles
  bezahlt, meldet die Action 1 offene Zeile statt 0. Trifft eine Anlage nichts und ist die Veranstaltung beim Nachlesen
  schon wieder offen, meldet sie „abgeschlossen", weil das beim Schreiben der Grund war.
- **`removeZeileAction`** rendert bei „abgeschlossen" nicht neu, sonst verschwände der Dialog samt Meldung.
- **Drei bestehende Tests** in `db/veranstaltung.test.ts` schlossen mit unbezahltem Verzehr ab; sie kassieren jetzt vorher.
- **Nachweise:** `db/schreibschutz.test.ts` (zwei überlappende Verbindungen je Schreibweg, Wettlauf über 25 Runden,
  Abgleich der Bezahlt-Regel), `db/schreibschutz-driver.test.ts` (Neon-Treiber mit abgefangener HTTP-Anfrage: Sperre und
  Schreiben in einer Anfrage; ersetzt die INT-Prüfung nicht). Mutationsbeleg: ohne `FOR SHARE` 12 Tests rot, ohne Sperre
  vor dem Abschluss 7.
- **Oberflächentests:** 23 E2E-Tests aus 9 Specs der betroffenen Seiten lokal grün. Das Zeitfenster zwischen Vor-Check
  und Schreiben lässt sich über die Oberfläche nicht gezielt treffen; das decken die DB- und Action-Tests ab.

### Rework nach Review, Iteration 1 (2026-12-27)
Alle vier wichtigen Findings aus `tasks/review-387.md` sind behoben, dazu die meisten Nitpicks (Stand je Punkt dort).
- **FS1 bei gleichzeitig entfernter Zeile:** `adjustMenge` lief in einen FK-Fehler (23503, mit zwei Verbindungen
  nachgestellt) statt in „Teilnehmerzeile nicht gefunden.". Das Statement sperrt die Zeile jetzt mit `FOR KEY SHARE`. Diese
  Sperre nimmt die FK-Prüfung ohnehin, die Reihenfolge aus ADR-066 D7 bleibt.
- **Wettlauf-Test:** verlangt mindestens einen gelungenen Abschluss. Gemessen: 24 bis 25 von 25 Runden.
- **Bewusst offen gelassene Nitpicks:** Parameter-Objekt für `adjustMenge` (ein App-Aufrufer, vertauschte Ids treffen
  keine Zeile); `createAuslage` in `db/veranstaltung.test.ts` (der Test prüft gleich danach `toHaveLength(1)`); Prüfregel für
  neue Schreibfunktionen in die Lesson (gehört zu `/codify`).
- **Tests:** DB-, App- und übrige Tests, Lint und Typecheck grün. E2E: 34 von 35 grün, während DB-Tests parallel liefen;
  der Katalog-Test in `listenseiten.spec.ts` fiel dabei aus und lief danach ohne sie dreimal grün. Vermutlich traf er einen
  kurzlebigen Testartikel der DB-Tests.

## Offene Fragen
Keine. OF1 und OF2 sind mit ADR-066 entschieden.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
Siehe `tasks/codify-387.md`: Schreibsperre und Tests mit zwei Verbindungen als Projekt-Lessons, guarded-UPDATE-Regel
berichtigt.

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

**2026-12-27, nach Pipeline-Abbruch:** Die neuen DB-Tests in `db/schreibschutz.test.ts` (2) und
`db/veranstaltung.test.ts` (1) sind mit Datenbank gelaufen (voller Lauf grün, 0 übersprungen).

## Refactoring-Notizen
**2026-12-27:** Nur drei durch ADR-066 veraltete Kommentare berichtigt (`kassieren/page.tsx`,
`kassierSummen.test.ts`, `db/veranstaltung.ts`), kein Code geändert. Gate `pre-push.sh` vorher grün (1972 Tests,
195 DB-Tests übersprungen). Der DB-Lauf war erneut nicht freigegeben, deshalb ist `Refactoring abgeschlossen` offen.
Nach dem DB-Lauf nachgeholt: Statuswechsel aus `db/veranstaltung.ts` nach `db/veranstaltung-status.ts`
verschoben (Nitpick in `review-387.md`), ohne Verhaltensänderung.

---
Branch: `fix/387-veranstaltung-status-atomar-pruefen`
Erstellt: 2026-12-27 11:35

PR-Shepherd 2026-12-27: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.
