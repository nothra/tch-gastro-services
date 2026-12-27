// Die überstimmbare Duplikat-Warnung beim Anlegen eines Teilnehmers (ADR-022). Verwaltung und
// „Teilnehmer anlegen" aus der Veranstaltung zeigen und bestätigen sie gleich (spec-404 AK4.3).
// Dargestellt als `Notice` der Art `warnung` (spec-405 AK4.2, ADR-060 D2). Warnung, Bestätigung und
// Button-Beschriftung hängen an einem Wert: dem gewarnten Namen aus `useGewarnterName` (#416).

import { Notice } from "@/app/components/ui/Notice";

/**
 * Verstecktes `confirmDuplicate` plus Warnung. Nach einer Warnung sendet der Zweitversuch den
 * gewarnten Namen und überstimmt sie nur für ihn (leer: keine Bestätigung); die Eingabe bleibt
 * stehen, solange das Formular ohne Reset absendet.
 */
export function DuplikatWarnung({ gewarnterName }: { gewarnterName: string | undefined }) {
  return (
    <>
      <input type="hidden" name="confirmDuplicate" value={gewarnterName ?? ""} />
      {gewarnterName && <Notice kind="warnung">{duplikatWarnText(gewarnterName)}</Notice>}
    </>
  );
}

export function anlegenLabel(gewarnterName: string | undefined): string {
  return gewarnterName ? "Trotzdem anlegen" : "Anlegen";
}

function duplikatWarnText(name: string): string {
  return `Ein aktiver Teilnehmer „${name}“ existiert bereits. Zum Anlegen erneut bestätigen.`;
}
