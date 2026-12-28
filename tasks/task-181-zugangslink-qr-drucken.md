# Task 181: zugangslink-qr-drucken

## Status
- [x] In Bearbeitung
- [x] Review bestanden
- [x] Tests vollständig
- [x] Security-Review bestanden
- [x] Refactoring abgeschlossen
- [x] Codify ausgeführt
- [x] Fertig / PR erstellt

## Beschreibung
Gemeinsame Umsetzung von **#181** und **#307**: Zugangslink und QR-Code ausdruckbar machen.

- **#181 – stehende Theke:** Ansicht (vermutlich unter `/verwaltung`), die je Kasse den festen
  Zugangslink samt QR-Code der stehenden Theke anzeigt und druckfreundlich darstellt (Aushang).
- **#307 – offene Veranstaltung:** Link und QR-Code einer Veranstaltung ohne Nachbearbeitung
  ausdrucken. Der erste Teil des Issues (kompaktere Darstellung) ist bereits erledigt.
- **Gemeinsamer Baustein:** Der druckbare Link + QR-Code wird route-neutral einmal gebaut und in
  beiden Ansichten verwendet (ADR-025 D5).

**Nicht inbegriffen:** Änderungen an der Erfassung selbst, Token-Rotation der Theke.

## Akzeptanzkriterien
Vollständiger Wortlaut: [spec-181](../docs/specs/spec-181-zugangslink-qr-drucken.md)

- [x] **AK1** Blatt enthält Titel, QR-Code, Link als Text und Kurzanleitung
- [x] **AK2** Genau eine A4-Seite im Hochformat, nichts abgeschnitten
- [x] **AK3** Keine Navigation, Banner, Schaltflächen oder Dialograhmen im Druck
- [x] **AK4** QR-Code mindestens 8 × 8 cm, schwarz auf weiß, Rand mindestens 4 Module
- [x] **AK5** QR-Code ergibt exakt die abgedruckte Adresse der richtigen Veranstaltung/Theke
- [x] **AK6** „Drucken“ in „Link & QR teilen“ einer offenen Veranstaltung
- [x] **AK7** Veranstaltungs-Blatt mit Bezeichnung und Datum
- [x] **AK8** Kein Druck bei abgeschlossener Veranstaltung
- [x] **AK9** Theken-Ansicht zeigt beiden Rollen je Kasse Link, QR-Code und „Drucken“
- [x] **AK10** Theken-Blatt nennt die Kasse, kein Datum
- [x] **AK11** Kasse ohne Theke: Hinweis statt Link/QR, Öffnen legt nichts an
- [x] **AK12** Nach dem Einrichten erscheinen Link und QR-Code ohne Neuladen
- [x] **AK13** Reine Veranstalter sehen das Einrichten-Formular nicht
- [x] **AK14** Genau ein Navigationseintrag „Theke“ für beide Rollen
- [x] **AK15** `docs/routes.md` aktuell
- [x] **AK16** Glossar führt „Drucken“
- [x] **FS1** Ohne passende Rolle kein Zugriff, Link und QR-Code verlassen den Server nicht
- [x] **FS2** Inzwischen abgeschlossen: kein Blatt
- [x] **FS3** Unbekannte Veranstaltung: neutrale Nicht-gefunden-Antwort
- [x] **FS4** Druckabbruch lässt App und Daten unverändert

## Technische Notizen
Entscheidung: [ADR-067](../docs/adr/067-zugangslink-aushang-als-pdf.md). Reihenfolge für `/implement` (je Schritt Test zuerst):

1. `lib/pdf.ts`: `pdfmake`-Einrichtung aus `app/veranstaltung/berichtPdf.ts` herausziehen; Bericht-Tests
   bleiben unverändert grün.
2. `app/_zugang/`: `zugangsUrl.ts`, `aushangModell.ts`, `aushangPdf.ts`. Tests: Titel/Datum je Typ,
   Dokument-Definition (A4, QR-Breite ≥ 227 pt = 8 cm, Texte), PDF mit einem Titel aus 200 × „W“ hat genau
   eine Seite (Probe: 28 pt → zwei Seiten, 16 pt → eine).
3. Route `app/api/veranstaltung/[id]/aushang/route.ts`: je Zeile der Prüftabelle (ADR-067 D1) ein Test,
   dazu Header (`inline`, `private, no-store`).
4. `ZugangTeilen.tsx` und `LinkKopieren.tsx` samt Tests nach `app/_zugang/` verschieben, Id als Prop,
   „Drucken“ als `<a target="_blank" rel="noopener">`. Importe, Doku-Verweise und
   `eslint/ui-token-files.mjs` nachziehen.
5. `lib/navigation.ts`: `requiredRoles` + `hasAnyRole`; `navigation.test.ts` und `AppNav.test.tsx` anpassen.
6. `/verwaltung/theke`: Rollen-Gate, Liste je Kasse, `ThekeSetup` nur für `verwalter`;
   `ensureThekeAction` um `revalidatePath("/verwaltung/theke")` ergänzen (heute nur `/veranstaltung`).
7. `docs/routes.md` (neue Route, geänderter Zugriff), Glossar („Drucken“ bei den festen Verben).
8. E2E: „Drucken“ in Veranstaltung und Theke liefert ein PDF; reiner Veranstalter sieht die Theke ohne
   Formular. `e2e/listenseiten.spec.ts` (Theke-Test) gegenprüfen.

