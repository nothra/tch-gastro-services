# Review: Task 423

Grundlage: `git diff origin/main...HEAD` (Commits `8b8b72d`…`763c80a`), Spec
`docs/specs/spec-423-teilnehmer-entfernen-sperren.md`. Drei Runden (Backend/Logik, Code-Qualität,
Architektur/Patterns), Review-Durchlauf 1.

## Kritische Findings (müssen behoben werden)

_Keine._

## Wichtige Findings (sollten behoben werden)

_Keine._

## Nitpicks (optional)

- [ ] [app/veranstaltung/ZeilenMenue.tsx:47-58] Der Sperr-Dialog (`Dialog` + Beschreibung aus
  `loeschSperrenBeschreibung` + „Schließen“-Button) ist fast wörtlich aus
  `app/veranstaltung/[id]/VeranstaltungLoeschen.tsx:46-57` kopiert, nur der Titel ist anders. Ein
  kleiner gemeinsamer Baustein (z. B. `SperrHinweisDialog({ title, bezeichnung, sperren, ...dialogProps })`)
  würde verhindern, dass die beiden Stellen auseinanderlaufen. Passt in `/refactor`.
- [ ] [docs/ux/glossar.md:208] Der Ist-Zustand-Verweis `app/veranstaltung/ZeilenMenue.tsx:34` auf den
  Eintrag „Entfernen“ zeigt nach dieser Änderung auf die falsche Zeile, richtig ist jetzt `:42`.
  Doku-Drift, die dieser PR verursacht hat, also im selben PR nachziehen.
- [ ] [app/veranstaltung/actions.ts:649-652] Nach einer AK8-Ablehnung ohne `revalidatePath` sind die
  Sperren der Seite veraltet. Wer den Dialog schließt und wieder öffnet, sieht noch einmal die
  Bestätigung und läuft beim Absenden in dieselbe Ablehnung. Das ist bewusst so und im Kommentar
  begründet („spätestens beim nächsten Laden“), also nur ein Hinweis, kein Änderungsauftrag.

## Positives

- **Eine Quelle für Hinweis und Gate (ADR-058 D3):** `entfernenSperren` filtert nur auf Zeile bzw.
  Teilnehmer und nutzt dann die bestehende `loeschSperren`-Regel. Bedeutung von Verzehr (Menge > 0),
  Kassiert (auch 0 €) und Auslage (jeder Status) bleibt damit exakt gleich wie beim Löschen der
  Veranstaltung (E2).
- **Fail-closed-Reihenfolge in `removeZeileAction`:** Rolle → Ids → Veranstaltung offen (FS2) →
  Zeile an die `veranstaltungId` gebunden geladen (IDOR, Codify #51; FS3 mit `revalidatePath`) →
  Sperren (AK7) → DELETE. Der DELETE bleibt an die Veranstaltung gebunden und meldet „nicht gefunden“
  weiter, wenn er nichts trifft.
- **AK9 strukturell gelöst:** `listAuslagen(veranstaltungId)` ist schon auf die Veranstaltung
  begrenzt, der Test prüft genau diesen Aufruf.
- **Keine Zusatzabfrage auf der Detailseite:** Die Sperren je Zeile entstehen aus den ohnehin
  geladenen Listen. Ein Ladefehler bricht die Seite ab, ein Dialog ohne bekannte Sperren kann also
  nicht entstehen (FS1).
- **Restrisiko OF1 sauber dokumentiert:** Der Kommentar nennt die konkrete Race (Theke-Link), erklärt,
  warum `NOT EXISTS` unter READ COMMITTED nicht hilft, und hält den Umfang fest. Der falsche Verweis
  auf „ADR-023 D7“ ist ersetzt (OF2).
- **Texte nach Glossar:** „Entfernen nicht möglich: für „<Name>“ ist …“ und der Dialogtitel
  „Entfernen nicht möglich“ folgen dem Muster und nennen den Teilnehmer (AK10).
  `sperrgruendeAufzaehlung` beseitigt die Doppelung zwischen Beschreibung und Meldung.
- **Tests decken alle AK/FS verhaltensnah ab:** Grenzfälle Menge 0, fremde Zeile, fremder Teilnehmer,
  0 € kassiert, Reihenfolge, kein `revalidatePath` bei Sperre (AK8), Abschluss hat Vorrang (FS2).
  Die E2E-Spec belegt am echten Server, was jsdom nicht kann: Umschalten nach dem Neuladen (FS5),
  Race mit zweitem Gerät (AK8), 375 px ohne Überstand (FS4). Sie ist per Opt-in abgesichert und
  räumt ihre Daten wieder auf.
- **Projektregeln:** keine Routen-Änderung (`docs/routes.md` unberührt, korrekt), kein Mehrfach-Write
  (`runAtomic` nicht nötig), UI nur aus Bausteinen (`Dialog`, `Button`), keine rohen Farbklassen.

## Empfehlung
APPROVED
