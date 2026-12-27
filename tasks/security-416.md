# Security Review: Task 416

## Isolation
- Perspektive security: Sub-Agent factory-security

## Kritische Findings (Blocker)
_Keine._

## Wichtige Findings
_Keine._

## Hinweise
_Keine._

## Prüfumfang
- **Input-Validierung & Injection:** Zod-Validierung vor der Duplikatprüfung; `confirmDuplicate` wird nur per `===` mit
  dem validierten Namen verglichen (jeder andere Wert gilt als nicht bestätigt); `findActiveByName` ist parametrisiert
  (Drizzle `eq`); React escaped den Namen in Warntext und Hidden-Feld.
- **Authentifizierung & Autorisierung:** `requireRole` steht in beiden Actions an erster Stelle; die Prüffunktion liegt
  nicht in einer `"use server"`-Datei und ist damit kein Endpunkt; keine neuen Objektzugriffe über Client-IDs.
- **Umgehbarkeit:** Wer den Namen direkt als Bestätigung mitsendet, übergeht die Warnung. Kein Finding: laut ADR-022
  (Nachtrag #416) akzeptiert, Duplikate sind fachlich erlaubt, eine berechtigte Rolle ist nötig.
- **Daten, Error Handling, Dependencies:** keine Secrets, keine neuen Logs; die Antwort enthält nur den selbst
  eingegebenen Namen; `package.json` und Lockfile unverändert.
- **Gegenprobe des aufrufenden Agenten:** Produktionsdiff, beide Actions und `findActiveByName` gelesen; betroffene
  Vitest-Dateien grün (8 Dateien, 336 Tests, Data-Layer gemockt).
- **Nicht ausgeführt:** Dependency-Audit, E2E (`e2e/teilnehmer-anlegen.spec.ts`, Nachtest in der Task-Datei offen).

## Ergebnis
PASSED
