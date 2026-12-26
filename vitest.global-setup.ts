import { assertSafeTestDatabase } from "./db/test-database-guard";

// Läuft einmal vor allen Tests; ein Fehler hier beendet den Lauf, bevor ein Test startet.
export default function setup(): void {
  assertSafeTestDatabase(process.env);
}
