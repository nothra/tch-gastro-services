import { findActiveByName } from "@/db/teilnehmer";

// Die eine Regel der überstimmbaren Duplikat-Warnung (ADR-022, Nachtrag #416) für die Verwaltung
// und das Anlegen aus der Veranstaltung. Bewusst nicht in einer `"use server"`-Datei: deren Exporte
// sind aufrufbare Endpunkte, der Rollen-Guard sitzt aber in der aufrufenden Action.

/**
 * `true`, wenn ein aktiver Teilnehmer `name` trägt und die Bestätigung nicht genau diesem Namen
 * gilt. `name` ist der validierte (getrimmte) Name, `bestaetigung` der rohe Formularwert – jeder
 * andere Wert, auch `true`, zählt als nicht bestätigt.
 */
export async function istUnbestaetigtesDuplikat(
  name: string,
  bestaetigung: FormDataEntryValue | null,
): Promise<boolean> {
  if (bestaetigung === name) return false;
  return (await findActiveByName(name)) !== undefined;
}
