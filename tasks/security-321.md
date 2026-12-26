# Security Review: Task 321

## Isolation
- Perspektive security: Sub-Agent factory-security

> Geprüft am committeten Stand `b9b6b3a` gegen `origin/main`.

## Kritische Findings (Blocker)
_Keine._

## Wichtige Findings
_Keine._

## Hinweise
_Keine._

## Prüfgrundlage

**Sub-Agent (nur lesend, nichts ausgeführt):**
- **Injection:** `app-adr-number-check.sh` verarbeitet als Fremdeingabe nur getrackte Dateinamen. Expansionen sind
  gequotet, `eval` kommt nicht vor. Namen mit Backslash, Anführungszeichen oder Steuerzeichen quotet Git, der Check
  bricht dann mit Exit 2 ab; `echo -e` bekommt sie nicht zu sehen. Das `eval` in `app-adr-number-tests.sh` stellt nur
  die eigene Ausgabe von `trap -p` wieder her.
- **Fixtures:** Tests arbeiten in `mktemp -d`, der simulierte Push geht an ein lokales Bare-Repo.
- **Secrets, Dependencies, Error Handling:** keine Secrets oder personenbezogenen Daten, keine neuen Abhängigkeiten,
  Meldungen nennen nur Repo-Pfad, Nummern und Dateinamen.
- **Auth, XSS, SQL, Kryptographie:** nicht betroffen.

**Gegenprobe des Koordinators:**
- **Ausgeführt:** Projekt-Suite 498 grün, 0 rot. Darin belegt: Kollision → Exit 1, Name mit Anführungszeichen,
  kaputter Index, kein Git-Repo und leere ADR-Menge → Exit 2, Push mit doppelter Nummer wird abgelehnt.
  `app-adr-number-check.sh` am echten Baum grün (37 ADRs).
- **Gelesen:** Workflows, Deploy-Freeze-Skripte und `app/` ändern nur Kommentare; Permissions, Bedingungen und
  Secret-Verwendung sind unverändert. Auch der Diff unter `tasks/`, den der Sub-Agent nicht vollständig sah, enthält
  keine Secrets.
- **Nicht ausgeführt:** ein eigenes Probe-Skript mit feindlichen Dateinamen (Kommandosubstitution, ESC-Zeichen,
  Zeilenumbruch, Backslash), weil die Freigabe fehlte. Diese Fälle sind nur durch Lesen geprüft.

## Ergebnis
PASSED
