# Review: Task 181

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)

Keine.

## Nitpicks (optional)
- [ ] [qualitaet, architektur] `app/veranstaltung/actions.ts:706` – `revalidatePath("/verwaltung/theke")` nutzt ein Pfad-Literal, die übrigen Pfade der Datei sind benannt (Zeilen 67–71). Eine lokale Konstante neben diesen Helfern wäre einheitlicher. Die frühere Konstante in `pfade.ts` wurde in der Nacharbeit entfernt, gemeint ist hier nur eine lokale.
- [ ] [logik] `app/_zugang/aushangPdf.test.ts:103` – Die große Titelschrift (28 pt) ist nur mit 60 × „W“ ohne Leerzeichen geprüft. Ungünstig umbrechende Wörter brauchen mehr Zeilen; überschlägig passt auch das auf eine Seite (nicht gemessen). Eine weitere `it.each`-Zeile sichert AK2 gegen spätere Layoutänderungen ab.
- [ ] [qualitaet] `app/_zugang/aushangModell.ts:12` – `AushangVeranstaltung` verlangt für jeden Typ `datum` und `kasse`, genutzt wird je Typ nur eines. Eine diskriminierte Union würde das im Typ ausdrücken.
- [ ] [qualitaet] `app/_zugang/aushangPdf.ts:28` – Titelgröße und QR-Breite sind benannt, die übrigen Schriftgrößen und Ränder stehen als Zahlen im Dokument. Laut Task-Datei bewusst belassen, kein Handlungszwang.
- [ ] [qualitaet] `app/_zugang/aushangPdf.test.ts:34` – In `/\/Type \/Page\b(?!s)/g` ist `(?!s)` wirkungslos, `\b` schließt „Pages“ bereits aus.
- [ ] [qualitaet] `app/_zugang/aushangPdf.test.ts:79` – Der Test prüft Adresse und Ruhezone per Spy auf `QRCode.toString` und belegt nicht, dass das eingebettete SVG dieses Ergebnis ist. Laut Task-Datei bewusst belassen (keine neue Abhängigkeit), kein Handlungszwang.
- [ ] [qualitaet] `e2e/zugang-drucken.spec.ts:132` – Der Veranstalter-Test setzt die geseedete Theke der Montagsrunde voraus (`db/seed.ts:33`), ohne es zu erwähnen. Ein kurzer Kommentar hilft bei der Fehlersuche.
- [ ] [architektur] `docs/anleitung/veranstalter/anleitung.md:9` – „Die Bilder zeigen die App zu diesem Zeitpunkt“ steht nun beim 28. Dezember 2026, erneuert wurde in diesem PR nur Bild 07. Ein Zusatz wie „Bild 07 neu, übrige Bilder älter“ wäre genauer.

## Positives
- Die Route hält die Prüfreihenfolge aus ADR-067 D1 ein. Jede Ablehnung ist getestet, auch dass kein Token in der Antwort steht (FS1 bis FS3).
- `zugangsUrl.ts` ist die einzige Quelle der Adresse; Bildschirm, QR-Code und abgedruckter Link können nicht auseinanderlaufen (AK5).
- `THEKE_ANSICHT_ROLLEN` ist die gemeinsame Quelle für Menü, Seite und Route, durchgesetzt wird serverseitig. Die Theken-Seite lädt ohne passende Rolle keine Daten.
- `app/_zugang/` importiert nichts aus Feature-Ordnern; Modell, Dokument-Definition und Renderer sind getrennt.
- Die `pdfmake`-Einrichtung liegt nur noch in `lib/pdf.ts`, die gesperrten Datei- und URL-Zugriffe sind getestet.
- Der Größentest misst den QR-Code ohne Ruhezone (AK4), und die Seitenzählung hat eine eigene Gegenprobe.
- Routen-Doku, Glossar, ADR-Index und spec-373 sind im selben PR nachgezogen.

## Out-of-Scope
- [qualitaet] Der Login-Helfer liegt in 16 E2E-Specs als Kopie vor. Bereits als Kleinfund erfasst (`docs/project/kleinfunde.md:259`), daher kein neuer Eintrag.

**Prüfumfang:** Alle drei Perspektiven haben nur gelesen. Unit-, DB- und E2E-Tests, Lint und Build liefen in diesem Review nicht; die CI-Ergebnisse in der Task-Datei wurden nicht nachgeprüft. Das Wichtige Finding der Vorrunde (iOS-App) ist laut Task-Datei durch die Prüfung von Hand am 2026-12-28 erledigt. Der Scan eines Papierausdrucks steht noch aus.

## Empfehlung
APPROVED
