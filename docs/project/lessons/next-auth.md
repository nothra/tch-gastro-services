# Lessons: Next.js, Auth & Routen

> Ausgelagerte `/codify`-Learnings (Volltext) zu **Next.js-Framework, `proxy.ts`, NextAuth/Session, öffentliche Routen**.
> **Nicht** `@import`-geladen (Factory-ADR-037) – bei Bedarf gezielt lesen. Kanonische Quelle je
> Regel ist der jeweilige Eintrag hier; im @import-Pfad (`PROJECT-CONTEXT.md`) steht nur eine Index-Zeile.
> Neue Learnings kommen hierher (nicht in den @import-Pfad) – siehe `/codify` + Factory-ADR-037.

### Next.js 16: Middleware heißt `proxy.ts` (aus #48)

Next 16 hat die Middleware-Konvention von `middleware.ts` auf **`proxy.ts`** umbenannt. Sind
**beide** Dateien vorhanden, bricht `next build` hart ab. NextAuth-v5-Doku und ältere ADRs nennen
noch `middleware.ts` – der Route-Schutz war hier in Wahrheit längst über `proxy.ts` verdrahtet.

**Regel:** Edge-Routen-Schutz in **`proxy.ts`** (Root) verdrahten, **keine** `middleware.ts`
anlegen. Muster: `const { auth } = NextAuth(authConfig); export default auth;` mit einer
`authConfig` **ohne** `db`/`bcrypt` (edge-sicher). Negativ-Lookahead-Matcher eng fassen
(nur konkrete statische Assets ausnehmen, nicht pauschal `.*\.svg$`) – fail-closed.

### NextAuth v5: Custom-Session-/JWT-Claims typisieren (aus #48)

`declare module "next-auth/jwt"` **greift nicht** – `next-auth/jwt` re-exportiert nur (`export *`);
die Augmentierung muss auf **`@auth/core/jwt`** zielen. Zusätzlich typisiert der `session()`-Callback
in der v5-Beta den Custom-Claim nicht sauber (`token.x` landet als `{}`).

**Regel:** In `types/next-auth.d.ts` `User`/`Session` über `next-auth` **und** `JWT` über
`@auth/core/jwt` augmentieren; im `session()`-Callback den JWT-Claim explizit casten
(`token.x as T`). Typen aus dem Data-Layer nur als `import type` (bleibt edge-sicher).

