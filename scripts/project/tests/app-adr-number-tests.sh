#!/usr/bin/env bash
# App-ADR-Nummern (#321) – von run-project-tests.sh gesourct. Nutzt Helfer und Variablen der aufrufenden Suite.
# app-adr-number-check.sh: Fixture-Verhalten, Verdrahtung im Push-Gate und echter Repo-Stand; dazu H1 und Index der App-ADRs.
# Fixture-Pfade entstehen zur Laufzeit (ADR_DIR_321 + Dateiname), damit adr-links-check.sh sie nicht als tote ADR-Links liest.

echo ""
echo "#321 App-ADR-Nummern (Kollisions-Check, H1, Index):"

ADR_NUMBER_CHECK_321="$SCRIPTS_DIR/project/checks/pre-push.d/app-adr-number-check.sh"
assert_true "$([ -x "$ADR_NUMBER_CHECK_321" ]; echo $?)" "#321 AK5: app-adr-number-check.sh liegt ausführbar in pre-push.d"

ADR_DIR_321="docs/adr"
# add_adr_321 <repo> <dateiname> [verzeichnis=docs/adr] – legt eine ADR an und trackt sie.
add_adr_321() {
  local dir="${3:-$ADR_DIR_321}"
  mkdir -p "$1/$dir"
  printf '# ADR\n' > "$1/$dir/$2"
  git -C "$1" add -- "$dir/$2"
}
# rm_adr_321 <repo> <dateiname> – entfernt eine ADR der Fixture wieder.
rm_adr_321() { git -C "$1" rm -q -f -- "$ADR_DIR_321/$2"; }
run_number_check_321() {
  OUT_321="$(FACTORY_DIR="$1" bash "$ADR_NUMBER_CHECK_321" 2>&1)"
  RC_321=$?
}

TMP_321="$(mktemp -d)"
# Aufräumen auch bei Abbruch; die vorherigen Traps der Suite werden nach dem Block wiederhergestellt.
PREV_TRAPS_321="$(trap -p EXIT INT TERM)"
# Am selben Signal sterben, damit auch der Aufrufer abbricht (bash-gotchas.md §22).
abort_321() { rm -rf "$TMP_321"; trap - "$1"; kill -s "$1" "$$"; }
trap 'rm -rf "$TMP_321"' EXIT
trap 'abort_321 INT' INT
trap 'abort_321 TERM' TERM

REPO_321="$TMP_321/repo"
mkdir -p "$REPO_321"
git -C "$REPO_321" init -q
# Git-Voreinstellung erzwingen: sonst wäre der Umlaut-Fall auf Rechnern mit quotepath=false zufällig grün.
git -C "$REPO_321" config core.quotepath true

# FS1: keine ADR getrackt bzw. Verzeichnis fehlt → rot, nicht „0 ADRs, alles gut".
run_number_check_321 "$REPO_321"
assert_exit 2 "$RC_321" "#321 FS1: docs/adr/ fehlt → exit 2 (fail-closed)"
assert_contains_286 "$OUT_321" "keine getrackte ADR" "#321 FS1: die Meldung nennt den Grund"
add_adr_321 "$REPO_321" README.md
run_number_check_321 "$REPO_321"
assert_exit 2 "$RC_321" "#321 FS1: nur README.md, keine ADR → exit 2 (fail-closed)"

# AK6 + FS3: eindeutige Nummern mit Lücke, README.md, gleiche Nummer auf der Factory-Seite → grün.
add_adr_321 "$REPO_321" 014-eins.md
add_adr_321 "$REPO_321" 027-zwei.md
add_adr_321 "$REPO_321" 027-factory.md docs/factory/adr
run_number_check_321 "$REPO_321"
assert_exit 0 "$RC_321" "#321 AK6: eindeutige Nummern mit Lücke, gleiche Nummer unter docs/factory/adr/ → exit 0"
assert_contains_286 "$OUT_321" "2 ADRs" "#321 AK6: der Check zählt genau die App-ADRs (ohne README.md und Factory-ADR)"

# FS3: ein ungetrackter Entwurf mit belegter Nummer blockiert nicht.
draft_321="$REPO_321/$ADR_DIR_321/027-entwurf.md"
printf '# Entwurf\n' > "$draft_321"
run_number_check_321 "$REPO_321"
assert_exit 0 "$RC_321" "#321 FS3: ungetrackter Entwurf mit belegter Nummer → exit 0"
rm -f "$draft_321"

