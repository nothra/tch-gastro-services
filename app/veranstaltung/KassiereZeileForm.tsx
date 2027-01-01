"use client";

import { useReducer } from "react";
import { Button } from "@/app/components/ui/Button";
import { Field } from "@/app/components/ui/Field";
import { Notice } from "@/app/components/ui/Notice";
import { useSchliessendeAction } from "@/app/components/useSchliessendeAction";
import { formatCents } from "@/lib/money";
import type { VeranstaltungFormState } from "./actions";
import { erhaltenFeldReducer, gelesenerBetragCents, neuesErhaltenFeld } from "./erhaltenFeld";
import { spendeCents } from "./kassierSummen";

// Erfassungs-Formular des bar kassierten Betrags (`Erhalten`) einer Teilnehmerzeile (F8, #55,
// ADR-033 D6). Client-Komponente, damit Fehler/Pending über useActionState sichtbar werden
// (Codify #49 – kein useEffect). `action` ist die bereits scope-gebundene Server-Action
// (`kassiereZeileAction.bind(null, veranstaltungId)`); der Client liefert die veranstaltungId nie
// im Formular (IDOR-Schutz sitzt serverseitig). Kein Feld-Reset: `Erhalten` ist ein persistenter
// Zeilenwert (Korrektur in-place).
//
// Die Spende erscheint schon beim Tippen (spec-371 AK8) – aus derselben Formel wie serverseitig
// (`spendeCents`, ADR-055 D1). Sie ist nur Vorschau: gespeichert wird `Erhalten`, abgelehnt wird
// eine unlesbare Eingabe allein vom Server (FS3).
//
// Ändert ein anderes Gerät den Betrag, folgt das Feld den neuen Serverdaten, solange keine Eingabe
// läuft. Das versteckte Feld `bekannt` nennt dem Server den Betrag, von dem die Eingabe ausgeht;
// stimmt er nicht mehr, speichert er nichts und meldet den Konflikt (spec-502, ADR-069).

type BoundKassiereAction = (
  prevState: VeranstaltungFormState | undefined,
  formData: FormData,
) => Promise<VeranstaltungFormState>;

export function KassiereZeileForm({
  action,
  zeileId,
  erhaltenCents,
  verzehrGesamtCents,
  autoFocusErhalten = false,
}: {
  action: BoundKassiereAction;
  zeileId: string;
  erhaltenCents: number | null;
  verzehrGesamtCents: number;
  autoFocusErhalten?: boolean;
}) {
  const [feld, melde] = useReducer(erhaltenFeldReducer, erhaltenCents, neuesErhaltenFeld);
  // Abgleich während des Renderns statt im Effekt (wie `useOffenAngezeigteIds`): sonst stünde der
  // alte Betrag einen Frame lang neben den neuen Summen.
  if (erhaltenCents !== feld.serverCents) melde({ typ: "serverwert", cents: erhaltenCents });

  const kassiere: BoundKassiereAction = async (prevState, formData) => {
    const ergebnis = await action(prevState, formData);
    if (ergebnis.ok) melde({ typ: "gespeichert", cents: ergebnis.erhaltenCents ?? null });
    if (ergebnis.konflikt) melde({ typ: "konflikt", ...ergebnis.konflikt });
    return ergebnis;
  };
  // Betrag und Spende meldet ein Toast (spec-372 AK12/AK17); der Inhalt bleibt der aus spec-371.
  const [state, formAction, pending] = useSchliessendeAction(kassiere, {
    erfolgsMeldung: (ergebnis) => erfolgsMeldung(ergebnis, verzehrGesamtCents),
  });
  // Was nicht lesbar ist, zählt als 0 Spende (spec-371 AK9) – ohne Fehler, ablehnen darf der Server.
  const spendeVorschau = spendeCents(
    verzehrGesamtCents,
    gelesenerBetragCents(feld.eingabe) ?? null,
  );

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="zeileId" value={zeileId} />
      <input type="hidden" name="bekannt" value={feld.bekanntCents ?? ""} />
      <div className="flex flex-wrap items-end gap-2">
        <Field
          label="Erhalten (EUR)"
          name="erhalten"
          type="text"
          inputMode="decimal"
          value={feld.eingabe}
          onChange={(event) => melde({ typ: "getippt", eingabe: event.target.value })}
          // Tastaturfokus nur, wenn die Seite personenbezogen auf GENAU diese Zeile aufgerufen
          // wurde (#308 AK3): der Betrag ist ohne weiteren Tap eingebbar. Ohne Personenbezug bleibt
          // der Fokus, wo er ist – sonst zöge ihn jede der vielen Zeilen an sich.
          autoFocus={autoFocusErhalten}
          placeholder="0,00"
          className="w-32"
        />
        <Button type="submit" disabled={pending}>
          {pending ? "Speichern …" : "Kassieren"}
        </Button>
      </div>
      <p className="text-sm text-muted">
        Spende:{" "}
        <span data-testid="spende-live" className="tabular-nums">
          {formatCents(spendeVorschau)}
        </span>
      </p>
      <Notice kind="fehler">{state?.error}</Notice>
    </form>
  );
}

// Die Spende der Meldung rechnet der Client aus dem gespeicherten Betrag der Action und dem
// bekannten Verzehr-Gesamt – keine Zusatzabfrage in der Action (ADR-055 D2).
function erfolgsMeldung(state: VeranstaltungFormState, verzehrGesamtCents: number): string {
  if (state.erhaltenCents == null) return "Betrag entfernt";
  const erhalten = `${formatCents(state.erhaltenCents)} erhalten`;
  const spende = spendeCents(verzehrGesamtCents, state.erhaltenCents);
  return spende > 0 ? `${erhalten}, davon ${formatCents(spende)} Spende` : erhalten;
}
