import { absoluteUrl } from "@/lib/base-url";

// Einzige Stelle, die aus dem Token die absolute Adresse der Selbstbedienung baut (ADR-067 D2):
// Bildschirm, QR-Code und Aushang zeigen dadurch immer dieselbe.
export function zugangsUrl(token: string): Promise<string> {
  return absoluteUrl(`/theke/${token}`);
}