# AK5: zwei getrackte ADRs mit derselben Nummer → rot, Nummer und beide Dateien genannt.
add_adr_321 "$REPO_321" 027-drei.md
run_number_check_321 "$REPO_321"
assert_exit 1 "$RC_321" "#321 AK5: zwei ADRs mit derselben Nummer → exit 1"
assert_contains_286 "$OUT_321" "027 mehrfach vergeben: 027-drei.md 027-zwei.md" "#321 AK5: die Meldung nennt Nummer und beide Dateien"
assert_absent "$OUT_321" "027-factory.md" "#321 AK6: die Factory-ADR gleicher Nummer wird nicht genannt"
assert_absent "$OUT_321" "014-eins.md" "#321 AK5: eine eindeutige ADR wird nicht genannt"

# FS2: dreifach vergebene Nummer plus zweite Kollision → alles in einem Lauf.
add_adr_321 "$REPO_321" 027-vier.md
add_adr_321 "$REPO_321" 014-fuenf.md
run_number_check_321 "$REPO_321"
assert_exit 1 "$RC_321" "#321 FS2: mehrere Kollisionen → exit 1"
assert_contains_286 "$OUT_321" "027-drei.md 027-vier.md 027-zwei.md" "#321 FS2: alle drei Dateien der dreifachen Nummer genannt"
assert_contains_286 "$OUT_321" "014-eins.md 014-fuenf.md" "#321 FS2: die zweite Kollision steht im selben Lauf"
rm_adr_321 "$REPO_321" 027-vier.md
rm_adr_321 "$REPO_321" 027-drei.md
rm_adr_321 "$REPO_321" 014-fuenf.md

# Git quotet Umlaute (core.quotepath): die Datei darf nicht unbemerkt aus der Prüfung fallen.
add_adr_321 "$REPO_321" 027-prüfung.md
run_number_check_321 "$REPO_321"
assert_exit 1 "$RC_321" "#321 AK5: Kollision mit Umlaut im Dateinamen → exit 1"
assert_contains_286 "$OUT_321" "027-prüfung.md" "#321 AK5: die Meldung nennt den Umlaut-Namen unverändert"
rm_adr_321 "$REPO_321" 027-prüfung.md

# Ein Name, den Git trotzdem quotet (Anführungszeichen), ist nicht auswertbar → fail-closed statt übersehen.
add_adr_321 "$REPO_321" '027-"zitat".md'
run_number_check_321 "$REPO_321"
assert_exit 2 "$RC_321" "#321 FS1: nicht auswertbarer Dateiname → exit 2 (fail-closed)"
rm_adr_321 "$REPO_321" '027-"zitat".md'

# Offener Merge-/Rebase-Konflikt: Git listet dieselbe Datei je Stage – das ist keine Kollision.
conflicted_321="$ADR_DIR_321/027-zwei.md"
blob_321="$(git -C "$REPO_321" hash-object -w "$conflicted_321")"
{
  printf '0 %s\t%s\n' "$(printf '%040d' 0)" "$conflicted_321"
  printf '100644 %s 2\t%s\n' "$blob_321" "$conflicted_321"
  printf '100644 %s 3\t%s\n' "$blob_321" "$conflicted_321"
} | git -C "$REPO_321" update-index --index-info
run_number_check_321 "$REPO_321"
assert_exit 0 "$RC_321" "#321 AK6: dieselbe Datei in mehreren Konflikt-Stages → exit 0"

# FS1: kaputter Index bzw. kein Git-Repo → rot.
printf 'kaputt' > "$REPO_321/.git/index"
run_number_check_321 "$REPO_321"
assert_exit 2 "$RC_321" "#321 FS1: git ls-files scheitert (kaputter Index) → exit 2 (fail-closed)"
# Die Meldung trennt den Zweig: ohne den Abbruch endete die leere Liste ebenfalls mit Exit 2 („keine getrackte ADR").
assert_contains_286 "$OUT_321" "git ls-files in" "#321 FS1: die Meldung nennt das gescheiterte git ls-files (kaputter Index)"
mkdir -p "$TMP_321/kein-repo/docs/adr"
run_number_check_321 "$TMP_321/kein-repo"
assert_exit 2 "$RC_321" "#321 FS1: kein Git-Repo → exit 2 (fail-closed)"
assert_contains_286 "$OUT_321" "git ls-files in" "#321 FS1: die Meldung nennt das gescheiterte git ls-files (kein Git-Repo)"

