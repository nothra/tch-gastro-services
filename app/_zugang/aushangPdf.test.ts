import { afterEach, describe, expect, it, vi } from "vitest";
import QRCode from "qrcode";
import { aushangDokument, aushangPdf } from "./aushangPdf";
import type { AushangModell } from "./aushangModell";

// 8 cm in PDF-Punkten (72 pt je Zoll, 2,54 cm je Zoll) – Mindestgröße aus spec-181 AK4.
const ACHT_CM_IN_PT = (8 / 2.54) * 72;
const RUHEZONE_MODULE = 4;

// Längster vorkommender Host (INT) und Token in Originallänge (64 Hex-Zeichen, `db/schema.ts`).
const LANGE_URL = `https://tch-gastro-services-git-int-tch-developers.vercel.app/theke/${"b".repeat(64)}`;
const LAENGSTE_BEZEICHNUNG = 200;

const modell: AushangModell = {
  titel: "Sommerfest",
  datum: "14.07.2026",
  url: "https://gastro.example.org/theke/tok-1",
};

const QR_SVG = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'></svg>";

type Knoten = { text?: string; svg?: string; width?: number };

function inhalt(m: AushangModell): Knoten[] {
  return aushangDokument(m, QR_SVG).content as Knoten[];
}

function texte(m: AushangModell): (string | undefined)[] {
  return inhalt(m).flatMap((knoten) => (knoten.text === undefined ? [] : [knoten.text]));
}

// Zählt Seitenobjekte: „/Type /Page", nicht den Seitenbaum „/Type /Pages".
function seitenzahl(pdf: Buffer): number {
  return pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g)?.length ?? 0;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("aushangDokument (spec-181 AK1–AK4)", () => {
  it("should_containExactlyTitelDatumAnleitungAndUrl_when_datumGiven", () => {
    // AK1/AK3: der vollständige Text des Blatts – nichts aus der App-Oberfläche.
    expect(texte(modell)).toEqual([
      "Sommerfest",
      "14.07.2026",
      "QR-Code scannen, Namen wählen, Verzehr erfassen – ohne Anmeldung.",
      "https://gastro.example.org/theke/tok-1",
    ]);
  });

  it("should_omitDatum_when_modellHasNone", () => {
    expect(texte({ titel: "Theke Montagsrunde", url: modell.url })).toEqual([
      "Theke Montagsrunde",
      "QR-Code scannen, Namen wählen, Verzehr erfassen – ohne Anmeldung.",
      modell.url,
    ]);
  });

  it("should_beA4Portrait", () => {
    expect(aushangDokument(modell, QR_SVG)).toMatchObject({
      pageSize: "A4",
      pageOrientation: "portrait",
    });
  });

  it("should_embedGivenQrLargerThanEightCentimetresWithoutQuietZone", () => {
    const qr = inhalt(modell).find((knoten) => knoten.svg);
    const codeModule = QRCode.create(modell.url).modules.size;
    const codeAnteil = codeModule / (codeModule + 2 * RUHEZONE_MODULE);

    expect(qr?.svg).toBe(QR_SVG);
    expect((qr?.width ?? 0) * codeAnteil).toBeGreaterThanOrEqual(ACHT_CM_IN_PT);
  });
});

describe("aushangPdf (spec-181 AK2/AK4/AK5)", () => {
  it("should_encodeExactlyThePrintedUrlBlackOnWhiteWithQuietZone", async () => {
    const toString = vi.spyOn(QRCode, "toString");

    await aushangPdf(modell);

    expect(toString).toHaveBeenCalledExactlyOnceWith(
      modell.url,
      expect.objectContaining({ type: "svg", margin: RUHEZONE_MODULE }),
    );
    const svg = String(await toString.mock.results[0].value);
    expect(new Set(svg.match(/#[0-9a-f]{3,8}/gi))).toEqual(new Set(["#ffffff", "#000000"]));
  });

  it.each([
    ["kurzer Titel", modell],
    ["längster Titel", { ...modell, titel: "W".repeat(LAENGSTE_BEZEICHNUNG), url: LANGE_URL }],
    // Ungünstig umbrechende Wörter brauchen mehr Zeilen als ein durchgehender Text.
    [
      "längster Titel mit ungünstigem Umbruch",
      {
        ...modell,
        titel: `${"W".repeat(18)} `.repeat(11).slice(0, LAENGSTE_BEZEICHNUNG),
        url: LANGE_URL,
      },
    ],
    // Grenze der großen Titelschrift: der breiteste Titel, der noch groß gesetzt wird.
    ["längster großer Titel", { ...modell, titel: "W".repeat(60), url: LANGE_URL }],
  ])("should_fitOnExactlyOnePage_when_%s", async (_fall, m) => {
    expect(seitenzahl(await aushangPdf(m))).toBe(1);
  });
});

describe("seitenzahl (Gegenprobe des Test-Helfers)", () => {
  it("should_countTwoPages_when_contentOverflows", async () => {
    const { pdfBuffer } = await import("@/lib/pdf");
    const pdf = await pdfBuffer({
      defaultStyle: { font: "Helvetica" },
      content: [{ text: "eins" }, { text: "zwei", pageBreak: "before" }],
    });

    expect(seitenzahl(pdf)).toBe(2);
  });
});
