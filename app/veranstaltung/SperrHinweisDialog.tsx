"use client";

import type { ComponentProps } from "react";
import { Button } from "@/app/components/ui/Button";
import { Dialog } from "@/app/components/ui/Dialog";
import { loeschSperrenBeschreibung, type LoeschSperren } from "./loeschSperren";

// Dialog, der statt der Bestätigung erscheint, wenn schon beim Laden der Seite Fachdaten eine
// destruktive Aktion sperren (Löschen der Veranstaltung, Entfernen einer Teilnehmerzeile): nennt
// alle Gründe und bietet nur „Schließen“ an. Eine Quelle für beide Stellen (spec-423, ADR-058 D3).

type DialogProps = Pick<ComponentProps<typeof Dialog>, "open" | "onClose" | "returnFocusRef">;

interface SperrHinweisDialogProps extends DialogProps {
  title: string;
  /** Name des Gegenstands im Hinweissatz – Veranstaltungsbezeichnung bzw. Teilnehmername. */
  bezeichnung: string;
  sperren: LoeschSperren;
}

export function SperrHinweisDialog({
  title,
  bezeichnung,
  sperren,
  ...dialogProps
}: SperrHinweisDialogProps) {
  return (
    <Dialog
      {...dialogProps}
      title={title}
      description={loeschSperrenBeschreibung(bezeichnung, sperren)}
    >
      <div className="flex justify-end">
        <Button variant="secondary" onClick={dialogProps.onClose}>
          Schließen
        </Button>
      </div>
    </Dialog>
  );
}
