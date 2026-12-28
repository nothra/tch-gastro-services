# ADR 067: Aushang mit Zugangslink und QR-Code als serverseitiges PDF, Theken-Seite für beide Rollen

## Status

Accepted

> Ergänzt ADR-053 D5, das den Druck ausdrücklich ausgeklammert hat, und ADR-031 (`NavItem` mit genau
> einer Rolle). ADR-034 (Token-Zugang) und ADR-036 (PDF-Erzeugung) gelten unverändert und werden
> wiederverwendet.

## Datum

2026-12-28

## Kontext

[Spec-181](../specs/spec-181-zugangslink-qr-drucken.md) (#181, #307) verlangt ein druckbares A4-Blatt
mit Link und QR-Code für offene Veranstaltungen und für die stehende Theke. Zu entscheiden sind:

1. **Druckweg:** Druckansicht der Seite, eigene Druckseite oder PDF? Gefordert sind genau eine Seite,
   ein QR-Code von mindestens 8 × 8 cm und keinerlei App-Elemente (AK2–AK4).
2. **Theken-Ansicht:** `/verwaltung/theke` steht nur `verwalter` offen, Anzeige und Druck sollen aber
   auch `veranstalter` können (AK9). `NavItem` kennt nur eine Rolle.

Rahmenbedingungen:

- Die App ist eine PWA mit `display: standalone`. Ob `window.print()` dort auf iOS funktioniert, ist
  nicht belegt; es gibt ältere Berichte über Fehlschläge.
- `pdfmake` erzeugt bereits den Abschlussbericht, samt gelöster Bundling-Frage (#193) und fail-closed
  Zugriffs-Policies.
- `qrcode` darf nicht ins Client-Bundle (ADR-034 D5, ADR-053 D5).

## Entscheidung

### D1 · Das Blatt ist ein PDF aus einem Route-Handler

- `GET /api/veranstaltung/[id]/aushang`, Node-Runtime, im `proxy.ts`-Matcher **nicht** ausgenommen.
  Die Theke ist eine `veranstaltung`-Zeile, deshalb deckt **eine** Route beide Fälle ab.
- Antwort: `application/pdf`, `Content-Disposition: inline`, `Cache-Control: private, no-store` (das
  Blatt enthält das Zugangs-Token).
- „Drucken“ ist ein normaler Link (`<a target="_blank" rel="noopener">` mit `buttonClasses`, kein
  `next/link`): Er öffnet das PDF, gedruckt wird aus dem PDF-Betrachter.

Prüfreihenfolge, fail-closed:

| Schritt | Bedingung | Antwort |
|---|---|---|
| 1 | weder `verwalter` noch `veranstalter` | 403 |
| 2 | Id unbekannt | 404 |
| 3 | `typ = veranstaltung` und Rolle `veranstalter` fehlt | 403 |
| 4 | Status nicht `offen` | 409 |
| 5 | sonst | 200, PDF |

### D2 · Route-neutrales Modul `app/_zugang/`

| Datei | Aufgabe |
|---|---|
| `zugangsUrl.ts` | Einzige Stelle, die aus dem Token die absolute Adresse baut (`absoluteUrl`). Bildschirm, QR-Code und Blatt nutzen sie. |
| `aushangModell.ts` | Rein, ohne I/O: Veranstaltung und Adresse → `{ titel, datum?, url }`. Theke: „Theke <Kasse>“ ohne Datum. |
| `aushangPdf.ts` | `aushangDokument(modell, qrSvg)` als reine Dokument-Definition, dazu der Renderer. |
| `ZugangTeilen.tsx`, `LinkKopieren.tsx` | Aus `app/veranstaltung/[id]/` **verschoben** (nicht kopiert), samt Tests. `ZugangTeilen` erhält zusätzlich die Id und zeigt „Drucken“. |

- Den QR-Code erzeugt weiterhin nur `qrcode`: als SVG, das `pdfmake` einbettet, mit `margin: 4`. Der
  eingebaute QR-Encoder von `pdfmake` bleibt ungenutzt, damit es nur einen Encoder gibt.
- Die `pdfmake`-Einrichtung (Schriften, Zugriffs-Policies) zieht aus `berichtPdf.ts` nach
  `lib/pdf.ts`. Sie ist ein Modul-Singleton; eine zweite Kopie könnte die Policies unbemerkt
  überschreiben.

### D3 · Theken-Ansicht bleibt `/verwaltung/theke`, für beide Rollen

- Die Seite prüft `hasAnyRole(["verwalter", "veranstalter"])`. `ThekeSetup` erscheint nur für
  `verwalter`.
- Sie lädt je Kasse aus `KASSEN` über `getThekeForKasse` (nur lesend) und zeigt `ZugangTeilen` oder
  den Hinweis, dass noch keine Theke angelegt ist.
- `ensureThekeAction` ruft zusätzlich `revalidatePath("/verwaltung/theke")` auf (AK12). Seine
  Rollenprüfung bleibt unverändert.

### D4 · `NavItem.requiredRole` wird zu `requiredRoles`

`requiredRoles: readonly UserRole[]`, gefiltert mit `hasAnyRole`. Leere oder fehlende Rollen ergeben
weiterhin keine Einträge. Kopfzeile und Startseiten-Kacheln folgen automatisch.

## Alternativen

### Option A: PDF aus Route-Handler (gewählt)

Vorteile: Seitenzahl, Größe und Inhalt stehen serverseitig fest, unabhängig von Browser, Farbschema
und Druckrändern; Datei lässt sich vom Handy weitergeben; vorhandene Bibliothek und Muster; ohne
Browser testbar.
Nachteile: ein Schritt mehr als ein direkter Druckdialog; Helvetica kennt nur den westlichen
Zeichensatz (Emoji im Titel erscheinen nicht), wie beim Abschlussbericht.

### Option B: Eigene Druckseite mit Print-CSS und `window.print()`

Vorteile: Druckdialog mit einem Klick, Vorschau in der App.
Nachteile: auf iOS als installierte App unsicher; Ränder, Skalierung und Browser-Kopfzeilen bestimmt
der Nutzer, „genau eine Seite“ ist nicht garantiert; zwei neue Seiten samt Druck-CSS im Root-Layout.

### Option C: Print-CSS für den bestehenden Dialog

Vorteile: keine neue Route.
Nachteile: alle Nachteile von B; dazu muss ein modaler `<dialog>` samt Seite dahinter für den Druck
umgebaut werden, und die Theken-Seite bräuchte eine zweite Lösung.

### Theken-Ansicht: eigene Seite für Veranstalter

Verworfen: zwei Seiten und zwei Navigationseinträge für denselben Inhalt (gegen AK14).

## Begründung

Die Spec stellt harte Anforderungen an das Papier. Ein PDF erfüllt sie durch Konstruktion, Print-CSS
nur auf passend eingestellten Geräten. Der zusätzliche Schritt fällt kaum ins Gewicht, weil ein
Aushang selten gedruckt wird.

Eine Probe mit den installierten Versionen (`pdfmake`, `qrcode`) bestätigt die Machbarkeit: QR-Code
als eingebettetes SVG mit 340 pt (rund 12 cm) wurde aus dem gerenderten PDF korrekt dekodiert. Ein
Titel aus 200 breiten Zeichen lief mit 28 pt auf eine zweite Seite, mit 16 pt nicht.

## Konsequenzen

- Eine neue Route und geänderter Zugriff auf `/verwaltung/theke` → `docs/routes.md`.
- Keine neue Abhängigkeit, keine Migration.
- Lange Titel brauchen eine kleinere Schrift; der Test mit 200 breiten Zeichen sichert „eine Seite“.
- Link und QR-Code folgen dem aufgerufenen Host: Aushänge nur aus der Produktion drucken, sonst zeigt
  das Papier dauerhaft auf INT oder eine Preview.
- Verschobene Dateien: Einträge in `eslint/ui-token-files.mjs` anpassen, `app/_zugang/` aufnehmen.
- **Belegt (2026-12-28, von Hand):** `target="_blank"` mit dem PDF funktioniert in der installierten
  iOS-App auf der Preview: PDF öffnet angemeldet, der Rückweg in die App klappt. Der Rückfallweg
  `Content-Disposition: attachment` (wie beim Abschlussbericht) wird nicht gebraucht.
