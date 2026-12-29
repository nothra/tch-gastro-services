"use client";

// Konto-Menü der Kopfzeile auf dem nativen Popover (ADR-057 D1): Escape, Schließen bei Klick
// außerhalb, `aria-expanded` und der Fokus-Rücksprung kommen von der Plattform. Deklarativ
// verdrahtet, also auch ohne JavaScript bedienbar.
//
// Rückfall für Browser ohne Popover-API, z. B. Safari 16 (ADR-068 D1): Das Menü ist per CSS
// verborgen, solange `data-offen` fehlt, und ein eigener Zustand schaltet es um. Mit Popover-API
// ist beides wirkungslos.

import { useRef, useState, useSyncExternalStore } from "react";
import { focusClass, iconButtonClass } from "./headerStyles";
import { useMenueSchliessen } from "./ui/useMenueSchliessen";

const MENUE_ID = "konto-menue";

// Verborgen, solange `data-offen` fehlt, sonst `flex` wie beim nativen `open:flex`.
// `z-30`: ohne Top-Layer über klebenden Seitenteilen (`z-10`), unter dem Navigations-Drawer (`z-40`).
const rueckfallClass =
  "not-supports-[selector(:popover-open)]:not-data-offen:hidden not-supports-[selector(:popover-open)]:z-30 data-offen:flex";

const abmeldenButtonClass = `inline-flex min-h-11 w-full items-center justify-center rounded-md border border-line bg-surface px-3 font-medium text-foreground hover:bg-background ${focusClass}`;

interface KontoMenueProps {
  /** E-Mail des Nutzers bzw. „Angemeldet" – erscheint nur im Menü, nie im Knopf (AK1.2). */
  label: string;
  signOutAction: () => Promise<void>;
}

export function KontoMenue({ label, signOutAction }: KontoMenueProps) {
  const popoverUnterstuetzt = usePopoverUnterstuetzt();
  const [offen, setOffen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const knopfRef = useRef<HTMLButtonElement>(null);
  useMenueSchliessen({ aktiv: offen, containerRef, ausloeserRef: knopfRef, setOffen });

  // Mit Popover-API meldet und schaltet der Browser den Zustand; eigene Angaben überschrieben ihn.
  const rueckfallProps = popoverUnterstuetzt
    ? {}
    : { "aria-expanded": offen, onClick: () => setOffen((bisher) => !bisher) };

  return (
    <div ref={containerRef} className="flex">
      <button
        ref={knopfRef}
        type="button"
        popoverTarget={MENUE_ID}
        aria-label="Konto"
        className={iconButtonClass}
        {...rueckfallProps}
      >
        <KontoSymbol />
      </button>
      {/* `inset-auto m-0` hebt die UA-Zentrierung des Popovers auf; die Position ist fest oben
          rechts unter der Kopfzeile, mit Safe-Area-Abstand (kein CSS Anchor Positioning). */}
      <div
        id={MENUE_ID}
        popover="auto"
        data-offen={offen || undefined}
        className={`fixed inset-auto top-[calc(env(safe-area-inset-top)+3.75rem)] right-[max(1rem,env(safe-area-inset-right))] m-0 w-64 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-lg border border-line-subtle bg-surface p-3 text-sm text-foreground shadow-lg open:flex ${rueckfallClass}`}
      >
        <p className="break-all text-muted">{label}</p>
        <form action={signOutAction}>
          <button type="submit" className={abmeldenButtonClass}>
            Abmelden
          </button>
        </form>
      </div>
    </div>
  );
}

// Der Server kennt den Browser nicht und nimmt Unterstützung an; so passt sein HTML zur Hydration.
function usePopoverUnterstuetzt() {
  return useSyncExternalStore(
    ohneAenderungen,
    () => "popover" in HTMLElement.prototype,
    () => true,
  );
}

// Die Unterstützung ändert sich zur Laufzeit nicht – es gibt nichts zu abonnieren.
function ohneAenderungen() {
  return () => {};
}

function KontoSymbol() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </svg>
  );
}
