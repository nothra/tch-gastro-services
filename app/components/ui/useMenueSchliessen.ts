import { useEffect, type RefObject } from "react";

interface MenueSchliessenOptionen {
  /** Nur solange `true`, wird am Dokument gelauscht – also bei offenem, nicht gesperrtem Menü. */
  aktiv: boolean;
  /** Umfasst Auslöser **und** Popup: Ein Tippen darin zählt nicht als „außerhalb". */
  containerRef: RefObject<HTMLElement | null>;
  /** Bekommt nach Escape den Fokus zurück. */
  ausloeserRef: RefObject<HTMLElement | null>;
  /** Muss über Renderings stabil sein, sonst meldet sich der Hook jedes Mal neu an. */
  setOffen: (offen: boolean) => void;
}

/**
 * Schließt ein Menü bei Außenklick und Escape (ADR-068 D2). Gelauscht wird am Dokument: Escape greift
 * auch, wenn der Fokus nicht im Menü liegt. `pointerdown` statt `click`, weil iOS-Safari `click` auf
 * nicht interaktiven Flächen nicht zuverlässig am Dokument meldet.
 */
export function useMenueSchliessen({
  aktiv,
  containerRef,
  ausloeserRef,
  setOffen,
}: MenueSchliessenOptionen) {
  useEffect(() => {
    if (!aktiv) return;
    function schliessenBeiAussenklick(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOffen(false);
    }
    function schliessenBeiEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOffen(false);
      ausloeserRef.current?.focus();
    }
    document.addEventListener("pointerdown", schliessenBeiAussenklick);
    document.addEventListener("keydown", schliessenBeiEscape);
    return () => {
      document.removeEventListener("pointerdown", schliessenBeiAussenklick);
      document.removeEventListener("keydown", schliessenBeiEscape);
    };
  }, [aktiv, containerRef, ausloeserRef, setOffen]);
}
