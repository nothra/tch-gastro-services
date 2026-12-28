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
<!-- Von /requirements befüllt oder manuell eingeben -->
> Entwurf aus #307; #181 nennt noch keine Kriterien. Beides wird in `/requirements` geschärft.

- [ ] Link und QR-Code lassen sich so drucken, dass ohne Nachbearbeitung ein brauchbares Blatt
      entsteht (kein abgeschnittener QR-Code, keine Navigations- oder Bedienelemente).
- [ ] Der gedruckte QR-Code ist scanbar, der Link steht zusätzlich als lesbarer Text auf dem Blatt.
- [ ] `docs/routes.md` ist aktuell, falls Routen hinzukommen oder sich ändern.

## Technische Notizen
<!-- Von /architecture befüllt oder eigene Notizen -->
Hinweise aus den Issues:

- `app/veranstaltung/[id]/ZugangTeilen.tsx` ist eine Server Component und importiert `qrcode` nur
  serverseitig; das soll so bleiben (ADR-053 D5).
- `app/veranstaltung/[id]/KopfDialog.tsx` wird nur für offene Veranstaltungen gerendert, auch für
  `typ = theke`.

## Offene Fragen
- Druckweg: Print-Stylesheet, eigene Druck-Route oder serverseitiges PDF?
- Inhalt des Ausdrucks: Bezeichnung, Datum, Link als Text, Größe des QR-Codes?
- Ort und Zugriff der Theken-Ansicht: `/verwaltung`? `verwalter`, `veranstalter` oder beide?

## Review-Findings
<!-- Wird durch /review befüllt -->

## Codify-Notizen
<!-- Wird durch /codify befüllt – Learnings dieser Task -->

---
Branch: `feature/181-zugangslink-qr-drucken`
Erstellt: 2026-12-28 18:59
