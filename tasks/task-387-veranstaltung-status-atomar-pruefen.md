# Task 387: veranstaltung-status-atomar-pruefen

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Eine abgeschlossene Veranstaltung darf sich auch dann nicht mehr ändern, wenn ein zweites Gerät gleichzeitig schreibt.
Gilt für alle Schreibwege (Teilnehmerzeilen, Verzehr samt Theke-Link, Kassieren, Auslagen). Umgekehrt gelingt der
Abschluss nur, wenn in diesem Moment wirklich alle Zeilen bezahlt sind.

## Akzeptanzkriterien
Volltext: `docs/specs/spec-387-veranstaltung-status-atomar-pruefen.md`

- [ ] AK1 – Teilnehmer hinzufügen
- [ ] AK2 – Teilnehmer neu anlegen
- [ ] AK3 – Teilnehmer entfernen
- [ ] AK4 – Verzehr
- [ ] AK5 – Kassieren
- [ ] AK6 – Auslagen
- [ ] AK7 – Offene Zeile im letzten Moment
- [ ] AK8 – Abgelehnter Abschluss ohne Spuren
- [ ] AK9 – Genau ein Ausgang
- [ ] AK12 – Doppeltes Wiederöffnen
- [ ] AK10 – Offene Veranstaltung und Theke
- [ ] AK11 – Wieder geöffnet
- [ ] FS1 – Richtige Ursache melden
- [ ] FS2 – Kein falscher Erfolg
- [ ] FS3 – Dublette bleibt Dublette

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

## Offene Fragen
Keine. OF1 und OF2 sind mit ADR-066 entschieden.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/387-veranstaltung-status-atomar-pruefen`
Erstellt: 2026-12-27 11:35
