## Codify-Report: Task 423

### Neue Regeln hinzugefügt
- `docs/project/lessons/factory-workflow.md` + Index-Zeile in `docs/project/lessons/INDEX.md` – Zeilennummern im
  UX-Glossar („Ist-Zustand") nach dem letzten Edit nachziehen, auch nach `/refactor` – wegen: Doku-Drift trat im
  `/implement`→`/refactor`-Verlauf zweimal auf (`:34` → `:42` → `:41`), kein Gate fängt ihn.

### Keine Änderungen nötig
- Review: 0 kritisch, 0 wichtig; Nitpick 1 (doppelter Sperr-Dialog) ist in `/refactor` aufgelöst, Nitpick 3 bewusst akzeptiert (im Code begründet).
- Security-Review: PASSED ohne Findings. Der vorbestehende Hinweis (Ids nur auf „nicht leer" geprüft, kein UUID-Zod-Schema)
  liegt bereits als Kleinfund (Schritt B) in `docs/project/kleinfunde.md` – kein Issue (kein ausnutzbares Risiko).
- Was gut funktionierte: eine Regel als Quelle für Hinweis und Gate (ADR-058 D3), Race-Restrisiko (OF1) früh entschieden und im Code dokumentiert.

### Empfehlung für nächste Features
- Zeilenverweise in Doku vermeiden oder per Symbolnamen statt Nummer führen; bis dahin die neue Lesson beachten.
