# Spec: Konto-Menü in Browsern ohne Popover-Unterstützung (#495)

> Korrigiert das Verhalten aus [spec-374](spec-374-header-startseite-zurueck-navigation.md) (AK1.2–AK1.4)
> auf älteren Browsern. Technische Grundlage: ADR-057 D1.

## Kontext

Auf einem iPad (5. Generation, iPadOS 16.7.16, Safari) steht das Konto-Menü mit E-Mail und „Abmelden" nach
der Anmeldung dauerhaft offen. Es verdeckt Inhalt und zeigt die E-Mail, die laut spec-374 AK1.2 nicht dauerhaft
sichtbar sein soll.

**Vermutete Ursache** (aus dem Code abgeleitet, nicht auf dem Gerät bestätigt): Das Menü nutzt die native
Popover-API, die Safari erst ab Version 17 kennt. Ohne sie blendet der Browser das geschlossene Menü nicht aus,
und der Konto-Knopf bleibt wirkungslos. ADR-057 nimmt für ältere Browser das Gegenteil an („zeigen das Menü nie").

> **Nachtrag 2026-12-29:** Der auf dieser Annahme aufbauende Rückfall (ADR-068) hat die Abnahme auf dem gemeldeten
> iPad bestanden (AK10); das stützt die vermutete Ursache.

## Entscheidungen aus der Klärung

- Auf Browsern ohne Popover-Unterstützung gilt **dieselbe Bedienung wie in neuen Browsern**: Konto-Knopf, Tippen
  außerhalb und Escape schließen das Menü, der Fokus kehrt zum Knopf zurück.

## Scope

**Inbegriffen:**
- Konto-Menü der Kopfzeile in Browsern ohne Popover-Unterstützung, belegt für Safari unter iPadOS 16.7.
- Automatischer Test, der eine fehlende Popover-Unterstützung nachstellt.
- Anpassung der Browser-Mindestversion und der falschen Annahme zu älteren Browsern in ADR-057.

**Nicht inbegriffen:**
- Prüfung der übrigen App auf Safari 16 und eine allgemeine Browser-Zusage für die gesamte App.
- Browser ohne Popover-Unterstützung, in denen zusätzlich JavaScript abgeschaltet ist.
- Neues Aussehen, neue Inhalte oder eine andere Position des Konto-Menüs.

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

## Fehlerszenarien

- [ ] Das Menü ist offen und der Nutzer wechselt über die Navigation die Seite: Danach ist es geschlossen. Der
  Klick auf den Navigationslink zählt als Klick außerhalb (AK4).
- [ ] Mehrfaches schnelles Tippen auf den Konto-Knopf: Jede Betätigung wechselt genau einmal den Zustand.
- [ ] Die Session ist beim Abmelden bereits abgelaufen: führt zur Login-Seite, kein Fehler (wie spec-374).

## Offene Fragen

_Keine._ Umsetzungsweg und Mindestversion: [ADR-068](../adr/068-konto-menue-rueckfall-ohne-popover.md).
