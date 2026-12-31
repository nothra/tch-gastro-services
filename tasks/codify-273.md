## Codify-Report: Task 273

### Neue Regeln hinzugefügt
- [docs/project/lessons/frontend-react.md] Formular-State aus Server-Prop bei paralleler Änderung testen – wegen: „Erhalten" bleibt veraltet und kann eine Zahlung löschen (#502).
- [docs/project/lessons/db-drizzle.md] `orderBy` endet auf `id` – wegen: die eingefrorene Reihenfolge hatte den fehlenden Tie-Breaker verdeckt.
- [docs/project/lessons/testing.md] Server-HTML per `renderToString` und Spec-Sätze außerhalb der AKs testen – wegen: beide Lücken schloss erst `/test`.
- [docs/project/lessons/INDEX.md] je eine Index-Zeile.

### Keine Änderungen nötig
- Veraltete Testnamen, Kommentar und spec-223-Hinweis (Review-Nitpicks): in `/refactor` behoben; die bestehenden
  Factory-Lessons zum Nachziehen von Doku und Specs decken das ab.
- Liegengebliebene Probe `*.tmp.test.tsx`: als nothra/dev-factory#150 bereits gemeldet und dort abgeschlossen
  (PR nothra/dev-factory#169). Kein neues Issue.

### Empfehlung für nächste Features
- #502 bald angehen: möglicher Datenverlust bei zwei Geräten.
- Wegwerf-Proben außerhalb des Repo-Baums anlegen.
