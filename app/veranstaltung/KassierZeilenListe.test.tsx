import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { stubRequestAnimationFrame } from "@/app/_verzehr/raf-stub";
import { KassierZeilenListe, type KassierZeile } from "./KassierZeilenListe";

type Status = "offen" | "bezahlt";

// Baut die Props so, wie sie die Kassier-Seite liefert: alphabetisch, pro Zeile ihre id, der
// Bezahlt-Status und der (server-seitig gerenderte) Inhalt. Der Inhalt trägt Name + Status, damit
// sich Reihenfolge (Position) und Inhalt (Badge) getrennt prüfen lassen.
function zeile(id: string, name: string, status: Status = "offen"): KassierZeile {
  return {
    id,
    bezahlt: status === "bezahlt",
    inhalt: (
      <>
        <span>{name}</span>
        <span data-testid={`status-${id}`}>{status}</span>
      </>
    ),
  };
}

function namenInReihenfolge(): string[] {
  return screen.getAllByRole("listitem").map((li) => li.querySelector("span")?.textContent ?? "");
}

// Die hervorgehobene Zeile ist über aria-current auffindbar (Hervorhebung = Semantik + Optik).
function hervorgehobeneNamen(): string[] {
  return screen
    .getAllByRole("listitem")
    .filter((li) => li.getAttribute("aria-current") === "true")
    .map((li) => li.querySelector("span")?.textContent ?? "");
}

function listenEintrag(name: string): HTMLElement {
  return screen.getByText(name).closest("li")!;
}

let raf: ReturnType<typeof stubRequestAnimationFrame>;

