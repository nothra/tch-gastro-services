import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Veranstaltung } from "@/db/schema";

// Der Renderer ist gemockt: geprüft werden Zugriff, Status, Header und das übergebene Modell. Die
// PDF-Erzeugung deckt `aushangPdf.test.ts` ab.
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/db/veranstaltung", () => ({ getVeranstaltung: vi.fn() }));
vi.mock("@/lib/base-url", () => ({ absoluteUrl: vi.fn() }));
vi.mock("@/app/_zugang/aushangPdf", () => ({ aushangPdf: vi.fn() }));

import { auth } from "@/auth";
import { getVeranstaltung } from "@/db/veranstaltung";
import { absoluteUrl } from "@/lib/base-url";
import { aushangPdf } from "@/app/_zugang/aushangPdf";
import { GET } from "./route";

const authMock = vi.mocked(auth);
const getVeranstaltungMock = vi.mocked(getVeranstaltung);
const aushangPdfMock = vi.mocked(aushangPdf);

const offen: Veranstaltung = {
  id: "v-1",
  typ: "veranstaltung",
  bezeichnung: "Sommerfest",
  datum: new Date("2026-07-14"),
  kasse: "vereinskasse",
  catalogId: "standard",
  status: "offen",
  token: "tok-1",
  createdAt: new Date(),
  updatedAt: new Date(),
};
const theke: Veranstaltung = {
  ...offen,
  id: "t-1",
  typ: "theke",
  bezeichnung: "Stehende Theke",
  datum: null,
  kasse: "montagsrunde",
  token: "tok-theke",
};

function mitRollen(...roles: string[]) {
  authMock.mockResolvedValue({ user: { roles }, expires: "" } as never);
}

function callGET(id = "v-1") {
  return GET(new Request(`http://localhost/api/veranstaltung/${id}/aushang`), {
    params: Promise.resolve({ id }),
  });
}

async function erwarteAblehnung(res: Response, status: number) {
  expect(res.status).toBe(status);
  // FS1: weder Token noch Blatt verlassen den Server.
  expect(await res.text()).not.toContain("tok-");
  expect(aushangPdfMock).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(absoluteUrl).mockImplementation(async (path) => `https://gastro.example.org${path}`);
  aushangPdfMock.mockResolvedValue(Buffer.from("pdf-bytes"));
  getVeranstaltungMock.mockResolvedValue(offen);
});

describe("GET /api/veranstaltung/[id]/aushang – Ablehnungen (ADR-067 D1)", () => {
  it("should_return403WithoutDbAccess_when_noSession", async () => {
    authMock.mockResolvedValue(null as never);

    await erwarteAblehnung(await callGET(), 403);
    expect(getVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_return403WithoutDbAccess_when_userHasNeitherRole", async () => {
    mitRollen();

    await erwarteAblehnung(await callGET(), 403);
    expect(getVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_return404_when_idUnknown", async () => {
    mitRollen("veranstalter");
    getVeranstaltungMock.mockResolvedValue(undefined);

    await erwarteAblehnung(await callGET(), 404);
  });

  it("should_return403_when_onlyVerwalterRequestsDatedVeranstaltung", async () => {
    mitRollen("verwalter");

    await erwarteAblehnung(await callGET(), 403);
  });

  it("should_return403NotRevealingStatus_when_onlyVerwalterRequestsClosedVeranstaltung", async () => {
    // Rolle vor Status: sonst verriete die Antwort den Zustand einer fremden Veranstaltung.
    mitRollen("verwalter");
    getVeranstaltungMock.mockResolvedValue({ ...offen, status: "abgeschlossen" });

    await erwarteAblehnung(await callGET(), 403);
  });

  it("should_return409_when_veranstaltungAbgeschlossen", async () => {
    mitRollen("veranstalter");
    getVeranstaltungMock.mockResolvedValue({ ...offen, status: "abgeschlossen" });

    await erwarteAblehnung(await callGET(), 409);
  });
});

describe("GET /api/veranstaltung/[id]/aushang – Blatt", () => {
  it("should_returnInlineUncachedPdf_when_veranstaltungOffen", async () => {
    mitRollen("veranstalter");

    const res = await callGET();

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe("inline");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.text()).toBe("pdf-bytes");
  });

  it("should_renderBezeichnungDatumAndOwnUrl_when_veranstaltungOffen", async () => {
    mitRollen("veranstalter");

    await callGET();

    expect(getVeranstaltungMock).toHaveBeenCalledWith("v-1");
    expect(aushangPdfMock).toHaveBeenCalledWith({
      titel: "Sommerfest",
      datum: "14.07.2026",
      url: "https://gastro.example.org/theke/tok-1",
    });
  });

  it.each([["verwalter"], ["veranstalter"]])(
    "should_renderKasseWithoutDatum_when_%sRequestsTheke",
    async (rolle) => {
      mitRollen(rolle);
      getVeranstaltungMock.mockResolvedValue(theke);

      const res = await callGET("t-1");

      expect(res.status).toBe(200);
      expect(aushangPdfMock).toHaveBeenCalledWith({
        titel: "Theke Montagsrunde",
        url: "https://gastro.example.org/theke/tok-theke",
      });
    },
  );
});
