// Fokusziele der Teilnehmerliste (spec-419). Eigenes Modul statt Export aus `ZeilenMenue.tsx`: die
// Detailseite ist ein Server Component und kann aus einem Client-Modul keinen Wert lesen.
/** ID der Überschrift „Teilnehmer (n)“ – Fokusziel, wenn keine Nachbarzeile bleibt. */
export const TEILNEHMER_UEBERSCHRIFT_ID = "teilnehmer-ueberschrift";

export function zeilenMenueId(zeileId: string): string {
  return `zeilen-menue-${zeileId}`;
}
