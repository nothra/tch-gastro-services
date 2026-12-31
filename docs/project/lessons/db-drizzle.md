# Lessons: Datenbank & Drizzle

> Ausgelagerte `/codify`-Learnings (Volltext) zu **Drizzle ORM, Migrationen, IDOR, Soft-Delete, Joins, guarded UPDATE, Zod-Obergrenzen**.
> **Nicht** `@import`-geladen (Factory-ADR-037) – bei Bedarf gezielt lesen. Kanonische Quelle je
> Regel ist der jeweilige Eintrag hier; im @import-Pfad (`PROJECT-CONTEXT.md`) steht nur eine Index-Zeile.
> Neue Learnings kommen hierher (nicht in den @import-Pfad) – siehe `/codify` + Factory-ADR-037.

### `ORDER BY` über eine nicht eindeutige Spalte braucht einen Tie-Breaker (aus #273)

**Was passiert ist:** `listZeilen` sortierte nur nach `anzeigename`. Postgres darf gleichnamige Zeilen dann in jeder
Reihenfolge liefern, etwa nach einem `UPDATE` vertauscht. Die im Client eingefrorene Reihenfolge hatte das verdeckt.

**Regel:** Das `orderBy` einer angezeigten Liste endet auf `id`. Wer eine clientseitig festgehaltene Reihenfolge entfernt
oder lockert, prüft zuerst, ob die Server-Sortierung eindeutig ist.

### Drizzle-Migration bei Enum-Wert-Wechsel / Spalte→Array (aus #48)

Zwei Fallen: (1) `drizzle-kit generate` braucht bei mehrdeutigen Spalten-Änderungen einen
**interaktiven Prompt** (rename vs. create) und **hängt** in Non-TTY (CI/Pipeline). (2) Postgres
kann Enum-Werte nicht entfernen und eine Enum-Spalte nicht nach `Enum[]` casten → das generierte
SQL ist dann **inkohärent** (ALTER auf eine noch nicht existierende Spalte).

