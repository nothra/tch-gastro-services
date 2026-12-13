#!/usr/bin/env bash
# adr-prefix-check.sh – ADR-Verweise in lebenden projekteigenen Dateien (#429, #461, Factory-ADR-063 D8)
#
# Regel je Verweis `<Präfix>ADR-<nummer>` (Nummer mit mindestens drei Ziffern):
#   - ohne Präfix oder `App-`  → App-ADR: docs/adr/<nummer>-*.md muss existieren, sonst Fehler (fail-closed).
#   - `Factory-`               → Factory-ADR: fehlt docs/factory/adr/<nummer>-*.md, nur Warnung (Spec #461 E1:
#                                Versionslücke zur übernommenen Factory-Kopie oder Tippfehler, Push bleibt frei).
#   - jedes andere Präfix      → Fehler (fail-closed, E2): genau `Factory-` und `App-` sind zulässig, auch
#                                `factory-`, `Factroy-` oder `155-` blockieren.
# Das Präfix ist alles direkt vor `ADR-` bis zum letzten Zeichen, das weder Buchstabe, Ziffer noch `-` ist.
#
# Geprüfte Dateien: alle getrackten Dateien der Seite `project` (ownership-check.sh --list project, also außerhalb
# factory.lock), ohne die historischen Texte docs/specs/, tasks/ und docs/CHANGELOG.md (E3 der Spec #429).
#
# Exit 1, sobald ein Fehler vorliegt (`Datei:Zeile: Verweis` im Fehler-Block, Warnungen getrennt darunter);
# nicht bestimmbare Dateimenge (ownership-check scheitert oder liefert nichts) → Exit 1. Sonst Exit 0, Warnungen
# werden dann nur ausgegeben.
# Läuft als Projekt-Check über den Erweiterungspunkt scripts/project/checks/pre-push.d/.
#
# Projektwurzel: FACTORY_DIR (Tests/Override) sonst vier Ebenen über scripts/project/checks/pre-push.d/.
# ownership-check.sh kommt aus demselben Repo wie dieses Skript und wird mit FACTORY_DIR auf die Projektwurzel gerichtet.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${FACTORY_DIR:-$(cd "$SCRIPT_DIR/../../../.." && pwd)}"
OWNERSHIP_CHECK="$SCRIPT_DIR/../../../checks/ownership-check.sh"
HISTORICAL_PATHS='^(docs/specs/|tasks/|docs/CHANGELOG\.md$)'
ADR_REF='(^|[^A-Za-z0-9-])[A-Za-z0-9-]*ADR-[0-9]{3,}'
# grep-Treffer `Datei:Zeile:<Zeichen davor><Präfix>ADR-NNN` – das Zeichen davor kann `:` sein, daher Regex statt
# Trennzeichen. Gruppen: 1 Datei, 2 Zeile, 3 Präfix (leer, `App-`, `Factory-` oder unzulässig), 4 Nummer.
HIT_PARTS='^(.*):([0-9]+):[^A-Za-z0-9-]?([A-Za-z0-9-]*)ADR-([0-9]+)$'

# Befund-Arten zwischen Erzeuger (classify_adr_refs) und Filter (findings_of): ein Tippfehler würde einen Fehler verschlucken.
ERROR_KIND=fehler
WARNING_KIND=warnung

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

cd "$ROOT" || {
  echo -e "${RED}✗${NC} Projektwurzel nicht erreichbar: $ROOT"
  exit 1
}

# Lebende projekteigene Dateien, eine je Zeile. Scheitert ownership-check, ist die Menge unbekannt → fail-closed.
living_project_files() {
  local files errors
  errors="$(mktemp)"
  files="$(FACTORY_DIR="$ROOT" bash "$OWNERSHIP_CHECK" --list project 2>"$errors")" || {
    echo -e "${RED}✗${NC} ownership-check.sh --list project ist gescheitert – Projekt-Dateien nicht bestimmbar (fail-closed):" >&2
    sed 's/^/    /' "$errors" >&2
    rm -f "$errors"
    return 1
  }
  rm -f "$errors"
  [ -n "$files" ] || {
    echo -e "${RED}✗${NC} ownership-check.sh --list project lieferte keine Datei (fail-closed)" >&2
    return 1
  }
  grep -vE "$HISTORICAL_PATHS" <<< "$files" || true
}

