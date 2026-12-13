#!/usr/bin/env bash
# adr-prefix-check.sh – unpräfixierte ADR-Verweise in lebenden projekteigenen Dateien (#429, Factory-ADR-063 D8)
#
# Regel: Nennt eine lebende projekteigene Datei eine ADR ohne Präfix (`ADR-` + Nummer), muss es die App-ADR
# docs/adr/<nummer>-*.md geben. Eine Factory-ADR heißt in projekteigenen Texten `Factory-ADR-<nummer>`.
#
# Geprüfte Dateien: alle getrackten Dateien der Seite `project` (ownership-check.sh --list project, also außerhalb
# factory.lock), ohne die historischen Texte docs/specs/, tasks/ und docs/CHANGELOG.md (E3 der Spec #429).
# Treffer: `ADR-` mit mindestens drei Ziffern, wenn davor kein Buchstabe, keine Ziffer und kein `-` steht
# (`Factory-ADR-…` und `App-ADR-…` zählen also nicht).
#
# Fail-closed: jeder Verweis ohne App-ADR → Exit 1 mit `Datei:Zeile: Verweis`; nicht bestimmbare Dateimenge
# (ownership-check scheitert oder liefert nichts) → Exit 1. Grün → Exit 0.
# Läuft als Projekt-Check über den Erweiterungspunkt scripts/project/checks/pre-push.d/.
#
# Projektwurzel: FACTORY_DIR (Tests/Override) sonst vier Ebenen über scripts/project/checks/pre-push.d/.
# ownership-check.sh kommt aus demselben Repo wie dieses Skript und wird mit FACTORY_DIR auf die Projektwurzel gerichtet.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${FACTORY_DIR:-$(cd "$SCRIPT_DIR/../../../.." && pwd)}"
OWNERSHIP_CHECK="$SCRIPT_DIR/../../../checks/ownership-check.sh"
HISTORICAL_PATHS='^(docs/specs/|tasks/|docs/CHANGELOG\.md$)'
UNPREFIXED_REF='(^|[^A-Za-z0-9-])ADR-[0-9]{3,}'
# grep-Treffer `Datei:Zeile:<Zeichen davor>ADR-NNN` – das Zeichen davor kann `:` sein, daher Regex statt Trennzeichen.
HIT_PARTS='^(.*):([0-9]+):.?ADR-([0-9]+)$'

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

app_adr_exists() {
  local candidates=( docs/adr/"$1"-*.md )
  [ -e "${candidates[0]}" ]
}

# Alle Treffer als `Datei:Zeile:<Treffer>`, ein grep-Lauf über die ganze Dateimenge (keine read-Schleifen über stdin,
# siehe Regressionstest 2b in factory-split-t3-tests.sh). -s: getrackt, aber im Arbeitsbaum gelöscht. Bewusste Grenze:
# eine getrackte, aber unlesbare Datei (grep-Exit 2) bleibt ungeprüft – im Repo-Klon praktisch ausgeschlossen.
unprefixed_hits() {
  tr '\n' '\0' <<< "$1" | xargs -0 grep -I -H -n -o -s -E "$UNPREFIXED_REF" --
}

# Gibt je Verweis ohne App-ADR eine Zeile `Datei:Zeile: ADR-NNN` aus.
report_unprefixed_refs() {
  local hit
  while IFS= read -r hit; do
    [[ "$hit" =~ $HIT_PARTS ]] || continue
    app_adr_exists "${BASH_REMATCH[3]}" ||
      printf '%s:%s: ADR-%s\n' "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}" "${BASH_REMATCH[3]}"
  done
}

FILES="$(living_project_files)" || exit 1
HITS="$(unprefixed_hits "$FILES")"
FINDINGS="$(report_unprefixed_refs <<< "$HITS")"

if [ -z "$FINDINGS" ]; then
  echo -e "${GREEN}✓${NC} ADR-Verweise in projekteigenen Dateien: unpräfixiert nur auf App-ADRs (docs/adr/)"
  exit 0
fi

echo -e "${RED}✗${NC} Unpräfixierte ADR-Verweise ohne App-ADR unter docs/adr/:"
printf '%s\n' "$FINDINGS" | sed 's/^/    /'
echo ""
echo -e "${YELLOW}→${NC} Eine Factory-ADR in projekteigenen Texten als Factory-ADR-<nummer> schreiben (Factory-ADR-063 D8, #429)."
exit 1
