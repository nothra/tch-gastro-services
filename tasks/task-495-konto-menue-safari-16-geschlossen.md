# Task 495: konto-menue-safari-16-geschlossen

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Das Konto-Menü steht in Safari unter iPadOS 16 dauerhaft offen (vermutlich fehlt dort die Popover-API). Es soll sich
dort wie in neuen Browsern verhalten: geschlossen starten, über den Konto-Knopf öffnen und schließen, bei Tippen
außerhalb und Escape schließen.

Spec: [`docs/specs/spec-495-konto-menue-safari-16.md`](../docs/specs/spec-495-konto-menue-safari-16.md)

## Akzeptanzkriterien
### Browser ohne Popover-Unterstützung (u. a. Safari unter iPadOS 16.7)

- [x] **AK1** GIVEN ein Browser ohne Popover-Unterstützung WHEN der Nutzer sich anmeldet oder eine Seite mit
  Kopfzeile lädt THEN ist das Konto-Menü geschlossen, E-Mail und „Abmelden" sind nicht sichtbar – auch nicht
  kurz während des Ladens.
- [x] **AK2** GIVEN das Menü ist geschlossen WHEN der Nutzer den Konto-Knopf betätigt THEN öffnet es sich mit E-Mail
  und „Abmelden" an derselben Position wie in Browsern mit Unterstützung.
- [x] **AK3** GIVEN das Menü ist offen WHEN der Nutzer den Konto-Knopf erneut betätigt THEN schließt es sich und
  bleibt geschlossen.
- [x] **AK4** GIVEN das Menü ist offen WHEN der Nutzer außerhalb des Menüs tippt oder klickt THEN schließt es sich;
  ein Tippen innerhalb des Menüs schließt es nicht.
- [x] **AK5** GIVEN das Menü ist offen WHEN der Nutzer Escape drückt THEN schließt es sich, und der Fokus liegt auf
  dem Konto-Knopf.
- [x] **AK6** GIVEN das Menü ist offen WHEN der Nutzer „Abmelden" auslöst THEN wird die Session beendet und die
  Login-Seite erscheint.
- [x] **AK7** GIVEN das Menü ist geschlossen WHEN der Nutzer mit Tastatur oder Screenreader durch die Seite geht
  THEN erreicht er „Abmelden" nicht; der Konto-Knopf meldet den Zustand auf- bzw. zugeklappt.

### Browser mit Popover-Unterstützung

- [x] **AK8** GIVEN ein Browser mit Popover-Unterstützung WHEN das Konto-Menü bedient wird THEN ist das Verhalten
  unverändert (Öffnen, Escape, Klick außerhalb, Fokus-Rücksprung, ohne JavaScript bedienbar); die bestehenden Tests
  in `e2e/header-startseite.spec.ts` bleiben inhaltlich unverändert grün.

### Nachweis und Dokumentation

- [x] **AK9** GIVEN die automatisierten Tests WHEN sie laufen THEN stellt mindestens einer eine fehlende
  Popover-Unterstützung nach und schlägt mit dem Stand vor der Korrektur fehl.
- [x] **AK10** GIVEN das gemeldete iPad (iPadOS 16.7.16, Safari) WHEN der korrigierte Stand dort geöffnet wird THEN
  sind AK1–AK4 und AK6 von Hand geprüft und das Ergebnis steht in der Task-Datei.
- [x] **AK11** GIVEN ADR-057 WHEN der PR gemergt wird THEN entsprechen die Browser-Mindestversion für das Konto-Menü
  und die Aussage zum Verhalten älterer Browser der gewählten Lösung.

### Fehlerszenarien

- [x] Das Menü ist offen und der Nutzer wechselt über die Navigation die Seite: Danach ist es geschlossen. Der
  Klick auf den Navigationslink zählt als Klick außerhalb (AK4).
- [x] Mehrfaches schnelles Tippen auf den Konto-Knopf: Jede Betätigung wechselt genau einmal den Zustand.
- [x] Die Session ist beim Abmelden bereits abgelaufen: führt zur Login-Seite, kein Fehler (wie spec-374).

## Technische Notizen
Entscheidung: [ADR-068](../docs/adr/068-konto-menue-rueckfall-ohne-popover.md) (ändert ADR-057 D1).

**Reihenfolge**
1. E2E-Helfer unter `e2e/helpers/` (ADR-068 D3) und eine Spec für AK1–AK7. Sie muss mit dem heutigen Stand rot sein (AK9).
   Der Helfer prüft selbst, dass `"popover" in HTMLElement.prototype` und `CSS.supports("selector(:popover-open)")` greifen
   wie erwartet: Ersteres ist `false`; Letzteres bleibt in Chromium `true`, deshalb die CSS-Ersetzung im Netzwerk prüfen.
2. Außenklick/Escape aus `AktionsMenue.tsx` in einen Hook unter `app/components/ui/` ziehen (D2); `AktionsMenue.test.tsx`
   bleibt unverändert grün.
