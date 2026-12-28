import type { VeranstaltungTyp } from "@/db/schema";

// Inhalt des Aushangs mit Zugangslink und QR-Code (spec-181, ADR-067 D2) – rein, ohne I/O.
export interface AushangModell {
  titel: string;
  datum?: string;
  url: string;
}

// `datum` und `kasse` kommen als fertige Anzeigetexte herein: die Labels gehören dem
// Veranstaltungs-Bereich, und dieses Modul importiert keine Features (ADR-025 D5).
export interface AushangVeranstaltung {
  typ: VeranstaltungTyp;
  bezeichnung: string;
  datum: string;
  kasse: string;
}

export function aushangModell(veranstaltung: AushangVeranstaltung, url: string): AushangModell {
  if (veranstaltung.typ === "theke") {
    return { titel: `Theke ${veranstaltung.kasse}`, url };
  }
  return { titel: veranstaltung.bezeichnung, datum: veranstaltung.datum, url };
}
