## Codify-Report: Task 495

### Muster aus Review und Security-Review
- **Nachstellung zu grob (Runde 1, kritisch):** Die CSS-Ersetzung traf auch den maskierten Tailwind-Klassennamen.
- **Nachweise außerhalb der Sitzung (Runde 2 und 3):** Rot-Probe und iPad-Abnahme fehlten, bis der Circuit Breaker
  anhielt, obwohl der Code ohne kritische oder wichtige Funde war.
- **Dev-Server (Runde 4):** 7 Tests rot, vermutlich Klick vor der Hydration (nicht belegt).
- **Lesson aus #374 nur noch halb gültig:** In jsdom läuft jetzt der Rückfall.
- **Security-Review:** PASSED, keine Funde.
- **Gut gelaufen:** Gemeinsamer Hook statt Kopie bei unveränderten `AktionsMenue`-Tests; der E2E-Helfer belegt selbst,
  dass die Nachstellung greift; die Rot-Probe zeigte fachliches Rot.

### Neue Regeln hinzugefügt
- `docs/project/lessons/frontend-react.md`: Rückfall für eine fehlende Browser-API – wegen: Safari 16 ohne Popover-API,
  Ergänzung zu #374.
- `docs/project/lessons/testing.md`: Fehlende Browser-Unterstützung nachstellen – wegen: zu breite Textersetzung,
  Klick vor der Hydration.
- `docs/project/lessons/INDEX.md`: je eine Zeile mit „Laden bei"-Trigger.
- Factory: Vorschlag `lesson-vorschlag` als `nothra/dev-factory#168` (AK mit Nachweis durch Mensch oder Rot-Probe).

### Kleinfund
- `docs/project/kleinfunde.md`: kein Test hält `z-30` im Rückfall fest.

### Empfehlung für nächste Features
- **Vor dem Merge offen:** `pnpm test:e2e` gegen den Dev-Server ist seit der Hydration-Wartezeit nicht gelaufen. Lauf
  nachholen oder die Einschränkung in `docs/project/betrieb.md` festhalten.
