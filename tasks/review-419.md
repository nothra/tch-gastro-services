# Review: Task 419

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

> Runde 3, 2026-12-28 – **Circuit Breaker erreicht**: keine weitere automatische Iteration, die offenen Punkte gehen an
> den Menschen. Die Nacharbeit ist weiterhin nicht committet. Geprüft wurde deshalb der Arbeitsbaum gegen die Merge-Base
> `89829f2` (gleiche Ausschlüsse) statt `origin/main...HEAD`.

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)
- [ ] [logik, qualitaet, architektur] `app/veranstaltung/repro419tmp.test.tsx:1` – Offen aus Runde 2: nicht versionierte Wegwerf-Datei eines früheren Reviews, enthält nur ein `it.todo` und den Hinweis „nicht committen, bitte löschen“. Fix: Datei löschen. Wichtig (logik: Nitpick, höhere Stufe gilt), weil die Nacharbeit noch committet werden muss und `git add -A` die Datei mitnähme. (Nachgeprüft: Inhalt gelesen, Vitest zählt sie als „1 todo“. Das Löschen durch den Koordinator wurde nicht freigegeben.)
- [ ] [logik] `e2e/teilnehmer-entfernen-fokus.spec.ts:43` – Offen seit Runde 1: Der von der Spec (Abschnitt „Nachweis“) verlangte Browser-Nachweis für AK1–AK3 ist geschrieben, aber nie gelaufen. jsdom bildet `close`-Event und Fokus-Rückgabe von `<dialog>` nicht verlässlich ab. Kein bekannter Codefehler. Fix: Spec lokal ausführen oder im PR-Job `e2e` prüfen, dass sie gelaufen (nicht übersprungen) und grün ist; vor dem Merge. Wichtig, weil ein ausdrücklich verlangter Nachweis fehlt. (Auch in dieser Runde nicht gelaufen: kein DB-Container aktiv.)
- [ ] [qualitaet] `app/veranstaltung/[id]/page.tsx:242` – Neu: Kein Unit-Test belegt, dass die echte Überschrift fokussierbar ist. `ZeilenListe.test.tsx:34` baut die `<h2>` samt `id` und `tabIndex={-1}` selbst nach. Fällt `tabIndex` auf der Seite weg, bleiben die Unit-Tests zu AK3 und zum Fehlerszenario grün, obwohl der Fokus auf `<body>` fiele. Fix: in `page.test.tsx` die Überschrift fokussieren, `toHaveFocus()` erwarten und die ID gegen `TEILNEHMER_UEBERSCHRIFT_ID` prüfen. Wichtig, weil nur die noch nie gelaufene E2E-Spec den Verlust bemerken würde. (Nachgeprüft: `page.test.tsx` enthält keine Prüfung auf Fokus oder `tabIndex`; keine Mutation ausgeführt.)

## Nitpicks (optional)
- [ ] [logik] `app/veranstaltung/ZeilenListe.test.tsx:142` – AK5 nennt auch Escape, die Suite prüft die Fokus-Rückgabe nur für „Abbrechen“ und Ablehnung. Geringes Risiko, Escape läuft über denselben `onClose`-Weg.
- [ ] [qualitaet] `app/components/useBestaetigung.ts:18` – Zwei optionale String-Parameter hintereinander sind leicht zu vertauschen, und der zweite wirkt nicht ohne den ersten. In der Nacharbeit bewusst nicht geändert.
- [ ] [qualitaet] `app/veranstaltung/ZeilenListe.tsx` – Die Nachbar-Regel `(zeilen[index + 1] ?? zeilen[index - 1])?.id` steht als dichter Ausdruck im JSX. Eine benannte Funktion wäre lesbarer.
- [ ] [qualitaet] `app/veranstaltung/ZeilenListe.test.tsx:25` – Die modulweite Variable `entferne` ist veränderlicher Zustand zwischen Tests. `rerender` mit neuer Namensliste wäre direkter.
- [ ] [qualitaet] `app/veranstaltung/ZeilenListe.test.tsx:142` – Abbrechen- und Ablehnungsfall überschneiden sich mit `ZeilenMenue.test.tsx:121` und `:158`. Als AK5-Beleg im Listenkontext vertretbar.

## Positives
- `ZeilenListe` bestimmt die Nachbarzeile, weil nur sie die Reihenfolge kennt; beide Ränder und die einzelne Zeile sind korrekt behandelt (AK1–AK3).
- Das Ziel wird erst beim Aushängen gesucht. Der Rückfall auf die Überschrift greift so auch, wenn die Nachbarzeile parallel entfernt wurde.
- Die Erfolgsmarke wird nur bei `ok` gesetzt, ein bewusst verschobener Fokus bleibt stehen (AK4, AK5).
- Der bestehende Vertrag `useErsatzFokus` wurde erweitert statt kopiert; der neue Parameter ist optional, andere Aufrufer bleiben unverändert.
- ADR-058, ADR-061, Farb-Gate und `kleinfunde.md` sind im selben Zug nachgezogen.
- Vom Koordinator ausgeführt: Vitest für `app/veranstaltung` und `app/components` (1189 bestanden, 1 todo aus der Wegwerf-Datei, 1 Testdatei übersprungen) und `pnpm lint` ohne Befund. Nicht ausgeführt: Playwright, Typecheck, Mutationsversuche.

## Out-of-Scope
- **Issue noch anzulegen** (oberhalb der Schwelle, Label `bug`; `create_issue_idempotent` wurde auch in Runde 3 nicht freigegeben, eine Stichwortsuche fand kein bestehendes Issue). In Runde 1 mit einem Komponententest (jsdom) bestätigt, nicht im Browser; in Runde 3 von der Perspektive logik erneut gemeldet:
  - Titel: „Fokus und Meldung erhalten, wenn ein Teilnehmer schon auf einem anderen Gerät entfernt wurde“
  - Fundstelle: `app/veranstaltung/actions.ts:469` und `:484`, `app/veranstaltung/ZeilenMenue.tsx`
  - Auslöser: Die Detailseite ist auf zwei Geräten offen. Gerät A entfernt einen Teilnehmer, danach bestätigt Gerät B das Entfernen derselben Zeile.
  - Ist: Die Action meldet den Fehler und stößt zugleich ein Neurendern an. Die Zeile verschwindet samt offenem Dialog, die Meldung ist nicht mehr zu sehen, und der Fokus fällt auf `<body>`.
  - Soll: Fokus auf Nachbarzeile oder Überschrift, und der Nutzer erfährt, dass der Teilnehmer schon entfernt war.
  - Eigener Task, weil spec-419 Ablehnungen ausnimmt und das Verhalten schon vorher bestand.
- Die weitere `login`-Kopie in der neuen E2E-Spec (qualitaet) ist bereits in `docs/project/kleinfunde.md` erfasst.

## Nachtrag nach dem Circuit Breaker (vom Menschen freigegeben, 2026-12-28)
- Die drei wichtigen Findings aus Runde 3 sind bearbeitet: Wegwerf-Datei gelöscht; Überschriften-Test in
  `page.test.tsx` ergänzt (ohne `tabIndex` rot); `e2e/teilnehmer-entfernen-fokus.spec.ts` lief im PR-Job `e2e`
  auf `4a86a75` grün. Keine weitere Review-Runde; die Nitpicks bleiben offen.

## Empfehlung
NEEDS_REWORK