3. `KontoMenue.tsx`: Rückfall-Klassen und Zustand (D1). Unit-Tests in jsdom laufen **im Rückfall** (jsdom kennt die API nicht);
   den nativen Weg im Test durch Setzen von `popover` am Prototyp nachstellen.

**Hinweise**
- Tailwind 4.3.3 erzeugt die Klassen wie gewünscht (ausprobiert): `not-supports-[selector(:popover-open)]:not-data-offen:hidden`,
  `not-supports-[…]:z-30`, `data-offen:flex`. `data-offen={offen || undefined}`, sonst bleibt das Attribut als `"false"` stehen.
- `aria-expanded` und `onClick` nur im Rückfall setzen; im nativen Weg würden sie den Browser überschreiben.
- Der Knopf gehört in den „innen"-Bereich des Außenklicks, sonst schließt `pointerdown` und der folgende Klick öffnet
  wieder (AK3).
- Safari fokussiert getippte Knöpfe nicht: Fokus nach Escape ausdrücklich setzen (AK5).
- Service Worker im E2E: gegenstandslos, das Repo registriert derzeit keinen.
- Keine Änderung an Routen, Daten oder Abhängigkeiten.

**Stand /implement (2026-12-28)**
- Umgesetzt: Hook `app/components/ui/useMenueSchliessen.ts` (von `AktionsMenue` und `KontoMenue` genutzt), Rückfall in
  `KontoMenue.tsx`, Helfer `e2e/helpers/ohne-popover.ts`, Spec `e2e/konto-menue-ohne-popover.spec.ts`.
- Belegt in jsdom (vor der Korrektur rot, danach grün): Zustand auf/zu je Klick, Außenklick, Klick innen, Escape mit Fokus,
  `aria-expanded`; nativer Weg ohne eigenen Zustand; Server-HTML in der nativen Variante.
- Belegt im Browser (Chromium, Produktions-Build): CI-Job `e2e`, Lauf 52404209250 am Stand `5878367`, 58 bestanden, darunter
  alle 10 Tests der neuen Spec und die 6 aus `header-startseite.spec.ts` (AK1–AK8, Fehlerszenarien). „Ohne JavaScript
  bedienbar" im nativen Weg (AK8) stützte sich dort nur auf den Unit-Test des Server-HTML; seit der Nacharbeit zu Runde 3
  prüft es ein eigener Browser-Test der neuen Spec (Nachweis: CI-Job `e2e` am PR, lokal nicht gelaufen).
- **Rot-Probe (AK9) ausgeführt (2026-12-29),** Produktions-Build lokal (`playwright.ci.config.ts`): mit
  `KontoMenue.tsx` von `origin/main` 8 von 10 Tests der neuen Spec rot (sichtbares Menü bzw. fehlendes `aria-expanded`,
  nicht die Prüfung des Helfers; grün nur die beiden AK6-Fälle). Mit der Korrektur 16 von 16 grün (neue Spec und
  `header-startseite.spec.ts`).
- **Beobachtung:** Gegen den Dev-Server (`pnpm test:e2e`) schlugen mit Korrektur 7 Tests der neuen Spec fehl, das Menü
  öffnete nach dem Klick nicht. Vermutete, nicht bestätigte Ursache: Klick vor der Hydration (im Rückfall hat der
  Knopf bis dahin keine Funktion). Seit der Nacharbeit zu Runde 4 wartet die Spec darauf.
- **Nachtest offen:** `pnpm test:e2e` gegen den Dev-Server nach dieser Änderung wiederholen; in der Sitzung war das
  Kommando nicht freigegeben. Bleibt der Lauf rot, die Ursache klären oder die Einschränkung in `docs/project/betrieb.md`
  festhalten.
- **Abnahme auf dem gemeldeten iPad (AK10), 2026-12-29:** von Ralf Notheis von Hand auf iPadOS 16.7.16 in Safari
  gegen die Vercel-Preview des Branches durchgeführt. AK1–AK4 und AK6 bestanden (Meldung: „Alle Prüfschritte wurden
  erfolgreich absolviert.“).

