"use client";

import { useRef, useState } from "react";
import { useErsatzFokus } from "./useErsatzFokus";

// Route-neutrale Steuerung einer Bestätigung (`ConfirmDialog`) mit eigenem Auslöser (spec-372
// AK1/AK3, Lesson #369: Verhaltensvertrag in den Baustein). Sie bündelt, was jede Bestätigung
// braucht: Offen-Zustand, Fokus-Rückgabe auf den Auslöser und einen `key` je Öffnen.

/**
 * `durchlauf` gehört als `key` an die Komponente, die den Action-Zustand der Bestätigung hält:
 * jedes Öffnen ist ein neuer Versuch, eine Ablehnung des letzten bleibt nicht stehen
 * (ConfirmDialog-JSDoc, ADR-053 D1). `ersatzFokusId` greift, wenn ein Erfolg den Auslöser
 * aushängt – etwa beim Löschen der Zeile, in der er steht (Lesson #371); `rueckfallFokusId`, wenn
 * auch das Ersatzziel fehlt. Er wirkt nur zusammen mit `ersatzFokusId`: ohne Ersatzziel lenkt
 * `useErsatzFokus` gar nicht um, deshalb ist das Ziel auch dann anzugeben, wenn beide gleich sind.
 */
export function useBestaetigung(ersatzFokusId?: string, rueckfallFokusId?: string) {
  const [open, setOpen] = useState(false);
  const [durchlauf, setDurchlauf] = useState(0);
  const ausloeserRef = useRef<HTMLButtonElement>(null);
  const { zuruecksetzen, markiereErfolg } = useErsatzFokus(ersatzFokusId, rueckfallFokusId);
  const schliessen = () => setOpen(false);

  return {
    ausloeserRef,
    durchlauf,
    oeffnen: () => {
      zuruecksetzen();
      setDurchlauf((bisher) => bisher + 1);
      setOpen(true);
    },
    schliessenNachErfolg: () => {
      markiereErfolg();
      setOpen(false);
    },
    dialogProps: { open, onClose: schliessen, returnFocusRef: ausloeserRef },
  };
}
