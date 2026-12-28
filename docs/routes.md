# Routen-Übersicht

> **Kanonische Quelle bleibt der Code** (`app/**/page.tsx`, `app/api/**/route.ts`). Diese Datei
> ist die kuratierte Übersicht – sie wird bei **jeder** route-verändernden Änderung mitgepflegt
> (CLAUDE.md-Guardrail). Ein automatischer Drift-Check (`scripts/project/checks/pre-push.d/routes-doc-check.sh`)
> erzwingt die Übereinstimmung fail-closed im Push-Gate.
>
> **Pfad-Konventionen:** Route Groups `(name)` erzeugen **kein** URL-Segment (werden im Pfad
> weggelassen); private Ordner `_name` sind vom Routing ausgenommen und **nicht** gelistet.

**Zugriffs-Semantik:**

- **öffentlich** – ohne Anmeldung erreichbar. Seiten (z. B. `/login`) über den
  `authorized`-Callback in [`auth.config.ts`](../auth.config.ts); API-Routen zusätzlich im
  [`proxy.ts`](../proxy.ts)-Negativ-Lookahead-Matcher ausgenommen.
- **angemeldet** – Anmeldung nötig, aber keine spezifische Rolle.
- **`veranstalter` / `verwalter`** – Rollen-Gate. Quelle je Seite: `hasRole(...)` im `page.tsx`
  (Komfort-Redirect; die eigentliche Durchsetzung liegt serverseitig in den Server Actions über
  `requireRole`, siehe [`lib/authz.ts`](../lib/authz.ts)).

## Seiten (`app/**/page.tsx`)

| Pfad | Typ | Funktion | Zugriff |
|------|-----|----------|---------|
| `/` | Seite | Startseite: rollengefilterte Bereichs-Kacheln; für `veranstalter` darüber die offenen Veranstaltungen als Schnellzugriff (#374, ADR-057 D3) | angemeldet (Veranstaltungsliste nur mit `veranstalter`) |
| `/login` | Seite | Anmeldung (Credentials) | öffentlich |
| `/theke/[token]` | Seite | Selbstbedienung (Namenswahl + Verzehr erfassen) | öffentlich (kein Auth-Gate, Token; Rate-Limit im Proxy, ADR-048) |
| `/veranstaltung` | Seite | Veranstaltungs-Liste (Gruppen „Offen"/„Abgeschlossen", Katalog + Kasse je Zeile); Anlegen per „+ Neu"-Dialog (#373) | `veranstalter` |
| `/veranstaltung/[id]` | Seite | Veranstaltung führen (Detail); Metadaten bearbeiten + löschen für datierte, offene Veranstaltungen (#352) | `veranstalter` |
| `/veranstaltung/[id]/verzehr` | Seite | Verzehr erfassen (Einzelansicht je Person: Chip-Leiste, Kategorie-Umschalter Getränke/Kaffee/Essen, „Nächste Person"); personenbezogener Einstieg via `?zeile=<zeileId>` | `veranstalter` |
| `/veranstaltung/[id]/auslagen` | Seite | Auslagenerstattung | `veranstalter` |
| `/veranstaltung/[id]/kassieren` | Seite | Kassieren & Abschluss; personenbezogener Einstieg via `?zeile=<zeileId>` | `veranstalter` |
| `/verwaltung/katalog` | Seite | Leitet auf `/verwaltung/katalog/[id]` mit dem Standard-Katalog um (#345) | `verwalter` |
| `/verwaltung/katalog/[id]` | Seite | Katalog/Preise pflegen; `[id]` wählt den gerade gepflegten Katalog (Auswahlliste + Katalog-Management: anlegen/umbenennen/deaktivieren/duplizieren, #345); Artikel nach Kategorie, Anlegen/Bearbeiten im Dialog (#373) | `verwalter` |
| `/verwaltung/teilnehmer` | Seite | Teilnehmer-Stammdaten pflegen; Anlegen per „+ Neu"-Dialog (#373) | `verwalter` |
| `/verwaltung/theke` | Seite | Stehende Theke je Kasse: Zugangslink und QR-Code anzeigen und drucken (#181); Formular zum Einrichten (idempotent, #373) nur für `verwalter` | `verwalter` oder `veranstalter` |

## API-Route-Handler (`app/api/**/route.ts`)

| Pfad | Typ | Funktion | Zugriff |
|------|-----|----------|---------|
| `/api/veranstaltung/[id]/bericht` | API | Abschlussbericht-Download (`?format=xlsx\|pdf`, `?umfang=voll\|getraenke` – Default `voll`) | `veranstalter` |
| `/api/veranstaltung/[id]/aushang` | API | Aushang mit Zugangslink und QR-Code als PDF (A4, inline) für eine offene Veranstaltung oder die stehende Theke (#181, #307, ADR-067) | `veranstalter`; für die Theke auch `verwalter` |
| `/api/auth/[...nextauth]` | API | Auth.js-Handler (Login/Session/Callback) | öffentlich (proxy-exempt) |
| `/api/health` | API | Healthcheck (Liveness/Readiness) | öffentlich (proxy-exempt) |
| `/api/version` | API | Versions-/Build-Info | öffentlich (proxy-exempt) |

## Weitere (metadaten-generierte) Routen

Nicht Teil des Drift-Checks (kein `page.tsx`/`route.ts`), der Vollständigkeit halber notiert:

- `app/manifest.ts` erzeugt `/manifest.webmanifest` (PWA-Manifest, öffentlich).
