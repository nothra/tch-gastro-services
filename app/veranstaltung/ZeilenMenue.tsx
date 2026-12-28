"use client";

import type { RefObject } from "react";
import { AktionsMenue, MenueEintrag } from "@/app/components/ui/AktionsMenue";
import { ConfirmDialog } from "@/app/components/ui/ConfirmDialog";
import { useBestaetigung } from "@/app/components/useBestaetigung";
import { useSchliessendeAction } from "@/app/components/useSchliessendeAction";
import { removeZeileAction } from "./actions";
import { istGesperrt, type LoeschSperre } from "./loeschSperren";
import { SperrHinweisDialog } from "./SperrHinweisDialog";
import { TEILNEHMER_UEBERSCHRIFT_ID, zeilenMenueId } from "./teilnehmerFokus";

// Zeilenmenü einer Teilnehmerzeile (spec-369 AK18–AK20). Das Menü-Verhalten liegt seit ADR-061 D1
// im Baustein `AktionsMenue`; hier stehen nur noch Eintrag und Bestätigung. „Entfernen" wirkt erst
// nach der Bestätigung im `ConfirmDialog`. Sind zur Zeile beim Laden der Seite schon Fachdaten
// erfasst, nennt der Dialog stattdessen die Gründe und bietet nur „Schließen" an (spec-423 E3,
// Muster aus `VeranstaltungLoeschen`). Entscheiden tut die Action: ihre Ablehnung erscheint im
// Bestätigungsdialog (AK8). Nach einem Erfolg verschwindet die Zeile samt ⋯-Knopf – der Fokus geht
// auf den ⋯-Knopf der Nachbarzeile, ohne eine solche auf die Überschrift (spec-419).

interface ZeilenMenueProps {
  veranstaltungId: string;
  zeileId: string;
  name: string;
  /** Sperren beim Laden der Seite (`entfernenSperren`) – nur Hinweis, entscheiden tut die Action. */
  sperren: readonly LoeschSperre[];
  /** Zeile, deren ⋯-Knopf nach dem Entfernen den Fokus übernimmt; fehlt bei der einzigen Zeile. */
  nachbarZeileId?: string;
}

export function ZeilenMenue({
  veranstaltungId,
  zeileId,
  name,
  sperren,
  nachbarZeileId,
}: ZeilenMenueProps) {
  const { ausloeserRef, oeffnen, durchlauf, dialogProps, schliessenNachErfolg } = useBestaetigung(
    nachbarZeileId ? zeilenMenueId(nachbarZeileId) : TEILNEHMER_UEBERSCHRIFT_ID,
    TEILNEHMER_UEBERSCHRIFT_ID,
  );

  return (
    <>
      <AktionsMenue
        label={`Aktionen für ${name}`}
        ausloeserId={zeilenMenueId(zeileId)}
        ausloeserRef={ausloeserRef}
      >
        {({ schliessen }) => (
          <MenueEintrag
            gefahr
            onClick={() => {
              schliessen();
              oeffnen();
            }}
          >
            Entfernen
          </MenueEintrag>
        )}
      </AktionsMenue>

      {istGesperrt(sperren) ? (
        <SperrHinweisDialog
          {...dialogProps}
          title="Entfernen nicht möglich"
          bezeichnung={name}
          sperren={sperren}
        />
      ) : (
        <EntfernenBestaetigung
          key={durchlauf}
          {...dialogProps}
          onErfolg={schliessenNachErfolg}
          veranstaltungId={veranstaltungId}
          zeileId={zeileId}
          name={name}
        />
      )}
    </>
  );
}

interface EntfernenBestaetigungProps extends Omit<ZeilenMenueProps, "sperren" | "nachbarZeileId"> {
  open: boolean;
  onClose: () => void;
  onErfolg: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}

function EntfernenBestaetigung({
  open,
  onClose,
  onErfolg,
  veranstaltungId,
  zeileId,
  name,
  returnFocusRef,
}: EntfernenBestaetigungProps) {
  const [state, formAction, pending] = useSchliessendeAction(removeZeileAction, {
    onErfolg,
    erfolgsMeldung: "Teilnehmer entfernt",
  });

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      title="Teilnehmer entfernen?"
      description={`„${name}“ wird aus dieser Veranstaltung entfernt.`}
      confirmLabel="Entfernen"
      pendingLabel="Entfernen …"
      variant="danger"
      action={formAction}
      error={state?.error}
      pending={pending}
    >
      <input type="hidden" name="veranstaltungId" value={veranstaltungId} />
      <input type="hidden" name="zeileId" value={zeileId} />
    </ConfirmDialog>
  );
}
