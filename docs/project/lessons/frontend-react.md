# Lessons: Frontend & React

> Ausgelagerte `/codify`-Learnings (Volltext) zu **React/UI, Client Components, route-neutrale UI-Bausteine**.
> **Nicht** `@import`-geladen (Factory-ADR-037) – bei Bedarf gezielt lesen. Kanonische Quelle je
> Regel ist der jeweilige Eintrag hier; im @import-Pfad (`PROJECT-CONTEXT.md`) steht nur eine Index-Zeile.
> Neue Learnings kommen hierher (nicht in den @import-Pfad) – siehe `/codify` + Factory-ADR-037.

### Eingabefeld mit `useState(initialWert)` folgt dem Server nicht (aus #273, Issue #502)

**Was passiert ist:** `KassiereZeileForm` übernimmt „Erhalten" nur beim Mount. Kassiert ein zweites Gerät die Zeile,
bleibt das Feld nach dem Neu-Rendern leer. „Kassieren" sendet dann den leeren Wert, und der gespeicherte Betrag wird
gelöscht (am Code abgelesen). Der Fehler bestand schon auf `main`; erst `/review` fand ihn.

**Regel:** Befüllt ein Server-Wert lokalen Formular-State, den Fall „Wert ändert sich, während die Komponente gemountet
bleibt" prüfen: per `rerender` mit neuem Prop testen, was angezeigt **und was abgesendet** wird. Überschreibt der Submit
einen Wert, den der Nutzer nie gesehen hat, ist das ein Defekt.

### Überstimmbare Warnung: Bestätigung trägt den gewarnten Wert, nie `true` (aus #416)

**Smell:** Die Duplikat-Warnung beim Anlegen eines Teilnehmers wurde über `confirmDuplicate=true` überstimmt. Wer nach der
Warnung den Namen änderte, legte damit auch ein anderes Duplikat ohne erneute Warnung an – die Bestätigung war an keinen
Wert gebunden.

**Regel:** Kann eine Eingabe eine serverseitige Warnung überstimmen, sendet der Zweitversuch den Wert, vor dem gewarnt wurde,
und die Action vergleicht ihn mit der validierten Eingabe (`istUnbestaetigtesDuplikat`). In der Oberfläche Warnung,
Button-Text und Bestätigungswert aus **einem** abgeleiteten Wert bilden (`useGewarnterName`), nicht per Effekt zurücksetzen.
Test: Wert nach der Warnung ändern, dazu `true` und ein fremder Wert.

### `useActionState` + Inline-Toggle: ESLint `react-hooks/set-state-in-effect` (aus #49)

Bei Inline-Edit-Formularen entsteht der Reflex, den Erfolgsfall über einen `useEffect` zu
schließen: `useEffect(() => { if (state?.ok) setEditing(false); }, [state])`. ESLint
(`react-hooks/set-state-in-effect`) flaggt das als kaskadierende Re-Render-Falle.

**Regel:** Action in einem `useCallback` wrappen, der die originale Server Action **awaitet**
und `setState` direkt danach aufruft – kein `useEffect`:
```ts
const actionWithClose = useCallback(async (prev, formData) => {
  const result = await myAction(prev, formData);
  if (result.ok) setEditing(false);
  return result;
}, []);
const [state, formAction, pending] = useActionState(actionWithClose, undefined);
```
`useActionState` akzeptiert jeden async `(prev, formData) => State`-Wrapper, nicht nur
eine direkte Server Action. Der `useCallback`-Wrapper hält die Referenz stabil.

