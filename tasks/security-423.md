# Security Review: Task 423

Geprüft: `git diff origin/main...HEAD` (2026-12-19) – `app/veranstaltung/actions.ts`
(`removeZeileAction`), `loeschSperren.ts`, `ZeilenMenue.tsx`, `SperrHinweisDialog.tsx`,
`ZeileRow.tsx`, `[id]/page.tsx`, `[id]/VeranstaltungLoeschen.tsx`,
`e2e/teilnehmer-entfernen-sperren.spec.ts`; dazu die Data-Layer-Abfragen `getZeile`,
`listPositionen`, `listAuslagen` (`db/`).

Einordnung: Die Änderung macht eine destruktive Action **restriktiver** (zusätzliche Vor-Checks vor
dem DELETE). Neue Angriffsfläche entsteht nicht.

## Kritische Findings (Blocker)

_Keine._

## Wichtige Findings

_Keine._

## Hinweise

- [x] [Autorisierung] `removeZeileAction` bleibt fail-closed: `requireRole("veranstalter")` vor jedem
  Zugriff, dann Veranstaltung existiert + `offen`, dann `getZeile(zeileId, veranstaltungId)` mit
  Parent-Key im `WHERE` (IDOR-Grenze, Kern-Kurzregel 2), DELETE weiterhin an `veranstaltungId`
  gebunden. Die Sperrprüfung liegt serverseitig; der Hinweis im Client ist nur Anzeige – ein
  manipulierter Request oder eine veraltete Seite umgeht sie nicht (AK7, in `actions.test.ts` belegt).
- [x] [Autorisierung/Datenumfang] `listPositionen`/`listAuslagen` sind auf die `veranstaltungId`
  begrenzt (Join bzw. `WHERE`); `entfernenSperren` filtert danach nur noch im Speicher. Keine
  Daten anderer Veranstaltungen fließen in Entscheidung oder Meldung (AK9).
- [x] [Injection/XSS] Kein roher SQL-String, nur Drizzle-Builder. Die Meldung enthält den
  `anzeigename` aus der DB und wird über React (Text-Knoten, `Dialog`-`description`, `role="alert"`)
  escaped ausgegeben – kein `dangerouslySetInnerHTML`.
- [x] [Information Disclosure] Die Ablehnung nennt nur Teilnehmername und Sperrgrund – Daten, die der
  berechtigte Veranstalter auf derselben Seite ohnehin sieht. Keine Stacktraces, keine internen Ids.
- [x] [Race/Integrität] Bewusst akzeptiertes Restrisiko (spec-423 OF1, Kommentar an der Action):
  zwischen Vor-Check und DELETE kann der öffentliche Theke-Link noch einen Strich setzen, den der
  Cascade mitlöscht. Keine Sicherheitslücke (kein Rechte-Gewinn, Verlust höchstens ein Strich),
  dokumentiert und gleich behandelt wie `deleteVeranstaltungAction`.
- [x] [Secrets] Keine Secrets im Diff. Die E2E-Spec liest Login-Daten nur aus Env-Vars
  (`SEED_ADMIN_*`) und ist per Opt-in (`E2E_ENTFERNEN_423=1`) vom CI-Lauf gegen INT ausgeschlossen;
  angelegte Testdaten tragen das `__test__`-Präfix und werden aufgeräumt.
- [x] [Dependencies] Keine neuen oder geänderten Abhängigkeiten.
- [x] [Eingabevalidierung, vorbestehend, außerhalb des Diffs] `veranstaltungId`/`zeileId` werden nur
  auf „nicht leer" geprüft, nicht per Zod als UUID. Ein Nicht-UUID-Wert endet in einem
  Postgres-Typfehler statt in der neutralen „nicht gefunden"-Meldung. Durch die Rollenprüfung davor
  nur für angemeldete Veranstalter erreichbar, Next.js gibt in Produktion keinen Stacktrace aus –
  kein ausnutzbares Risiko, unverändert seit vor #423. Als Kleinfund abgelegt
  (`docs/project/kleinfunde.md`, Schritt B).

## Ergebnis

PASSED
