import { createAuslage, type AuslageData } from "./auslage";
import { addZeilen } from "./veranstaltung";

// Testaufbau der DB-Integrationstests: Beide Data-Layer-Funktionen legen nichts an, wenn die
// Veranstaltung nicht offen ist (ADR-066). Im Aufbau wäre das ein Fehler, kein Testfall.

export async function zeileAnlegen(veranstaltungId: string, person: { id: string; name: string }) {
  const [zeile] = await addZeilen(veranstaltungId, [person]);
  if (!zeile) throw new Error("Testaufbau: Zeile wurde nicht angelegt.");
  return zeile;
}

export async function auslageAnlegen(data: AuslageData) {
  const auslage = await createAuslage(data);
  if (!auslage) throw new Error("Testaufbau: Auslage wurde nicht angelegt.");
  return auslage;
}
