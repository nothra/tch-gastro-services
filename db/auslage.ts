import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "./index";
import { JETZT, offeneVeranstaltungGesperrt, wert } from "./schreibschutz";
import {
  auslage,
  teilnehmer,
  veranstaltungZeile,
  type Auslage,
  type AuslageKategorie,
  type AuslageStatus,
} from "./schema";

// Data-Layer der Auslagenerstattung (F6, #53, ADR-028 D5). Einziger Ort mit Drizzle-Queries
// auf `auslage` – Actions/UI greifen nie direkt zu (Separation of Concerns). Rollen-neutral;
// der RBAC-Guard sitzt in der Action.

// Eine Auslage mit aufgelöstem Anzeigenamen (Snapshot der Teilnehmerzeile, ADR-022-Vertrag).
export type AuslageRow = {
  id: string;
  teilnehmerId: string;
  anzeigename: string;
  kategorie: AuslageKategorie;
  betragCents: number;
  zweck: string | null;
  status: AuslageStatus;
};

export type AuslageData = {
  veranstaltungId: string;
  teilnehmerId: string;
  kategorie: AuslageKategorie;
  betragCents: number;
  zweck: string | null;
};

// `undefined`, wenn die Veranstaltung nicht (mehr) offen ist (ADR-066 D1).
export async function createAuslage(data: AuslageData): Promise<Auslage | undefined> {
  const offen = offeneVeranstaltungGesperrt(data.veranstaltungId).as("offen");
  const [created] = await db
    .insert(auslage)
    .select(
      db
        .select({
          id: wert(crypto.randomUUID(), auslage.id),
          veranstaltungId: offen.id,
          teilnehmerId: wert(data.teilnehmerId, auslage.teilnehmerId),
          kategorie: wert(data.kategorie, auslage.kategorie),
          betragCents: wert(data.betragCents, auslage.betragCents),
          zweck: wert(data.zweck, auslage.zweck),
          status: wert("offen", auslage.status),
          createdAt: wert(JETZT, auslage.createdAt),
          updatedAt: wert(JETZT, auslage.updatedAt),
        })
        .from(offen),
    )
    .returning();
  return created;
}

// Alle Auslagen einer Veranstaltung mit aufgelöstem Anzeigenamen. Der Name kommt bevorzugt aus
// dem stabilen Zeilen-Snapshot (ADR-022/ADR-023 D5-Unique – abgeschlossene Veranstaltungen zeigen
// den Namen wie damals). Der Join auf die Zeile ist ein LEFT JOIN, damit eine Auslage NICHT still
// verschwindet, wenn die Teilnehmerzeile gelöscht wird (ADR-028 D1: `auslage` referenziert direkt
// `teilnehmerId`, nicht die Zeile – ihr Lebenszyklus ist von der Zeile unabhängig; sonst wäre eine
// bereits erstattete Auslage stiller Kassen-Datenverlust, #53 Review K1). Fällt der Snapshot weg,
// löst COALESCE auf den aktuellen Teilnehmernamen auf (teilnehmerId ist restrict → immer vorhanden,
// ADR-028 D1). Gefiltert über veranstaltungId.
export function listAuslagen(veranstaltungId: string): Promise<AuslageRow[]> {
  return db
    .select({
      id: auslage.id,
      teilnehmerId: auslage.teilnehmerId,
      anzeigename: sql<string>`coalesce(${veranstaltungZeile.anzeigename}, ${teilnehmer.name})`,
      kategorie: auslage.kategorie,
      betragCents: auslage.betragCents,
      zweck: auslage.zweck,
      status: auslage.status,
    })
    .from(auslage)
    .innerJoin(teilnehmer, eq(auslage.teilnehmerId, teilnehmer.id))
    .leftJoin(
      veranstaltungZeile,
      and(
        eq(auslage.veranstaltungId, veranstaltungZeile.veranstaltungId),
        eq(auslage.teilnehmerId, veranstaltungZeile.teilnehmerId),
      ),
    )
    .where(eq(auslage.veranstaltungId, veranstaltungId));
}

export type AuslageUpdateData = {
  teilnehmerId: string;
  kategorie: AuslageKategorie;
  betragCents: number;
  zweck: string | null;
};

// Genau diese Auslage, nur in genau dieser, offenen Veranstaltung (IDOR-Schutz, Codify #51, und
// Schreibschutz, ADR-066 D1). Sonst treffen Ändern, Statuswechsel und Löschen nichts → `undefined`.
function auslageOffenerVeranstaltung(id: string, veranstaltungId: string) {
  return and(
    eq(auslage.id, id),
    inArray(auslage.veranstaltungId, offeneVeranstaltungGesperrt(veranstaltungId)),
  );
}

export async function updateAuslage(
  id: string,
  veranstaltungId: string,
  data: AuslageUpdateData,
): Promise<Auslage | undefined> {
  const [updated] = await db
    .update(auslage)
    .set({ ...data, updatedAt: new Date() })
    .where(auslageOffenerVeranstaltung(id, veranstaltungId))
    .returning();
  return updated;
}

// Deckt beide Richtungen ab (offen→erstattet und erstattet→offen, ADR-028 D3).
export async function setAuslageStatus(
  id: string,
  veranstaltungId: string,
  status: AuslageStatus,
): Promise<Auslage | undefined> {
  const [updated] = await db
    .update(auslage)
    .set({ status, updatedAt: new Date() })
    .where(auslageOffenerVeranstaltung(id, veranstaltungId))
    .returning();
  return updated;
}

// Hard-Delete (ADR-028 D2, Leaf-Entität ohne Referenzen/Audit-Bedarf).
export async function removeAuslage(
  id: string,
  veranstaltungId: string,
): Promise<Auslage | undefined> {
  const [removed] = await db
    .delete(auslage)
    .where(auslageOffenerVeranstaltung(id, veranstaltungId))
    .returning();
  return removed;
}
