# Security Review: Task 387

Stand: 2026-12-27, geprüft wurde `origin/main...HEAD` bei `8639dda`. Die nicht committeten Ergänzungen in
`db/schreibschutz.test.ts` und `db/veranstaltung.test.ts` gehören nicht zum Diff; der Sub-Agent hat sie gelesen
(nur Tests, unauffällig).

## Isolation
- Perspektive security: Sub-Agent factory-security

## Kritische Findings (Blocker)
Keine.

## Wichtige Findings
Keine.

## Hinweise
- [ ] [Integrität] Der `batch()`-Zweig von `runAtomic` (Abschluss, Wiederöffnen, Neuanlage eines Teilnehmers) ist nur mit
  abgefangener HTTP-Anfrage belegt, nicht gegen echtes Neon. Nach dem Merge auf INT prüfen (`/post-merge-verify`), wie
  in ADR-066 und der Task-Datei vorgesehen.
- [ ] [Integrität] Der Schreibschutz ist eine Konvention, keine Grenze in der Datenbank: Eine neue Schreibfunktion ohne
  `offeneVeranstaltungGesperrt` umgeht ihn unbemerkt. ADR-066 nimmt das bewusst in Kauf; die Prüfregel muss über
  `/codify` in die Lesson.

## Geprüft, ohne Befund
- **Injection:** Nutzerwerte gehen als gebundene Parameter in die Statements.
- **Autorisierung:** Rollen-Checks unverändert. Beim Theke-Link steht der Rate-Limiter weiter vor dem Token-Lookup.
- **IDOR:** Die Bindung an `veranstaltungId` bleibt in jedem UPDATE und DELETE; bei `adjustMenge` ist sie im Statement neu.
- **Gleichzeitige Zugriffe:** Alle Schreibwege unterhalb der Veranstaltung nutzen die Sperre; kein Deadlock-Pfad gefunden.
- **Fehlermeldungen, Secrets, Dependencies:** keine DB-Details nach außen, keine Secrets, keine neuen Pakete.

## Gegenprobe des aufrufenden Agenten
- **Injection:** Wegwerf-Test über den Neon-Treiber mit abgefangener Anfrage und dem Wert `x'); drop table users; --` für
  `addZeilen`, `createTeilnehmerMitZeile`, `adjustMenge`, `abschliessenVeranstaltung` und `createAuslage`: Der Wert steht
  nur in den Parametern, nie im SQL-Text. Zusammen mit `db/schreibschutz-driver.test.ts` 16 Tests grün. Der
  Wegwerf-Test `db/injektion387.tmp.test.ts` gehört nicht in den Commit und ist vorher zu löschen.
- **Schreibwege:** Suche nach allen `insert`/`update`/`delete` in `db/`, `app/` und `lib/`: kein Schreibweg unterhalb der
  Veranstaltung ohne Sperre.
- **Löschen einer Veranstaltung:** Ein gleichzeitiger Strich über den Theke-Link kann weiterhin mitgelöscht werden. Das
  bestand schon vorher, ist laut Spec nicht Teil dieser Task und an `deleteVeranstaltungAction` als akzeptiertes
  Restrisiko begründet. Deshalb kein neues Issue.

## Nicht geprüft
- Das Sperrverhalten gegen eine laufende Datenbank wurde in diesem Schritt nicht ausgeführt; die Aussagen dazu stützen
  sich auf Code, vorhandene Tests und die Messung in ADR-066.
- Kein Dependency-Audit, da der Diff keine Abhängigkeiten ändert.

## Ergebnis
PASSED
