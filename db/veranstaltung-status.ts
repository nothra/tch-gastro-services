import { and, eq, inArray, notExists, sql, type SQL } from "drizzle-orm";
import { runAtomic, type SqlExecutor } from "./atomic";
import { JETZT, wert } from "./schreibschutz";
import type { EreignisAkteur } from "./veranstaltung-ereignis";
import {
  catalogItems,
  veranstaltung,
  veranstaltungEreignis,
  veranstaltungZeile,
  verzehrPosition,
  type Veranstaltung,
  type VeranstaltungEreignisArt,
  type VeranstaltungStatus,
} from "./schema";

// Statuswechsel einer Veranstaltung (Abschließen und Wiederöffnen) mit allen Folgen: Sperre,
// Bezahlt-Prüfung, Preise und Protokoll (ADR-066 D3–D5). Bewusst rollen-neutral – der RBAC-Guard
// sitzt in der Action.

// „Keine Zeile ist offen" als SQL-Bedingung (ADR-066 D5). Zweite Fassung der Regel aus
// app/veranstaltung/kassierSummen.ts, nur für die Schreibentscheidung des Abschlusses; der
// Abgleichtest in db/schreibschutz.test.ts hält beide zusammen. `bigint`, weil Menge × Preis den
// Wertebereich von `int4` überschreiten kann.
function alleZeilenBezahlt(exec: SqlExecutor, veranstaltungId: string) {
  const verzehrGesamt = exec
    .select({
      summe: sql`coalesce(sum(${verzehrPosition.menge}::bigint * coalesce(${verzehrPosition.einzelpreisCents}, ${catalogItems.priceCents})), 0)`,
    })
    .from(verzehrPosition)
    .innerJoin(catalogItems, eq(verzehrPosition.catalogItemId, catalogItems.id))
    .where(eq(verzehrPosition.zeileId, veranstaltungZeile.id));
  return notExists(
    exec
      .select({ id: veranstaltungZeile.id })
      .from(veranstaltungZeile)
      .where(
        and(
          eq(veranstaltungZeile.veranstaltungId, veranstaltungId),
          sql`coalesce(${veranstaltungZeile.erhaltenCents}, 0) < ${verzehrGesamt}`,
        ),
      ),
  );
}

type StatusWechsel = {
  von: VeranstaltungStatus;
  nach: VeranstaltungStatus;
  ereignis: VeranstaltungEreignisArt;
  einzelpreisCents: SQL;
  bedingung?: (exec: SqlExecutor) => SQL;
};

// Das Status-UPDATE; an seinem RETURNING hängen alle Folgen des Wechsels.
function statusUpdate(
  exec: SqlExecutor,
  veranstaltungId: string,
  { von, nach, bedingung }: StatusWechsel,
) {
  return exec.$with("gewechselt").as(
    exec
      .update(veranstaltung)
      .set({ status: nach, updatedAt: new Date() })
      .where(
        and(
          eq(veranstaltung.id, veranstaltungId),
          eq(veranstaltung.status, von),
          bedingung?.(exec),
        ),
      )
      .returning(),
  );
}

type Gewechselt = ReturnType<typeof statusUpdate>;

// Setzt den Preis aller Positionen der gewechselten Veranstaltung (einfrieren bzw. lösen).
function preiseUpdate(exec: SqlExecutor, gewechselt: Gewechselt, einzelpreisCents: SQL) {
  const betroffeneZeilen = exec
    .select({ id: veranstaltungZeile.id })
    .from(veranstaltungZeile)
    .innerJoin(gewechselt, eq(veranstaltungZeile.veranstaltungId, gewechselt.id));
  return exec
    .$with("preise")
    .as(
      exec
        .update(verzehrPosition)
        .set({ einzelpreisCents, updatedAt: new Date() })
        .where(inArray(verzehrPosition.zeileId, betroffeneZeilen))
        .returning({ id: verzehrPosition.id }),
    );
}

function protokollInsert(
  exec: SqlExecutor,
  gewechselt: Gewechselt,
  art: VeranstaltungEreignisArt,
  akteur: EreignisAkteur,
) {
  return exec.$with("protokoll").as(
    exec
      .insert(veranstaltungEreignis)
      .select(
        exec
          .select({
            id: wert(crypto.randomUUID(), veranstaltungEreignis.id),
            veranstaltungId: gewechselt.id,
            art: wert(art, veranstaltungEreignis.art),
            akteurUserId: wert(akteur.userId, veranstaltungEreignis.akteurUserId),
            akteurName: wert(akteur.name, veranstaltungEreignis.akteurName),
            createdAt: wert(JETZT, veranstaltungEreignis.createdAt),
          })
          .from(gewechselt),
      )
      .returning({ id: veranstaltungEreignis.id }),
  );
}

// Wechselt den Status mit allen Folgen – oder ändert gar nichts (ADR-066 D3/D4). Zwei Statements:
// (1) Sperre der Veranstaltung. Sie wartet auf laufende Schreibvorgänge und muss ein eigenes
//     Statement sein, weil erst das folgende deren Ergebnis sieht.
// (2) Status-UPDATE; die Preise der Positionen und der Protokoll-Eintrag hängen an dessen RETURNING.
// Gibt `undefined` zurück, wenn der Wechsel nicht zulässig war.
async function wechsleStatus(
  veranstaltungId: string,
  akteur: EreignisAkteur,
  wechsel: StatusWechsel,
): Promise<Veranstaltung | undefined> {
  const results = await runAtomic((exec) => {
    const sperre = exec
      .select({ id: veranstaltung.id })
      .from(veranstaltung)
      .where(eq(veranstaltung.id, veranstaltungId))
      .for("update");
    const gewechselt = statusUpdate(exec, veranstaltungId, wechsel);
    const preise = preiseUpdate(exec, gewechselt, wechsel.einzelpreisCents);
    const protokoll = protokollInsert(exec, gewechselt, wechsel.ereignis, akteur);
    return [sperre, exec.with(gewechselt, preise, protokoll).select().from(gewechselt)];
  });
  const [updated] = results[1] as Veranstaltung[]; // Index 1 = Statuswechsel (Reihenfolge oben)
  return updated;
}

// Schließt eine offene Veranstaltung ab, wenn in diesem Moment alle Zeilen bezahlt sind, und friert
// je Position den aktuellen Katalogpreis ein (ADR-033 D2). `undefined` = abgelehnt, ohne Spuren.
export function abschliessenVeranstaltung(
  veranstaltungId: string,
  akteur: EreignisAkteur,
): Promise<Veranstaltung | undefined> {
  return wechsleStatus(veranstaltungId, akteur, {
    von: "offen",
    nach: "abgeschlossen",
    ereignis: "abgeschlossen",
    einzelpreisCents: sql`(select ${catalogItems.priceCents} from ${catalogItems} where ${catalogItems.id} = ${verzehrPosition.catalogItemId})`,
    bedingung: (exec) => alleZeilenBezahlt(exec, veranstaltungId),
  });
}

// Öffnet eine abgeschlossene Veranstaltung wieder und löst die eingefrorenen Preise, damit
// Korrekturen gegen den Live-Katalog rechnen (ADR-033 D3). `undefined` = abgelehnt, ohne Spuren.
export function wiedereroeffnenVeranstaltung(
  veranstaltungId: string,
  akteur: EreignisAkteur,
): Promise<Veranstaltung | undefined> {
  return wechsleStatus(veranstaltungId, akteur, {
    von: "abgeschlossen",
    nach: "offen",
    ereignis: "wiedereroeffnet",
    einzelpreisCents: sql`null`,
  });
}
