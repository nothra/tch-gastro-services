"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Teilnehmerliste der Kassier-Seite in zwei Blöcken (spec-273): oben jede Zeile, die offen ist oder
// in dieser Sitzung schon einmal offen angezeigt wurde, unten alle übrigen. So springt eine gerade
// kassierte Zeile nicht nach unten (#253), eine anderswo wieder offene oder neue Zeile rückt aber
// nach oben. Innerhalb der Blöcke gilt die gelieferte (alphabetische) Reihenfolge von `zeilen`.
// Gemerkt wird nur die Blockzugehörigkeit – der `inhalt` (Badge, Beträge, Formularwerte) kommt
// unverändert vom Server. Beim nächsten Seitenaufruf mountet die Komponente neu, und bezahlte Zeilen
// stehen wieder unten (spec-223).
//
// Weil sie die `<li>`-Elemente besitzt, übernimmt sie zusätzlich die Darstellung der Zielzeile eines
// personenbezogenen Aufrufs (#308): `hervorgehobeneZeileId` markiert genau eine Zeile und holt sie
// in den Sichtbereich. Das ist reine Anzeige – Reihenfolge, Inhalt und Status bleiben unberührt.

export type KassierZeile = {
  id: string;
  bezahlt: boolean;
  inhalt: ReactNode;
};

// Optik der Zielzeile eines personenbezogenen Aufrufs (#308 AK2) – dieselbe „gemeint/aktiv"-Sprache
// wie der Hover der ListenZeile (ADR-059 D4), damit „gemeinte Person" überall gleich aussieht.
const HERVORHEBUNG_CLASS = "border-accent bg-accent-subtle";
const NORMAL_CLASS = "border-line-subtle";

export function KassierZeilenListe({
  zeilen,
  hervorgehobeneZeileId = null,
}: {
  zeilen: KassierZeile[];
  hervorgehobeneZeileId?: string | null;
}) {
  const obereIds = useOffenAngezeigteIds(zeilen);
  const zeilenRefs = useRef(new Map<string, HTMLLIElement>());

  // Zielzeile eines personenbezogenen Aufrufs in den Sichtbereich holen (#308 AK2). Erst im
  // nächsten Frame, damit gegen das fertige Layout gescrollt wird (analog #188); `block: "start"`
  // genügt ohne scroll-margin, weil diese Seite – anders als die Chip-Leiste der Verzehrerfassung –
  // keinen sticky Kopf hat, der die Zeile verdecken könnte.
  useEffect(() => {
    if (hervorgehobeneZeileId === null) return;
    const frame = requestAnimationFrame(() => {
      zeilenRefs.current.get(hervorgehobeneZeileId)?.scrollIntoView?.({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [hervorgehobeneZeileId]);

  return (
    <ul className="flex flex-col gap-3">
      {ordneInBloecke(zeilen, obereIds).map((zeile) => {
        const hervorgehoben = zeile.id === hervorgehobeneZeileId;
        return (
          <li
            key={zeile.id}
            ref={(el) => {
              if (el) zeilenRefs.current.set(zeile.id, el);
              else zeilenRefs.current.delete(zeile.id);
            }}
            aria-current={hervorgehoben ? "true" : undefined}
            className={`flex flex-col gap-2 rounded border p-4 ${
              hervorgehoben ? HERVORHEBUNG_CLASS : NORMAL_CLASS
            }`}
          >
            {zeile.inhalt}
          </li>
        );
      })}
    </ul>
  );
}

// Ids aller Zeilen, die seit dem Mount mindestens einmal offen angezeigt wurden. Ergänzt wird
// während des Renderns (React: „Storing information from previous renders") statt in einem Effekt –
// sonst erschiene eine wieder offene Zeile einen Frame lang noch im unteren Block.
function useOffenAngezeigteIds(zeilen: KassierZeile[]): ReadonlySet<string> {
  const [offenAngezeigteIds, setOffenAngezeigteIds] = useState<ReadonlySet<string>>(new Set());
  const neueIds = zeilen
    .filter((zeile) => !zeile.bezahlt && !offenAngezeigteIds.has(zeile.id))
    .map((zeile) => zeile.id);
  if (neueIds.length === 0) return offenAngezeigteIds;

  const ergaenzteIds = new Set([...offenAngezeigteIds, ...neueIds]);
  setOffenAngezeigteIds(ergaenzteIds);
  return ergaenzteIds;
}

function ordneInBloecke(zeilen: KassierZeile[], obereIds: ReadonlySet<string>): KassierZeile[] {
  return [
    ...zeilen.filter((zeile) => obereIds.has(zeile.id)),
    ...zeilen.filter((zeile) => !obereIds.has(zeile.id)),
  ];
}
