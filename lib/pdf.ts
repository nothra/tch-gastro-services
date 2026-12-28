import pdfMake from "pdfmake";
import type { TDocumentDefinitions } from "pdfmake/interfaces";

// Einzige Einrichtung von pdfmake (ADR-036, ADR-067 D2), geteilt von Abschlussbericht und Aushang.
// pdfmake ist ein Modul-Singleton: eine zweite Einrichtung könnte die Zugriffs-Policies unbemerkt
// überschreiben. Nur server-seitig genutzt (Route Handler) → kein Client-Bundle-Impact.
//
// pdfmake läuft hier in Node: die 14 PDF-Standardschriften (Helvetica) sind in pdfkit eingebaut,
// darum wird KEIN Virtual File System / kein Font-Download gebraucht. Die Access-Policies werden
// fail-closed gesetzt (keine externen URL-/Datei-Zugriffe beim Rendern).
//
// Die eingebauten Standardschriften reicht pdfmake als „lokale Datei" (den Font-Namen) durch die
// Local-Access-Policy; ein pauschales Deny würde sie mitblockieren. Darum werden genau die hier
// registrierten Helvetica-Varianten erlaubt und jeder echte Dateipfad weiterhin abgelehnt.
const STANDARD_FONTS: Record<string, string> = {
  normal: "Helvetica",
  bold: "Helvetica-Bold",
  italics: "Helvetica-Oblique",
  bolditalics: "Helvetica-BoldOblique",
};
const ERLAUBTE_FONT_DATEIEN = new Set(Object.values(STANDARD_FONTS));

pdfMake.setFonts({ Helvetica: STANDARD_FONTS });
pdfMake.setUrlAccessPolicy(() => false);
pdfMake.setLocalAccessPolicy((path) => ERLAUBTE_FONT_DATEIEN.has(path));

export function pdfBuffer(dokument: TDocumentDefinitions): Promise<Buffer> {
  return pdfMake.createPdf(dokument).getBuffer();
}