# adr_file_exists <verzeichnis> <nummer> – gibt es <verzeichnis>/<nummer>-*.md? Fehlt das Verzeichnis: nein.
adr_file_exists() {
  local candidates=( "$1/$2"-*.md )
  [ -e "${candidates[0]}" ]
}

# Alle Treffer als `Datei:Zeile:<Treffer>`, ein grep-Lauf über die ganze Dateimenge (keine read-Schleifen über stdin,
# siehe Regressionstest 2b in factory-split-t3-tests.sh). -s: getrackt, aber im Arbeitsbaum gelöscht. Bewusste Grenze:
# eine getrackte, aber unlesbare Datei (grep-Exit 2) bleibt ungeprüft – im Repo-Klon praktisch ausgeschlossen.
adr_ref_hits() {
  tr '\n' '\0' <<< "$1" | xargs -0 grep -I -H -n -o -s -E "$ADR_REF" --
}

# Bewertet jeden Treffer und gibt je Befund eine Zeile `fehler|<Meldung>` oder `warnung|<Meldung>` aus,
# die Meldung beginnt mit `Datei:Zeile: <Präfix>ADR-NNN`.
classify_adr_refs() {
  local hit location prefix number ref
  while IFS= read -r hit; do
    [[ "$hit" =~ $HIT_PARTS ]] || continue
    location="${BASH_REMATCH[1]}:${BASH_REMATCH[2]}"
    prefix="${BASH_REMATCH[3]}"
    number="${BASH_REMATCH[4]}"
    ref="${prefix}ADR-$number"
    case "$prefix" in
      '' | App-)
        adr_file_exists docs/adr "$number" ||
          printf '%s|%s: %s (keine App-ADR unter docs/adr/)\n' "$ERROR_KIND" "$location" "$ref" ;;
      Factory-)
        adr_file_exists docs/factory/adr "$number" ||
          printf '%s|%s: %s\n' "$WARNING_KIND" "$location" "$ref" ;;
      *)
        printf '%s|%s: %s (unzulässiges Präfix – nur Factory- oder App-)\n' "$ERROR_KIND" "$location" "$ref" ;;
    esac
  done
}

# findings_of <art> <befunde> – die Meldungen einer Art, eingerückt.
findings_of() {
  grep "^$1|" <<< "$2" | sed "s/^$1|/    /"
}

FILES="$(living_project_files)" || exit 1
HITS="$(adr_ref_hits "$FILES")"
FINDINGS="$(classify_adr_refs <<< "$HITS")"
ERRORS="$(findings_of "$ERROR_KIND" "$FINDINGS")"
WARNINGS="$(findings_of "$WARNING_KIND" "$FINDINGS")"

if [ -z "$ERRORS" ] && [ -z "$WARNINGS" ]; then
  echo -e "${GREEN}✓${NC} ADR-Verweise in projekteigenen Dateien: App-ADRs unter docs/adr/, Factory-ADRs unter docs/factory/adr/"
  exit 0
fi

if [ -n "$ERRORS" ]; then
  echo -e "${RED}✗${NC} Fehler – ADR-Verweise, die nicht auflösen oder ein unzulässiges Präfix tragen:"
  printf '%s\n' "$ERRORS"
  echo -e "${YELLOW}→${NC} App-ADR als ADR-<nummer> oder App-ADR-<nummer>, Factory-ADR als Factory-ADR-<nummer> schreiben (Factory-ADR-063 D8, #429, #461)."
fi

if [ -n "$WARNINGS" ]; then
  [ -z "$ERRORS" ] || echo ""
  echo -e "${YELLOW}⚠${NC} Warnung – Factory-ADR-Verweise ohne Datei unter docs/factory/adr/ (Factory-Update ausstehend oder Tippfehler; blockiert nicht):"
  printf '%s\n' "$WARNINGS"
fi

[ -z "$ERRORS" ]
