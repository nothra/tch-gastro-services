import { describe, expect, it, onTestFinished, vi } from "vitest";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { pdfBuffer } from "./pdf";

// 1×1-PNG als eingebettete Daten – unabhängig von den Zugriffs-Policies, daher die Gegenprobe.
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function dokument(content: Content): TDocumentDefinitions {
  return { defaultStyle: { font: "Helvetica" }, content: [content] };
}

describe("pdfBuffer (ADR-036, ADR-067 D2)", () => {
  it("should_renderPdf_when_standardFontIsUsed", async () => {
    const buffer = await pdfBuffer(dokument({ text: "Hallo", bold: true }));

    expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });

  it("should_renderPdf_when_imageIsEmbedded", async () => {
    const buffer = await pdfBuffer(dokument({ image: PIXEL }));

    expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });

  it("should_reject_when_documentReadsLocalFile", async () => {
    // Fail-closed: nur die registrierten Standardschriften, kein echter Dateipfad.
    await expect(pdfBuffer(dokument({ image: "public/icon.png" }))).rejects.toThrow(/access/i);
  });

  it("should_rejectWithoutRequest_when_documentLoadsExternalUrl", async () => {
    // pdfmake lädt URLs nur über `images`; ein `image: "https://…"` im Inhalt gälte als Dateipfad
    // und würde schon an der Datei-Policy scheitern, nicht an der URL-Policy.
    const fetchMock = vi.fn().mockRejectedValue(new Error("kein Netz im Test"));
    vi.stubGlobal("fetch", fetchMock);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const mitExternemBild: TDocumentDefinitions = {
      ...dokument({ image: "extern" }),
      images: { extern: "https://extern.example.org/bild.png" },
    };

    await expect(pdfBuffer(mitExternemBild)).rejects.toThrow(/Access to URL denied/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
