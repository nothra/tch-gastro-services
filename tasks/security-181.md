# Security Review: Task 181

## Isolation
- Perspektive security: Sub-Agent factory-security

## Kritische Findings (Blocker)
Keine.

## Wichtige Findings
Keine.

## Hinweise
- [ ] [Logging & Monitoring] `app/api/veranstaltung/[id]/aushang/route.ts:28` und `:35` lehnen fehlende Rollen mit 403 ab, protokollieren das aber nicht. spec-48 (Zeile 63) verlangt „403-artig, protokolliert“; der Guard `requireAnyRole` macht das. Der Zugriffsschutz ist nicht betroffen. Dasselbe gilt vorbestehend für `app/api/veranstaltung/[id]/bericht/route.ts:67`. Beide Stellen zusammen als Kleinfund in `docs/project/kleinfunde.md` abgelegt.
- [ ] [Konfiguration] Die Adresse auf Blatt und QR-Code stammt aus den Request-Headern `host` und `x-forwarded-proto` (`lib/base-url.ts`, unverändert), steht jetzt aber dauerhaft auf Papier. Ein praktischer Angriffsweg ist nicht erkennbar: Ein Angreifer müsste den Header in der angemeldeten Anfrage des Opfers setzen, und `no-store` schließt Cache-Poisoning aus. Es bleibt das in ADR-067 dokumentierte Bedienrisiko, einen Aushang von INT oder einer Preview zu drucken. Kein Handlungszwang; optional eine fest konfigurierte Basisadresse in Produktion.

## Geprüft ohne Befund
- **Autorisierung:** Reihenfolge Rolle → 404 → Rolle je Typ → Status. Ein reiner `verwalter` bekommt für datierte Veranstaltungen 403. Die Route liegt unter dem `proxy.ts`-Matcher, die Theken-Seite lädt Token erst nach der Rollenprüfung.
- **Injection/XSS:** Id parametrisiert über Drizzle, Bezeichnung als reiner Textknoten im PDF, inline gerendertes SVG allein aus `qrcode`. Die `pdfmake`-Policies gegen URL- und Dateizugriffe sind beim Umzug nach `lib/pdf.ts` unverändert.
- **Daten und Fehler:** PDF mit `private, no-store`; im Code gibt es keinen Serwist-Service-Worker, der es trotzdem ablegen könnte. Ablehnungen enthalten kein Token, der GET ändert keine Daten.
- **Secrets:** Keine im Diff. `e2e/zugang-drucken.spec.ts` liest Zugangsdaten aus Umgebungsvariablen und erzeugt das Testpasswort zur Laufzeit.
- **Dependencies:** `package.json` und Lockfile unverändert. `pnpm audit --prod` ohne bekannte Schwachstellen (Lauf des Sub-Agenten).

Die aufrufende Session hat Autorisierung, Injection, Header und Secrets am Code gegengelesen. Tests wurden in diesem Schritt nicht ausgeführt.

## Ergebnis
PASSED
