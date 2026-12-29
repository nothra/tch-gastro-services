# Spec: E2E gegen Vercel-Previews ohne Vercel-Toolbar

## Kontext

Das Deploy-Gate zu `b3a0752` (#495) ist gegen INT an zwei AK4-Tests in `e2e/konto-menue-ohne-popover.spec.ts`
gescheitert ([Lauf 52487626216](https://github.com/nothra/tch-gastro-services/actions/runs/52487626216)): Das Element
`vercel-live-feedback` der Vercel-Toolbar fing die Klicks ab. Die Toolbar gibt es nur auf Previews, lokal und im
CI-Job `e2e` fällt der Fehler deshalb nicht auf. Production wurde nicht promotet, ein Deploy-Freeze ist aktiv (#497).

Vermutet, nicht bestätigt: Die Popover-Nachstellung des Tests trifft auch die Toolbar, die dadurch die Seite verdeckt.

## Scope

**Inbegriffen:** E2E-Läufe gegen ein nicht lokales Ziel senden den Header `x-vercel-skip-toolbar`
([Vercel-Doku](https://vercel.com/docs/vercel-toolbar/managing-toolbar)).

**Nicht inbegriffen:** Änderungen an der App, an der Popover-Nachstellung oder an den Toolbar-Einstellungen im
Vercel-Projekt; das Aufheben des Deploy-Freeze (Freigabe durch einen Maintainer, ADR-064).

## Akzeptanzkriterien

- [ ] **AK1** GIVEN ein nicht lokales E2E-Ziel WHEN die Playwright-Konfiguration geladen wird THEN enthalten die
  Zusatz-Header `x-vercel-skip-toolbar`, mit und ohne Bypass-Secret.
- [ ] **AK2** GIVEN ein gesetztes Bypass-Secret WHEN die Konfiguration geladen wird THEN bleiben die beiden
  Bypass-Header unverändert erhalten.
- [ ] **AK3** GIVEN ein lokales Ziel WHEN die Konfiguration geladen wird THEN wird der Toolbar-Header nicht gesendet.
- [ ] **AK4** GIVEN der Fix ist auf `main` WHEN das Deploy-Gate läuft THEN ist der Schritt „E2E gegen INT“ grün.
  Erst nach dem Merge prüfbar, deshalb keine Checkbox der Task-Datei.

## Fehlerszenarien

- [ ] Bleiben die AK4-Tests gegen INT trotz Header rot, ist die Ursachenannahme falsch: Ursache neu untersuchen,
  den Freeze nicht aufheben.

## Offene Fragen

Keine.
