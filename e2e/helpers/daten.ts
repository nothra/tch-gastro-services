import { test } from "@playwright/test";

// Gemeinsamer Schalter der Specs, die Daten anlegen (#483, ADR-065 §6). Sie sind bewusst nicht Teil
// des Standard-`pnpm test:e2e`-Laufs: Der fährt im Deploy-Gate gegen die persistente INT-Umgebung und
// ist dort rein lesend. Der Lauf am PR setzt den Schalter, das Deploy-Gate nie. `CI` ist bewusst kein
// Auslöser: Das ist auch im Deploy-Gate gesetzt.

type Umgebung = Record<string, string | undefined>;

const LOKALE_HOSTS = ["localhost", "127.0.0.1"];

export function datenAnlegenAktiv(env: Umgebung): boolean {
  return env.E2E_DATEN === "1";
}

/** Überspringt die umgebende Datei bzw. Gruppe, solange der Schalter nicht gesetzt ist. */
export function nurMitDatenSchalter(): void {
  test.skip(!datenAnlegenAktiv(process.env), "legt Daten an – nur mit E2E_DATEN=1");
}

export function istLokalesZiel(baseURL: string): boolean {
  return LOKALE_HOSTS.includes(URL.parse(baseURL)?.hostname ?? "");
}

/**
 * Wirft, wenn datenanlegende Specs gegen ein nicht lokales Ziel (INT, PRD) laufen würden. Prüft nur die
 * Ziel-URL: Ein lokaler Server, dessen `DATABASE_URL` auf INT zeigt, wird nicht erkannt.
 */
export function verlangeLokalesZiel(env: Umgebung, baseURL: string): void {
  if (datenAnlegenAktiv(env) && !istLokalesZiel(baseURL)) {
    throw new Error(
      "E2E-Lauf abgebrochen: E2E_DATEN=1 legt Daten an und ist nur gegen ein lokales Ziel erlaubt " +
        `(${LOKALE_HOSTS.join(", ")}). Abhilfe: E2E_DATEN entfernen oder ein lokales Ziel wählen.`,
    );
  }
}
