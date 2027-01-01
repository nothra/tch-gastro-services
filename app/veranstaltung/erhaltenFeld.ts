import { EURO_INPUT_RE, centsToEuroInput, parseEuroToCents } from "@/lib/money";

// Zustand des Feldes „Erhalten" auf der Kassieren-Seite (spec-502, ADR-069 D4): Es folgt neuen
// Serverdaten, solange keine Eingabe läuft, und merkt sich den Betrag, von dem die Eingabe ausgeht.
// Ohne DOM und DB, damit die Übergänge für sich testbar sind.

export type ErhaltenFeld = {
  eingabe: string;
  /** Der Betrag, von dem die Eingabe ausgeht; die Action speichert nur, wenn er noch gilt. */
  bekanntCents: number | null;
  /** Der zuletzt gerenderte Serverwert – nur um eine Änderung zu erkennen. */
  serverCents: number | null;
};

export type ErhaltenFeldEreignis =
  | { typ: "getippt"; eingabe: string }
  | { typ: "serverwert"; cents: number | null }
  | { typ: "konflikt"; aktuellCents: number | null }
  | { typ: "gespeichert"; cents: number | null };

export function neuesErhaltenFeld(serverCents: number | null): ErhaltenFeld {
  return { ...uebernommen(serverCents), serverCents };
}

export function erhaltenFeldReducer(
  feld: ErhaltenFeld,
  ereignis: ErhaltenFeldEreignis,
): ErhaltenFeld {
  switch (ereignis.typ) {
    case "getippt":
      return { ...feld, eingabe: ereignis.eingabe };
    case "serverwert": {
      // Bei laufender Eingabe bleibt auch `bekanntCents` alt: erst dadurch meldet das Kassieren die
      // fremde Änderung als Konflikt.
      const betrag = hatLaufendeEingabe(feld) ? {} : uebernommen(ereignis.cents);
      return { ...feld, ...betrag, serverCents: ereignis.cents };
    }
    case "konflikt":
      return hatLaufendeEingabe(feld)
        ? { ...feld, bekanntCents: ereignis.aktuellCents }
        : { ...feld, ...uebernommen(ereignis.aktuellCents) };
    case "gespeichert":
      return { ...feld, bekanntCents: ereignis.cents };
  }
}

// Derselbe Parser wie an der Zod-Grenze (`lib/money`): leer = `null` (nicht kassiert), unlesbar =
// `undefined`.
export function gelesenerBetragCents(eingabe: string): number | null | undefined {
  const betrag = eingabe.trim();
  if (betrag === "") return null;
  return EURO_INPUT_RE.test(betrag) ? parseEuroToCents(betrag) : undefined;
}

// Verglichen wird der Betrag, nicht der Text: „5" und „5,00" sind gleich. Unlesbares weicht immer ab.
function hatLaufendeEingabe({ eingabe, bekanntCents }: ErhaltenFeld): boolean {
  return gelesenerBetragCents(eingabe) !== bekanntCents;
}

function uebernommen(cents: number | null): Pick<ErhaltenFeld, "eingabe" | "bekanntCents"> {
  return { eingabe: cents === null ? "" : centsToEuroInput(cents), bekanntCents: cents };
}
