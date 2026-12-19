"use client";

import type { RefObject } from "react";
import { AktionsMenue, MenueEintrag } from "@/app/components/ui/AktionsMenue";
import { Button } from "@/app/components/ui/Button";
import { ConfirmDialog } from "@/app/components/ui/ConfirmDialog";
import { Dialog } from "@/app/components/ui/Dialog";
import { useBestaetigung } from "@/app/components/useBestaetigung";
import { useSchliessendeAction } from "@/app/components/useSchliessendeAction";
import { removeZeileAction } from "./actions";
import { istGesperrt, loeschSperrenBeschreibung, type LoeschSperre } from "./loeschSperren";

// Zeilenmenü einer Teilnehmerzeile (spec-369 AK18–AK20). Das Menü-Verhalten liegt seit ADR-061 D1
// im Baustein `AktionsMenue`; hier stehen nur noch Eintrag und Bestätigung. „Entfernen" wirkt erst
// nach der Bestätigung im `ConfirmDialog`. Sind zur Zeile beim Laden der Seite schon Fachdaten
// erfasst, nennt der Dialog stattdessen die Gründe und bietet nur „Schließen" an (spec-423 E3,
// Muster aus `VeranstaltungLoeschen`). Entscheiden tut die Action: ihre Ablehnung erscheint im
// Bestätigungsdialog (AK8).

interface ZeilenMenueProps {
  veranstaltungId: string;
  zeileId: string;
  name: string;
  /** Sperren beim Laden der Seite (`entfernenSperren`) – nur Hinweis, entscheiden tut die Action. */
  sperren: readonly LoeschSperre[];
}

export function ZeilenMenue({ veranstaltungId, zeileId, name, sperren }: ZeilenMenueProps) {
  const { ausloeserRef, oeffnen, durchlauf, dialogProps } = useBestaetigung();

  return (
    <>
      <AktionsMenue label={`Aktionen für ${name}`} ausloeserRef={ausloeserRef}>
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
        <Dialog
          {...dialogProps}
          title="Entfernen nicht möglich"
          description={loeschSperrenBeschreibung(name, sperren)}
        >
          <div className="flex justify-end">
            <Button variant="secondary" onClick={dialogProps.onClose}>
              Schließen
            </Button>
          </div>
        </Dialog>
      ) : (
        <EntfernenBestaetigung
          key={durchlauf}
          {...dialogProps}
          veranstaltungId={veranstaltungId}
          zeileId={zeileId}
          name={name}
        />
      )}
    </>
  );
}

interface EntfernenBestaetigungProps extends Omit<ZeilenMenueProps, "sperren"> {
  open: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}

function EntfernenBestaetigung({
  open,
  onClose,
  veranstaltungId,
  zeileId,
  name,
  returnFocusRef,
}: EntfernenBestaetigungProps) {
  const [state, formAction, pending] = useSchliessendeAction(removeZeileAction, {
    onErfolg: onClose,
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