**Ergänzung – Coverage-Lücke bei `auth.config.ts` (aus #55, `/test`-Fund):** `authorized`/`jwt`/
`session` sind reine Funktionen ohne next-auth-Laufzeit-Abhängigkeit (direkt aufrufbar, kein Mock
nötig) – trotzdem blieb `auth.config.ts` seit der Einführung in #48 über mehrere Folge-Tasks hinweg
bei 0 % Coverage, weil ein Config-/Callback-Modul nicht wie „normale" Business-Logic aussieht und
deshalb beim Implementieren übersprungen wird. Erst die Coverage-Analyse in `/test` bei #55 deckte
es auf. **Regel:** Beim Einführen oder Ändern eines next-auth-Callbacks sofort einen Test daneben
schreiben, der die Funktion **direkt** aufruft (kein next-auth-Bootstrap nötig) – nicht auf eine
spätere `/test`-Coverage-Analyse verlassen.

### Öffentliche API-Routen aus dem Auth-Proxy ausnehmen (aus #63)

Eine neue Route unter `app/api/*` ist per Default vom `proxy.ts`-Matcher **erfasst** → der
`authorized`-Callback leitet Unangemeldete auf `/login` um (307). Ein öffentlicher Endpunkt
(Healthcheck, Webhook, Versions-Info) bekommt so **nie 200**, sondern einen Redirect. Besonders
tückisch: Ein Unit-Test, der den Route-Handler (`GET()`) **direkt** aufruft, umgeht den Proxy und
ist grün – der Bug zeigt sich erst live/e2e (in #63 im Deploy-Gate-Healthcheck erst nach dem Promote).

**Regel:** Jede unauthentifiziert erreichbare Route **explizit** in den Negativ-Lookahead des
`proxy.ts`-Matchers aufnehmen (Muster: `api/auth|api/version|api/health`). Den Matcher weiterhin
eng fassen (kein pauschales `api`), damit geschützte Routen fail-closed bleiben. Für solche Routen
einen Nachweis haben, der die **Proxy-Ebene** einbezieht (Gate-Healthcheck/e2e), nicht nur den Handler.

### Auto-Prefetch geschützter Routen belebt die Session nach dem Abmelden wieder (aus #164)

Next.js prefetcht `<Link>`s zu geschützten Routen automatisch (Viewport). Auth.js (JWT-Strategie)
erneuert das Session-Cookie bei **jedem** authentifizierten Request (Rolling Session) → jede
authentifizierte Prefetch-Antwort trägt ein frisches `…authjs.session-token`-`Set-Cookie`. Klickt
der Nutzer „Abmelden", während eine solche Prefetch-Antwort noch unterwegs ist, landet sie **nach**
dem signOut-Clear und **setzt das Cookie neu** → die Session wird wiederbelebt, das Logout „hält
nicht". Reines Timing ⇒ **flaky** (nur unter Latenz sichtbar, z. B. INT-Deploy-Gate; ~1/6).

**Korrektur (aus #170 / ADR-032): nicht-mutierende Methoden statt GET-only.** Der #164-Fix
unterdrückte die Rotation **nur bei `GET`** und erkannte den Request über die Next-16-internen
Header `next-url`/`sec-fetch-dest`. Das war Whack-a-Mole: Auch **`OPTIONS`- und `HEAD`-Requests**
durchlaufen den Proxy, rotieren das Cookie und können den signOut-Clear überholen (Playwright
feuert solche Preflight-/Probe-Requests rund um `page.goto`) → Logout blieb auf INT flaky
(`--repeat-each=24` → 1 Fehler). #170 ersetzt die Erkennung durch ein **rein methodenbasiertes**
Kriterium und die fragile Header-Heuristik entfällt ersatzlos. (Die ursprüngliche Prefetch-GET-
Analyse bleibt als Historie gültig; nur die Erkennungs-Aussage ist überholt.)

**Regel:**
- **Zentral in `proxy.ts` fixen, nicht per-Link.** Die NextAuth-Middleware wrappen und auf
  **allen nicht-mutierenden Methoden** das rotierende Session-`Set-Cookie` aus der Antwort
  entfernen (`lib/prefetch-session.ts`: `shouldSuppressSessionRotation` + `stripSessionRotation`).
  Deckt **alle** geschützten Routen und Methoden ab; per-Link `prefetch={false}` (Review-Runde 1)
  war unvollständig. `prefetch={false}` auf prominenten Nav-Links bleibt nur als
  Defense-in-depth/Perf.
- **Nur bei Mutationen NICHT strippen** – `POST`/`PUT`/`PATCH`/`DELETE` (Login/Logout/Server-Actions)
  dürfen das Session-Cookie setzen/löschen und bleiben unangetastet; `api/auth` ist ohnehin aus dem
  Matcher ausgenommen. Sicher per Konstruktion: **kein GET/HEAD/OPTIONS etabliert je legitim eine
  Session** (Login = Credentials-POST). Kein try/catch im Wrapper → Exception propagiert fail-closed.
- **Cookie-Regex verankern** (`^(?:__Secure-)?authjs\.session-token(?:\.\d+)?=`), damit CSRF-/
  callback-url-/`_vercel_jwt`-Cookies **nicht** getroffen werden; chunked `…session-token.0/.1`
  einschließen. Keep-Test (CSRF bleibt) **und** Strip-Test schreiben (#116).
- **Bewusster Trade-off:** Die Rolling-Session erneuert sich danach nur noch bei mutierenden
  Requests (faktisch beim Login-POST), nicht mehr bei jeder Navigation. Vernachlässigbar
  (maxAge-Default 30 Tage), eher sicherer. In der Task-Datei festhalten.

**Debugging-Lehre (allgemein):** Server-seitige Korrektheit schließt einen **Client-Race** nicht aus.
Die Issue-Vermutung `export const dynamic = "force-dynamic"` war hier ein **No-op** – die Route war
bereits `ƒ Dynamic` und sendete `no-store`. Nicht der gemeldeten Ursache glauben, sondern **empirisch**
verifizieren: Build-Routen-Tabelle (`○`/`ƒ`), echte Response-Header, und für flaky Races die
Playwright-Trace mit `--repeat-each` (die **Reihenfolge** der `Set-Cookie`-Header – `[SESSION-CLEARED]`
vor racenden `[SESSION-SET]`-Prefetch-Antworten – war der entscheidende Beweis).

### Ein früher Return/Drossel-Zweig vor einer Route, die auch Server Actions bedient, muss deren Antwort-Protokoll einhalten (aus #297, Security-Review-Finding, Issue #331)

#297 fügte `proxy.ts` einen frühen Rate-Limit-Zweig vor `/theke/*` hinzu, der bei erschöpftem
Budget eine **generische** 429-HTML-Antwort zurückgibt – unabhängig davon, ob die Anfrage ein
normaler Seitenaufruf oder ein Server-Action-POST (`useActionState`) war. Next.js' Server-Action-
Client-Runtime (`server-action-reducer.js`) erwartet als Antwortkörper **entweder** das
Action-Ergebnis **oder**, bei Fehlerstatus, exakt `content-type: text/plain` mit einer erwarteten
Fehlerstruktur – alles andere (hier `text/html`) wird nicht als Formularfehler interpretiert,
sondern als unerwarteter Wert `throw`t (`updateActionStateImpl` → `useThenable`). Ohne
`error.tsx`/`global-error.tsx` im betroffenen Routen-Baum reißt das die **gesamte** Seite in den
globalen Client-Error-Screen, statt die erwartete Inline-Fehlermeldung im Formular zu zeigen – und
das Budget ist dabei **ohne gültiges Token** mit wenigen Anfragen/Sekunde erschöpfbar.

**Smell:** Ein neuer früher Return/Gate-Zweig (Rate-Limit, Wartungsmodus, Feature-Flag) in
`proxy.ts` oder einem Route-Handler liegt vor einer Route, die **auch** per Server-Action-POST
(`Next-Action`-Header) erreichbar ist – und die Drossel-/Gate-Antwort ist ein generischer
HTML-/JSON-Body mit beliebigem Status, ohne Rücksicht auf das Server-Action-Antwortprotokoll.

**Regel:** Vor dem Verdrahten eines früh zurückkehrenden Gates in einer Route mit Server-Action-
Verkehr prüfen, ob der Discriminator (Server-Action-Marker) auch die **Antwortform** beeinflussen
muss – entweder das Gate für Server-Action-Anfragen mit einer protokollkonformen Antwort bedienen,
oder das Verhalten der Client-Runtime bei einer Fremdantwort **empirisch** (nicht nur durch Lesen)
in der installierten Version nachvollziehen (`node_modules/react-dom/cjs/…`,
`node_modules/next/dist/…`) und den Blast Radius (fehlendes `error.tsx` → globaler Crash statt
Inline-Fehler) explizit gegen die Kosten einer Fixgrenze abwägen, bevor er als hinnehmbar
eingestuft wird.

### `/_next/image`-Rauchtest gegen ein beliebiges `public/`-Asset kann am eigenen Auth-Proxy scheitern, nicht an der Optimierung selbst (aus #337, /implement-Selbstfund während Verifikation)

Ein Rauchtest gegen `/_next/image?url=<lokaler-public-pfad>&w=…` sollte laut Spec-337 ein
optimiertes Bild liefern, sobald `/_next/image` selbst aus dem `proxy.ts`-Matcher ausgenommen
ist. Gegen ein frisch angelegtes, beliebiges `public/`-Testasset schlug er trotzdem fehl:
`⨯ The requested resource isn't a valid image … received null`. Ursache: Next.js' eingebaute
Bildoptimierung holt lokale Assets über einen **internen Self-Fetch auf denselben Origin** –
dieser Fetch läuft selbst wieder durch `proxy.ts` und wird für jeden Pfad **außerhalb** der
expliziten Matcher-Ausnahmeliste (hier: nur `icon(-dev|-int|-prd)?.svg` u. Ä.) auf `/login`
umgeleitet. Die Optimierungsroute bekommt dadurch HTML statt Bilddaten und meldet „not a valid
image", **nicht** weil next/image kaputt wäre. Gegenprobe gegen einen matcher-ausgenommenen
Pfad (`icon-dev.svg`) bestätigte es: der interne Fetch kommt dort durch, scheitert aber
(erwartungsgemäß) an „SVG nicht erlaubt" statt an „received null".

**Smell:** Ein `/_next/image`-Rauchtest gegen ein lokales `public/`-Asset liefert
„received null"/„not a valid image", obwohl das Asset selbst nachweislich valide ist (`file
<pfad>` bestätigt das Format) und die Route laut Matcher-Konfiguration unauthentifiziert
erreichbar sein sollte.

**Regel:** Beim Verifizieren von `/_next/image` gegen ein `public/`-Asset **immer** gegen einen
Pfad testen, der auch im `proxy.ts`-Matcher explizit ausgenommen ist (oder die Matcher-Liste
kurzzeitig um den Testpfad erweitern) – ein generisches, nicht ausgenommenes Testasset prüft
sonst unbeabsichtigt den Auth-Proxy statt der Bildoptimierung. Das ist zugleich ein
Sicherheits-relevanter Nebenbefund: die praktische Reachability einer `next/image`-Schwachstelle
über beliebige lokale Assets ist in einer App mit derart engem Matcher **geringer** als eine
Spec/Analyse ohne Kenntnis dieses Verhaltens annehmen würde – aber kein verlässlicher
Schutzmechanismus, weil `proxy.ts` unabhängig von next/image geändert werden kann.


### Nachtrag zum `/_next/image`-Rauchtest: tragfähiger Nachweis ist `/favicon.ico` (200), SVG-Ablehnung (400) ist der Fix, kein Fehler (aus #443, /implement-Selbstfund)

Im Matcher-Ausnahmekatalog von `proxy.ts` gibt es genau ein **Raster**-Asset: `app/favicon.ico`.
Der Rauchtest `/_next/image?url=%2Ffavicon.ico&w=64&q=75` liefert unter next 16.4.3 `200 image/x-icon`.
Die ausgenommenen SVGs (`icon-dev.svg` …) antworten `400` („`dangerouslyAllowSVG` is disabled") –
das ist genau der Vektor von GHSA-2464-fhr4-w9xw und damit das gewünschte Verhalten. `public/next.svg`
liefert `500` (Self-Fetch läuft in den Proxy, 307 auf `/login`), siehe Lesson oben – kein Befund.

**Regel:** Für einen `/_next/image`-Nachweis `/favicon.ico` nehmen (nicht ein beliebiges `public/`-Asset
und nicht ein SVG); ein `400` auf SVG nicht als Regression melden.

### Route Handler, die selbst mit 403 ablehnen, protokollieren nicht (aus #181, /security-review)

`requireAnyRole` (`lib/authz.ts`) schreibt bei einer Ablehnung ein `console.warn`; spec-48 verlangt die
Protokollierung. Ein Handler, der die Rolle selbst prüft und die 403-Antwort baut, verliert sie. Die Aushang-Route
hat das von der Bericht-Route übernommen.

**Regel:** 403-Zweige eines Route Handlers protokollieren die Rollen (kein Token, keine Bezeichnung) und haben dafür
einen Test. Den Bestand führt ein Kleinfund in `docs/project/kleinfunde.md`.