**Regel:** Prompt per `expect`/PTY beantworten (Default „create column" ist meist korrekt). Bei
Enum-Wert-Änderung/Enum→Enum[] das generierte SQL durch **drop-and-recreate** ersetzen (Spalte →
Type droppen → Type neu → Spalte neu), den **von drizzle-kit generierten Snapshot behalten**, und
die Migration **lokal gegen eine Wegwerf-DB** verifizieren (`0000→…→n` grün). Nur zulässig, solange
kein Prod-Datenbestand betroffen ist.

**Ergänzung ALTER TYPE RENAME VALUE: Deploy-Reihenfolge (aus #120, Security-Hinweis):**
`ALTER TYPE … RENAME VALUE` (`0007`) ist der korrekte, verlustfreie Weg für einen **reinen
Enum-Wert-Umbenennung** (kein drop-and-recreate). Aber: Die Migration **muss vor dem Code-Deploy**
laufen. Deployed der Code zuerst (referenziert `veranstalter`), während die DB noch `abrechner`
führt, verlieren alle Owner sofort den Zugriff (fail-closed, kein Escalation-Risiko, aber Lockout
bis zum nächsten Token-Refresh). Reihenfolge: **1. Migration → 2. Code-Deploy**. Sicherstellen,
dass Vercel/CI-Migrate-Step vor dem Build/Promote-Step liegt.

### Drizzle UPDATE/DELETE: `.returning()` liefert `T | undefined`, nicht `T` (aus #50, Refactoring-Finding)

`db.update(…).returning()` gibt `Promise<T[]>` zurück. Trifft der `WHERE`-Ausdruck keine Zeile,
ist das Array leer – `const [updated] = …` liefert dann `undefined`. Wer die Funktion als
`Promise<T>` deklariert, lügt gegenüber dem Compiler und allen Konsumenten.

**Regel:** `update()`- und `delete()`-Funktionen mit `.returning()` deklarieren ihren
Rückgabetyp als `Promise<T | undefined>`. `insert()`-Funktionen dürfen `Promise<T>` zurückgeben
(der Row ist nach erfolgreichem INSERT garantiert vorhanden):
```ts
// Richtig:
export async function updateTeilnehmer(id: string, data: TeilnehmerData): Promise<Teilnehmer | undefined> {
  const [updated] = await db.update(teilnehmer).set(data).where(eq(teilnehmer.id, id)).returning();
  return updated;
}
// Falsch: Promise<Teilnehmer> – undefined bei no-match unsichtbar für den Compiler
```

### Zod-Schema: Obergrenze für Integer-mapped Inputs fehlt (aus #49, Security-Hint)

Regex-basierte Preis-Validierung (`/^\d+([.,]\d{1,2})?$/`) prüft das **Format**, aber nicht
die **Größe**. Ein Verwalter kann `99999999999` eingeben – Zod akzeptiert, `parseEuroToCents`
liefert > `int4`-Maximum (2 147 483 647), der `INSERT`/`UPDATE` schlägt mit einem generischen
Postgres-`numeric value out of range`-Fehler fehl. Dieser Error-Code wird nicht als
Unique-Violation erkannt und re-geworfen → unbehandelter 500, kein Nutzer-Hinweis.

**Regel:** Jedes Zod-Feld, das auf eine PostgreSQL-`int4`-Spalte mappt, braucht nach dem
`.transform(...)` ein explizites Limit:
```ts
z.string()
  .transform(parseEuroToCents)
  .refine((c) => c <= 2_147_483_647, "Preis ist zu hoch.")
```
Analog für andere Integer-Felder (z. B. `sortOrder`): `.max(2_147_483_647)` oder ein
domänen-sinnvolles Maximum. Ohne Obergrenze ist der DB-Overflow die einzige Fehlergrenze –
fail-open für den Nutzerfeedback-Weg.

**Erweiterung auf `text`-Spalten (aus #50, Security-Hint):** Bei Postgres-`text` gibt es keine
DB-seitige Grenze – überlange Eingaben landen ohne Fehler in der DB. Auch wenn die Bedrohungs-
oberfläche niedrig ist (nur authentifizierte Verwalter), fehlt jede Nutzerrückmeldung. **Regel:**
Jedes Zod-String-Feld auf einer `text`-Spalte erhält eine domänen-sinnvolle Obergrenze:
```ts
z.string().trim().min(1, "…").max(200, "Name ist zu lang.")
```
Faustregel: Displaynamen 200, Freitext 1000, URLs/Keys nach Domäne.

### IDOR: Data-Layer DELETE/UPDATE müssen Parent-ID einschließen (aus #51, Security-Finding)

`removeZeile(zeileId)` filterte nur über `zeile.id` – ohne Bindung an die übergeordnete
`veranstaltungId`. Ein manipulierter Request mit einer offenen Veranstaltung konnte über die
offene Action-Grenze eine Zeile aus einer **anderen** Veranstaltung oder Theke löschen (IDOR).
**Fix:** Signatur `removeZeile(zeileId, veranstaltungId)`, Delete via
`and(eq(id, zeileId), eq(veranstaltungId, veranstaltungId))`.

**Regel:** Jede DELETE- oder UPDATE-Operation auf einer Zeilen-Tabelle (mit FK-Bezug auf einen
Parent) **muss den Parent-Key im WHERE einschließen** – nicht nur den Primärschlüssel der Zeile.
Nur `id` als Filterbedingung ist ein IDOR-Risiko, auch wenn RBAC auf Action-Ebene greift.
Pflicht-Begleitung: Integrationstest, der belegt, dass bei `veranstaltungId`-Mismatch `undefined`
zurückkommt und die fremde Zeile unverändert bleibt.

### Soft-Delete: `active`-Prüfung nach jedem Laden by ID (aus #51, Review-Finding)

`getTeilnehmer(id)` gab soft-gelöschte Teilnehmer (`active = false`) ohne `WHERE active = true`
zurück. Die aufgerufene Action (`addZeileAction`) prüfte `active` nicht → ein manipulierter
Request konnte einen inaktiven Teilnehmer in eine Veranstaltung eintragen, obwohl die UI ihn
nicht anzeigt.

**Regel:** Jede Funktion, die eine Entität per `id` lädt und das Ergebnis anschließend in einer
Schreiboperation nutzt, prüft explizit auf `active`:
```ts
const person = await getTeilnehmer(teilnehmerId);
if (!person || !person.active) return { error: "Teilnehmer nicht gefunden." };
```
Alternativ: `active = true` bereits im Query (z. B. `and(eq(id, …), eq(active, true))`).
Nie darauf vertrauen, dass die UI nur aktive Entitäten anzeigt – die Action ist die Grenze.

### Orphan-sichere Joins: Snapshot-Referenz kann verschwinden, auch wenn die Business-Entity bleibt (aus #53, Review-Finding K1)

`listAuslagen` jointe anfangs per **INNER JOIN** auf `veranstaltung_zeile`, nur um den
Anzeigenamen zu snapshotten. `auslage` hat aber **keinen** FK auf `zeile` – der Bezug läuft
implizit über `teilnehmerId`. Wird die Zeile gelöscht (Teilnehmer aus der Veranstaltung entfernt),
aber die zugehörige `auslage` bleibt bestehen (kein Cascade von dort), verschwand sie durch das
INNER JOIN **still** aus Übersicht, Summen und der F8-Kassenabrechnung – ein stiller
Kassen-Datenverlust, obwohl der Datensatz selbst unverändert in der DB stand.

**Regel:** Bezieht eine Tabelle einen reinen Anzeigewert (Name, Snapshot) über einen JOIN aus
einer **anderen** Tabelle, die unabhängig von der eigenen Zeile gelöscht werden kann (kein
`onDelete: cascade` **von dort auf diese Zeile**), muss der JOIN ein **LEFT JOIN** mit
`COALESCE`-Fallback auf eine stabilere Quelle sein (hier: `teilnehmer.name`, `onDelete: no
action`, nie hart gelöscht) – nicht ein INNER JOIN. Faustregel: Ein INNER JOIN auf eine Tabelle,
die nicht die Existenzgrundlage der eigenen Zeile ist, ist ein Kandidat für stillen Datenverlust
in Listen/Summen/nachgelagerten Abrechnungen. Pflicht-Begleitung: Integrationstest, der die
referenzierte Zeile löscht und prüft, dass der Eintrag weiterhin sichtbar/summenwirksam bleibt
(Fallback-Name) – siehe `should_keepAuslageVisibleWithFallbackName_when_zeileDeleted`.

### Guarded UPDATE bei Status-Transition-Actions: `undefined`-Rückgabe auswerten, nicht `{ok:true}` annehmen (aus #55, Review-Runde-1-Finding W1)

`setStatusAction` rief `abschliessenVeranstaltung`/`wiedereroeffnenVeranstaltung` auf – beide
Data-Layer-Funktionen guarden ihr UPDATE mit `WHERE status = <erwarteter-alt-Status>`, um einen
nebenläufigen Doppel-Abschluss zu verhindern (TOCTOU-Schutz). Der erste Entwurf der Action prüfte
den Rückgabewert nicht und gab bei einem nebenläufigen Zweitaufruf (0 betroffene Zeilen, Funktion
liefert `undefined`) trotzdem `{ ok: true }` zurück – der Nutzer bekam ein irreführendes Erfolgs-
Feedback für einen Vorgang, der real nichts verändert hat. Direkte Anwendung der bestehenden Regel
„`.returning()` liefert `T | undefined`" (#50) auf die **Aufrufer**-Seite: der Typ allein verhindert
den Bug nicht, wenn der Aufrufer den `undefined`-Fall nicht auswertet.

**Regel:** Jede Action, die eine guarded-Write-Data-Layer-Funktion aufruft, behandelt `undefined`
bzw. die leere Liste als Fehler, nie als Erfolg. Hat der Guard mehr als eine Bedingung, steht die
Ursache damit **nicht** fest: Stand neu lesen und danach die Meldung wählen (seit #387, ADR-066 D6).
`abschliessenVeranstaltung` liefert `undefined` auch, wenn inzwischen wieder eine Zeile offen ist,
nicht nur bei „bereits abgeschlossen":
```ts
const updated = await abschliessenVeranstaltung(id);
if (!updated) return { error: await ursacheNachNeuemLesen(id) }; // Skizze
return { ok: true };
```
Pflicht-Begleitung: ein Test, der die Data-Layer-Funktion zweimal hintereinander aufruft und die
**tatsächliche** Semantik dokumentiert (z. B. Ereignis-Log-Länge), statt sie zu kaschieren.

### Neue Mehrfach-Write-Funktion nutzt `db.transaction()` direkt statt `runAtomic` – Treiber-Inkompatibilität nur in Produktion sichtbar (aus #345, Review-Runde-2-Finding, Architektur-Fokus)

`duplicateCatalog` (`db/catalog.ts`) legte einen neuen Katalog an und kopierte dessen Artikel in
einem `db.transaction(async (tx) => {...})`-Block – lokal/in CI grün, weil die
Integrationstests über node-postgres laufen, das `.transaction()` echt unterstützt. Der in
INT/PRD verwendete Neon-HTTP-Treiber (`db/index.ts`, ADR-014) wirft bei `.transaction()` jedoch
`"No transactions support in neon-http driver"` (`node_modules/drizzle-orm/neon-http/session.js`)
– **AK2 wäre in der Zielumgebung bei jedem Aufruf fehlgeschlagen**, obwohl alle lokalen/CI-Tests
grün waren. Genau für diesen Fall existiert bereits die projektweite Klammer `runAtomic`
(`db/atomic.ts`, etabliert für `abschliessenVeranstaltung` in `db/veranstaltung-status.ts`, ADR-033 D3):
sie wählt zur Laufzeit `.batch()` (neon-http) oder `.transaction()` (node-postgres). Weder die
ursprüngliche Implementierung noch Review-Runde 1 noch der Backend/Logik-Teil von Review-Runde 2
fanden das – nur der dedizierte Architektur-Review-Fokus, weil er gezielt auf
Treiber-/Infrastruktur-Kompatibilität statt nur auf Fehlerbehandlungs-Korrektheit prüfte.

**Smell:** „Meine neue Data-Layer-Funktion schreibt in **mehr als eine Tabelle/Zeile** und muss
dafür atomar sein – rufe ich dafür `db.transaction()` direkt auf dem importierten `db`-Objekt
auf, oder nutze ich `runAtomic` (`db/atomic.ts`)?" Ein reiner Integrationstest gegen die lokale
Dev-DB (node-postgres) kann diesen Fehler **nicht** aufdecken, weil node-postgres
`.transaction()` echt unterstützt – nur ein gezielter Mock-Test gegen den Neon-HTTP-Codepfad
(oder ein dedizierter Architektur-Review mit Treiber-Kenntnis) findet ihn.

**Regel:** Jede neue Data-Layer-Funktion in `db/`, die mehr als ein Insert/Update/Delete atomar
zusammenfassen muss, ruft ausschließlich `runAtomic` (`db/atomic.ts`) auf – nie `db.transaction()`
direkt auf dem `db`-Export. Ist eine ID vor der Ausführung nötig (z. B. für einen FK-Bezug
zwischen zwei Inserts derselben Batch), sie **vorab client-seitig** erzeugen (`crypto.randomUUID()`,
analog `$defaultFn` in `db/schema.ts`) statt aus dem `.returning()`-Ergebnis eines vorherigen
Statements zu lesen – `runAtomic`s Neon-Zweig (`.batch()`) erlaubt keine Cross-Query-Abhängigkeit
innerhalb derselben Batch (non-interactive). Pflicht-Begleitung: ein gezielter Mock-Test analog
`db/catalog.duplicateCatalog-driver.test.ts`, der beweist, dass `runAtomic` aufgerufen wird und
`db.transaction()` nicht – ein reiner Integrationstest über node-postgres reicht nicht. Bei
`/review` gehört „nutzt eine neue Mehrfach-Write-Funktion `runAtomic` statt `db.transaction()`
direkt?" explizit auf die Architektur-Checkliste (Perspektive „Architektur & Konsistenz"), nicht
nur implizit über Schicht-/Pattern-Konsistenz.

### Serverseitig-fix → client-gelesenes Feld öffnet neue DB-Fehlerklassen, die der bestehende Error-Translation-Wrapper nicht abdeckt (aus #345, Security-Review-Hinweis)

Vor #345 war `catalogId` bei `createItem(STANDARD_CATALOG_ID, ...)` serverseitig fix verdrahtet –
ein FK-Fehler auf `catalog_item.catalog_id` war strukturell unmöglich. Mit #345 liest
`createCatalogItemAction` (`app/verwaltung/katalog/actions.ts`) denselben Wert erstmals aus einem
**clientseitigen** Hidden-Field in `FormData`. `runWithUniqueCheck`/`isUniqueViolation` fängt
weiterhin nur SQLSTATE `23505` (Unique-Violation) ab; ein nicht existierender `catalogId`-Wert
löst beim `INSERT` stattdessen eine Fremdschlüssel-Verletzung (`23503`) aus, die ungefangen bis
zum Client durchschlägt (unbehandelter 500 statt einer Nutzermeldung wie „Katalog nicht
gefunden."). Kein Autorisierungsproblem in diesem Fall (jeder `verwalter` darf jeden Katalog
verwalten, spec-345), aber ein neues, bis dahin unerreichbares Fehlerbild. Als Issue
[#353](https://github.com/nothra/tch-gastro-services/issues/353) getrackt (Label `bug`,
funktionaler Defekt mit reproduzierbarem Auslöser).

**Smell:** „Ein Feld, das bisher serverseitig fix gesetzt war (Konstante, `STANDARD_...`,
hartcodierter Parameter), wird mit dieser Task erstmals aus `FormData`/einem Client-Wert
gelesen und dient weiterhin als FK-Bezug in einem `INSERT`/`UPDATE` – welche neuen
Postgres-Fehlerklassen (nicht nur `23505`) kann ein **ungültiger** Wert jetzt auslösen, die der
bestehende Error-Translation-Wrapper (`runWithUniqueCheck`/`isUniqueViolation`) nicht kennt?"

**Regel:** Wechselt ein Feld, das eine Fremdschlüssel-Spalte befüllt, von „serverseitig fix" auf
„aus einem Client-Wert gelesen" (auch wenn es weiterhin korrekt als Parent-Key im `WHERE`/`INSERT`
gebunden wird, Kern-Kurzregel 2), prüfen, ob der bestehende Error-Wrapper auch die dadurch neu
erreichbare FK-Violation (`23503`) abdeckt – nicht nur die bereits gehandhabte Unique-Violation
(`23505`). Fehlt die Abdeckung, entweder im selben PR ergänzen (zweiter abgefangener Code neben
`23505`, eigene Nutzermeldung) oder – wenn das Risiko nachweislich gering ist (keine
Autorisierungslücke, nur ein unschöner 500 bei einer manuell verfälschten Anfrage) – bewusst als
Folge-Issue auslagern, statt es unkommentiert stehen zu lassen.

### Zweiter Fehler-Übersetzungs-Wrapper um einen einzelnen DB-Call: Catch-Scope exakt auf den riskanten Aufruf begrenzen (aus #353, Review-Runde-1-Finding)

Beim Umsetzen der oben dokumentierten Regel (FK-Violation neben Unique-Violation abfangen)
wickelte der erste Entwurf in `createCatalogItemAction` einen `try/catch` um den **gesamten
restlichen Funktionskörper** – den `createItem`-Aufruf, den anschließenden
`revalidatePath`-Aufruf und den finalen `return { ok: true }` – statt nur um den einen riskanten
DB-Aufruf. Ein (praktisch unwahrscheinlicher, aber möglicher) Fehler aus `revalidatePath` oder
einem künftig dort ergänzten Schritt hätte dieselbe FK-Violation-Prüfung durchlaufen und wäre
fälschlich als „Katalog nicht gefunden" gemeldet worden – obwohl der Schreibvorgang selbst
bereits erfolgreich war. Erst `/review` fand das, nicht die ursprüngliche Implementierung.

**Smell:** „Mein neuer `try/catch` um einen DB-Aufruf reicht bis nach dessen Ergebnis-Auswertung
hinein und schließt Folge-Schritte (Cache-Revalidierung, weitere Aufrufe, den Erfolgs-Return)
mit ein, statt mit dem Auswerten des DB-Ergebnisses zu enden?"

**Regel:** Ein zweiter, spezifischer Error-Translation-Wrapper (analog zu `runWithUniqueCheck`)
fängt ausschließlich den einen riskanten DB-Aufruf ab, den er behandeln soll – nie zusätzlich
unabhängige Folge-Schritte der aufrufenden Funktion. Den riskanten Aufruf dafür in eine eigene
kleine Funktion extrahieren, die selbst `try/catch` macht und ein zum bestehenden
`UniqueCheckOutcome<T>`-Muster passendes Ergebnis zurückgibt; die aufrufende Action wertet nur
noch dieses Ergebnis aus (`if (!outcome.ok) return outcome.state;`), Revalidierung/Folge-Schritte
stehen **außerhalb** jedes bekannten Catch-Bereichs:
```ts
async function createItemOrCatalogNotFound(catalogId: string, data: CatalogItemData) {
  try {
    return await runWithUniqueCheck(() => createItem(catalogId, data));
  } catch (error) {
    if (isForeignKeyViolation(error)) return { ok: false, state: { error: CATALOG_NOT_FOUND } };
    throw error;
  }
}
// Aufrufer: outcome auswerten, dann erst revalidatePath/weitere Schritte – außerhalb des Catches.
```

### Wegwerf-E2E-Verifikation gegen den lokalen Dev-Server pollutiert dieselbe (geteilte) Dev-DB, gegen die DB-Integrationstests laufen (aus #346, /test-Selbstfund)

Der `/implement`-Schritt aus #346 folgte korrekt der Empfehlung, AK1–AK4/AK6 zusätzlich manuell
über einen Wegwerf-Playwright-Spec gegen den lokal gestarteten Dev-Server durchzuspielen (Spec
selbst bewusst nicht committet, siehe `lessons/build-tooling.md` #67/#324 zur Artefakt-Hygiene).
Diese Verifikation schrieb dabei aber **echte Zeilen** in dieselbe lokale Postgres-Dev-DB, gegen
die auch `db/*.test.ts` (DB-Integrationstests, nur bei gesetzter `DATABASE_URL` gelaufen) ihre
Annahmen prüfen – drei Kataloge „E2E346 Zweitkatalog …" samt je einem Artikel und eine
Veranstaltung, alle **ohne** das projektweite `__test__`-Präfix, das Testfixtures normalerweise
tragen (Testkonvention aus #59, Zeile ~301 in `db/catalog.test.ts`). Erst der spätere `/test`-
Schritt derselben Task deckte es auf: `should_assignEveryPreexistingItemToStandardCatalog_
when_migrated` (vorbestehender Test aus #59, von #346 nicht verändert) brach, weil er
„jeder Bestandsartikel ohne Test-Präfix gehört zum Standard-Katalog" prüft – eine durch
Codelesen und Diff-Vergleich (Migration 0013 rührt `catalog_item` nicht an) zweifelsfrei
umgebungsbedingte, nicht durch den PR-Diff verursachte Regression (Muster aus #239).

**Smell:** „Meine manuelle Browser-/Playwright-Verifikation legt über eine echte Server Action
Datensätze in der lokalen Dev-DB an – tragen deren Namen das `__test__`-Präfix (oder ein anderes
Muster, an dem DB-Integrationstests Fremddaten erkennen), und lösche ich sie nach der
Verifikation wieder?"

**Regel:** Jede manuelle/Wegwerf-Verifikation, die über eine echte Server Action oder einen
echten DB-Schreibpfad läuft (nicht nur liest), braucht entweder (a) Namen mit dem projektweiten
Test-Präfix `__test__` – dann ignorieren die vorhandenen Filter der DB-Integrationstests sie
automatisch – oder (b), falls das Präfix aus UI-Gründen nicht passt (z. B. weil die Bezeichnung
im Screenshot lesbar sein soll), eine **explizite Aufräum-Notiz im selben Schritt**: die
angelegten Zeilen nach der Verifikation gezielt löschen (per SQL/Skript, mit vorheriger
FK-Referenz-Prüfung auf abhängige Tabellen) und das in der Task-Datei festhalten. „Wegwerf" gilt
für die Verifikations-**Datei**, nicht automatisch für die von ihr erzeugten **Daten** in einer
geteilten, persistenten Dev-DB.

### DB-Fehlercode: Drizzle umhüllt den Treiberfehler, `batch()` nicht (aus #385/#118)

`hasSqlState` in den Katalog-Actions prüfte nur `error.code`. Drizzle (≥ 0.44) umhüllt den Treiberfehler in
`DrizzleQueryError` und legt den SQLSTATE auf `cause`: Duplikat- und FK-Meldung griffen nicht. Die Tests mockten nur
`{ code }` und blieben grün. #369 hatte dasselbe schon in der Kopie der Veranstaltungs-Actions behoben, die zweite
Kopie blieb stehen.

**Regel:** SQLSTATE nur über `lib/db-errors.ts` prüfen, nie in der Action selbst. Ein weiterer Code bekommt dort ein
eigenes Prädikat. Action-Tests laufen über beide Fehlerformen (`DB_FEHLER_FORMEN` aus `lib/db-errors.fixtures.ts`):
umhüllt (Einzelabfrage) und direkt (Neon-HTTP `batch()` in `runAtomic`). Der direkte Zweig ist nicht tot, obwohl er
lokal und in der CI nie vorkommt. Wird eine kopierte Prüfung gefixt, per Grep die Geschwister-Kopien suchen und
zusammenführen.


### Schreibschutz abgeschlossener Veranstaltungen ist Konvention: jede Schreibfunktion sperrt im selben Statement (aus #387)

Die Actions prüften den Status vorab und schrieben danach. Dazwischen konnte ein zweites Gerät die Veranstaltung
abschließen. Die Datenbank verhindert das nicht von selbst: Eine neue Schreibfunktion ohne Sperre umgeht den Schutz
unbemerkt, und kein Gate meldet es.

**Regel (ADR-066):**
1. Jede Schreibfunktion unterhalb der Veranstaltung (Zeilen, Verzehr, Kassieren, Auslagen) nutzt
   `offeneVeranstaltungGesperrt` bzw. `zeileOffenerVeranstaltung` aus `db/schreibschutz.ts`, in **demselben** Statement
   wie der Write. Der Vor-Check in der Action liefert nur die Meldung.
2. Ein Statuswechsel, dessen Bedingung andere Zeilen liest, sperrt die Veranstaltung in einem **eigenen** Statement und
   schreibt erst im nächsten (`wechsleStatus`), beides über `runAtomic`.
3. Sperr-Reihenfolge: Veranstaltung → Zeile → Position. Ein Upsert unter einer Zeile sperrt sie mit `FOR KEY SHARE`,
   sonst endet ein gleichzeitiges Entfernen im FK-Fehler `23503` statt in „nicht gefunden".

**Prüfen in `/review`:** jedes neue `insert`/`update`/`delete` in `db/` auf diese Tabellen gegen Punkt 1.

### Gleichzeitigkeit mit zwei echten Verbindungen testen (aus #387)

**Smell:** Ein Test ruft zwei Funktionen nacheinander oder per `Promise.all` auf und gilt als Beleg für eine Sperre.

**Regel:** Eine eigene `pg`-Verbindung hält im Test eine offene Transaktion, die Data-Layer-Funktion läuft dagegen;
das Warten wird über `pg_blocking_pids` belegt (Muster: `db/schreibschutz.test.ts`). Ein Wettlauf-Test über mehrere
Runden verlangt zusätzlich, dass jeder geprüfte Ausgang vorkommt, sonst ist er ohne einen einzigen Erfolg grün.
Mutationsbeleg: Sperre entfernen, die Tests müssen rot werden. Den Neon-Zweig (`batch()`) deckt das nicht ab
(`db/schreibschutz-driver.test.ts`, danach Prüfung auf INT).
