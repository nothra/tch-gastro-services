# Review: Task 502

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)
Keine.

## Wichtige Findings (sollten behoben werden)
Keine.

## Nitpicks (optional)
- [ ] [logik] `app/veranstaltung/erhaltenFeld.ts:32-37` – Nimmt A eine Eingabe zurück, nachdem eine fremde Änderung schon angekommen ist, bleibt das Feld veraltet: A tippt „8“, B kassiert 5,00 €, A erhält neue Serverdaten und leert das Feld. Es läuft keine Eingabe mehr, das Feld bleibt trotzdem leer neben „bezahlt“, auch nach weiteren Aktualisierungen mit 5,00 €. Nitpick, weil nichts überschrieben wird: Der nächste Klick meldet den Konflikt. Entweder in ADR-069 D4 als akzeptiert festhalten oder den zurückgehaltenen Serverwert beim Zurücknehmen übernehmen.
- [ ] [logik] `app/veranstaltung/erhaltenFeld.test.ts:88-104` – Getestet ist nur die Reihenfolge „Konflikt vor Serverwert“. „Serverwert vor Konflikt“ und „Serverwert vor Gespeichert“ fehlen; beide sind nach Lesart korrekt, hängen aber am Timing von Antwort und Neurendern.
- [ ] [qualitaet] `app/veranstaltung/actions.ts:164` – Der Kommentar „Dasselbe für Anlagen“ bezog sich auf `ursacheNichtGeschrieben` direkt darüber. Jetzt steht `schreibsperreMeldung` dazwischen. Diese Funktion nach oben ziehen oder den Bezug im Kommentar nennen.
- [ ] [qualitaet] `app/veranstaltung/actions.ts:96-98` – „Steht immer zusammen mit `error`“ sichert nur ein Kommentar, nicht der Typ. `VeranstaltungFormState` trägt damit ein zweites Feld nur für `kassiereZeileAction`; ein eigener Ergebnistyp wäre klarer, passt aber eher in eine spätere Aufräumarbeit.
- [ ] [qualitaet] `e2e/kassieren-konflikt.spec.ts:47-55` – Das Warten auf die Hydration samt Begründung wiederholt `e2e/kassieren-reihenfolge.spec.ts:56-66`. Es gehört nach `e2e/helpers/kassieren.ts`.
- [ ] [architektur] `docs/adr/055-kassieren-spende-live-abschluss-im-kopf.md:53` – ADR-069 ergänzt ADR-055 D2, dort fehlt aber der Rückverweis. Ein einzeiliger Nachtrag wie in ADR-033 genügt.
- [ ] [architektur] `docs/adr/069-kassieren-konfliktschutz-bekannter-betrag.md:96-97` – „abgeleitet, nicht gemessen“ ist überholt: `db/schreibschutz.test.ts` enthält den Test mit überlappenden Verbindungen. Beleg und Grenze (lokal über `pg`, nicht über den Neon-HTTP-Treiber) in der ADR nachtragen.
- [ ] [architektur] `db/schreibschutz-driver.test.ts:71` – Der Test über den Neon-HTTP-Treiber ruft `setErhalten` nur mit `null` auf, also nur über den `IS NULL`-Zweig. Ein zweiter Fall mit Betrag deckte auch den `=`-Zweig ab.

## Positives
- Prüfen und Schreiben liegen in einem einzigen UPDATE mit eigenem `IS NULL`-Zweig, passend zum Neon-HTTP-Treiber. Schreibschutz und IDOR-Bindung (`zeileOffenerVeranstaltung`) bleiben unverändert.
- Der bekannte Betrag ist in `setErhalten` Pflichtparameter; ein fehlendes `bekannt` wird abgelehnt und nicht als „nicht kassiert“ gedeutet (F3).
- Die Ursache wird erst nach dem gescheiterten Schreiben frisch gelesen, in der Reihenfolge Veranstaltung, Zeile, Konflikt (F2).
- Der Feldzustand liegt in einem reinen Reducer, der die Tabelle aus ADR-069 D4 direkt abbildet; die Komponente bleibt schlank.
- Die Tests prüfen Verhalten: echtes `useActionState` im Komponententest, überlappende Verbindungen samt Rollback-Gegenprobe in der DB-Suite.

## Prüfumfang
- Rein lesender Review: Unit-, DB- und E2E-Tests sowie Lint wurden in diesem Schritt nicht ausgeführt. Die grünen Läufe in der Task-Datei sind nicht nachvollzogen.
- Out-of-Scope: Die `login`-Kopien in den E2E-Specs sind bereits in `docs/project/kleinfunde.md` erfasst (Zeile 280), kein neuer Eintrag.

## Empfehlung
APPROVED
