import type { VeranstaltungZeile } from "@/db/schema";
import type { LoeschSperre } from "./loeschSperren";
import { ZeileRow } from "./ZeileRow";

// Die Teilnehmerzeilen der Detailseite. Nur die Liste kennt die Reihenfolge, deshalb bestimmt sie
// die Nachbarzeile, die nach dem Entfernen den Fokus übernimmt (spec-419): die nachfolgende, bei
// der letzten die vorherige. `zeilenSperren` fehlt bei der schreibgeschützten Liste.
export function ZeilenListe({
  veranstaltungId,
  zeilen,
  editable,
  zeilenSperren,
}: {
  veranstaltungId: string;
  zeilen: readonly VeranstaltungZeile[];
  editable: boolean;
  zeilenSperren?: ReadonlyMap<string, readonly LoeschSperre[]>;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {zeilen.map((zeile, index) => (
        <ZeileRow
          key={zeile.id}
          zeile={zeile}
          veranstaltungId={veranstaltungId}
          editable={editable}
          sperren={zeilenSperren?.get(zeile.id) ?? []}
          nachbarZeileId={(zeilen[index + 1] ?? zeilen[index - 1])?.id}
        />
      ))}
    </ul>
  );
}
