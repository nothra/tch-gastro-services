import QRCode from "qrcode";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { pdfBuffer } from "@/lib/pdf";
import type { AushangModell } from "./aushangModell";

// PDF-Renderer des Aushangs (spec-181, ADR-067 D1/D2): eine A4-Seite mit Titel, QR-Code,
// Kurzanleitung und Link. Nur server-seitig genutzt (Route Handler).

const ANLEITUNG = "QR-Code scannen, Namen wählen, Verzehr erfassen – ohne Anmeldung.";

// Rund 12 cm einschließlich Ruhezone; der Code selbst misst rund 10 cm, gefordert sind mindestens
// 8 cm (spec-181 AK4).
const QR_BREITE_PT = 340;
// Weißer Rand um den QR-Code in Modulen, wie ihn Scanner erwarten (spec-181 AK4).
const QR_RUHEZONE_MODULE = 4;

// Lange Bezeichnungen (bis 200 Zeichen) liefen in der großen Schrift auf eine zweite Seite (AK2).
const TITEL_GROSS_BIS_ZEICHEN = 60;
const TITEL_GROSS_PT = 28;
const TITEL_KLEIN_PT = 16;

function titelGroesse(titel: string): number {
  return titel.length <= TITEL_GROSS_BIS_ZEICHEN ? TITEL_GROSS_PT : TITEL_KLEIN_PT;
}

/** Reine Dokument-Definition, damit der Inhalt ohne PDF-Parsing prüfbar ist. */
export function aushangDokument(modell: AushangModell, qrSvg: string): TDocumentDefinitions {
  const datumZeile = modell.datum === undefined ? [] : [{ text: modell.datum, fontSize: 18 }];

  return {
    pageSize: "A4",
    pageOrientation: "portrait",
    pageMargins: [40, 60, 40, 40],
    defaultStyle: { font: "Helvetica", fontSize: 14, alignment: "center" },
    content: [
      {
        text: modell.titel,
        fontSize: titelGroesse(modell.titel),
        bold: true,
        margin: [0, 0, 0, 8],
      },
      ...datumZeile,
      { svg: qrSvg, width: QR_BREITE_PT, margin: [0, 16, 0, 16] },
      { text: ANLEITUNG, fontSize: 15, margin: [0, 0, 0, 16] },
      { text: modell.url, fontSize: 11 },
    ],
  };
}

export async function aushangPdf(modell: AushangModell): Promise<Buffer> {
  const qrSvg = await QRCode.toString(modell.url, { type: "svg", margin: QR_RUHEZONE_MODULE });
  return pdfBuffer(aushangDokument(modell, qrSvg));
}
