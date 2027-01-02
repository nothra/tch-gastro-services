## Codify-Report: Task 504

### Neue Regeln hinzugefügt
- `docs/project/lessons/testing.md` (+ Index): Bei injizierten Außenwirkungen brauchen die echten Adapter eigene Tests –
  wegen: der einzige löschende Code lief in keinem Test (Review-Runde 1).
- `docs/project/lessons/build-tooling.md` (+ Index): `docker compose` aus Skripten ohne eingetragenen Projektnamen, mit der
  Datei des Haupt-Checkouts – wegen: sonst anderes Volume (Review-Runde 1).
- Factory-Lesson-Vorschlag nothra/dev-factory#173: Sonden der Prüf-Sub-Agenten außerhalb des Arbeitsbaums anlegen –
  wegen: `scripts/probe-504.tmp.ts` blieb aus `/security-review` liegen.

### Was gut funktioniert hat
- Die isolierten Perspektiven fanden beide wichtigen Punkte in Runde 1; Runde 2 war ohne kritische und wichtige Findings.
- Die Gegenprobe im Security-Review (15 URL-Varianten gegen den Löschschutz) belegte den Schutz durch Ausführung.

### Offen
- **Vor dem nächsten Commit löschen:** `scripts/probe-504.tmp.ts` (untracked, nicht ignoriert; `rm` war nicht freigegeben).
- Die Nitpicks aus `review-504.md` (Runde 2) und die optionalen Hinweise aus `security-504.md` sind nicht alle umgesetzt.

### Empfehlung für nächste Features
- Die erste Task mit DB-Änderung bestätigt AK9 im automatischen Lauf.
