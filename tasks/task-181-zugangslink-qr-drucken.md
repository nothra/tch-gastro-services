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
- [ ] **FS2** Inzwischen abgeschlossen: kein Blatt (nur bei eigener Druck-Adresse)
- [ ] **FS3** Unbekannte Veranstaltung: neutrale Nicht-gefunden-Antwort (nur bei eigener Druck-Adresse)
- [ ] **FS4** Druckabbruch lässt App und Daten unverändert

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
Hinweise aus den Issues:

- `app/veranstaltung/[id]/ZugangTeilen.tsx` ist eine Server Component und importiert `qrcode` nur
  serverseitig; das soll so bleiben (ADR-053 D5).
- `app/veranstaltung/[id]/KopfDialog.tsx` wird nur für offene Veranstaltungen gerendert, auch für
  `typ = theke`.

## Offene Fragen
Fachlich geklärt (siehe Spec, „Gesetzte Entscheidungen“). Offen für `/architecture`:

- Druckweg: Print-Stylesheet, eigene Druck-Route oder serverseitiges PDF?
- Ort der Theken-Ansicht für beide Rollen und Navigationseintrag mit zwei Rollen

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/181-zugangslink-qr-drucken`
Erstellt: 2026-12-28 18:59
