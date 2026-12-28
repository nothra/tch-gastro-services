# Task 495: konto-menue-safari-16-geschlossen

## Status
- [x] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

## Beschreibung
Das Konto-Menü steht in Safari unter iPadOS 16 dauerhaft offen (vermutlich fehlt dort die Popover-API). Es soll sich
dort wie in neuen Browsern verhalten: geschlossen starten, über den Konto-Knopf öffnen und schließen, bei Tippen
außerhalb und Escape schließen.

Spec: [`docs/specs/spec-495-konto-menue-safari-16.md`](../docs/specs/spec-495-konto-menue-safari-16.md)

## Akzeptanzkriterien
### Browser ohne Popover-Unterstützung (u. a. Safari unter iPadOS 16.7)

- [ ] **AK1** GIVEN ein Browser ohne Popover-Unterstützung WHEN der Nutzer sich anmeldet oder eine Seite mit
  Kopfzeile lädt THEN ist das Konto-Menü geschlossen, E-Mail und „Abmelden" sind nicht sichtbar – auch nicht
  kurz während des Ladens.
- [ ] **AK2** GIVEN das Menü ist geschlossen WHEN der Nutzer den Konto-Knopf betätigt THEN öffnet es sich mit E-Mail
  und „Abmelden" an derselben Position wie in Browsern mit Unterstützung.
- [ ] **AK3** GIVEN das Menü ist offen WHEN der Nutzer den Konto-Knopf erneut betätigt THEN schließt es sich und
  bleibt geschlossen.
- [ ] **AK4** GIVEN das Menü ist offen WHEN der Nutzer außerhalb des Menüs tippt oder klickt THEN schließt es sich;
  ein Tippen innerhalb des Menüs schließt es nicht.
- [ ] **AK5** GIVEN das Menü ist offen WHEN der Nutzer Escape drückt THEN schließt es sich, und der Fokus liegt auf
  dem Konto-Knopf.
- [ ] **AK6** GIVEN das Menü ist offen WHEN der Nutzer „Abmelden" auslöst THEN wird die Session beendet und die
  Login-Seite erscheint.
- [ ] **AK7** GIVEN das Menü ist geschlossen WHEN der Nutzer mit Tastatur oder Screenreader durch die Seite geht
  THEN erreicht er „Abmelden" nicht; der Konto-Knopf meldet den Zustand auf- bzw. zugeklappt.

### Browser mit Popover-Unterstützung

- [ ] **AK8** GIVEN ein Browser mit Popover-Unterstützung WHEN das Konto-Menü bedient wird THEN ist das Verhalten
  unverändert (Öffnen, Escape, Klick außerhalb, Fokus-Rücksprung, ohne JavaScript bedienbar); die bestehenden Tests
  in `e2e/header-startseite.spec.ts` bleiben inhaltlich unverändert grün.

### Nachweis und Dokumentation

- [ ] **AK9** GIVEN die automatisierten Tests WHEN sie laufen THEN stellt mindestens einer eine fehlende
  Popover-Unterstützung nach und schlägt mit dem Stand vor der Korrektur fehl.
- [ ] **AK10** GIVEN das gemeldete iPad (iPadOS 16.7.16, Safari) WHEN der korrigierte Stand dort geöffnet wird THEN
  sind AK1–AK4 und AK6 von Hand geprüft und das Ergebnis steht in der Task-Datei.
- [x] **AK11** GIVEN ADR-057 WHEN der PR gemergt wird THEN entsprechen die Browser-Mindestversion für das Konto-Menü
  und die Aussage zum Verhalten älterer Browser der gewählten Lösung.

### Fehlerszenarien

- [ ] Das Menü ist offen und der Nutzer wechselt über die Navigation die Seite: Danach ist es geschlossen. Der
  Klick auf den Navigationslink zählt als Klick außerhalb (AK4).
- [ ] Mehrfaches schnelles Tippen auf den Konto-Knopf: Jede Betätigung wechselt genau einmal den Zustand.
- [ ] Die Session ist beim Abmelden bereits abgelaufen: führt zur Login-Seite, kein Fehler (wie spec-374).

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
- **Nachtest offen:** Die E2E-Spec ist geschrieben, aber noch **nie gelaufen** (Freigabe für `pnpm test:e2e` fehlte in der
  Session). AK1–AK9 und die Fehlerszenarien bleiben deshalb offen, auch wo jsdom schon grün ist. Nötig:
  1. `pnpm test:e2e e2e/konto-menue-ohne-popover.spec.ts e2e/header-startseite.spec.ts` grün (AK1–AK8). Vorher sicherstellen,
     dass auf `:3000` kein Server eines anderen Checkouts läuft; bei `CredentialsSignin` zuerst `pnpm db:migrate` + `pnpm db:seed`.
  2. Dieselbe neue Spec mit `KontoMenue.tsx` von `main` rot, und zwar am sichtbaren Menü, nicht an der Prüfung des Helfers (AK9).

## Offene Fragen
Keine. Vor dem Merge steht die Abnahme auf dem gemeldeten iPad aus (AK10).

## Review-Findings
Runde 1 (2026-12-28): NEEDS_REWORK – 1 kritisch, 1 wichtig, 7 Nitpicks. Details: [`review-495.md`](review-495.md).

**Nacharbeit (2026-12-28):**
- Kritischer Fund bestätigt und behoben: `ohnePopoverSelektor` ersetzt nur noch unmaskierte Vorkommen. Beleg:
  `scripts/project/tests/e2e-ohne-popover.test.ts` gegen das von Tailwind erzeugte CSS (vorher rot, danach grün).
- Nitpicks umgesetzt: Doppelklick aus geschlossenem Zustand, `pruefeFehlendeApi` nach jedem Login, Zweitkontext mit
  `try/finally`, Kommentar zu den Rückfall-Klassen. Stapelreihenfolge und Seitenwechsel ohne Zeiger bleiben unverändert
  (laut Review kein bzw. nur bei Bedarf Handlungsbedarf); die Lesson-Ergänzung gehört zu `/codify`.
- **Wichtiger Fund weiter offen:** `pnpm test:e2e` und `pnpm typecheck` waren auch in dieser Session nicht freigegeben.
  Der Nachtest (beide Läufe, siehe „Stand /implement") steht aus; die geänderte Spec ist ebenfalls noch nie gelaufen.

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/495-konto-menue-safari-16-geschlossen`
Erstellt: 2026-12-28 23:26
