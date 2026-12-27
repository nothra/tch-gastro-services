import { and, eq, is, SQL, sql, type GetColumnData } from "drizzle-orm";
import { QueryBuilder, type PgColumn } from "drizzle-orm/pg-core";
import { veranstaltung } from "./schema";

// Schreibschutz abgeschlossener Veranstaltungen (#387, ADR-066 D1). Jede Schreibfunktion unterhalb
// der Veranstaltung (Zeilen, Verzehr, Kassieren, Auslagen) muss diesen Ausdruck nutzen.

// Die Veranstaltung, falls sie offen ist – im selben Statement gegen einen Abschluss gesperrt.
// Läuft gerade einer, wartet das Statement und prüft den Status danach neu; die Statusbedingung
// allein übersähe einen noch unbestätigten Abschluss. `FOR SHARE` ist mit sich selbst verträglich:
// gleichzeitige Striche blockieren einander nicht.
//
// Als Bedingung: `inArray(tabelle.veranstaltungId, offeneVeranstaltungGesperrt(id))` – das bindet
// zugleich den Parent-Key (IDOR). Als Quelle eines INSERT … SELECT: `.as("offen")`.
export function offeneVeranstaltungGesperrt(veranstaltungId: string) {
  return new QueryBuilder()
    .select({ id: veranstaltung.id })
    .from(veranstaltung)
    .where(and(eq(veranstaltung.id, veranstaltungId), eq(veranstaltung.status, "offen")))
    .for("share");
}

export const JETZT = sql`now()`;

// Ein Wert (oder SQL-Ausdruck) für `column` in der SELECT-Liste eines INSERT … SELECT, kodiert wie
// bei `.values()`. Drizzle vergleicht die Liste mit der Tabelle und wirft, wenn eine Spalte fehlt.
export function wert<TColumn extends PgColumn>(
  value: GetColumnData<TColumn> | SQL,
  column: TColumn,
) {
  const ausdruck = is(value, SQL) ? value : sql.param(value, column);
  return sql<GetColumnData<TColumn>>`${ausdruck}`.as(column.name);
}