> **Nachtrag (#372):** Diesen Wrapper nicht mehr von Hand bauen – er steckt in
> `useSchliessendeAction` (`app/components/useSchliessendeAction.ts`), der bei `ok` `onErfolg`
> ruft und die Erfolgsmeldung als Toast ausgibt (ADR-058 D2). Das Muster oben erklärt, warum der
> Hook so gebaut ist.

### Route-neutrale Module: keine Feature-Imports beim Implementieren prüfen (aus #52, Review-Finding)

`app/_verzehr/VerzehrErfassung.tsx` importierte `CATEGORY_LABEL` aus
`app/verwaltung/katalog/CatalogFields.tsx`. `app/_verzehr/` ist laut ADR-025 D5 bewusst
route-neutral, damit F7 (öffentliche Theke) es ohne Umbau wiederverwenden kann. Der
Feature-Import untergräbt diese Isolation still – die spätere Theke-Route hätte an einem
Verwalter-Modul gehangen. Erst das Review erkannte die Verletzung; beim Implementieren
war kein explizites Prüfkriterium aktiv.

**Regel:** Jedes `app/_<name>/`-Modul (route-neutraler Baustein, Unterstrich-Konvention) darf
**keine** Imports aus `app/<feature>/`-Verzeichnissen enthalten. Beim Implementieren nach dem
ersten Draft **explizit prüfen**:
```bash
grep -r 'from "@/app/[^_]' app/_<name>/
```
Ein Treffer bedeutet: gemeinsam genutzten Code in ein neutrales Modul (`app/_<name>/` selbst
oder `lib/`) verschieben und **alle** Konsumenten daraus importieren lassen – nicht
re-exportieren und hoffen. Die ADR-Beschreibung (hier D5) allein verhindert die Verletzung
nicht; der aktive Check beim Implementieren schon.

### Formular-Reset nach jeder Erfassung: key-Remount wirkt nur einmalig (aus #53, Review-Finding W1)

Ein key-basierter Remount (`<Form key={counter} />`, `counter` bei Erfolg hochgezählt) sieht wie
ein generischer Reset-Trick aus, leert die Felder aber nur **einmal** zuverlässig – bleibt der
Key nach dem ersten Erfolg unverändert (z. B. weil der Zähler nicht bei jeder Aktion neu
abgeleitet wird), stehen bei Folge-Erfassungen die alten Werte weiter im Formular. Ein Test, der
nur den ersten Erfolgsfall prüft, deckt das nicht auf.

**Regel:** Soll ein unkontrolliertes Formular nach **jeder** erfolgreichen Server-Action geleert
werden (nicht nur einmalig), `formRef.current?.reset()` in dem `useCallback`-Wrapper um die
Action aufrufen (kein `useEffect`, analog zur bestehenden Regel oben zu `useActionState` +
Inline-Toggle) – nicht per key-Remount. Der Testfall muss **zwei aufeinanderfolgende**
erfolgreiche Submits prüfen, nicht nur den ersten, sonst bleibt die Regression unsichtbar:
```ts
it("should_clearFields_when_createSucceeds", async () => {
  // 1. Submit → Felder leer
  // 2. Submit (erneut erfolgreich) → Felder weiterhin leer, nicht nur beim ersten Mal
});
```

### `aria-modal="true"` ist ein Versprechen, kein Automatismus – Fokus-Trap explizit bauen + alle Branches testen (aus #134)

Der Drawer in `AppNav.tsx` setzte `aria-modal="true"`, ohne dass zunächst ein tatsächliches
Fokus-Containment existierte – Tab tabbte auf verdeckte Header-Bedienelemente hinter dem
Overlay durch. `aria-modal` ist nur eine **Ankündigung** an assistive Technologie; WAI-ARIA
verlangt, dass die Anwendung das Fokus-Trapping selbst implementiert (Review-Runde 1, Finding
W1). Zusätzlich deckte die Coverage-Analyse in `/test` **danach** zwei ungetestete Branches
in genau dieser neuen Logik auf (Shift+Tab direkt nach dem Öffnen, während der Fokus noch auf
dem Drawer-Container selbst liegt; Tab, während der Fokus komplett aus dem Drawer entwichen
ist) – beides reale Tastatur-/Screenreader-Szenarien, die beim ersten TDD-Durchlauf nicht
mitgedacht wurden.

**Regel:** Jede Komponente mit `aria-modal="true"` (Drawer, Dialog, Modal) braucht einen
echten Fokus-Trap im `keydown`-Handler, keine reine ARIA-Annotation. Beim Implementieren
**vor** dem ersten Test alle Tab-Branches enumerieren, nicht nur den Happy Path:
1. Tab am letzten fokussierbaren Element → zurück zum ersten.
2. Shift+Tab am ersten fokussierbaren Element → zum letzten.
3. Shift+Tab, während der Fokus noch auf dem Container selbst liegt (Zustand direkt nach dem
   Öffnen, bevor ein Kind fokussiert wurde).
4. Tab/Shift+Tab, während der Fokus komplett aus dem Container entwichen ist (z. B.
   Screenreader-Navigation auf ein verdecktes Element dahinter) → zurück ins Containment.
Jeder Branch bekommt einen eigenen Test (analog zur Exhaustiveness-Guard-Regel in
[`lessons/testing.md`](../../factory/lessons/testing.md), bis #319 in `testing-standards.md`) – sonst bleibt die Lücke bis zur Coverage-Analyse in `/test` unsichtbar,
wie hier geschehen.

### Schreib-Gate darf die Lese-Ansicht nicht mitverstecken – vorhandenes `editable`-Flag nutzen (aus #54, Review-Runde-1-Finding)

`IdentityGate` (Namenswahl vor Verzehr-Erfassung ohne Login, F7) zeigte im ersten Entwurf **vor**
der Namenswahl nur den Namens-Picker – Teilnehmerliste und laufende Summen blieben verborgen,
obwohl spec-54 AC B1 „Gültiger Link → Veranstaltung, Teilnehmerliste und laufende Summen ohne
Login sichtbar" deren Sichtbarkeit **unabhängig** von der Namenswahl forderte. Der Reflex beim
Bauen eines client-seitigen Gates vor einer bestehenden, route-neutralen Anzeige-Komponente
(hier `VerzehrErfassung`, die aus F5 bereits ein `editable`-Flag für ihren Read-only-Modus
mitbrachte) ist, das Gate als binäres Alles-oder-Nichts zu entwerfen (Picker **oder**
Komponente) – statt die vorhandene Read-only-Fähigkeit der Komponente zu verwenden.

**Regel:** Ein Gate, das nur eine **Schreib**-Fähigkeit an eine Bedingung knüpft (Login,
Namenswahl, Rolle), darf die zugehörige **Lese**-Ansicht nicht mitblockieren, wenn die Spec deren
Sichtbarkeit unabhängig davon fordert. Bringt die dahinterliegende Anzeige-Komponente bereits ein
`editable`-Flag mit, das Gate darauf abbilden (`editable={gateBedingungErfüllt &&
komponenteneigenesEditable}`) statt eine eigene, separate Verzweigung (Picker vs. Komponente) zu
bauen. Pflicht-Begleitung: ein Test, der den Zustand **vor** Erfüllung der Gate-Bedingung gegen
die tatsächlich sichtbaren Daten prüft (Liste, Summen) – nicht nur, dass „irgendetwas" gerendert
wird.

### `setState`-Updater-Funktionen müssen rein bleiben – keine Seiteneffekte darin (aus #183, Review-Runde-1-Finding)

`FokusListe.toggle` rief `setOpenId((current) => { if (current === id) return null; if (editable)
writeZielId(token, id); kartenRefs.current.get(id)?.scrollIntoView?.(...); return id; })` auf. Die
Updater-Funktion berechnete nicht nur den nächsten State, sondern löste **Seiteneffekte** aus
(`writeZielId` schreibt localStorage + feuert ein Event, `scrollIntoView` mutiert das DOM). React
darf Updater-Funktionen unter StrictMode/Concurrent-Rendering **mehrfach** aufrufen (Render-Phase,
nicht Commit-Phase) – die Effekte liefen dadurch potenziell doppelt, und `writeZielId`s Event löste
ein Update in einer **anderen** Komponente während der Render-Phase der ersten aus. Der Reflex,
einen zusammengesetzten Zustandsübergang (State + Persistenz + Scroll) in einer einzigen
`setX((prev) => …)`-Closure zu bündeln, wirkt kompakt, verletzt aber die React-Reinheitsgarantie
für Updater.

**Regel:** Ein `setState`-Updater (`setX((prev) => ...)`) berechnet **ausschließlich** den nächsten
State-Wert – keine I/O, kein `scrollIntoView`, kein Event-Dispatch, kein Aufruf von Funktionen mit
Seiteneffekten. Braucht ein Zustandsübergang begleitende Effekte, diese in eine benannte Funktion
auslagern, die die Effekte **im Event-Handler** ausführt und danach `setState` mit einem reinen
Wert aufruft:
```ts
// Falsch: Seiteneffekte im Updater
setOpenId((current) => {
  if (current === id) return null;
  writeZielId(token, id); // Seiteneffekt im Updater
  return id;
});

// Richtig: Effekte im Handler, Updater bleibt rein
const waehleZiel = useCallback((id: string) => {
  if (editable) writeZielId(token, id);
  kartenRefs.current.get(id)?.scrollIntoView?.({ block: "start" });
  setOpenId(id);
}, [editable, token]);

const toggle = useCallback(
  (id: string) => (openId === id ? setOpenId(null) : waehleZiel(id)),
  [openId, waehleZiel],
);
```
**Review-Smell:** Enthält eine `setX((prev) => ...)`-Updater-Funktion mehr als eine
Return-Anweisung mit begleitenden Funktionsaufrufen dazwischen, ist das ein Kandidat für diese
Falle – prüfen, ob die Aufrufe reine Berechnungen sind oder Seiteneffekte auslösen. Verwandt mit
der bestehenden Regel zu `useActionState`+Inline-Toggle (aus #49): beide behandeln, wo
Seiteneffekte bei State-Übergängen hingehören (Event-Handler, nie Render-/Updater-Phase).

### Layout-abhängige DOM-Aktion nach layout-änderndem `setState` erst im nächsten Frame; sticky Header braucht `scroll-margin-top` am Ziel (aus #188)

Der in #183 eingeführte `waehleZiel` rief `setOpenId(id)` und `scrollIntoView({block:"start"})` im
**selben Event-Tick** auf. React committet den DOM zwar synchron, aber der Reflex, die scroll-
Aktion direkt danebenzuschreiben, scrollt gegen das **noch nicht reflowte** Layout: die andere
Akkordeon-Karte klappt zu, die Zielkarte auf – gemessen wurde gegen den Vorzustand, also landete
das Ziel außerhalb des Sichtbereichs (nur unterer Rand sichtbar). Zweite, unabhängige Ursache:
`scrollIntoView({block:"start"})` richtet die Zielkante an der Viewport-Oberkante aus – eine
**sticky/fixed** Leiste (`sticky top-0`) darüber verdeckt dann den Kartenkopf.

**Regel:** Eine layout-abhängige DOM-Aktion (`scrollIntoView`, `getBoundingClientRect`-Messung,
manuelles `scrollTo`), die auf ein durch `setState` **geändertes** Layout zielt, erst **nach dem
Reflow** ausführen – in `requestAnimationFrame(() => …)` (nicht synchron im Handler direkt nach
`setState`). Und: Wird per `scrollIntoView` unter einen **sticky/fixed Header** gescrollt, braucht
das Ziel ein `scroll-margin-top` in Höhe des Headers (bzw. `scroll-padding-top` am Scroll-Container,
falls einer existiert; beim Fenster-Scroll wäre das global → daher `scroll-margin` am Ziel).
Tailwind-`scroll-mt-*` ist rem-basiert und skaliert mit einem rem-basierten Header mit. Testbar in
jsdom (ohne echtes Layout): rAF capture-only stubben und prüfen, dass `scrollIntoView` **nicht**
synchron, sondern erst nach dem rAF-Flush läuft; die Offset-Klasse per `toHaveClass` belegen.

### Route-neutrale Komponente: Fremd-Layout-Offset vom Konsumenten via `className` steuern, nicht hardcoden/an fremd-semantischen Prop koppeln (aus #188, Review-Finding)

Der #188-Fix legte das `scroll-margin` (für die F7-Chip-Leiste) zunächst **in** die route-neutrale
`ZeileKarte` (`app/_verzehr/`) und knüpfte es an deren `collapsible`-Prop (`collapsible ? " scroll-mt-16"
: ""`). Kein Import-Verstoß (Codify #52 betrifft Imports), aber eine **leaky abstraction**: die
neutrale Karte kodierte eine Layout-Dimension (~3rem sticky Leiste), die es allein im F7-Kontext gibt,
und `collapsible` („einklappbar") wurde zweckentfremdet als „liegt unter einer sticky Leiste". Zudem
gleicht kein Test den Offset gegen die tatsächliche Leistenhöhe ab → stiller Drift bei späterer
Änderung der Leiste. Erst `/refactor` verschob das Wissen zum Konsumenten.

**Regel:** Ein layoutseitiger Belang, der zum **Kontext des Konsumenten** gehört (Offset für einen
sticky Header, Ränder, Grid-Placement), gehört nicht hardcoded in die route-neutrale/geteilte
Komponente und **nicht** an einen semantisch anderen Prop gekoppelt. Die Komponente nimmt eine
optionale `className`-Prop, die auf ihr Wurzel-Element gemergt wird; der Konsument gibt den konkreten
Wert vor (hier `FokusListe` → `className="scroll-mt-16"` mit Rationale-Kommentar). So bleibt der
gemeinsame Baustein frei von Fremd-Layout-Wissen (stärkt #52), und die Prop-Semantik bleibt sauber.
Unit-Test der Komponente prüft den `className`-Durchreich-Vertrag; das reale Verhalten sichert ein
Integrationstest am Konsumenten.

> **Nachtrag (aus #187, Review-Nitpick):** Dieselbe Kopplungsart tauchte erneut auf – diesmal beim
> Rand-Bleed der Chip-Leiste (`-mx-6 … px-6`, setzt ein Eltern-`p-6` voraus), nicht beim
> `scroll-mt-*`-Offset. Als Nitpick eingestuft (beide aktuellen Konsumenten nutzen `p-6`, keine
> Regression), aber noch **nicht** auf `className` umgestellt – siehe Folge-Issue (aus `/codify`
> #187 angelegt) für den Nachzieher.

### Verschieben eines route-neutralen Moduls: alte Datei löschen ist Teil des Moves, nicht optional (aus #187, Review-Eskalation Runde 1–3)

Die Task-Datei verlangte „`FokusListe` nach `app/_verzehr/` verschieben". `/implement` legte die
neue, route-neutrale Datei in `app/_verzehr/FokusListe.tsx` an, verkabelte `IdentityGate` korrekt
auf den neuen Import – ließ aber die alte `app/theke/[token]/FokusListe.tsx` (samt
`FokusListe.test.tsx` und einem `raf-stub.ts`, byte-identisch zum bereits bestehenden
`app/_verzehr/raf-stub.ts` – exakt die in #194 gewarnte Stub-Duplikation) unverändert im Baum
stehen. Nichts referenzierte die alten Dateien mehr, sie liefen aber weiter grün mit (toter,
aber lauffähiger Code) – **drei** Review-Runden lang unbemerkt, bis der Fund in Runde 1 eskaliert
und erst in Runde 4 (Commit `f5c5ca6`, `git rm`) tatsächlich behoben wurde. Der Reflex bei einem
"verschieben"-Auftrag ist, die neue Datei zu schreiben und `git status` nur auf die **neuen**
Pfade zu prüfen – nicht zu verifizieren, dass die alte Datei tatsächlich **weg** ist.

**Smell:** „Ich habe gerade eine Datei ‚verschoben' – zeigt `git status`/`git diff --stat` die
alte Datei als **gelöscht** (`D`), oder existiert sie einfach unverändert neben der neuen weiter?"

**Regel:** Bei jedem Auftrag „X nach Y verschieben" den Move nach dem Schreiben von Y sofort mit
`git status`/`git diff --stat` gegenprüfen – die alte Datei muss als `D` (deleted) erscheinen,
nicht nur ungenannt bleiben. Wo möglich `git mv alter-pfad neuer-pfad` **zuerst** ausführen und
danach den Inhalt anpassen, statt eine komplett neue Datei zu schreiben und die alte separat zu
löschen – so trackt Git die Lösch-Absicht von Anfang an und ein vergessenes `git rm` fällt sofort
in `git status` auf, statt erst im Review.

### `.map`-Key aus Anzeigefeldern statt stabilem Identifier ist eine latente Kollisionsquelle (aus #206, Review-Runde-2-Finding, zwei Personas)

`VerzehrAufschluesselung.tsx` rendert `positionen.map(p => …)` mit
`key={`${p.category}-${p.name}-${p.size}`}` – zusammengesetzt aus reinen Anzeigefeldern, weil
`VerzehrPositionDetail` (aus der route-neutralen `verzehrPositionen`-Extraktion, #206) keinen
stabilen Identifier (`catalogItemId`) trägt. Zwei distinkte Katalog-Artikel mit identischer
Kategorie+Name+Größe auf derselben Zeile (realer Fall: soft-gelöschter + neu angelegter Zwilling
gleichen Namens mit eingefrorenem COALESCE-Namen, ADR-033 D2) erzeugen denselben Key. Der Reflex
beim Rendern einer abgeleiteten/aggregierten Liste (kein DB-Entity direkt, sondern ein Value-Objekt
aus einer reinen Transformationsfunktion) ist, den Key aus den vorhandenen Anzeigefeldern
zusammenzusetzen, weil „die sehen doch eindeutig aus" – ohne zu prüfen, ob zwei Elemente dieselbe
Feldkombination erzeugen können.

**Smell:** Ein `.map`-Key ist aus mehreren **Anzeigefeldern** zusammengesetzt (String-Interpolation
`${a}-${b}-${c}`), nicht aus einem einzelnen, vom Domain-Model garantiert eindeutigen Identifier
(Primärschlüssel, UUID). Frage: „Können zwei unterschiedliche Elemente der Liste dieselbe
Feldkombination haben?" – bei abgeleiteten/aggregierten Werten (Katalog-Snapshots, Berichts-Zeilen)
oft ja, auch wenn es im Testdatensatz nicht auffällt.

**Regel:** Trägt das gerenderte Element keinen stabilen Identifier, **entweder** (a) den
Identifier bis zum Konsumenten durchreichen (hier: `catalogItemId` durch `VerzehrPositionDetail`)
– vorzuziehen, wenn die Liste sich zur Laufzeit umordnen/filtern kann – **oder** (b), wenn die
Liste nachweislich **deterministisch sortiert und nie umgeordnet** wird (statisches
Server-Rendering, kein Client-State), den Array-**Index** als Key nutzen. (b) ist der lokale,
billige Fix und in diesem Fall (native `<details>`, kein Client-JS) korrekt – bei jeder Liste mit
Reordering/Filtering/State ist (a) Pflicht, sonst verschiebt React beim Umsortieren den falschen
DOM-Knoten-State.

### Reset-Handler, der eine gültige Absendung begleiten soll, gehört an `onSubmit` des `<form>`, nicht an `onClick` des Submit-Buttons (aus #352, Review-Runde-3-Finding)

`VeranstaltungMetaForm.tsx` setzte `geaendertSeitSpeichern(false)` im `onClick` des
Speichern-Buttons, um die veraltete Erfolgsmeldung „Änderungen gespeichert." beim nächsten
Speichern auszublenden. `onClick` feuert aber **unabhängig** von der nativen
HTML-Constraint-Validierung: brach ein leeres/ungültiges Pflichtfeld die Absendung ab (kein
`submit`-Event, kein Server-Roundtrip), lief der Reset trotzdem – und die alte Erfolgsmeldung
erschien wieder über einem Formular, das gerade **nicht** gespeichert wurde. Der Reflex, einen
Button-Klick als Proxy für „wird jetzt abgesendet" zu behandeln, übersieht, dass zwischen Klick
und Submit-Event bei einem `required`-Feld eine unsichtbare Weiche liegt.

**Smell:** Ein Handler an einem `type="submit"`-Button (`onClick`) setzt State zurück, der nur
gültig ist, wenn die Absendung tatsächlich passiert – ohne dass irgendwo geprüft wird, ob das
Formular zu diesem Zeitpunkt überhaupt valide ist.

**Regel:** Zustand, der einen erfolgreichen/gültigen Submit-Versuch markieren soll, an das
`onSubmit` des `<form>` hängen, nicht an das `onClick` des Buttons – das native `submit`-Event
feuert nur, wenn die Constraint-Validierung aller `required`/`pattern`/… Felder durchkommt.
Empirisch mit einer Browser-Probe verifizieren, nicht annehmen: bei leerem Pflichtfeld feuert
`click` immer, `submit` nur bei gültigem Formular. Ein Test dafür braucht zwei Fälle mit
eigener Assertion – gültige UND ungültige Pflichtfelder (Rezidiv der Symmetrie-Lesson unten in
`lessons/testing.md`, hier erstmals in einem Bugfix statt einem Spec-AK-Paar).

### `setState` am Anfang einer Form-Action wird erst mit ihrem Ende sichtbar – „läuft gerade" aus `onSubmit` melden (aus #369, /implement-Selbstfund)

Ein Dialog sollte Escape sperren, solange eine Server Action eines Kindformulars läuft. Der Lauf
wurde zuerst **am Anfang der Action** an den Eltern-Dialog gemeldet (`onLaeuftChange(true)` vor dem
`await` in der `useActionState`-Funktion). Die Tests mit nie auflösendem Promise blieben rot: der
Dialog schloss sich trotzdem. Grund: Alles, was innerhalb einer Form-Action `setState` aufruft,
gehört zur Transition der Action und wird erst committet, wenn sie endet – ausgerechnet der
Zeitraum, den die Sperre abdecken soll. `pending` aus `useActionState` selbst ist dringlich, sieht
aber nur die Komponente, die den Hook ruft.

**Smell:** „Ich reiche den Lauf-Zustand einer Action per Callback nach oben, und der Callback wird
aus der Action selbst gerufen."

**Regel:** Den **Start** aus dem `onSubmit` des `<form>` melden (dringliches Ereignis vor der
Action, feuert nur bei gültigem Formular), das **Ende** im `finally` der Action (dort ist die
spätere Sichtbarkeit richtig und der Zähler bleibt auch bei einer werfenden Action konsistent).
Beide Hälften in einem Hook bündeln (`useSchliessendeAction` liefert `meldeStart` mit) und bei
gleichzeitig möglichen Läufen einen Zähler statt eines Booleans führen. Der Test braucht ein nie
auflösendes Promise (`new Promise<never>(() => {})`) und prüft Escape, gesperrte Schaltflächen und
die Pending-Beschriftung – ein sofort aufgelöster Mock beweist nichts.

### Verhaltensvertrag eines geteilten Bausteins in den Baustein legen, nicht in einen Konsumenten (aus #369, Review-Iteration 1/2)

Die Escape-Sperre während `pending` fiel in Iteration 1 am `ConfirmDialog` auf und wurde dort
behoben – mit einer privaten No-op-`onClose`-Attrappe. Der zweite Konsument derselben
`Dialog`-Grundlage (`TeilnehmerHinzufuegenDialog`) hatte denselben Defekt, und er war schwerer
(der Zustand liegt in den Kindern, die beim Schließen ausgehängt werden: Ablehnung geht verloren,
Doppelanlage möglich). Erst Iteration 2 fand ihn; die eigentliche Lösung war ein Prop im Baustein
(`schliessbar`).

**Smell:** „Ich behebe einen Review-Fund, der ein Verhalten des **geteilten** Bausteins betrifft, in
dem Konsumenten, in dem er auftrat."

**Regel:** Betrifft ein Fund den Verhaltensvertrag eines geteilten Bausteins (Schließen, Fokus,
Sperren), vor dem Fix alle Konsumenten auflisten (`grep` auf den Baustein-Namen) und die Regel **im
Baustein** verankern; jeder Konsument zieht dann nur den Zustand nach. Ein Fix in einem Konsumenten
ist nur richtig, wenn der Baustein bewusst keinen Vertrag dafür hat – dann gehört das in die ADR.

### Statuswechsel, der den Seitenzweig tauscht, remountet den Auslöser – Fokus-Rückgabe ins Leere (aus #371, Review-Nitpick)

`AbschlussAktion` (Abschließen/Wieder öffnen im Kopf) sitzt in zwei verschiedenen Zweigen der
Detailseite (`OffeneVeranstaltung` ↔ `AbgeschlosseneVeranstaltung`). Nach erfolgreichem Statuswechsel
wird der Auslöser neu gemountet; `returnFocusRef` zeigt auf einen entfernten Knoten, der Fokus landet
vermutlich auf `<body>`. Die E2E prüfte den Fokus nur nach „Abbrechen", nicht nach Erfolg.

**Smell:** Ein Dialog-Auslöser steht in einem Teilbaum, den genau die bestätigte Aktion austauscht.

**Regel:** Löst die bestätigte Aktion einen Zweigwechsel aus, der den Auslöser unmountet, Fokus-Rückgabe
für den **Erfolgsfall** gesondert festlegen (z. B. Fokus auf die Rückmeldung/Überschrift) und testen –
„Fokus zurück an den Auslöser" gilt nur für Abbrechen. Offen, gebündelt in #372.

### Nativer Popover: `aria-expanded` ist kein DOM-Attribut, jsdom kennt die API nicht (aus #374)

**Smell:** Ein Konto-Menü per `popover` + `popovertarget` hat keine eigene Fokus-/Öffnen-Logik. Chromium leitet
`aria-expanded` des Auslösers nur in den Accessibility-Baum ab, nicht ins DOM. Playwrights `getByRole({ expanded })`
kennt das nicht, jsdom kennt die Popover-API gar nicht.

**Regel:** Unit-Tests prüfen nur Attribute und Verdrahtung (`popover`, `popovertarget`, `id`-Bezug). Öffnen, Escape
und Expanded-Zustand gehören in Playwright und werden dort über den echten AX-Baum (CDP) gelesen, in beiden
Richtungen (offen = `true`, nach Escape = `false`). Ein DOM-Attribut-Assert wäre grün aus dem falschen Grund.

### Refactor: Klassen aus gegateten Dateien in eine neue Datei ziehen → neue Datei ins Farb-Gate (aus #374, Review-Runde-2-Finding)

**Smell:** `focusClass`/`headerClass`/`iconButtonClass` wanderten aus drei Dateien in `UI_TOKEN_FILES` nach
`headerStyles.ts` – die neue Datei stand nicht in der Liste, eine rohe Farbe dort wäre in alle drei Kopfzeilen
durchgerutscht. Zusätzlich blieb eine handgeschriebene Kopie der Fokus-Klassen in `PublicHeader` stehen.

**Regel:** Wer Konstanten/Klassen aus einer gegateten Datei extrahiert, trägt die Zieldatei im selben Commit in
`eslint/ui-token-files.mjs` ein (vorher „nicht enthalten"-Tests greppen, Lesson #371) und greppt danach alle
Konsumenten auf verbliebene Handkopien.

**Rezidiv (#419):** Auch ein aus der Seite herausgezogenes **Markup** (`<ul className=…>` → `ZeilenListe.tsx`) fällt so aus dem
Gate, nicht nur benannte Klassen-Konstanten.

### `<form action>` setzt das Formular auch nach einer Ablehnung zurück – Dialog mit Fehler im Dialog braucht `onSubmit` + `startTransition` (aus #373, AK1.4)

**Smell:** React 19 leert ein per `action` abgeschicktes Formular nach Ende der Action, auch wenn sie eine
Fehlermeldung liefert. Der Nutzer verliert im Dialog seine Eingaben (Spec: „Fehler bleibt im Dialog, Eingaben bleiben").

**Regel:** Formulare, deren Fehlerfall die Eingaben behalten muss, schicken per `onSubmit` + `startTransition` ab
(`FormularDialog`); `<form action>` nur, wenn der Reset gewollt ist. Test mit abgelehnter Action und Wert-Assertion.

### Schließen-Aktion eines Dialogs: Fokus-Ersatzziel von Anfang an (Rezidiv #371, aus #373, Review-Iteration 1 W1)

**Smell:** „Anlegen" im Leerzustand lässt die Liste erscheinen; der Auslöser (Leerzustand-Button) verschwindet, der Fokus
fällt auf `<body>`. Genau der in #371 beschriebene Fall – er wurde erst im Review gefunden, obwohl die Lesson existierte.

**Regel:** Bei jedem Dialog, dessen Erfolg den Auslöser unmountet (Leerzustand → Liste, Kategorie-/Statuswechsel), beim
Bauen `useFormularDialog(ersatzFokusId)` nutzen (nur nach Erfolg und nur bei Fokus auf `<body>`) und den Erfolgsfall
mit Positions- und Fokus-Assertion testen. Ein Hook, der neben einem bestehenden ähnlichen entsteht (#373 W2:
`useDialogFormular` kopierte `useSchliessendeAction` mit falscher Begründung), wird vorher gegen diesen abgeglichen und
route-neutral in `app/components/` abgelegt, nicht im Feature-Ordner.

### Overlay außerhalb eines modalen `<dialog>` ist verdeckt und inert – Portal in den offenen Dialog (aus #372, /implement-Selbstfund)

**Smell:** Der Toast „Einstellungen gespeichert" lag im `<body>`, der Dialog „Einstellungen" bleibt nach dem Speichern
offen (ADR-056 D3). Ein modaler `<dialog>` liegt im Top-Layer und macht den Rest der Seite inert: der Toast war verdeckt,
„×" nicht anklickbar. `toBeVisible()` meldete trotzdem grün (die Box hat Größe, Playwright prüft keine Überdeckung).

**Regel:** Jedes seitenweite Overlay (Toast, Snackbar) muss auch bei offenem modalem Dialog bedienbar sein – hier rendert
`Toaster` per Portal in den zuletzt geöffneten `dialog[open]`. Nachweis nur über einen **Klick** auf ein Bedienelement des
Overlays plus Screenshot, nie über `toBeVisible()` allein; Mutationsbeleg: Portal abschalten → E2E rot („intercepts
pointer events").

### Erfolgs-Fokus-Vertrag in zwei Hooks kopiert (Rezidiv #373, aus #372, Review-Iteration 1/2)

**Smell:** `useBestaetigung` und `useFormularDialog` trugen wortgleich „Erfolgsmarke zurücksetzen/setzen + schließen";
nur das Aushängen-Ende war geteilt. Gefunden erst im Review (Iteration 2 Nitpick), obwohl Lesson #373 das Abgleichen
verlangt; Auflösung in `/refactor` (`useErsatzFokus.ts`).

**Regel:** Entsteht ein zweiter Hook mit derselben Zustandsmaschine, den **ganzen** Vertrag (nicht nur das letzte Stück)
in einen gemeinsamen Helfer ziehen, bevor der zweite Hook fertig ist – und den Helfer nie aus einer Komponenten-Datei
exportieren, sondern als eigenes Modul in `app/components/` ablegen.

### Schrittwechsel im selben Dialog: Fokus explizit setzen, `autoFocus` greift nur beim Mount (aus #404, Review-Iteration 1 W1)

Der Dialog „Teilnehmer hinzufügen" wechselt zwischen Auswahl und „Teilnehmer anlegen", ohne zu schließen. React-`autoFocus`
wirkt nur beim Mount des Elements; im schon offenen Dialog blieb der Fokus nach dem Schrittwechsel auf dem entfernten
Auslöser bzw. am Dialog-Anfang. Der erste Wurf hatte weder für „Anlegen" (→ Namensfeld) noch für „← Zur Auswahl"
(→ Absprung-Knopf) einen Fokus-Test; zwei weitere Zweige (Leer-Zweig, erneutes Öffnen nach Zurück) fielen erst in
Iteration 2 auf.

**Regel:** Wechselt ein Dialog den Schritt, ohne zu schließen, den Fokus je Richtung per Ref/Effekt setzen und je Richtung
testen – plus Gegenprobe „beim Öffnen **nicht**" (Reset beim erneuten Öffnen) und jeden Zweig, der den Absprung-Knopf
nicht rendert (Leer-Zweig). Fokus-Tests per Mutation belegen (Zeile entfernen → genau dieser Test rot). Ergänzt #371/#373.

### Ersatz-Fokusziel kann in einem zugeklappten `<details>` liegen – dann den `<summary>` fokussieren (aus #405, /implement-Selbstfund)

**Smell:** Ein Statuswechsel („Deaktivieren") verschiebt die Zeile in die Gruppe „Deaktiviert", die als `Aufklapper` zugeklappt
startet. `useErsatzFokus` fokussierte die stabile Zeilen-`id`, die Zeile ist im zugeklappten `<details>` aber nicht
fokussierbar – der Fokus fiel auf `<body>`. jsdom kennt das nicht; sichtbar wurde es erst im Browser.

**Regel:** Kann das Ersatzziel in einem zugeklappten `<details>` landen, auf dessen `<summary>` ausweichen (im Baustein
`useErsatzFokus`, nicht im Konsumenten) und beide Richtungen testen (zu → Kopf, offen → Zeile). Nachweis zusätzlich per
Playwright mit Gegenprobe (Fallback entfernen → E2E rot). Ergänzt #371/#373.

### Props vorab destrukturieren, wenn `props` einen Ref trägt (`react-hooks/refs`) (aus #405, /implement-Selbstfund)

**Smell:** `ListenZeile` (diskriminierte Union `href` | `onOeffnen`, Prop `ausloeserRef`) las `props.x`; `react-hooks/refs`
meldete jeden Prop-Zugriff als Ref-Zugriff während des Renders, weil das `props`-Objekt einen Ref enthält.

**Regel:** Bei Komponenten mit Ref-Prop die Props im Funktionskopf destrukturieren, nie `props.x` im Rumpf lesen. Bei einer
Union dafür `never`-Gegenstücke für alle Props der jeweils anderen Betriebsart deklarieren und den Typ-Wächter per
`@ts-expect-error`-Test belegen (`tsc` prüft ihn).

### Rezidiv #369: Lauf-Sperre im Baustein nur für den auffälligen Eintrag – Geschwister-Einträge übersehen (aus #406, Review-Iteration 1/2)

**Smell:** `AktionsMenue` schloss während einer laufenden Erstatten-Action (AK3.4: Ablehnung muss im Menü sichtbar
bleiben). Der Fix in Iteration 1 sperrte nur den Erstatten-Eintrag; „Bearbeiten"/„Löschen" schlossen das Menü weiterhin
und ließen die Ablehnung verpuffen – erst Iteration 2 fand es. Lesson #369 (Vertrag in den Baustein) war bekannt, wurde
aber nur auf den Auslöser des Befunds angewandt.

**Regel:** Betrifft ein Befund „während der Aktion X ist Y erlaubt/gesperrt", die Sperre im Baustein für **alle**
Interaktionsflächen gleichen Typs lösen (hier Kontext → jeder `MenueEintrag`), nicht pro Eintrag im Konsumenten. Test
als `it.each` über alle Einträge, je Richtung (gesperrt/freigegeben nach Laufende).

### Neuer Sonderzweig in einer Komponente mit mehreren Betriebsarten: Texte für alle Betriebsarten ableiten (aus #420, Review-Iteration 1 W1)

**Smell:** Der „keine Teilnehmer"-Zweig von `AuslageForm` bekam ein deaktiviertes „Erfassen" als hart kodiertes Literal. Das
Formular dient aber auch dem Bearbeiten – dort stand dann ebenfalls „Erfassen" statt „Speichern". Die Spec nannte nur den
Anlege-Fall; erst `/review` fand die zweite Betriebsart.

**Regel:** Führt ein Task einen Sonderzweig (leer, gesperrt, Fehler) in eine Komponente mit mehreren Betriebsarten ein, die
betriebsartabhängigen Texte aus **einer** Hilfsfunktion für beide Zweige holen (hier `primaerBeschriftung(bearbeiten)`), keine
Literale im Sonderzweig. Vor dem Schreiben die Betriebsarten per Prop-Grep (`bearbeiten`, `initial…`) aufzählen und je
Betriebsart einen Test für den Sonderzweig anlegen.

### Rückfall für eine fehlende Browser-API: verbergen per CSS, Unit-Tests laufen dann im Rückfall (aus #495, ADR-068)

**Was passiert ist:** Safari unter iPadOS 16.7 zeigte das Konto-Menü dauerhaft offen. Der Stand aus #374 setzte die
Popover-API voraus; kein Test stellte ihr Fehlen nach.

**Regel:**
- Das Ausblenden liegt im CSS (`not-supports-[selector(…)]`), damit es schon vor der Hydration wirkt. Die Erkennung im
  Code nutzt `useSyncExternalStore` mit Server-Wert „unterstützt“.
- `aria-expanded` und `onClick` nur im Rückfall setzen; im nativen Weg überschrieben sie den Browser.
- **Ergänzt die #374-Lesson:** jsdom kennt die API nicht, Unit-Tests durchlaufen also den **Rückfall**. Den nativen Weg
  im Test durch Setzen der Eigenschaft am Prototyp nachstellen; sein echtes Verhalten bleibt Playwright-Sache.
- Neue Plattform-APIs gegen die Browser-Mindestversion der ADR prüfen (ADR-057, ADR-061).

### Zurückgehaltener Serverwert: auch die zurückgenommene Eingabe prüfen (aus #502, Review-Nitpick)

**Smell:** Das Feld „Erhalten“ hält neue Serverdaten zurück, solange eine Eingabe läuft. Tippt A „8“, erhält dann 5,00 €
aus einem anderen Gerät und leert das Feld wieder, läuft keine Eingabe mehr – das Feld bleibt trotzdem leer. Überschrieben
wird nichts (der Konfliktschutz greift beim Speichern), die Anzeige ist aber veraltet. In #502 bewusst so belassen.

**Regel:** Hält ein Zustand Serverwerte während einer Eingabe zurück, die Übergangstabelle um den Fall „Eingabe
zurückgenommen“ ergänzen und entscheiden, ob der zurückgehaltene Wert dann übernommen wird. Die Entscheidung in ADR oder
Spec festhalten und mit einem Reducer-Test belegen.
