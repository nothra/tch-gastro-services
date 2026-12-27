# Review: Task 387

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)

Keine.

## Nitpicks (optional)
- [ ] [logik] `app/veranstaltung/actions.ts:148` – `ursacheNichtGeschrieben` kann die falsche Ursache melden: Wird ein Schreibvorgang auf ein bestehendes Ziel wegen „abgeschlossen" abgelehnt und öffnet ein anderes Gerät die Veranstaltung vor dem Nachlesen wieder, lautet die Meldung „… nicht gefunden.", obwohl das Ziel existiert. Für Anlagen ist das über `ursacheNichtAngelegt` gelöst; ein Strich auf eine neue Position nutzt aber den anderen Weg. Abhilfe: zusätzlich prüfen, ob das Ziel noch da ist, oder die Grenze im Kommentar nennen. – Nitpick, weil nichts verloren geht, kein falscher Erfolg gemeldet wird und zwei Statuswechsel in ein sehr kleines Zeitfenster fallen müssen.
- [ ] [logik] `db/veranstaltung.ts:334` und `:460` – Die Bezahlt-Prüfung rechnet mit `coalesce(einzelpreis, Katalogpreis)`, die Festschreibung setzt immer den Katalogpreis. Trüge eine offene Veranstaltung noch einen festgeschriebenen Preis, könnte der Abschluss gelingen und die Zeile danach als offen dastehen. Ein Kommentar zur Annahme „offen heißt `einzelpreis_cents` ist `NULL`" genügt. – Nitpick, weil der Anwendungscode den Zustand nicht erzeugen kann (nachgelesen: `adjustMenge` legt mit `NULL` an, das Wiederöffnen setzt auf `NULL` zurück).
- [ ] [qualitaet] `app/veranstaltung/[id]/kassieren/page.tsx:87-88` und `app/veranstaltung/kassierSummen.test.ts:12` – Beide Kommentare nennen `kassierSummen.ts` weiter als Grundlage des Abschluss-Gates. Seit ADR-066 D5 entscheidet `alleZeilenBezahlt` in SQL, die Action macht nur den Vor-Check. – Nitpick, weil die maßgeblichen Stellen (`kassierSummen.ts`, `actions.ts`, ADR-033) seit der letzten Runde stimmen und auf die zweite Fassung verweisen; hier sind es Restkommentare.
- [ ] [qualitaet] `db/veranstaltung.ts:327-477` – Der Statuswechsel samt `alleZeilenBezahlt` ist ein geschlossener Block von rund 150 Zeilen neben dem CRUD. Ein eigenes Modul, etwa `db/veranstaltung-status.ts`, würde die Verantwortung klarer trennen. Kandidat für `/refactor`.
- [ ] [qualitaet] `db/schreibschutz.test.ts:462` – `expect(abschluesse).toBeGreaterThan(0)` kann bei ungünstigem Timing ohne Codefehler rot werden. Robuster wäre eine Schleife bis zum ersten gelungenen Abschluss mit Obergrenze. – Nitpick, weil laut Task-Datei 24 bis 25 von 25 Runden gelingen.
- [ ] [qualitaet] `db/veranstaltung.test.ts:544` – Der Aufbau verwirft das Ergebnis von `createAuslage`, das jetzt still `undefined` sein kann. Dafür gibt es `auslageAnlegen` in `db/veranstaltung.fixtures.ts`. Bereits in der letzten Runde genannt und in der Task-Datei begründet offen gelassen.
- [ ] [qualitaet] `app/veranstaltung/actions.test.ts` (Block „Schreibvorgang trifft nichts") – `standNachVorCheck(…, action !== verzehrPerToken)` steuert den Mock über einen Objektvergleich im Testrumpf. Ein Feld am Testfall wäre leichter lesbar.
- [ ] [qualitaet] `db/veranstaltung.ts:219-221` – Kommentar zu `addZeilen` nach dem Einfügen nicht neu umbrochen.
- [ ] [architektur] `docs/adr/022-teilnehmer-datenmodell.md:56-62` – Legt `db/teilnehmer.ts` als einzigen Ort mit Queries auf `teilnehmer` fest und sieht `createTeilnehmer` für den Walk-in vor. Beides gilt durch `createTeilnehmerMitZeile` nicht mehr. Ein kurzer Nachtrag mit Verweis auf ADR-066 D2 genügt. – Nitpick, weil ADR-066 die neue Entscheidung selbst dokumentiert; es fehlt nur der Rückverweis.
- [ ] [architektur] `docs/adr/025-verzehr-erfassung-datenmodell.md:141` – Die Signatur `adjustMenge(zeileId, catalogItemId, delta)` ist veraltet, die `veranstaltungId` fehlt.
- [ ] [architektur] `docs/project/lessons/db-drizzle.md:135-143` – Die Regel deutet `undefined` als „nebenläufig bereits im Zielzustand" und nennt `abschliessenVeranstaltung` als Beispiel. Seit ADR-066 D3/D6 kann es auch „eine Zeile ist wieder offen" heißen; wer der Lesson folgt, baut die falsche Meldung wieder ein. In `/codify` anpassen, zusammen mit der dort schon vorgemerkten Prüfregel für neue Schreibfunktionen.
- [ ] [architektur] `db/veranstaltung.ts:26` – „Einziger Ort mit Drizzle-Queries auf veranstaltung/veranstaltung_zeile" stimmt nicht mehr: `db/schreibschutz.ts` fragt `veranstaltung` ab, und diese Datei schreibt jetzt auch in `teilnehmer`. Die Schichtgrenze `db/` bleibt gewahrt.

## Positives
- Alle Schreibwege auf Zeilen, Positionen, Erhalten-Beträge und Auslagen nutzen dieselbe Sperre aus `db/schreibschutz.ts`; die Suche nach einem ungeschützten Weg blieb ohne Treffer.
- Der Abschluss sperrt in einem eigenen Statement und schreibt im nächsten. Preise und Protokoll hängen am `RETURNING`, ein abgelehnter Wechsel hinterlässt keine Spuren (AK7 bis AK9, AK12).
- `wechsleStatus` ist jetzt in benannte Teilschritte zerlegt; der Ablauf „erst sperren, dann ein Statement" ist direkt lesbar.
- Die Sperr-Reihenfolge ist durchgängig Veranstaltung, Zeile, Position. `FOR KEY SHARE` in `adjustMenge` liefert bei gleichzeitig entfernter Zeile ein leeres Ergebnis statt eines FK-Fehlers (FS1).
- Alle Mehrfach-Writes laufen über `runAtomic`; `db/schreibschutz-driver.test.ts` prüft die Bündelung durch den echten Neon-Treiber mit abgefangener HTTP-Anfrage.
- Die Tests erzeugen echte Überlappung und belegen das Warten über `pg_blocking_pids`. Der Abgleichtest hält beide Fassungen der Bezahlt-Regel zusammen.
- Jede Action wertet den Rückgabewert aus (FS2).

**Grenzen dieses Reviews:** reine Leseprüfung. In diesem Schritt liefen keine Tests; die grünen Läufe und Mutationsbelege der Task-Datei sind nicht nachgestellt. Aussagen zum Sperrverhalten stützen sich auf Code, Tests und die Postgres-Semantik, nicht auf eine Messung. Der `batch()`-Zweig gegen echtes Neon bleibt für `/post-merge-verify` auf INT.

## Empfehlung
APPROVED
