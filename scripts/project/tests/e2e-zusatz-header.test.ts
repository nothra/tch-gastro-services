// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// Zusatz-Header der E2E-Läufe gegen Vercel-Previews (#499).

const PREVIEW_URL = "https://preview.example.vercel.app";
const LOCAL_URL = "http://localhost:3000";
const BYPASS_HEADERS = {
  "x-vercel-protection-bypass": "test-secret",
  "x-vercel-set-bypass-cookie": "true",
};

async function loadHeaders(baseURL: string, bypass: string | undefined) {
  vi.stubEnv("PLAYWRIGHT_BASE_URL", baseURL);
  vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", bypass);
  const { default: config } = await import("../../../playwright.config");
  return config.use?.extraHTTPHeaders;
}

describe("playwright.config.ts: Zusatz-Header (#499)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("E2E_DATEN", undefined);
  });

  it("schaltet die Vercel-Toolbar bei nicht lokalem Ziel ohne Bypass-Secret ab", async () => {
    expect(await loadHeaders(PREVIEW_URL, undefined)).toEqual({ "x-vercel-skip-toolbar": "1" });
  });

  it("sendet mit Bypass-Secret die Bypass-Header zusätzlich zum Toolbar-Header", async () => {
    expect(await loadHeaders(PREVIEW_URL, "test-secret")).toEqual({
      ...BYPASS_HEADERS,
      "x-vercel-skip-toolbar": "1",
    });
  });

  it("sendet bei lokalem Ziel ohne Bypass-Secret keine Zusatz-Header", async () => {
    expect(await loadHeaders(LOCAL_URL, undefined)).toBeUndefined();
  });

  it("sendet bei lokalem Ziel mit Bypass-Secret nur die Bypass-Header", async () => {
    expect(await loadHeaders(LOCAL_URL, "test-secret")).toEqual(BYPASS_HEADERS);
  });
});