beforeEach(() => {
  // jsdom implementiert scrollIntoView nicht; die Komponente ruft es guarded im rAF-Callback auf.
  Element.prototype.scrollIntoView = vi.fn();
  raf = stubRequestAnimationFrame();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("KassierZeilenListe", () => {
  it("should_listOffeneAboveBezahlte_when_firstRendered", () => {
    render(
      <KassierZeilenListe
        zeilen={[
          zeile("z-1", "Anna", "bezahlt"),
          zeile("z-2", "Bernd"),
          zeile("z-3", "Carla", "bezahlt"),
          zeile("z-4", "Dora"),
        ]}
      />,
    );

    expect(namenInReihenfolge()).toEqual(["Bernd", "Dora", "Anna", "Carla"]);
  });

  it("should_keepPositionAndShowBezahlt_when_offeneZeileIsKassiert", () => {
    // spec-273 AK1/AK7: ob hier oder auf einem anderen Gerät kassiert wurde, sieht die Liste nicht.
    const { rerender } = render(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd"), zeile("z-3", "Carla")]}
      />,
    );
    expect(screen.getByTestId("status-z-2")).toHaveTextContent("offen");

    rerender(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd", "bezahlt"), zeile("z-3", "Carla")]}
      />,
    );

    expect(namenInReihenfolge()).toEqual(["Anna", "Bernd", "Carla"]);
    expect(screen.getByTestId("status-z-2")).toHaveTextContent("bezahlt");
  });

  it("should_keepEveryPosition_when_severalZeilenKassiertInSequence", () => {
    const zeilenMit = (anna: Status, bernd: Status) => [
      zeile("z-1", "Anna", anna),
      zeile("z-2", "Bernd", bernd),
      zeile("z-3", "Carla"),
    ];
    const { rerender } = render(<KassierZeilenListe zeilen={zeilenMit("offen", "offen")} />);

    rerender(<KassierZeilenListe zeilen={zeilenMit("bezahlt", "offen")} />);
    rerender(<KassierZeilenListe zeilen={zeilenMit("bezahlt", "bezahlt")} />);

    // Kein kumulatives Nachrutschen: jede Zeile steht weiter auf ihrer Ausgangsposition.
    expect(namenInReihenfolge()).toEqual(["Anna", "Bernd", "Carla"]);
  });

  it("should_keepBlockAndStatus_when_kassierenFails", () => {
    // spec-273 F1. Bernd wird zuerst erfolgreich kassiert – erst dadurch weicht die angezeigte
    // Reihenfolge von „offen oben, bezahlt unten" ab, und die Assertion unterscheidet.
    const { rerender } = render(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd"), zeile("z-3", "Carla")]}
      />,
    );
    const nachBernd = [
      zeile("z-1", "Anna"),
      zeile("z-2", "Bernd", "bezahlt"),
      zeile("z-3", "Carla"),
    ];
    rerender(<KassierZeilenListe zeilen={nachBernd} />);

    // Das Kassieren von Carla schlägt fehl: der Server liefert unveränderte Daten.
    rerender(<KassierZeilenListe zeilen={[...nachBernd]} />);

    expect(namenInReihenfolge()).toEqual(["Anna", "Bernd", "Carla"]);
    expect(screen.getByTestId("status-z-3")).toHaveTextContent("offen");
  });

  it("should_moveKassierteZeileDown_when_mountedFreshAfterReload", () => {
    // spec-273 AK2
    const nachKassieren = [zeile("z-1", "Anna", "bezahlt"), zeile("z-2", "Bernd")];
    const { rerender, unmount } = render(
      <KassierZeilenListe zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd")]} />,
    );
    rerender(<KassierZeilenListe zeilen={nachKassieren} />);
    expect(namenInReihenfolge()).toEqual(["Anna", "Bernd"]);
    unmount();

    render(<KassierZeilenListe zeilen={nachKassieren} />);

    expect(namenInReihenfolge()).toEqual(["Bernd", "Anna"]);
  });

  it("should_moveZeileUpAndKeepItThere_when_bezahlteZeileBecomesOffen", () => {
    // spec-273 AK3, danach AK6: die nach oben gerückte Zeile bleibt beim Kassieren dort stehen.
    const zeilenMitBernd = (status: Status) => [
      zeile("z-1", "Anna"),
      zeile("z-2", "Bernd", status),
      zeile("z-3", "Carla"),
      zeile("z-4", "Dora", "bezahlt"),
    ];
    const { rerender } = render(<KassierZeilenListe zeilen={zeilenMitBernd("bezahlt")} />);
    expect(namenInReihenfolge()).toEqual(["Anna", "Carla", "Bernd", "Dora"]);

    rerender(<KassierZeilenListe zeilen={zeilenMitBernd("offen")} />);
    expect(namenInReihenfolge()).toEqual(["Anna", "Bernd", "Carla", "Dora"]);
    expect(screen.getByTestId("status-z-2")).toHaveTextContent("offen");

    rerender(<KassierZeilenListe zeilen={zeilenMitBernd("bezahlt")} />);
    expect(namenInReihenfolge()).toEqual(["Anna", "Bernd", "Carla", "Dora"]);
    expect(screen.getByTestId("status-z-2")).toHaveTextContent("bezahlt");
  });

  it("should_insertNewZeileIntoItsBlock_when_teilnehmerAddedElsewhere", () => {
    // spec-273 AK4 (Berta, offener Verzehr) und AK5 (Conrad, ohne Verzehr = bezahlt).
    const { rerender } = render(
      <KassierZeilenListe
        zeilen={[
          zeile("z-1", "Anna"),
          zeile("z-2", "Bruno", "bezahlt"),
          zeile("z-3", "Carla"),
          zeile("z-4", "Dora", "bezahlt"),
        ]}
      />,
    );

    rerender(
      <KassierZeilenListe
        zeilen={[
          zeile("z-1", "Anna"),
          zeile("z-8", "Berta"),
          zeile("z-2", "Bruno", "bezahlt"),
          zeile("z-3", "Carla"),
          zeile("z-9", "Conrad", "bezahlt"),
          zeile("z-4", "Dora", "bezahlt"),
        ]}
      />,
    );

    expect(namenInReihenfolge()).toEqual(["Anna", "Berta", "Carla", "Bruno", "Conrad", "Dora"]);
  });

  it("should_keepNewZeileOben_when_addedElsewhereAndKassiertAfterwards", () => {
    // spec-273 Regel: „in dieser Sitzung offen angezeigt" gilt auch für Zeilen, die erst nach dem
    // Öffnen hinzugekommen sind.
    const anna = zeile("z-1", "Anna", "bezahlt");
    const zeilenMitBerta = (status: Status) => [anna, zeile("z-2", "Berta", status)];
    const { rerender } = render(<KassierZeilenListe zeilen={[anna]} />);

    rerender(<KassierZeilenListe zeilen={zeilenMitBerta("offen")} />);
    rerender(<KassierZeilenListe zeilen={zeilenMitBerta("bezahlt")} />);

    expect(namenInReihenfolge()).toEqual(["Berta", "Anna"]);
  });

  it("should_moveNewZeileUp_when_firstVerzehrIsBookedLater", () => {
    // spec-273 Scope: ein neuer Gast ohne Verzehr steht unten und rückt erst mit dem ersten Verzehr
    // nach oben.
    const anna = zeile("z-1", "Anna", "bezahlt");
    const zeilenMitBerta = (status: Status) => [anna, zeile("z-2", "Berta", status)];
    const { rerender } = render(<KassierZeilenListe zeilen={[anna]} />);

    rerender(<KassierZeilenListe zeilen={zeilenMitBerta("bezahlt")} />);
    expect(namenInReihenfolge()).toEqual(["Anna", "Berta"]);

    rerender(<KassierZeilenListe zeilen={zeilenMitBerta("offen")} />);
    expect(namenInReihenfolge()).toEqual(["Berta", "Anna"]);
  });

  it("should_listOffeneAboveBezahlte_when_renderedOnServer", () => {
    // spec-223: schon das ausgelieferte HTML ist sortiert, nicht erst die Seite nach der Hydration.
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <KassierZeilenListe zeilen={[zeile("z-1", "Anna", "bezahlt"), zeile("z-2", "Bernd")]} />,
    );

    const namen = [...container.querySelectorAll("li > span:first-child")].map(
      (span) => span.textContent,
    );
    expect(namen).toEqual(["Bernd", "Anna"]);
  });

  it("should_keepOrderOfRemaining_when_zeileRemovedElsewhere", () => {
    // spec-273 F2. Bernd ist kassiert und steht oben – ohne die Sitzungsregel rutschte er nach unten.
    const { rerender } = render(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd"), zeile("z-3", "Carla")]}
      />,
    );

    rerender(
      <KassierZeilenListe zeilen={[zeile("z-2", "Bernd", "bezahlt"), zeile("z-3", "Carla")]} />,
    );

    expect(namenInReihenfolge()).toEqual(["Bernd", "Carla"]);
  });

  it("should_highlightOnlyTargetZeile_when_hervorgehobeneZeileIdGiven", () => {
    // #308 AK2: die Zielzeile ist von den übrigen unterscheidbar – semantisch (aria-current) und
    // optisch (Rahmen + Fläche in Akzent-Tokens, die hell und dunkel umschalten – spec-403 AK5.4).
    render(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd"), zeile("z-3", "Carla")]}
        hervorgehobeneZeileId="z-2"
      />,
    );

    expect(hervorgehobeneNamen()).toEqual(["Bernd"]);
    expect(listenEintrag("Bernd")).toHaveClass("border-accent", "bg-accent-subtle");
    expect(listenEintrag("Anna")).toHaveClass("border-line-subtle");
    expect(listenEintrag("Anna")).not.toHaveClass("border-accent");
    expect(listenEintrag("Anna")).not.toHaveClass("bg-accent-subtle");
  });

  it("should_highlightNoZeile_when_hervorgehobeneZeileIdOmitted", () => {
    render(<KassierZeilenListe zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd")]} />);

    expect(hervorgehobeneNamen()).toEqual([]);
    expect(listenEintrag("Anna")).toHaveClass("border-line-subtle");
  });

  it("should_highlightNoZeile_when_hervorgehobeneZeileIdIsUnknown", () => {
    // F1: unbekannter Personenbezug → Standardzustand, kein Fehler.
    render(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd")]}
        hervorgehobeneZeileId="z-fremd"
      />,
    );
    raf.flush();

    expect(hervorgehobeneNamen()).toEqual([]);
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it("should_scrollTargetIntoViewAfterLayout_when_hervorgehobeneZeileIdGiven", () => {
    render(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd")]}
        hervorgehobeneZeileId="z-2"
      />,
    );
    const scrollSpy = vi.spyOn(listenEintrag("Bernd"), "scrollIntoView");

    // Erst nach dem Layout-Aufbau scrollen (analog #188), nicht synchron im Render-Tick.
    expect(scrollSpy).not.toHaveBeenCalled();

    raf.flush();
    expect(scrollSpy).toHaveBeenCalledWith({ block: "start" });
  });

  it("should_keepPosition_when_zeileIsHervorgehoben", () => {
    // #308 AK4: die Hervorhebung findet die Zeile, sie verschiebt sie nicht – eine kassierte Zeile
    // bleibt auch hervorgehoben oben stehen.
    const { rerender } = render(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd"), zeile("z-3", "Carla")]}
        hervorgehobeneZeileId="z-2"
      />,
    );

    rerender(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd", "bezahlt"), zeile("z-3", "Carla")]}
        hervorgehobeneZeileId="z-2"
      />,
    );

    expect(namenInReihenfolge()).toEqual(["Anna", "Bernd", "Carla"]);
    expect(hervorgehobeneNamen()).toEqual(["Bernd"]);
  });

  it("should_keepHighlight_when_mountedFreshAfterReload", () => {
    // #308 AK11: die Hervorhebung kommt aus dem Aufruf (Prop), nicht aus flüchtigem Zustand.
    const { unmount } = render(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd")]}
        hervorgehobeneZeileId="z-2"
      />,
    );
    unmount();

    render(
      <KassierZeilenListe
        zeilen={[zeile("z-1", "Anna"), zeile("z-2", "Bernd", "bezahlt")]}
        hervorgehobeneZeileId="z-2"
      />,
    );

    expect(hervorgehobeneNamen()).toEqual(["Bernd"]);
  });
});
