# Review: Task 181

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

Keine.

## Wichtige Findings (sollten behoben werden)
- [ ] [architektur] `docs/adr/067-zugangslink-aushang-als-pdf.md:125` (betrifft `app/_zugang/ZugangTeilen.tsx:34`, `app/api/veranstaltung/[id]/aushang/route.ts:55`) – „Drucken“ in der installierten iOS-App (Sitzung im neuen Tab, Rückweg) ist nicht belegt. Der ADR verlangt die Prüfung auf einem iPhone „vor dem Abschluss“, die Task-Datei führt sie als offen, und die E2E-Spec ruft das PDF nur per `page.request.get` ab, ohne den Link zu klicken. Wichtig, weil iOS Zielumgebung ist und ein Fehlschlag die Kernfunktion dort unbrauchbar machte. Das iOS-Verhalten selbst ist nicht nachgeprüft (kein Gerät). **Nur durch einen Menschen lösbar:** vor dem Merge auf der Preview prüfen und das Ergebnis in ADR und Task-Datei festhalten; scheitert es, `Content-Disposition: attachment` setzen (Rückfallweg im ADR).

## Nitpicks (optional)
- [ ] [logik, architektur] `app/api/veranstaltung/[id]/aushang/route.ts:18` – Ablehnungen kommen als JSON, der Link öffnet aber einen neuen Tab. Wurde die Veranstaltung inzwischen abgeschlossen (FS2), sieht der Nutzer rohes `{"error":"…"}`. FS2 ist erfüllt und das Format entspricht dem Abschlussbericht; eine lesbare Textantwort wäre freundlicher.
- [ ] [qualitaet, architektur] `app/veranstaltung/pfade.ts:6` – `THEKE_VERWALTUNG_PATH` nutzt nur `actions.ts`, `lib/navigation.ts:22` führt denselben Pfad als Literal, und der Kopfkommentar der Datei passt nicht zur neuen Konstante. Eine lokale Konstante in `actions.ts` genügt.
- [ ] [logik] `app/_zugang/aushangPdf.test.ts:86` – Die Ein-Seiten-Tests nutzen nur Titel ohne Leerzeichen. Ungünstig umbrechende Wörter ergeben mehr Zeilen; rechnerisch passt auch das auf eine Seite (nicht gemessen). Ein Fall wie `("W".repeat(18) + " ").repeat(11).slice(0, 200)` sichert es ab.
- [ ] [logik] `app/_zugang/aushangPdf.ts:33` – Zeichen außerhalb des westlichen Zeichensatzes (z. B. Emoji) erscheinen im Titel nicht korrekt, ohne Hinweis an den Nutzer. In ADR-067 bewusst in Kauf genommen, kein Handlungszwang.
- [ ] [qualitaet] `app/_zugang/aushangPdf.ts:11` – Der Kommentar „Rund 12 cm; gefordert sind mindestens 8 cm“ vergleicht verschiedene Größen: 340 pt enthalten die Ruhezone, der Code selbst misst rund 10 cm.
- [ ] [qualitaet] `app/_zugang/aushangPdf.test.ts:63` – Der Größentest prüft die Breite einschließlich Ruhezone. Bei genau 227 pt bliebe er grün, obwohl der Code unter 8 cm läge. Der heutige Wert erfüllt AK4.
- [ ] [qualitaet] `app/_zugang/aushangPdf.test.ts:72` – Der Test prüft den Aufruf von `QRCode.toString` per Spy (Implementierungsdetail); `mockRestore()` läuft bei einem Fehlschlag nicht.
- [ ] [qualitaet] `app/_zugang/aushangPdf.ts:27` – Titelgrößen und QR-Maße sind benannt, die übrigen Schriftgrößen und Abstände stehen als Zahlen im Dokument. Für ein einzelnes Layout vertretbar.
- [ ] [qualitaet] `app/_zugang/zugangsUrl.ts:3` – „Einzige Stelle, die aus dem Token die Adresse baut“ gilt nur für die absolute Adresse; den Pfad baut auch `thekePath` in `app/veranstaltung/actions.ts:71`. Kommentar präzisieren.
- [ ] [architektur] `app/_zugang/zugangsUrl.ts:5` – Die Adresse folgt dem aufgerufenen Host. Wer über INT oder eine Preview druckt, hängt dauerhaft einen QR-Code auf diesen Host auf. Ein Satz unter „Konsequenzen“ in ADR-067 genügt.
- [ ] [qualitaet] `app/verwaltung/theke/page.tsx:17`, `app/api/veranstaltung/[id]/aushang/route.ts:28`, `lib/navigation.ts:22` – Die Rollenmenge „darf die Theke sehen“ steht dreimal als Literal. Eine benannte Konstante verhindert, dass Menü, Seite und Route auseinanderlaufen.
- [ ] [architektur] `docs/specs/spec-373-listenseiten-liste-zuerst.md:26` – Die gesetzte Entscheidung „Zugriff nur `verwalter`“ steht unverändert da, der Änderungshinweis folgt erst ab Zeile 95. Dort kurz auf spec-181 verweisen.
- [ ] [qualitaet] `e2e/zugang-drucken.spec.ts:62` – Der Veranstaltungs-Test räumt ohne `try/finally` auf; bricht er vorher ab, bleibt die Testveranstaltung liegen. Er bündelt zudem mehrere Kriterien (AK6, AK8, FS1 bis FS3).

## Positives
- Die Prüfreihenfolge der Route entspricht ADR-067 D1, und die Rolle wird vor dem ersten DB-Zugriff geprüft. Jede Ablehnung ist getestet.
- QR-Code und abgedruckter Link entstehen aus demselben `modell.url` und können nicht auseinanderlaufen (AK5).
- `app/_zugang/` importiert nichts aus Feature-Ordnern: reines Modell, reine Dokument-Definition, dünner Renderer.
- Die `pdfmake`-Einrichtung liegt nur noch in `lib/pdf.ts`; Tests belegen, dass lokale Dateien und externe URLs abgelehnt werden.
- `ZugangTeilen` und `LinkKopieren` sind samt Tests verschoben, nicht kopiert.
- Routen-Doku, Glossar, ADR-Index und Anleitung sind im selben PR nachgezogen.

**Prüfumfang:** Zwei Perspektiven haben Vitest für die betroffenen Bereiche ausgeführt (287 bzw. 72 Tests, grün), logik dazu den Routen-Doku-Check. E2E, Lint und Build liefen in diesem Review nicht.

## Empfehlung
NEEDS_REWORK