# AK5/AK6 über den echten Push-Gate: der Check hängt am Erweiterungspunkt.
GATE_321="$TMP_321/gate"
mkdir -p "$GATE_321/scripts/project/checks/pre-push.d"
mk_gate_root_431 "$GATE_321"
cp "$ADR_NUMBER_CHECK_321" "$GATE_321/scripts/project/checks/pre-push.d/"
add_adr_321 "$GATE_321" 014-eins.md
run_gate_431 "$GATE_321"
assert_exit 0 "$RC_431" "#321 AK6: Push-Gate ohne Kollision → exit 0"
add_adr_321 "$GATE_321" 014-zwei.md
run_gate_431 "$GATE_321"
assert_exit 1 "$RC_431" "#321 AK5: Push-Gate mit doppelter Nummer → exit 1"
assert_contains_286 "$GATE_OUT_431" "014-eins.md 014-zwei.md" "#321 AK5: die Gate-Ausgabe nennt die betroffenen Dateien"

# AK5/AK6 im echten Hook-Kontext: Push aus einem Task-Worktree (lessons/testing.md, „Git-nutzendes Gate"). Dort ist .git
# eine Datei, und Git exportiert GIT_DIR in den Hook.
# env_321 <kommando…> – ohne geerbte Git-/Factory-Umgebung, damit nur die Fixture zählt.
env_321() { env -u GIT_DIR -u GIT_WORK_TREE -u GIT_INDEX_FILE -u FACTORY_DIR "$@"; }
git_321() { env_321 git -c user.email=t@t -c user.name=t -c commit.gpgsign=false "$@"; }
WT_321="$TMP_321/worktree"
push_321() {
  OUT_321="$(env_321 FACTORY_LINT_COMMAND=true FACTORY_TEST_COMMAND=true FACTORY_TYPECHECK_COMMAND=true \
    FACTORY_FORMAT_COMMAND=true git -C "$WT_321" push origin HEAD 2>&1)"
  RC_321=$?
}
rm_adr_321 "$GATE_321" 014-zwei.md
mkdir -p "$TMP_321/hooks"
# Der Hook protokolliert GIT_DIR: Beleg, dass er lief und Git ihm den Worktree-Kontext mitgab.
printf '#!/bin/sh\nprintf "%%s" "$GIT_DIR" > "%s"\nexec bash scripts/checks/pre-push.sh "$@"\n' \
  "$TMP_321/hook-git-dir" > "$TMP_321/hooks/pre-push"
chmod +x "$TMP_321/hooks/pre-push"
git_321 init -q --bare "$TMP_321/remote.git"
git_321 -C "$GATE_321" add -A
git_321 -C "$GATE_321" commit -q -m basis
git_321 -C "$GATE_321" remote add origin "$TMP_321/remote.git"
git_321 -C "$GATE_321" config core.hooksPath "$TMP_321/hooks"
git_321 -C "$GATE_321" worktree add -q "$WT_321" -b feature/321-worktree
push_321
assert_exit 0 "$RC_321" "#321 AK6: Push aus dem Worktree ohne Kollision geht durch"
hook_git_dir_321="$(cat "$TMP_321/hook-git-dir" 2>/dev/null)"
assert_contains_286 "$hook_git_dir_321" "/worktrees/" "#321 AK6: der pre-push-Hook lief mit GIT_DIR des Worktrees"
[ "$RC_321" -eq 0 ] || printf '%s\n' "$OUT_321"
add_adr_321 "$WT_321" 014-zwei.md
git_321 -C "$WT_321" commit -q -m kollision
push_321
assert_exit 1 "$RC_321" "#321 AK5: Push aus dem Worktree mit doppelter Nummer wird abgelehnt"
assert_contains_286 "$OUT_321" "014-eins.md 014-zwei.md" "#321 AK5: die Push-Ausgabe nennt die betroffenen Dateien"

rm -rf "$TMP_321"
trap - EXIT INT TERM
eval "$PREV_TRAPS_321"

