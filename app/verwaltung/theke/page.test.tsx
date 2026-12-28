import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { Kasse, Veranstaltung } from "@/db/schema";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/db/veranstaltung", () => ({ getThekeForKasse: vi.fn(), ensureThekeForKasse: vi.fn() }));
vi.mock("@/app/veranstaltung/actions", () => ({ ensureThekeAction: vi.fn() }));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

// Async Server Component mit eigenem Test – hier zählt, für welche Theke sie erscheint.
vi.mock("@/app/_zugang/ZugangTeilen", () => ({
  ZugangTeilen: ({ id, token }: { id: string; token: string }) => (
    <div data-testid="zugang-teilen" data-id={id}>
      {token}
    </div>
  ),
}));

import { auth } from "@/auth";
import { ensureThekeForKasse, getThekeForKasse } from "@/db/veranstaltung";
import { ensureThekeAction } from "@/app/veranstaltung/actions";
import ThekePage from "./page";

const authMock = vi.mocked(auth);
const getThekeMock = vi.mocked(getThekeForKasse);

function mitRollen(...roles: string[]) {
  authMock.mockResolvedValue({ user: { roles }, expires: "" } as never);
}

function theke(kasse: Kasse) {
  return { id: `id-${kasse}`, token: `tok-${kasse}`, kasse } as Veranstaltung;
}

function mitTheken(...kassen: Kasse[]) {
  getThekeMock.mockImplementation(async (kasse) =>
    kassen.includes(kasse) ? theke(kasse) : undefined,
  );
}

const bereich = (kasse: string) => within(screen.getByRole("region", { name: kasse }));

beforeEach(() => {
  vi.resetAllMocks();
  mitTheken("montagsrunde", "vereinskasse");
});

describe("ThekePage – Zugriff (spec-181 AK13/FS1)", () => {
  it("should_showThekeSetupWithBackLinkToStart_when_verwalter", async () => {
    mitRollen("verwalter");

    render(await ThekePage());

    const kopf = screen.getByRole("heading", { level: 1, name: "Theke" }).closest("header")!;
    expect(within(kopf as HTMLElement).getByRole("link", { name: /Startseite/ })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByRole("button", { name: "Einrichten" })).toBeInTheDocument();
  });

  it("should_hideThekeSetup_when_onlyVeranstalter", async () => {
    mitRollen("veranstalter");

    render(await ThekePage());

    expect(screen.getAllByTestId("zugang-teilen")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Einrichten" })).not.toBeInTheDocument();
  });

  it.each([
    ["noSession", null],
    ["rolesEmpty", { user: { roles: [] }, expires: "" }],
  ])("should_denyAccessWithoutLoadingTheke_when_%s", async (_fall, session) => {
    authMock.mockResolvedValue(session as never);

    render(await ThekePage());

    expect(
      screen.getByText("Kein Zugriff – nur Verwalter und Veranstalter dürfen die Theke anzeigen."),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("zugang-teilen")).not.toBeInTheDocument();
    expect(getThekeMock).not.toHaveBeenCalled();
  });
});

describe("ThekePage – Theke je Kasse (spec-181 AK9/AK11)", () => {
  it.each([["verwalter"], ["veranstalter"]])(
    "should_showZugangOfEachKasse_when_%s",
    async (rolle) => {
      mitRollen(rolle);

      render(await ThekePage());

      const montagsrunde = bereich("Montagsrunde").getByTestId("zugang-teilen");
      expect(montagsrunde).toHaveTextContent("tok-montagsrunde");
      expect(montagsrunde).toHaveAttribute("data-id", "id-montagsrunde");
      const vereinskasse = bereich("Vereinskasse").getByTestId("zugang-teilen");
      expect(vereinskasse).toHaveTextContent("tok-vereinskasse");
      expect(vereinskasse).toHaveAttribute("data-id", "id-vereinskasse");
    },
  );

  it("should_showHintAndCreateNothing_when_kasseHasNoTheke", async () => {
    mitRollen("verwalter");
    mitTheken("montagsrunde");

    render(await ThekePage());

    expect(bereich("Vereinskasse").getByText("Noch keine Theke angelegt.")).toBeInTheDocument();
    expect(bereich("Vereinskasse").queryByTestId("zugang-teilen")).not.toBeInTheDocument();
    expect(bereich("Montagsrunde").queryByText("Noch keine Theke angelegt.")).toBeNull();
    expect(ensureThekeForKasse).not.toHaveBeenCalled();
    expect(ensureThekeAction).not.toHaveBeenCalled();
  });
});