Von Hand zu prüfen: gedrucktes Blatt mit dem Handy scannen (AK4/AK5); „Drucken“ in der installierten
iOS-App (Rückfallweg: `attachment`, siehe ADR-067).

**Umsetzung (/implement, 2026-12-28):**

- `aushangModell` bekommt Datum und Kasse als fertige Anzeigetexte. So importiert `app/_zugang/` nichts aus
  einem Feature-Ordner (Lesson #52); die Labels setzt die Route ein.
- Titel bis 60 Zeichen in 28 pt, längere in 16 pt. Beide Grenzfälle (60 × und 200 × „W“) sind auf „eine Seite“
  getestet.
- E2E `e2e/zugang-drucken.spec.ts`. Einen Nutzer nur mit `veranstalter` und das Entfernen einer Theke bietet die
  App nicht an; die Spec nutzt dafür die Data-Layer direkt und räumt auf.
- Oberflächentests: kompletter CI-Lauf lokal nachgestellt (Produktions-Build, Wegwerf-Postgres), alle Specs grün.
  Theken-Ansicht bei 375 px hell und 1100 px dunkel gesichtet.
- QR-Code einmalig aus dem gerenderten PDF dekodiert (macOS Vision): ergibt exakt die abgedruckte Adresse,
  rund 10 cm ohne Rand. Kein Dauertest, weil das eine neue Abhängigkeit bräuchte (ADR-067).
- Anleitung: Text und Bild 07 aktualisiert. `anleitung.pdf` ist noch der alte Stand (Browser-Druck von Hand).

**Von Hand geprüft (2026-12-28):** „Drucken“ in der installierten iOS-App auf der Preview: PDF öffnet
angemeldet, Rückweg in die App klappt (ADR-067).

**Nacharbeit zum Review (/implement, 2026-12-28), ohne Änderung am Verhalten der App:**

- Behoben: Rollen der Theken-Ansicht als `THEKE_ANSICHT_ROLLEN` in `lib/authz.ts`, Pfadkonstante aus `pfade.ts`
  entfernt, Größentest misst den QR-Code ohne Ruhezone, Ein-Seiten-Test mit ungünstigem Umbruch, Mock-Aufräumen,
  Kommentare, Host-Hinweis in ADR-067, Verweis in spec-373, E2E räumt per `finally` auf.
- Bewusst belassen: JSON bei Ablehnung (wie beim Abschlussbericht), Emoji im Titel (ADR-067), Schriftgrößen im
  Dokument (ein einzelnes Layout), Prüfung per Spy auf `QRCode.toString` (belegt Adresse und Ruhezone ohne
  neue Abhängigkeit), mehrere Kriterien in einem E2E-Test (teilen sich eine Veranstaltung).
- Push-Gate grün. E2E und DB-Tests liefen nach dieser Nacharbeit nur in der CI am PR #494 (Commit `1011266`):
  2240 Tests ohne Übersprungene und 48 E2E-Tests grün, darunter alle drei aus `e2e/zugang-drucken.spec.ts`.

**Offen, nur von Hand:** Papierausdruck mit dem Handy scannen.

Lessons vor dem Start: `docs/project/lessons/frontend-react.md`, `next-auth.md`, `testing.md`,
`build-tooling.md`.

## Testunabhängigkeit
- Tests: Sub-Agent factory-test

**Ergebnis /test (2026-12-28):** eine Lücke geschlossen (`lib/pdf.test.ts`: URL-Zugriffs-Policy, ADR-067 D2,
Commit `5418e45`). CI am PR #494 auf diesem Commit grün: 140 von 140 Testdateien, 48 E2E-Tests. Coverage lokal vor
der Ergänzung (ohne DB-Tests): Statements 95,02 %, Branches 97,66 %, Functions 90,69 %, Lines 94,99 %. Ein
Randfund steht in `docs/project/kleinfunde.md`.

**Ergebnis /refactor (2026-12-28), kein neues Verhalten:** drei Review-Nitpicks behoben (Pfadkonstante
`THEKE_VERWALTUNG_PATH` in `actions.ts`, wirkungsloses `(?!s)` in `aushangPdf.test.ts`, Hinweis auf die
Seed-Theke in `e2e/zugang-drucken.spec.ts`). `pnpm test` davor und danach gleich: 2045 grün, 195 DB-Tests
übersprungen (ohne dotenv); E2E lokal nicht gelaufen.

## Offene Fragen
Keine.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
Report: [codify-181.md](codify-181.md). Factory-Lesson-Vorschlag: nothra/dev-factory#163.

---
Branch: `feature/181-zugangslink-qr-drucken`
Erstellt: 2026-12-28 18:59

Blocker 2026-12-28: Pipeline pausiert – MISSING_INFO: Review: 'Drucken' in der installierten iOS-App ist nicht belegt. ADR-067 verlangt die Prüfung auf einem iPhone vor dem Abschluss; /implement kann sie nicht leisten. (Auf der Preview in der installierten iOS-App 'Drucken' antippen (PDF öffnet angemeldet, Rückweg in die App klappt), Ergebnis in ADR-067 und Task-Datei festhalten. Scheitert es: Content-Disposition auf attachment umstellen. Danach /review neu starten.)
Gelöst 2026-12-28: iPhone-Prüfung bestanden, keine Änderung am Code nötig.

PR-Shepherd 2026-12-28: Gates grün – Draft wird nach diesem Commit aufgelöst und der Merge angefordert.
