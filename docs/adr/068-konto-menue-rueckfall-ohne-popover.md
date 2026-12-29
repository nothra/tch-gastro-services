# ADR 068: Konto-Menü – Rückfall für Browser ohne Popover-Unterstützung

## Status

Accepted

> **Ändert ADR-057 D1:** „kein eigener Zustand im Konto-Menü" gilt nur noch für Browser **mit** Popover-API. Die dort
> genannte Mindestversion (Safari 17 / Chrome 114 / Firefox 125) entfällt als Voraussetzung. Das native Popover bleibt
> der Hauptweg.
>
> **Ergänzt ADR-061 D1:** Escape und Außenklick von `AktionsMenue` liegen im gemeinsamen Hook (D2), das Verhalten ist
> unverändert.

## Datum

2026-12-28

## Kontext

[spec-495](../specs/spec-495-konto-menue-safari-16.md) (#495): Auf einem iPad mit iPadOS 16.7 steht das Konto-Menü dauerhaft
offen. ADR-057 D1 nahm an, ältere Browser zeigten das Menü nie. Tatsächlich fehlt dort die Browser-Regel, die ein
geschlossenes Popover ausblendet: Das `<div popover>` ist ein gewöhnliches sichtbares Element und der Knopf mit
`popovertarget` wirkungslos.

Randbedingungen:

- Das Menü darf auch vor der Hydration nicht aufblitzen (AK1); die Lösung kann also nicht allein in JavaScript liegen.
- In Browsern mit Popover-API bleibt alles unverändert, auch die Bedienung ohne JavaScript (AK8).
- Tailwind und Next.js setzen bereits Safari 16.4 voraus. Tiefer muss das Konto-Menü nicht reichen.
- Ohne Popover-API gibt es keine Top-Layer: Das Menü braucht eine eigene Stapelreihenfolge.

## Entscheidung

### D1 · Native Popover-API bleibt der Hauptweg, der Rückfall greift nur ohne sie

`KontoMenue` behält `popover="auto"` und `popoverTarget`. Der Rückfall ergänzt zwei Teile, die in Browsern mit
Unterstützung beide wirkungslos sind:

1. **Ausblenden per CSS:** In `@supports not selector(:popover-open)` ist das Menü verborgen, solange es kein
   `data-offen` trägt. Das wirkt ab dem ersten Bild, ohne JavaScript. `display: none` nimmt „Abmelden" zugleich aus
   Tab-Reihenfolge und Accessibility-Baum (AK7). Im selben `@supports`-Block bekommt das Menü `z-index` 30: über
   klebenden Seitenteilen (`z-10`), unter dem Navigations-Drawer (`z-40`/`z-50`).
2. **Bedienen per React-Zustand:** Fehlt `popover` in `HTMLElement.prototype`, schaltet der Knopf einen Zustand `offen` um,
   der `data-offen` am Menü und `aria-expanded` am Knopf setzt. Mit Popover-API werden weder `onClick` noch
   `aria-expanded` gesetzt – den Zustand meldet dort der Browser selbst.

Die Erkennung läuft über `useSyncExternalStore` mit dem Server-Wert „unterstützt". So passt das Server-HTML zur Hydration,
und es entsteht kein `setState` im Effekt.

### D2 · Außenklick und Escape als gemeinsamer Hook mit `AktionsMenue`

`AktionsMenue` (ADR-061 D1) enthält die benötigte Logik schon: `pointerdown` außerhalb schließt, Escape schließt und gibt den
Fokus an den Auslöser zurück. Sie wandert unverändert in einen Hook unter `app/components/ui/`, den beide Menüs nutzen. Das
Verhalten von `AktionsMenue` ändert sich nicht; seine Tests bleiben unangetastet und sichern den Umzug ab.

`pointerdown` statt `click` ist Absicht: iOS-Safari meldet `click` auf nicht interaktiven Flächen nicht zuverlässig am
Dokument.

### D3 · Nachweis: fehlende Unterstützung in Chromium nachstellen

Playwright bringt kein Safari 16 mit. Ein E2E-Helfer nimmt Chromium deshalb die Unterstützung **vor dem Laden** weg:

- `popover` und `popoverTargetElement` von den Prototypen löschen,
- `popover`/`popovertarget` aus dem Server-HTML entfernen **und** in `Element.prototype.setAttribute` abfangen, weil React die
  Kopfzeile nach der Anmeldung im Client erzeugen kann,
- `:popover-open` im ausgelieferten CSS durch einen unbekannten Selektor ersetzen. Ohne diesen Schritt hält Chromium die
  `@supports`-Bedingung weiter für erfüllt, und der Rückfall wird nicht geprüft.

Ein Vorversuch mit einer statischen Seite bestätigt den Weg: ohne CSS-Ersetzung ist das Menü sichtbar, mit ihr verborgen.
Der Helfer prüft selbst, dass die Nachstellung greift, damit kein Test aus dem falschen Grund grün ist. Die Abnahme auf dem
echten iPad (AK10) ersetzt er nicht.

## Alternativen

### Option A: Popover-Polyfill (`@oddbird/popover-polyfill`)
- Vorteile: Bildet die API weitgehend nach, kaum eigene Bedienlogik.
- Nachteile: Neue Laufzeit-Abhängigkeit für ein einziges Menü. Wirkt erst nach dem Laden des Skripts, das Ausblenden per CSS
  bräuchte es trotzdem (AK1). Emuliert auch keine Top-Layer.

### Option B: überall eigener Zustand, natives Popover entfernen
- Vorteile: Ein Weg für alle Browser, in jsdom vollständig testbar, gleiches Muster wie `AktionsMenue`.
- Nachteile: „Abmelden" wäre ohne JavaScript in keinem Browser mehr erreichbar (AK8, spec-374). Ändert das Verhalten auf allen
  Geräten, um eines zu reparieren.

### Option C: nur CSS, z. B. `<details>/<summary>`
- Vorteile: Ohne JavaScript bedienbar, von jedem Browser unterstützt.
- Nachteile: Kein Schließen per Außenklick oder Escape, kein Fokus-Rücksprung (AK4, AK5) – bereits in ADR-057 verworfen.

### Option D: natives Popover mit Rückfall (gewählt)
- Vorteile: Moderne Browser bleiben unberührt, keine Abhängigkeit, Bedienlogik existiert bereits im Projekt. Der Rückfall ist
  abgegrenzt und lässt sich später ersatzlos entfernen.
- Nachteile: Zwei Wege in einer Komponente; der Rückfall braucht eine Nachstellung im E2E-Test.

## Begründung

Option D erfüllt als einzige AK1 bis AK8 ohne neue Abhängigkeit. Der Preis, ein zweiter Weg, bleibt klein, weil die
Bedienlogik aus `AktionsMenue` stammt und nicht neu geschrieben wird. Die Entscheidung ist leicht umkehrbar.

## Konsequenzen

- **Mindestversion:** Das Konto-Menü stellt keine eigene Anforderung mehr. Es gilt die der Build-Werkzeuge: Safari 16.4,
  Chrome 111, Firefox 111 (Next.js-Voreinstellung; Tailwind v4 kann bei Firefox mehr verlangen). Das ist keine geprüfte Zusage
  für die gesamte App (spec-495 Scope).
- **Bekannte Lücke:** Ohne Popover-API **und** ohne JavaScript bleibt das Menü geschlossen, „Abmelden" ist dort nicht erreichbar
  (spec-495, nicht im Scope). Mit JavaScript bleibt ein Tippen auf den Knopf nur bis zur Hydration wirkungslos.
- **Geändert:** `KontoMenue.tsx`, `AktionsMenue.tsx` (nur Hook-Umzug), ADR-057 (Verweis und Korrektur), neuer Hook unter
  `app/components/ui/`, neuer E2E-Helfer.
- **Rückbau:** Sobald Safari 16 keine Rolle mehr spielt, entfallen `@supports`-Klassen, Zustand und E2E-Helfer; der Hook bleibt
  für `AktionsMenue`.
