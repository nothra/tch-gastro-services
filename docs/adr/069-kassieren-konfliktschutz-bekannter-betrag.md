# ADR 069: Kassieren – Konfliktschutz über den bekannten Betrag im Schreib-Statement

## Status

Accepted

> **Ändert ADR-033 D6:** `setErhalten` und `kassiereZeileAction` verlangen zusätzlich den bekannten Betrag.
>
> **Ergänzt ADR-055 D2:** Der Rückgabe-State kann einen Konflikt melden.

## Datum

2027-01-01

## Kontext

[spec-502](../specs/spec-502-kassierseite-erhalten-feld-aktualisieren.md) (#502): Kassieren zwei Geräte dieselbe Zeile,
gewinnt heute der letzte Klick. Ein veraltetes Feld löscht oder ersetzt eine fremde Zahlung ohne Hinweis. Künftig
wird bei jeder zwischenzeitlichen Änderung angehalten, auch bei gleichzeitigem Kassieren (AK9).

Es ist der erste Konfliktschutz dieser Art in der App. Der Server kennt den Stand nicht, von dem ein Gerät ausgeht;
das Gerät muss ihn mitschicken. Der Neon-HTTP-Treiber erlaubt keine interaktive Transaktion (ADR-066), Prüfen und
Schreiben müssen daher in ein Statement.

## Entscheidung

**D1 – Verglichen wird der Betrag selbst.** `setErhalten` bekommt den bekannten Betrag (`number | null`) als
**Pflichtparameter** und schreibt nur, wenn er noch gespeichert ist:

```sql
UPDATE veranstaltung_zeile SET erhalten_cents = :neu
WHERE <zeileOffenerVeranstaltung> AND erhalten_cents = :bekannt   -- bzw. IS NULL
```

`null` braucht den eigenen Zweig `IS NULL`, weil `= NULL` nie zutrifft. Die Sperre aus ADR-066 D1 bleibt. Schreiben zwei
Geräte gleichzeitig, wartet das zweite UPDATE auf die Zeile und prüft die Bedingung danach gegen den neuen Stand.

**D2 – Das Formular schickt den bekannten Betrag in Cent mit** (`bekannt`, leer = nicht kassiert). Zod prüft ihn als
ganze Zahl von 0 bis `INT4_MAX`. **Fehlt** das Feld, wird abgelehnt und nicht als „leer“ gedeutet (F3). Der Wert ist
vom Client steuerbar, gibt aber keine Rechte: Er kann ein Schreiben nur verhindern oder dem heutigen Verhalten
gleichstellen.

**D3 – Das Schreib-Ergebnis entscheidet, danach wird die Ursache gelesen.** Kein Vor-Check auf Konflikt. Liefert
`setErhalten` nichts, gilt diese Reihenfolge (F2): Veranstaltung weg oder nicht offen → Zeile weg → sonst Konflikt mit dem
frisch gelesenen Betrag. Der Rückgabe-State trägt dann `error` (fertiger Text) und `konflikt: { aktuellCents }`.
Auch im Konfliktfall läuft `revalidatePath`, damit Badge und Summen zum Hinweis passen.

**D4 – Der Feldzustand liegt in einem reinen Reducer** (`app/veranstaltung/erhaltenFeld.ts`, ohne DOM und DB) mit
`{ eingabe, bekanntCents, serverCents }`. „Laufende Eingabe“ heißt: Der gelesene Betrag weicht von `bekanntCents` ab;
Unlesbares zählt als laufend, `5` und `5,00` sind gleich.

| Ereignis | keine laufende Eingabe | laufende Eingabe |
|---|---|---|
| Serverwert geändert | Eingabe und `bekanntCents` übernehmen | beide behalten (AK2, AK4) |
| Konflikt | Eingabe und `bekanntCents` = aktueller Betrag | nur `bekanntCents` = aktueller Betrag (AK6, AK7) |
| Gespeichert | `bekanntCents` = gespeicherter Betrag | `bekanntCents` = gespeicherter Betrag |

Reagiert wird auf eine **Änderung** des Serverwerts gegenüber `serverCents`, nicht auf eine Abweichung von
`bekanntCents`. Sonst setzte ein noch altes Rendern den Stand nach Speichern oder Konflikt wieder zurück.

## Alternativen

### Option A: Betrag vergleichen (gewählt)
Vorteile: keine Migration; ein Statement; entspricht genau der Konflikt-Definition der Spec.
Nachteile: Ändert jemand 5 € auf 8 € und zurück auf 5 €, fällt das nicht auf. Das ist hier harmlos, weil der angezeigte
Stand wieder stimmt.

### Option B: Zeitstempel `updated_at` vergleichen
Vorteile: keine Migration; erkennt auch Hin- und Zurückändern.
Nachteile: meldet Konflikte ohne geänderten Betrag, sobald ein anderer Schreibweg die Zeile berührt. Postgres speichert
Mikrosekunden, JavaScript nur Millisekunden; der Vergleich kann deshalb grundlos scheitern.

### Option C: Versionsspalte
Vorteile: allgemeines Muster, auch für weitere Felder.
Nachteile: Migration und Pflege in jedem Schreibweg, für ein einziges Feld.

### Option D: Vor-Check in der Action
Vorteile: kleinste Änderung.
Nachteile: lässt zwischen Lesen und Schreiben eine Lücke, erfüllt AK9 nicht.

### Zu D4: Formular bei neuem Serverwert per `key` neu aufbauen
Vorteile: eine Zeile.
Nachteile: verwirft laufende Eingabe, Fokus und Hinweis (AK2, AK6).

## Begründung

Option A erfüllt alle Kriterien mit der kleinsten Änderung und folgt dem Muster der Data-Layer: Bedingung im `WHERE`,
`undefined` bei keinem Treffer. Der Pflichtparameter sorgt dafür, dass kein Aufrufer den Schutz vergisst.

## Konsequenzen

- Keine Migration, keine neue Abhängigkeit, keine neue Route.
- Alle Aufrufe von `setErhalten` in den Tests brauchen den neuen Parameter.
- Geht nach dem Speichern die Antwort verloren, meldet der zweite Klick einen Konflikt mit dem eigenen Betrag. Das ist
  gewollt: Der Stand ist sichtbar, doppelt gespeichert wird nichts.
- Das Verhalten bei gleichzeitigem Schreiben (D1) folgt aus den Postgres-Regeln für READ COMMITTED. Ein
  DB-Integrationstest mit zwei überlappenden Verbindungen (`db/schreibschutz.test.ts`) belegt es lokal über `pg`, nicht
  über den Neon-HTTP-Treiber.
- Andere Formulare bleiben ohne Konfliktschutz. Kommt ein zweiter Fall mit mehreren Feldern, ist Option C neu zu prüfen.
