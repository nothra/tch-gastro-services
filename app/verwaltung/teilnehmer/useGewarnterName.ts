"use client";

import { useState } from "react";

/**
 * Der Name, vor dem gewarnt wurde – nur solange er dem getrimmten Namen im Feld gleicht (spec-416
 * AK4). Abgeleitet statt per Effekt zurückgesetzt: kehrt der Nutzer zum gewarnten Namen zurück,
 * gilt die Warnung von selbst wieder (AK5). Reine Bedienhilfe, durchgesetzt wird die Bindung in
 * `istUnbestaetigtesDuplikat`.
 *
 * @param duplikatName von der Action gemeldetes Duplikat
 * @param startwert Vorbelegung des Namensfelds – sie löst kein Änderungsereignis aus
 */
export function useGewarnterName(duplikatName: string | undefined, startwert = "") {
  const [name, setName] = useState(startwert);
  const gewarnterName = name.trim() === duplikatName ? duplikatName : undefined;
  return { gewarnterName, onNameChange: setName };
}
