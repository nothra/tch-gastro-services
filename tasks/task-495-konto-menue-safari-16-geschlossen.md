# Task 495: konto-menue-safari-16-geschlossen

## Status
- [ ] In Bearbeitung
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
- [ ] **AK11** GIVEN ADR-057 WHEN der PR gemergt wird THEN entsprechen die Browser-Mindestversion für das Konto-Menü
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
- Service Worker im E2E: Prüfen, dass er die umgeschriebenen CSS-Antworten nicht aus dem Cache umgeht.
- Keine Änderung an Routen, Daten oder Abhängigkeiten.

## Offene Fragen
Keine. Vor dem Merge steht die Abnahme auf dem gemeldeten iPad aus (AK10).

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `fix/495-konto-menue-safari-16-geschlossen`
Erstellt: 2026-12-28 23:26
