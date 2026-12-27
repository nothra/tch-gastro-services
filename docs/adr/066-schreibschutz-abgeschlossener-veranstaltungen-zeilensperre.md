# ADR 066: Schreibschutz abgeschlossener Veranstaltungen über eine Zeilensperre im Schreib-Statement

## Status

Accepted

## Date

2026-12-27

## Kontext

Die Actions prüfen `status === "offen"` und schreiben danach in einem getrennten Statement. Ein Abschluss dazwischen
bleibt unbemerkt, die Änderung landet in der abgeschlossenen Abrechnung (#387). Umgekehrt prüft der Abschluss „alle
bezahlt" vor seiner Schreibgruppe; [ADR-033](033-kassieren-abschluss-datenmodell.md) D3 hat dieses Restrisiko für den
MVP akzeptiert. [`spec-387`](../specs/spec-387-veranstaltung-status-atomar-pruefen.md) verlangt jetzt für jeden
Schreibweg genau einen von zwei Ausgängen: enthalten und beim Abschluss berücksichtigt, oder abgelehnt (AK9).

Randbedingungen: Der Neon-HTTP-Treiber in Produktion kennt nur Einzel-Statements und das nicht-interaktive `batch()`
(`runAtomic`). Die Isolationsstufe ist READ COMMITTED: Jedes Statement sieht nur, was bei seinem Start bestätigt war.

### Messung

Wegwerf-Postgres 18 mit den echten Migrationen, node-postgres, überlappende Verbindungen:

| Variante | Ergebnis |
|---|---|
| Schreiben mit Bedingung `status = 'offen'`, Abschluss noch unbestätigt | alle 5 geprüften Wege schreiben trotzdem |
| dieselbe Bedingung mit `FOR SHARE` | alle 5 abgelehnt |
| Abschluss mit Bezahlt-Bedingung, ohne Sperre vorab, Strich noch unbestätigt | schließt trotz offener Zeile ab |
| derselbe Abschluss mit Sperre als eigenem ersten Statement | abgelehnt |
| 300 Runden mit je 12 Strichen, Kassieren und Abschluss (204 abgeschlossen) | keine offene Zeile, kein verlorener Strich, kein fehlender Preis, kein Deadlock |

Geprüfte Wege: Strich auf neue und auf bestehende Position, Zeile anlegen, kassieren, Zeile entfernen. Auslagen und die
Neuanlage eines Teilnehmers waren nicht dabei, ebenso wenig der Neon-HTTP-Treiber.

## Entscheidung

**D1 – Jeder Schreibweg unterhalb der Veranstaltung sperrt sie im selben Statement mit `FOR SHARE`.** Die Unterabfrage
steht als **ein** gemeinsamer Ausdruck in der Data-Layer (`db/`) und wird von allen Schreibfunktionen genutzt:

```sql
… WHERE <zeile> AND veranstaltung_id IN
  (SELECT id FROM veranstaltung WHERE id = :id AND status = 'offen' FOR SHARE)
```

Läuft gerade ein Abschluss, wartet das Statement und prüft den Status danach neu. INSERTs werden zu
`INSERT … SELECT` aus dieser Unterabfrage. Es bleibt bei einem Statement je Schreibvorgang, ohne `runAtomic`. Die Sperren
sind untereinander verträglich: Gleichzeitige Striche blockieren sich nicht. Der Fremdschlüssel allein schützt nicht,
weil er nur `FOR KEY SHARE` nimmt und ein Status-Wechsel daran vorbeigeht.

**D2 – Neuanlage eines Teilnehmers ist die eine Ausnahme mit zwei Tabellen** und läuft über `runAtomic`: (1) Veranstaltung
per Id mit `FOR SHARE` sperren, **ohne** Statusbedingung, damit die Sperre in jedem Fall bis zum Ende hält; (2) Teilnehmer
anlegen, nur wenn offen; (3) Zeile anlegen, nur wenn offen. So entsteht entweder beides oder nichts (AK2).

**D3 – Der Abschluss sperrt zuerst und schreibt dann in einem Statement** (`runAtomic` mit zwei Statements):

1. `SELECT … FROM veranstaltung WHERE id = :id FOR UPDATE`. Wartet auf laufende Schreibvorgänge. Muss ein **eigenes**
   Statement sein, weil erst das folgende deren Ergebnis sieht.
2. Ein Statement mit CTE: Status-UPDATE mit den Bedingungen `status = 'offen'` und „keine offene Zeile"; Preis-Snapshot
   und Protokoll-Eintrag hängen an dessen `RETURNING`.

Trifft das UPDATE nichts, entstehen weder Snapshot noch Protokoll-Eintrag (AK8). Prüfung und Snapshot sehen denselben
Stand, auch bei einer gleichzeitigen Preisänderung im Katalog.

**D4 – Wiederöffnen nutzt dieselbe CTE-Form:** Preis-Reset und Protokoll hängen am `RETURNING` des Status-UPDATE (AK12).
Auch das Wiederöffnen sperrt vorab mit `FOR UPDATE`, damit beide Richtungen denselben Ablauf teilen.

**D5 – Die Bezahlt-Regel bekommt eine SQL-Fassung, abgesichert durch einen Abgleichtest.** Die SQL-Bedingung
(`COALESCE(erhalten, 0) < Σ menge × COALESCE(einzelpreis, Katalogpreis)`) entscheidet nur, ob der Abschluss schreibt.
Anzeige, Vor-Check und die Zahl in der Meldung kommen weiter aus `kassierSummen.ts` (ADR-033 D5). Ein
DB-Integrationstest schickt dieselben Fälle durch beide Fassungen und verlangt dasselbe Ergebnis.

**D6 – Vor-Checks bleiben, der Rückgabewert entscheidet.** Die Actions behalten ihre Prüfungen für die Meldungen. Liefert
die Data-Layer nichts, lesen sie die Veranstaltung neu und melden die passende Ursache: abgeschlossen, sonst „nicht
gefunden" (FS1). Beim Abschluss: nicht mehr offen → „bereits abgeschlossen", sonst die neu gezählten offenen Zeilen.

**D7 – Reihenfolge der Sperren:** immer erst `veranstaltung`, dann Zeilen, Positionen und Auslagen. Das schließt Deadlocks
zwischen Abschluss und Schreibwegen aus. Der bisherige Abschluss sperrte zuerst die Positionen und darf deshalb nicht
neben D1 bestehen bleiben.

Der Statuswechsel samt Bezahlt-Regel liegt in `db/veranstaltung-status.ts`, getrennt von der übrigen
Data-Layer in `db/veranstaltung.ts`.

## Alternativen

### Option A: Zeilensperre im Schreib-Statement (gewählt)
Vorteile: in der Messung lückenlos; ein Statement; keine Migration; Regel im Code sichtbar.
Nachteile: Neue Schreibwege müssen den Ausdruck mitnehmen; Zeilen-INSERTs brauchen `INSERT … SELECT`.

### Option B: Nur Statusbedingung im Statement (Vorschlag aus #387)
Vorteile: kleinste Änderung.
Nachteile: übersieht einen noch unbestätigten Abschluss, erfüllt AK9 nachweislich nicht.

### Option C: Datenbank-Trigger auf den Kindtabellen
Vorteile: schützt auch künftige Schreibwege.
Nachteile: Regel außerhalb von Drizzle-Schema und TypeScript; Migration; Ausnahmen für Preis-Snapshot und
Lösch-Kaskade; Fehler müssen in Meldungen übersetzt werden.

### Option D: Isolationsstufe SERIALIZABLE
Vorteile: keine expliziten Sperren.
Nachteile: Drizzles `batch()` reicht die Stufe nicht durch; Abbrüche brauchen Wiederholungen; müsste für alle
beteiligten Schreibwege gelten.

### Zu D5: TypeScript-Regel mit Prüfsumme des Datenstands
Vorteile: keine zweite Fassung der Regel.
Nachteile: Prüfsumme über Zeilen, Positionen und Preise plus Wiederholungslogik, für eine Regel von einer Zeile.

## Begründung

Option A ist die einfachste Variante, die AK9 in der Messung erfüllt. Sie bleibt beim Muster der Data-Layer (Bedingung im
`WHERE`, `undefined` bei keinem Treffer) und passt zum Neon-Treiber. Die SQL-Fassung der Bezahlt-Regel hatte ADR-033 D3
bereits als Härtung vorgesehen; der Abgleichtest fängt das Auseinanderlaufen ab.

## Konsequenzen

- **ADR-033 D3 wird ersetzt**, soweit es Reihenfolge der Schreibgruppe und akzeptiertes Restrisiko betrifft. **ADR-033 D5
  wird eingeschränkt:** `kassierSummen.ts` ist nicht mehr die einzige Fassung der Bezahlt-Regel (oben D5). Alles Übrige
  dort gilt weiter.
- Schreibvorgänge warten während eines Abschlusses kurz, und umgekehrt.
- Die verbliebenen Restrisiken in **offenen** Veranstaltungen (spec-352, spec-423 OF1) bleiben unverändert.
- `INSERT … SELECT` über Drizzle verlangt alle Spalten in Schema-Reihenfolge. Eine neue Spalte in `veranstaltung_zeile`,
  `verzehr_position`, `auslage`, `teilnehmer` oder `veranstaltung_ereignis` muss dort nachgezogen werden. Umgesetzt ist
  es mit dem typisierten Builder statt mit rohem SQL: Drizzle wirft, wenn eine Spalte fehlt. Ein geänderter
  Spalten-Default fällt dagegen nicht auf.
- `/review` prüft bei jeder neuen Schreibfunktion unterhalb der Veranstaltung, ob sie den gemeinsamen Ausdruck nutzt.
- Lokal und in CI läuft node-postgres. Der `batch()`-Zweig (D2, D3) wird erst auf INT ausgeführt und gehört in
  `/post-merge-verify`: Abschluss und Neuanlage eines Teilnehmers.
