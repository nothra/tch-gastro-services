# Spec: Zugangslink und QR-Code drucken (#181, #307)

## Kontext

Teilnehmer erfassen ihren Verzehr selbst, indem sie einen Link öffnen oder einen QR-Code scannen
([spec-54](spec-54-selbstbedienung-link.md)). Der Code soll auf Papier an der Theke hängen. Das geht
heute nicht:

- **Offene Veranstaltung (#307):** Link und QR-Code stehen im Dialog „Link & QR teilen“, die App hat
  aber keine Druckunterstützung. Ein Ausdruck enthielte Navigation und Bedienelemente.
- **Stehende Theke (#181):** Link und QR-Code werden nirgends angezeigt. `/verwaltung/theke` kann die
  Theke je Kasse nur einrichten.

Beide Fälle brauchen dasselbe Blatt und werden deshalb zusammen umgesetzt.

## Scope

**Inbegriffen:**

- Druckblatt mit Link und QR-Code für eine offene, datierte Veranstaltung.
- Anzeige und Druckblatt von Link und QR-Code der stehenden Theke, je Kasse.
- Zugriff auf Anzeige und Druck der Theke für `verwalter` **und** `veranstalter`.
- Eine gemeinsame Blattvorlage für beide Fälle (ADR-025 D5).

**Nicht inbegriffen:**

- Änderungen an der Erfassung unter `/theke/[token]`.
- Token-Rotation oder Ablauf des Links.
- Gestaltungsoptionen (Logo, eigener Text, andere Papierformate, mehrere Codes je Blatt).
- Drucken anderer Seiten oder Berichte.
- Einrichten der Theke durch reine Veranstalter: Das Formular bleibt in der Oberfläche `verwalter`
  vorbehalten.

## Akzeptanzkriterien

### A) Inhalt und Form des Blatts (beide Fälle)

- [ ] **AK1** GIVEN ein Druckblatt WHEN es gedruckt oder als PDF gesichert wird THEN enthält es
      Titel, QR-Code, den vollständigen Link als lesbaren Text und die Kurzanleitung „QR-Code
      scannen, Namen wählen, Verzehr erfassen – ohne Anmeldung.“
- [ ] **AK2** GIVEN ein Druckblatt WHEN es auf A4 im Hochformat gedruckt wird THEN ist es genau eine
      Seite, QR-Code und Link sind nicht abgeschnitten, auch bei der längsten zulässigen Bezeichnung.
- [ ] **AK3** GIVEN ein Druckblatt WHEN es gedruckt wird THEN erscheinen weder Navigation, Kopfzeile
      und Umgebungsbanner der App noch Schaltflächen oder Dialograhmen.
- [ ] **AK4** GIVEN ein Druckblatt WHEN es auf A4 gedruckt wird THEN ist der QR-Code mindestens
      8 × 8 cm groß, schwarz auf weiß (auch bei dunklem Farbschema des Geräts) und hat einen weißen
      Rand von mindestens 4 Modulen.
- [ ] **AK5** GIVEN der QR-Code des Blatts WHEN er dekodiert wird THEN ergibt er exakt die
      abgedruckte Adresse, und diese öffnet `/theke/[token]` genau der gewählten Veranstaltung bzw.
      Theke.

### B) Offene Veranstaltung (#307)

- [ ] **AK6** GIVEN eine offene, datierte Veranstaltung WHEN ein `veranstalter` „Link & QR teilen“
      öffnet THEN findet er dort die Aktion „Drucken“, die zum Druck des Blatts führt.
- [ ] **AK7** GIVEN das Blatt einer Veranstaltung WHEN es gedruckt wird THEN ist der Titel die
      Bezeichnung, und das Datum steht dabei.
- [ ] **AK8** GIVEN eine abgeschlossene Veranstaltung WHEN ein `veranstalter` ihre Detailseite öffnet
      THEN gibt es wie bisher weder „Link & QR teilen“ noch „Drucken“.

### C) Stehende Theke (#181)

- [ ] **AK9** GIVEN eine eingerichtete Theke WHEN ein `verwalter` oder ein `veranstalter` die
      Theken-Ansicht öffnet THEN sieht er je eingerichteter Kasse den Namen der Kasse, den Link und
      den QR-Code und kann das Blatt dieser Kasse einzeln „Drucken“.
- [ ] **AK10** GIVEN das Blatt einer Theke WHEN es gedruckt wird THEN enthält der Titel den Namen der
      Kasse (z. B. „Theke Montagsrunde“), und es steht kein Datum darauf.
- [ ] **AK11** GIVEN eine Kasse ohne eingerichtete Theke WHEN die Theken-Ansicht geöffnet wird THEN
      erscheint für sie weder Link noch QR-Code noch „Drucken“, sondern der Hinweis, dass noch keine
      Theke angelegt ist. Das Öffnen der Ansicht legt keine Theke an.
- [ ] **AK12** GIVEN ein `verwalter` WHEN er eine Theke erfolgreich einrichtet THEN erscheinen Link,
      QR-Code und „Drucken“ dieser Kasse ohne manuelles Neuladen.
- [ ] **AK13** GIVEN ein Nutzer mit `veranstalter`, aber ohne `verwalter` WHEN er die Theken-Ansicht
      öffnet THEN sieht er das Formular zum Einrichten nicht.
- [ ] **AK14** GIVEN ein Nutzer mit `verwalter` oder `veranstalter` WHEN die Navigation gerendert wird
      THEN führt genau ein Eintrag „Theke“ zur Theken-Ansicht; ohne beide Rollen fehlt er.

### D) Dokumentation

- [ ] **AK15** GIVEN neue Routen oder geänderter Zugriff WHEN die Änderung fertig ist THEN ist
      `docs/routes.md` aktuell.
- [ ] **AK16** GIVEN das Wording-Glossar WHEN die Änderung fertig ist THEN führt es „Drucken“ unter
      den festen Verben.

## Fehlerszenarien

- [ ] **FS1** Zugriff ohne passende Rolle: Wer weder `verwalter` noch `veranstalter` ist, bekommt in
      der Theken-Ansicht den Kein-Zugriff-Hinweis. Link und QR-Code verlassen den Server nicht. Für
      das Blatt einer datierten Veranstaltung gilt dasselbe ohne die Rolle `veranstalter`.
- [ ] **FS2** Veranstaltung inzwischen abgeschlossen: Wird ein Druckblatt über eine eigene Adresse neu
      geladen oder abgerufen, entsteht kein Blatt mehr. (Entfällt, wenn der Druck ohne eigene Adresse
      gelöst wird.)
- [ ] **FS3** Unbekannte Veranstaltung: neutrale Nicht-gefunden-Antwort, kein Blatt.
      (Entfällt wie FS2.)
- [ ] **FS4** Druck abgebrochen: Nach dem Abbrechen ist die App unverändert bedienbar, es wurden keine
      Daten geändert.

## Gesetzte Entscheidungen

**Von Ralf, 2026-12-28:**

- Das Blatt enthält eine Kurzanleitung.
- Den Theken-Aushang dürfen `verwalter` und `veranstalter` anzeigen und drucken. Das ändert
  [spec-373](spec-373-listenseiten-liste-zuerst.md) AK3.3–AK3.5, wonach die Theken-Seite nur
  `verwalter` offensteht.

**Annahmen (vorgeschlagen, ohne Widerspruch):**

- A4 im Hochformat, schwarz auf weiß, eine gemeinsame Blattvorlage, Datum nur bei der Veranstaltung.
- Abgeschlossene Veranstaltungen sind nicht druckbar.

**Annahmen dieser Spec (noch nicht besprochen):**

- Reine Veranstalter dürfen die Theke anzeigen und drucken, sehen aber das Formular zum Einrichten
  nicht (AK13). `ensureThekeAction` erlaubt serverseitig weiterhin beide Rollen.
- Der Titel des Theken-Blatts nennt die Kasse, weil jede Theke intern „Stehende Theke“ heißt und zwei
  Aushänge sonst nicht unterscheidbar wären (AK10).
- Mindestgröße des QR-Codes 8 × 8 cm (AK4).

## Offene Fragen

**Für /architecture:**

- [ ] Druckweg: Print-Stylesheet, eigene Druck-Route oder serverseitiges PDF? `qrcode` soll dabei aus
      dem Client-Bundle bleiben (ADR-034 D5, ADR-053 D5).
- [ ] Ort der Theken-Ansicht für beide Rollen: `/verwaltung/theke` öffnen oder eine eigene Ansicht?
      `NavItem` kennt bisher genau eine Rolle je Eintrag (`lib/navigation.ts`).
