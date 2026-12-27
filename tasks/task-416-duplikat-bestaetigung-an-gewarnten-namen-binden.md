# Task 416: duplikat-bestaetigung-an-gewarnten-namen-binden

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Eine Duplikat-Bestätigung beim Anlegen eines Teilnehmers gilt nur für den Namen, vor dem gewarnt wurde – in der
Verwaltung und beim Anlegen aus der Veranstaltung.

Spec: [`docs/specs/spec-416-duplikat-bestaetigung-an-gewarnten-namen-binden.md`](../docs/specs/spec-416-duplikat-bestaetigung-an-gewarnten-namen-binden.md)

## Akzeptanzkriterien
<!-- Von /requirements befüllt oder manuell eingeben -->
- [x] AK1 – Name nach der Warnung auf ein anderes Duplikat geändert: nichts angelegt, neue Warnung (beide Wege)
- [x] AK2 – Gewarnter Name unverändert bestätigt: wird angelegt (beide Wege)
- [x] AK3 – Name auf einen nicht vorhandenen geändert: wird ohne weitere Warnung angelegt (beide Wege)
- [x] AK4 – Bei abweichendem Namen verschwinden Warnung und „Trotzdem anlegen" sofort (beide Wege)
- [x] AK5 – Zurück zum gewarnten Namen: Warnung und „Trotzdem anlegen" erscheinen wieder (beide Wege)
- [x] AK6 – Warntext nennt den betroffenen Namen (beide Wege)
- [x] FS1 – Pauschale oder fremde Bestätigung (auch `true`) überstimmt serverseitig nichts (beide Wege)
- [x] FS2 – Ungültiger Name nach der Warnung: bisherige Validierungsmeldung, nichts angelegt

## Technische Notizen
Entscheidung: [ADR-022, Nachtrag #416](../docs/adr/022-teilnehmer-datenmodell.md). Keine Migration, keine neue Route.

**Server**
- Gemeinsame Prüffunktion in einem eigenen Modul unter `app/verwaltung/teilnehmer/` (nicht in einer `"use server"`-Datei –
  deren Exporte werden zu aufrufbaren Endpunkten). Eingabe: validierter Name + `formData.get("confirmDuplicate")`.
- `createTeilnehmerAction` und `createWalkInAction` geben bei Treffer `{ duplikatName }` zurück; `needsConfirm`/`warning`
  entfallen in beiden State-Typen. Reihenfolge der Prüfungen in `createWalkInAction` bleibt (Rolle → offen → Zod → Duplikat).
- `TEILNEHMER_DUPLIKAT_WARNUNG` wird zu einer Funktion des Namens (Wortlaut: spec-416 AK6).

**Oberfläche**
- `TeilnehmerFields`: optionaler Callback für Namensänderungen; das Feld bleibt unkontrolliert (`defaultValue`), das
  Bearbeiten in `TeilnehmerRow` bleibt unberührt.
- Hook neben `DuplikatWarnung`, genutzt von beiden Formularen: hält den aktuellen Namen (Startwert `namensVorschlag`) und
  liefert den gewarnten Namen nur, solange er dem getrimmten Namen gleicht. Daraus: Warnung, `anlegenLabel`, Wert von
  `confirmDuplicate`. Ableiten, nicht per Effekt zurücksetzen – AK5 ergibt sich dann von selbst.

**Tests**
- Beide Actions: AK1–AK3, FS1 (`true` und fremder Name), FS2; beide Formulare: AK4–AK6.
- Anzupassen (bisher `true` bzw. alter Warntext): `actions.test.ts` (beide), `DuplikatWarnung.test.tsx`,
  `TeilnehmerAnlegen.test.tsx`, `TeilnehmerHinzufuegenDialog.test.tsx`, `e2e/teilnehmer-anlegen.spec.ts`.
- E2E: vorhandene Spec um „Name nach Warnung geändert" erweitern.

**Umsetzung (2026-12-27)**
- Server: `duplikatPruefung.ts` (`istUnbestaetigtesDuplikat`); Oberfläche: `useGewarnterName.ts`. Der Warntext liegt als
  private Funktion in `DuplikatWarnung.tsx` statt in `schema.ts`: seit die Actions nur `duplikatName` melden, braucht ihn
  allein die Komponente (ADR-022, Nachtrag Punkt 3).
- **Nachtest offen:** `e2e/teilnehmer-anlegen.spec.ts` ist erweitert (AK1, AK2, AK4–AK6 aus der Veranstaltung), aber lokal
  **nicht gelaufen** – die lokale DB ließ sich in der Session nicht starten, auch kein Durchklicken im Browser. Nachweis:
  Job `e2e` am PR oder lokal `E2E_DATEN=1 pnpm exec dotenv -e .env.local -- playwright test e2e/teilnehmer-anlegen.spec.ts`.

**Refactoring (2026-12-27)**
- Produktionscode strukturell unverändert; nur ein Kommentar in `createWalkInAction` neu umbrochen.
- Tests: Grenzwert `TEILNEHMER_NAME_MAX + 1` statt `201`, sprechende Fallnamen statt `%#`.
- `docs/ux/glossar.md`: durch diese Task verschobene Zeilenangaben (`TeilnehmerAnlegen.tsx`, `schema.ts`) nachgezogen.
- Lauf: Vitest gesamt 2001 grün, 195 übersprungen (DB-Tests ohne `.env.local`); `tsc --noEmit`, `format:check`, Lint grün.
  E2E nicht gelaufen (Nachtest oben bleibt offen).

**PR-Shepherd (2026-12-27)**
- Nachtest E2E erledigt: Job `e2e` an PR #492 (Commit 723d55e) grün, `e2e/teilnehmer-anlegen.spec.ts` ist gelaufen
  (44 Tests bestanden). Das manuelle Durchklicken im Browser wurde nicht nachgeholt.
- Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.

## Offene Fragen
_Keine._

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->
- Neue Projekt-Lesson: Bestätigung einer Warnung an den gewarnten Wert binden (`docs/project/lessons/frontend-react.md`).
- Rezidiv der Glossar-Zeilendrift (#423) an der Lesson vermerkt.
- Zwei UI-Nitpicks aus `/review` als Kleinfunde abgelegt. Report: `tasks/codify-416.md`.

---
Branch: `fix/416-duplikat-bestaetigung-an-gewarnten-namen-binden`
Erstellt: 2026-12-27 22:49