## Offene Fragen
Keine fachlichen. Rot-Probe (AK9) und iPad-Abnahme (AK10) sind erledigt; offen ist der Nachtest gegen den Dev-Server (siehe
„Stand /implement").

## Review-Findings
Runde 1 (2026-12-28): NEEDS_REWORK – 1 kritisch, 1 wichtig, 7 Nitpicks. Details: [`review-495.md`](review-495.md).

**Nacharbeit (2026-12-28):**
- Kritischer Fund bestätigt und behoben: `ohnePopoverSelektor` ersetzt nur noch unmaskierte Vorkommen. Beleg:
  `scripts/project/tests/e2e-ohne-popover.test.ts` gegen das von Tailwind erzeugte CSS (vorher rot, danach grün).
- Nitpicks umgesetzt: Doppelklick aus geschlossenem Zustand, `pruefeFehlendeApi` nach jedem Login, Zweitkontext mit
  `try/finally`, Kommentar zu den Rückfall-Klassen. Stapelreihenfolge und Seitenwechsel ohne Zeiger bleiben unverändert
  (laut Review kein bzw. nur bei Bedarf Handlungsbedarf); die Lesson-Ergänzung gehört zu `/codify`.
- Wichtiger Fund (E2E-Nachweis): `pnpm test:e2e` war lokal nicht freigegeben; der grüne Lauf kam danach aus der CI.

Runde 2 (2026-12-29): NEEDS_REWORK – 0 kritisch, 1 wichtig, 5 Nitpicks.

**Nacharbeit (2026-12-29):**
- Hinweis „nie gelaufen" korrigiert, AK1–AK8 und Fehlerszenarien anhand des CI-Laufs abgehakt.
- Nitpicks umgesetzt: Quelle der Klassen-Kopie im Helfer-Test, Kommentar in `AktionsMenue.tsx`, Zeilenverweis in
  `kleinfunde.md`, Nachtrag in ADR-061. Seitenwechsel per Tastatur bleibt bewusst unverändert (laut Review).
- Rot-Probe (AK9) und iPad-Abnahme (AK10) blieben in dieser Runde offen und wurden danach nachgeholt (siehe oben).

Runde 3 (2026-12-29): NEEDS_REWORK – 0 kritisch, 1 wichtig (Nachweise AK9/AK10), 7 Nitpicks.

**Nacharbeit (2026-12-29):**
- Wichtiger Fund erledigt: Rot-Probe und iPad-Abnahme liegen vor.
- Nitpicks umgesetzt: Browser-Test für AK8 ohne JavaScript, Kommentar zur zweiten Seite, Rückverweis auf ADR-061 in ADR-068.
- Bewusst unverändert: Handkopie `RUECKFALL_KLASSE`, Signatur von `setOffen` (beides laut Review vertretbar), Seitenwechsel
  per Tastatur. Die Lesson-Ergänzung gehört zu `/codify`.

Runde 4 (2026-12-29): NEEDS_REWORK – 0 kritisch, 1 wichtig (Spec gegen den Dev-Server rot), 6 Nitpicks.

**Nacharbeit (2026-12-29):**
- Wichtiger Fund, Korrektur umgesetzt, Wirkung gegen den Dev-Server noch nicht belegt: `oeffneMenueImRueckfall` wartet vor
  dem ersten Klick auf `aria-expanded="false"`. Das Attribut erscheint im selben Schritt wie der Klick-Handler.
- Nitpicks umgesetzt: Hydration in der „Bekannten Lücke" von ADR-068, Nachtrag zur Ursache in der Spec, eigener `describe`
  mit bloßem Login für AK8.
- Bewusst unverändert wie in Runde 3: `RUECKFALL_KLASSE`, Signatur von `setOffen`, Seitenwechsel per Tastatur.

Runde 5 (2026-12-29): APPROVED – 0 kritisch, 0 wichtig, 10 Nitpicks. Der Nachtest gegen den Dev-Server bleibt offen (Nitpick).

## Refactoring (2026-12-29)
- Nur zwei ungenaue Kommentare berichtigt (Nitpicks aus Runde 5): Begründung der drei Schichten in
  `e2e/helpers/ohne-popover.ts`, Beschreibung von `mitZweiterSeite` in `e2e/konto-menue-ohne-popover.spec.ts`.
- Produktionscode ohne Änderungsbedarf. Die E2E-Specs liefen dabei nicht.

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

## Codify-Notizen
Siehe [`codify-495.md`](codify-495.md): zwei Projekt-Lessons, ein Kleinfund, Factory-Vorschlag `nothra/dev-factory#168`.

## Abschluss
PR-Shepherd 2026-12-29: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert. Der Nachtest
`pnpm test:e2e` gegen den Dev-Server ist nicht gelaufen; der CI-Job `e2e` (Produktions-Build) war am Stand `c149ac3` grün.

---
Branch: `fix/495-konto-menue-safari-16-geschlossen`
Erstellt: 2026-12-28 23:26

Blocker 2026-12-29 (erledigt, AK9 und AK10 nachgeholt): Pipeline pausiert – MISSING_INFO: Review Runde 3 (Circuit Breaker): Code ohne kritische oder wichtige Funde, aber Rot-Probe (AK9) und iPad-Abnahme (AK10) fehlen weiterhin. Beides kann /implement nicht autonom erbringen. (Rot-Probe und iPad-Abnahme laut Abschnitt 'Nachtest offen' in tasks/task-495-konto-menue-safari-16-geschlossen.md ausfuehren, Ergebnisse dort eintragen und AK9/AK10 abhaken, dann /review neu starten)
