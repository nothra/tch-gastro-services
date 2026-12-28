# Task 181: zugangslink-qr-drucken

## Status
- [ ] In Bearbeitung
- [ ] Review bestanden
- [ ] Tests vollständig
- [ ] Security-Review bestanden
- [ ] Refactoring abgeschlossen
- [ ] Codify ausgeführt
- [ ] Fertig / PR erstellt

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

- [ ] **AK1** Blatt enthält Titel, QR-Code, Link als Text und Kurzanleitung
- [ ] **AK2** Genau eine A4-Seite im Hochformat, nichts abgeschnitten
- [ ] **AK3** Keine Navigation, Banner, Schaltflächen oder Dialograhmen im Druck
- [ ] **AK4** QR-Code mindestens 8 × 8 cm, schwarz auf weiß, Rand mindestens 4 Module
- [ ] **AK5** QR-Code ergibt exakt die abgedruckte Adresse der richtigen Veranstaltung/Theke
- [ ] **AK6** „Drucken“ in „Link & QR teilen“ einer offenen Veranstaltung
- [ ] **AK7** Veranstaltungs-Blatt mit Bezeichnung und Datum
- [ ] **AK8** Kein Druck bei abgeschlossener Veranstaltung
- [ ] **AK9** Theken-Ansicht zeigt beiden Rollen je Kasse Link, QR-Code und „Drucken“
- [ ] **AK10** Theken-Blatt nennt die Kasse, kein Datum
- [ ] **AK11** Kasse ohne Theke: Hinweis statt Link/QR, Öffnen legt nichts an
- [ ] **AK12** Nach dem Einrichten erscheinen Link und QR-Code ohne Neuladen
- [ ] **AK13** Reine Veranstalter sehen das Einrichten-Formular nicht
- [ ] **AK14** Genau ein Navigationseintrag „Theke“ für beide Rollen
- [ ] **AK15** `docs/routes.md` aktuell
- [ ] **AK16** Glossar führt „Drucken“
- [ ] **FS1** Ohne passende Rolle kein Zugriff, Link und QR-Code verlassen den Server nicht
- [ ] **FS2** Inzwischen abgeschlossen: kein Blatt
- [ ] **FS3** Unbekannte Veranstaltung: neutrale Nicht-gefunden-Antwort
- [ ] **FS4** Druckabbruch lässt App und Daten unverändert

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

Lessons vor dem Start: `docs/project/lessons/frontend-react.md`, `next-auth.md`, `testing.md`,
`build-tooling.md`.

## Offene Fragen
Keine.

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/181-zugangslink-qr-drucken`
Erstellt: 2026-12-28 18:59
