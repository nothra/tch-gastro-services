## Codify-Report: Task 181

### Neue Regeln hinzugefügt
- `docs/project/lessons/testing.md` (+ Index): PDF-Tests prüfen die gemeinte Sperre und die zugesagte Größe – wegen:
  URL-Sperren-Test grün durch die Datei-Sperre (/test), QR-Größentest samt Ruhezone (Review-Runde 1).
- `docs/project/lessons/next-auth.md` (+ Index): Route Handler mit eigener 403-Antwort protokollieren die Ablehnung –
  wegen: Hinweis im Security-Review, von der Bericht-Route übernommen.
- nothra/dev-factory#163 (`lesson-vorschlag`): nur manuell mögliche Prüfungen samt Zeitpunkt als menschlichen Schritt
  kennzeichnen – wegen: die iPhone-Prüfung aus ADR-067 pausierte die Pipeline und kostete eine zweite Review-Runde.

### Keine Änderungen nötig
- `CLAUDE.md` und Guidelines: kein Fund rechtfertigt eine universelle Regel oder einen neuen Check.
- Die übrigen Nitpicks sind behoben, in der Task-Datei begründet oder reine Geschmacksfragen.
- Gut funktioniert haben: eine gemeinsame Quelle für Adresse (`zugangsUrl.ts`) und Rollen (`THEKE_ANSICHT_ROLLEN`)
  sowie die Prüftabelle in ADR-067 mit einem Test je Zeile. Das Security-Review hatte keine kritischen oder
  wichtigen Findings.

### Empfehlung für nächste Features
- Prüfungen am Gerät oder auf Papier vor `/review` einplanen. Offen ist noch der Scan eines Papierausdrucks.
