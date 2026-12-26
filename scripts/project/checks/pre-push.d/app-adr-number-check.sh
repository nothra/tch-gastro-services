#!/usr/bin/env bash
# app-adr-number-check.sh – keine App-ADR-Nummer doppelt in docs/adr/ (#321)
#
# Parallele Branches leiten die Nummer aus „höchste vorhandene + 1" ab; der zweite Merge erzeugt keinen Konflikt, weil sich
# die Dateinamen im Slug unterscheiden. Ein Verweis `ADR-NNN` ist danach mehrdeutig. Geprüft werden die getrackten Dateien
# docs/adr/NNN-*.md – README.md und ungetrackte Entwürfe zählen nicht. docs/factory/adr/ hat eine eigene Nummernfolge
# (Factory-ADR-063 D8) und einen eigenen Check (scripts/checks/adr-number-collision-check.sh).
#
# Exit 0 = jede Nummer höchstens einmal, 1 = mindestens eine Nummer mehrfach (alle Nummern und Dateien genannt),
# 2 = ADRs nicht bestimmbar (git ls-files scheitert, keine ADR, nicht auswertbarer Dateiname) – fail-closed.
# Läuft als Projekt-Check über den Erweiterungspunkt scripts/project/checks/pre-push.d/, in CI über die Projekt-Suite.
#
# Projektwurzel: FACTORY_DIR (Tests/Override) sonst vier Ebenen über scripts/project/checks/pre-push.d/.

set -uo pipefail
export LC_ALL=C  # byteweise sortieren und filtern, unabhängig von der Locale des Aufrufers

ROOT="${FACTORY_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)}"
ADR_DIR="docs/adr"

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# abort_undeterminable <grund> – die ADR-Menge ist unbekannt, das darf nicht als „keine Kollision" enden.
abort_undeterminable() {
  echo -e "${RED}✗${NC} App-ADR-Nummern nicht prüfbar (fail-closed): $1" >&2
  exit 2
}

TRACKED="$(git -C "$ROOT" -c core.quotepath=false ls-files -- "$ADR_DIR")" ||
  abort_undeterminable "git ls-files in $ROOT gescheitert"
# Trotz quotepath=false setzt Git Namen mit ", \ oder Steuerzeichen in Anführungszeichen; der Filter unten übersähe sie.
if grep -q '^"' <<< "$TRACKED"; then
  abort_undeterminable "Dateiname mit Sonderzeichen unter $ADR_DIR/"
fi

# sort -u: in einem offenen Merge-/Rebase-Konflikt listet Git dieselbe Datei je Stage einmal.
ADRS="$(sed -nE "s#^$ADR_DIR/([0-9]{3,}-[^/]*\.md)\$#\1#p" <<< "$TRACKED" | sort -u)"
[ -n "$ADRS" ] || abort_undeterminable "keine getrackte ADR unter $ADR_DIR/"

DUPLICATE_NUMBERS="$(cut -d- -f1 <<< "$ADRS" | uniq -d)"
if [ -z "$DUPLICATE_NUMBERS" ]; then
  echo -e "${GREEN}✓${NC} App-ADR-Nummern eindeutig ($(grep -c '' <<< "$ADRS") ADRs in $ADR_DIR/)"
  exit 0
fi

while IFS= read -r number; do
  files="$(grep "^$number-" <<< "$ADRS" | tr '\n' ' ')"
  echo -e "${RED}✗${NC} App-ADR-Nummer $number mehrfach vergeben: ${files% }"
done <<< "$DUPLICATE_NUMBERS"
echo -e "${YELLOW}→${NC} Die später gemergte ADR auf die nächste freie Nummer umnummerieren (Vorgehen: $ADR_DIR/README.md)."
exit 1
