import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/base-url", () => ({
  absoluteUrl: vi.fn(async (path: string) => `https://gastro.example.org${path}`),
}));

import { zugangsUrl } from "./zugangsUrl";

describe("zugangsUrl (ADR-067 D2)", () => {
  it("should_buildAbsoluteThekeUrl_when_tokenGiven", async () => {
    await expect(zugangsUrl("tok-1")).resolves.toBe("https://gastro.example.org/theke/tok-1");
  });
});
