# Spec: Datenbank-Fehlercodes einheitlich erkennen (Katalog + Veranstaltung)

> Issues #385 (Bug) und #118 (Tech-Debt), gemeinsam umgesetzt.
> Stellt zugesagtes Verhalten wieder her: [spec-49](spec-49-getraenke-katalog.md),
> [spec-59](spec-59-katalog-als-entitaet.md) FS3, [spec-345](spec-345-mehrere-kataloge-verwalten.md) FS1, #353.

## Kontext

Legt ein Verwalter einen Artikel oder Katalog an, den es schon gibt, soll er eine verständliche Meldung sehen
(„… existiert bereits."). Die App erkennt den Fall am Postgres-Fehlercode (SQLSTATE). Die Katalog-Actions suchen
ihn nur direkt am Fehler (`code`); Drizzle (≥ 0.44) verpackt den Treiberfehler aber und legt ihn auf `cause`. Die
Erkennung greift dann nicht, und der Nutzer bekommt einen unbehandelten Fehler statt der Meldung.

In Produktion (Neon-HTTP) kommen **beide** Formen vor (geprüft an `drizzle-orm` 0.45.2):

| Weg | Fehlerform | Betroffen |
|---|---|---|
| Einzelabfrage | umhüllt (`cause.code`) | Artikel anlegen/ändern, Katalog anlegen/umbenennen |
| `runAtomic` → `batch()` | direkt (`code`) | Katalog duplizieren |

Lokal und in CI (node-postgres) ist auch der zweite Weg umhüllt. Ein Test gegen die lokale DB deckt die direkte
Form deshalb nicht ab.

Die Veranstaltungs-Actions erkennen seit #369 beide Formen, mit einer eigenen Kopie der Prüfung. Zwei Kopien, von
denen nur eine korrigiert wurde, sind die Ursache dafür, dass der Fehler im Katalog bestehen blieb (#118).

Primärer Nutzer: Rolle `verwalter`.

## Scope

**Inbegriffen:**
- Erkennung von `23505` (Duplikat) und `23503` (unbekannter Bezug) in den Katalog-Actions für beide Fehlerformen.
- Genau eine gemeinsame Prüfung für Katalog- und Veranstaltungs-Actions; die beiden Kopien entfallen.
- Tests, die die tatsächlichen Fehlerformen abbilden.

**Nicht inbegriffen:**
- Änderungen an Meldungstexten.
- Übersetzung weiterer Fehlercodes (z. B. `23502`) oder zusätzliche Fangstellen.
- Vereinheitlichung von `runWithUniqueCheck` (in #118 optional): Der Wrapper wird nur in den Katalog-Actions
  genutzt, siehe Q1.
- Schema-, Routen- und UI-Änderungen.

## Akzeptanzkriterien

### Meldungen im Katalog

„Beide Fehlerformen" heißt: SQLSTATE direkt am Fehler **und** auf `cause`.

- [ ] **AK1 – Artikel anlegen, Duplikat:** GIVEN ein Katalog mit einem Artikel WHEN der Verwalter in diesem Katalog
  einen Artikel mit gleicher Bezeichnung und Größe anlegt THEN erscheint „Ein Artikel mit dieser Bezeichnung und
  Größe existiert bereits.", und es entsteht kein zweiter Artikel – für beide Fehlerformen.
- [ ] **AK2 – Artikel ändern, Duplikat:** GIVEN zwei Artikel in einem Katalog WHEN der Verwalter den einen auf
  Bezeichnung und Größe des anderen ändert THEN erscheint dieselbe Meldung wie in AK1, und der Artikel bleibt
  unverändert – für beide Fehlerformen.
- [ ] **AK3 – Katalogname vergeben:** GIVEN ein bestehender Katalogname WHEN der Verwalter einen Katalog mit diesem
  Namen anlegt, einen anderen darauf umbenennt oder einen Katalog unter diesem Namen dupliziert THEN erscheint
  jeweils „Ein Katalog mit diesem Namen existiert bereits.", und es wird nichts geschrieben – für beide
  Fehlerformen.
- [ ] **AK4 – Unbekannter Katalog:** GIVEN eine Katalog-Id, die es nicht (mehr) gibt WHEN damit ein Artikel angelegt
  wird THEN erscheint „Katalog nicht gefunden." – für beide Fehlerformen.

### Eine gemeinsame Prüfung

- [ ] **AK5 – Keine Kopien:** GIVEN der umgesetzte Stand WHEN der Quellcode (ohne Tests) nach der Prüfung auf
  SQLSTATE durchsucht wird THEN gibt es sie genau einmal, und Katalog- wie Veranstaltungs-Actions nutzen sie.
- [ ] **AK6 – Veranstaltung unverändert:** GIVEN zwei Geräte erfassen gleichzeitig denselben Teilnehmer oder richten
  dieselbe Theke ein WHEN der zweite Schreibvorgang am Unique-Index scheitert THEN verhält sich die App wie bisher
  (Meldung „Bereits erfasst: …" bzw. Erfolg beim Einrichten der Theke) – für beide Fehlerformen.

### Testnachweis

- [ ] **AK7 – Echte Fehlerform belegt:** GIVEN eine laufende Postgres-DB WHEN ein Duplikat (`23505`) und ein
  unbekannter Katalogbezug (`23503`) über die Data-Layer des Katalogs ausgelöst werden THEN erkennt die gemeinsame
  Prüfung den **tatsächlich geworfenen** Fehler als den jeweiligen Fall. Der Test läuft gegen die DB, nicht gegen
  einen nachgebauten Fehler.

## Fehlerszenarien

- [ ] **FS1 – Anderer DB-Fehler:** Ein Fehler mit anderem SQLSTATE wird weitergeworfen, nie als Duplikat oder
  „nicht gefunden" gemeldet – für beide Fehlerformen.
- [ ] **FS2 – Fehler ohne Code:** Ein Fehler ohne SQLSTATE, ohne `cause` oder ein geworfener Nicht-Fehler (`null`,
  `undefined`, Text) wird unverändert weitergeworfen; die Prüfung selbst stürzt daran nicht ab.
- [ ] **FS3 – Codes nicht verwechseln:** `23503` gilt nie als Duplikat, `23505` nie als unbekannter Bezug.

## Offene Fragen

- [x] **Q1 (Annahme, 2026-12-27):** `runWithUniqueCheck` bleibt in den Katalog-Actions. Die Veranstaltungs-Actions
  reagieren je Aufruf anders (Neu-Rendern bzw. Erfolg); ein gemeinsamer Wrapper brächte keinen zweiten echten Nutzer.
- [x] **Q2:** ADR nötig? Nein – keine neue Technologie, Schnittstelle oder irreversible Entscheidung. Den Umgang mit
  `cause` hält ADR-053 bereits fest.