# ─── Echter Repo-Stand ───────────────────────────────────────────────────────
# AK1/AK7: läuft in CI im Required Check `test`; eine doppelte Nummer macht ihn auch ohne lokalen Hook rot.
run_number_check_321 "$FACTORY_ROOT"
assert_exit 0 "$RC_321" "#321 AK1/AK7: jede Nummer in docs/adr/ ist nur einmal vergeben"
[ "$RC_321" -eq 0 ] || printf '%s\n' "$OUT_321"

# Wie der Check nur getrackte ADRs: ein ungetrackter Entwurf macht die Suite nicht rot (FS3).
tracked_adrs_321="$(git -C "$FACTORY_ROOT" -c core.quotepath=false ls-files -- "$ADR_DIR_321/[0-9]*.md" | sed 's#.*/##')"

# AK1: Dateiname und H1 tragen dieselbe Nummer.
h1_mismatch_321=""
while IFS= read -r name_321; do
  h1_321=""
  IFS= read -r h1_321 < "$FACTORY_ROOT/$ADR_DIR_321/$name_321"
  [[ "$h1_321" =~ ^#\ ADR[\ -]${name_321%%-*}: ]] || h1_mismatch_321="$h1_mismatch_321 $name_321"
done <<< "$tracked_adrs_321"
assert_true "$([ -z "$h1_mismatch_321" ]; echo $?)" "#321 AK1: Dateiname und H1 jeder App-ADR nennen dieselbe Nummer${h1_mismatch_321:+ (${h1_mismatch_321# })}"

# AK9: der Index führt jede ADR genau einmal, in Nummernfolge und mit der Nummer der verlinkten Datei.
INDEX_321="$FACTORY_ROOT/docs/adr/README.md"
indexed_321="$(sed -nE 's/^\| ([0-9]{3,}) \| \[.*\]\(([0-9]{3,}-[^)]*\.md)\) \|.*/\1 \2/p' "$INDEX_321")"
expected_321="$(sed -E 's/^([0-9]+)-.*/\1 &/' <<< "$tracked_adrs_321")"
assert_true "$([ -n "$indexed_321" ] && [ "$indexed_321" = "$expected_321" ]; echo $?)" "#321 AK9: der Index in docs/adr/README.md entspricht dem Verzeichnis (Nummernfolge, je ADR eine Zeile)"
index_flat_321="$(flat_286 "$INDEX_321")"
for needle_321 in 'app-adr-number-check.sh' 'Worktrees' 'nächste freie Nummer'; do
  assert_contains_286 "$index_flat_321" "$needle_321" "#321 AK9: docs/adr/README.md nennt „${needle_321}“"
done
assert_absent "$index_flat_321" 'Doppelte Nummern' "#321 AK9: der Hinweis auf bekannte Dubletten ist entfallen"

# AK4: die umnummerierten ADRs nennen ihre alte Nummer.
for renamed_321 in 063:027 064:032; do
  renamed_flat_321="$(cat "$FACTORY_ROOT"/docs/adr/"${renamed_321%:*}"-*.md | tr '\n' ' ')"
  assert_contains_286 "$renamed_flat_321" "vormals ADR-${renamed_321#*:}, umnummeriert wegen Nummernkollision (#321)" \
    "#321 AK4: ADR-${renamed_321%:*} trägt den Nachtrag mit der alten Nummer"
  grep -qE "Nachtrag [0-9]{4}-[0-9]{2}-[0-9]{2}:[*]{2} vormals ADR-${renamed_321#*:}," <<< "$renamed_flat_321"
  assert_true "$?" "#321 AK4: der Nachtrag in ADR-${renamed_321%:*} ist datiert"
done

# AK2/AK10: kein Verweis auf eine ADR-Datei läuft ins Leere.
# Prüft das ganze Repo: Benennt ein Factory-Release eine ADR um, wird dessen Update-PR hier rot, bis die Verweise
# nachgezogen sind. Der lokale Push-Gate meldet tote Links nicht.
links_out_321="$(bash "$CHECKS_DIR/adr-links-check.sh" 2>&1)"
links_rc_321=$?
assert_exit 0 "$links_rc_321" "#321 AK2/AK10: adr-links-check.sh meldet keinen toten ADR-Link"
[ "$links_rc_321" -eq 0 ] || printf '%s\n' "$links_out_321"
