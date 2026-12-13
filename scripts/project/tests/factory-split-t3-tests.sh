#!/usr/bin/env bash
# Factory-Split T3 (#429, Epic #424) – von run-project-tests.sh gesourct. Nutzt Helfer und Variablen der aufrufenden Suite.
# AK429.7 + AK461.*: adr-prefix-check.sh (Fixture-Verhalten + echter Repo-Stand), AK429.3/AK429.5: projekteigene Labels,
# AK429.4: „Projekt-Labels" in PROJECT-CONTEXT.md, AK429.6: Verweise auf nothra/dev-factory.
# Fixture-Verweise werden zur Laufzeit zusammengesetzt (printf 'ADR-%03d'), damit diese Datei den Check nicht selbst auslöst.

echo ""
echo "#429 Factory-Split T3 (ADR-Präfix, Projekt-Labels, Factory-Verweise):"

ADR_PREFIX_CHECK_429="$SCRIPTS_DIR/project/checks/pre-push.d/adr-prefix-check.sh"
APP_REF_429="$(printf 'ADR-%03d' 14)"       # App-ADR, die in der Fixture unter docs/adr/ liegt
MISSING_REF_429="$(printf 'ADR-%03d' 998)"  # Nummer ohne App-ADR (wie eine unpräfixierte Factory-ADR)
FACTORY_NUM_461="$(printf '%03d' 63)"       # Factory-ADR, die in der Fixture unter docs/factory/adr/ liegt (#461)
FACTORY_REF_461="Factory-ADR-$FACTORY_NUM_461"

assert_true "$([ -x "$ADR_PREFIX_CHECK_429" ]; echo $?)" "#429 AK429.7: adr-prefix-check.sh liegt ausführbar in pre-push.d"

# mk_adr_fixture_429 <dir> – Wegwerf-Repo im Lock-Modus: eine App-ADR, eine Factory-Datei (im Lock), historische Dateien,
# alle mit Verweisen, die der Check NICHT melden darf. Getrackt per `git add` (ownership-check liest `git ls-files`).
mk_adr_fixture_429() {
  local d="$1" hist
  mkdir -p "$d/docs/adr" "$d/docs/factory/adr" "$d/docs/specs" "$d/tasks" "$d/lib"
  printf '# App-ADR\n' > "$d/docs/adr/$(printf '%03d' 14)-app.md"  # Laufzeit-Pfad: adr-links-check sieht keinen Link
  printf '# Factory-ADR\n' > "$d/docs/factory/adr/$FACTORY_NUM_461-factory.md"
  # gut.md verweist nur auf existierende ADRs (AK461.8): App-ADR, App-präfixierte App-ADR, Factory-ADR der Fixture.
  printf 'App: %s, App-%s, Factory: %s, Text: ADRs ohne Nummer\n' "$APP_REF_429" "$APP_REF_429" "$FACTORY_REF_461" > "$d/gut.md"
  printf 'Factory-Datei: %s\n' "$MISSING_REF_429" > "$d/lib/factory-datei.md"
  for hist in docs/specs/spec-1-alt.md tasks/task-1-alt.md docs/CHANGELOG.md; do
    printf 'historisch: %s\n' "$MISSING_REF_429" > "$d/$hist"
  done
  printf '{"schema":1,"files":[{"path":"lib/factory-datei.md","sha256":"x"}]}\n' > "$d/factory.lock"
  git -C "$d" init -q
  git -C "$d" add -A
}
run_adr_prefix_429() {
  ADR_OUT_429="$(FACTORY_DIR="$1" bash "$ADR_PREFIX_CHECK_429" 2>&1)"
  ADR_RC_429=$?
}

TMP_429="$(mktemp -d)"
# Aufräumen auch bei Abbruch (EXIT/INT/TERM); die vorherigen Traps der Suite werden nach dem Block wiederhergestellt.
PREV_TRAPS_429="$(trap -p EXIT INT TERM)"
trap 'rm -rf "$TMP_429"' EXIT
trap 'rm -rf "$TMP_429"; exit 130' INT
trap 'rm -rf "$TMP_429"; exit 143' TERM
mk_adr_fixture_429 "$TMP_429"

# 1. Nur zulässige Verweise (App-ADR, Präfix, Factory-Datei, historische Dateien) → grün.
run_adr_prefix_429 "$TMP_429"
assert_exit 0 "$ADR_RC_429" "#429 AK429.7: App-ADR, Factory-ADR-Präfix, Lock-Datei und historische Dateien → exit 0"
assert_absent "$ADR_OUT_429" "$FACTORY_REF_461" "#461 AK461.1: eine existierende Factory-ADR wird weder als Fehler noch als Warnung gemeldet"
assert_absent "$ADR_OUT_429" "Warnung" "#461 AK461.1: nur existierende ADRs → keine Warnung"

# 2. Unpräfixierter Verweis ohne App-ADR in einer Projekt-Datei → fail-closed, Datei:Zeile und Verweis in der Meldung.
#    Zweiter Treffer derselben Zeile direkt nach einem gültigen (`…014/…998`): beide Verweise werden einzeln geprüft.
printf 'Kopf\nsiehe %s/%s\nDoppelpunkt:%s\n' "$APP_REF_429" "$MISSING_REF_429" "$MISSING_REF_429" > "$TMP_429/neu.md"
git -C "$TMP_429" add neu.md
run_adr_prefix_429 "$TMP_429"
assert_exit 1 "$ADR_RC_429" "#429 AK429.7: unpräfixierter Verweis ohne App-ADR → exit 1 (fail-closed)"
assert_contains_286 "$ADR_OUT_429" "neu.md:2: $MISSING_REF_429" "#429 AK429.7: die Meldung nennt Datei:Zeile und den Verweis"
assert_contains_286 "$ADR_OUT_429" "neu.md:3: $MISSING_REF_429" "#429 AK429.7: ein Doppelpunkt direkt vor dem Verweis verfälscht Datei:Zeile nicht"
assert_absent "$ADR_OUT_429" "$APP_REF_429" "#429 AK429.7: der gültige App-ADR-Verweis derselben Zeile wird nicht gemeldet"
git -C "$TMP_429" rm -q --cached neu.md; rm -f "$TMP_429/neu.md"

# 2b. Viele Projekt-Dateien, der Verstoß in der alphabetisch letzten: die Prüfung läuft über die ganze Menge und bricht
#     nicht nach den ersten Dateien still ab (Regression: verschachtelte read-Schleifen meldeten im Repo nur 2 von ~30).
mkdir -p "$TMP_429/viele"
for i_429 in $(seq 1 400); do
  printf 'Datei %s ohne Verweis, aber mit %s\n' "$i_429" "$APP_REF_429" > "$TMP_429/viele/datei-$i_429.md"
done
printf 'Kopf\n%s\n' "$MISSING_REF_429" > "$TMP_429/zzz-letzte.md"
git -C "$TMP_429" add viele zzz-letzte.md
run_adr_prefix_429 "$TMP_429"
assert_exit 1 "$ADR_RC_429" "#429 AK429.7: Verstoß in der letzten von 400+ Dateien → exit 1 (keine stille Teilprüfung)"
assert_contains_286 "$ADR_OUT_429" "zzz-letzte.md:2: $MISSING_REF_429" "#429 AK429.7: der Verstoß in der letzten Datei wird mit Datei:Zeile gemeldet"
git -C "$TMP_429" rm -q -r --cached viele zzz-letzte.md; rm -rf "$TMP_429/viele" "$TMP_429/zzz-letzte.md"

# 3. Die Ausnahmen sind eng: eine Datei unter docs/ außerhalb von docs/specs/ ist lebend und wird geprüft.
printf '%s\n' "$MISSING_REF_429" > "$TMP_429/docs/specs-nicht.md"
git -C "$TMP_429" add docs/specs-nicht.md
run_adr_prefix_429 "$TMP_429"
assert_exit 1 "$ADR_RC_429" "#429 AK429.7: docs/specs-nicht.md ist keine historische Datei → wird geprüft (exit 1)"
git -C "$TMP_429" rm -q --cached docs/specs-nicht.md; rm -f "$TMP_429/docs/specs-nicht.md"

# 3b. docs/CHANGELOG.md ist genau eine Datei (Anker `$`): ein Geschwister wie docs/CHANGELOG.md.bak ist lebend.
printf '%s\n' "$MISSING_REF_429" > "$TMP_429/docs/CHANGELOG.md.bak"
git -C "$TMP_429" add docs/CHANGELOG.md.bak
run_adr_prefix_429 "$TMP_429"
assert_exit 1 "$ADR_RC_429" "#429 AK429.7: docs/CHANGELOG.md.bak ist keine historische Datei → wird geprüft (exit 1)"
git -C "$TMP_429" rm -q --cached docs/CHANGELOG.md.bak; rm -f "$TMP_429/docs/CHANGELOG.md.bak"

# 3c. `App-ADR-…` ist eine App-ADR (#461 E3, löst 3c aus #429 ab): ohne docs/adr/<nummer>-*.md → fail-closed.
printf 'Kopf\nApp: App-%s\n' "$MISSING_REF_429" > "$TMP_429/app-praefix.md"
git -C "$TMP_429" add app-praefix.md
run_adr_prefix_429 "$TMP_429"
assert_exit 1 "$ADR_RC_429" "#461 AK461.3: App-${MISSING_REF_429} ohne App-ADR → exit 1 (fail-closed)"
assert_contains_286 "$ADR_OUT_429" "app-praefix.md:2: App-$MISSING_REF_429" "#461 AK461.3: die Meldung nennt Datei:Zeile und App-ADR-NNN"
git -C "$TMP_429" rm -q --cached app-praefix.md; rm -f "$TMP_429/app-praefix.md"

# 3d. Factory-ADR ohne Datei unter docs/factory/adr/ (Versionslücke oder Tippfehler, #461 E1) → Warnung, kein Fehler.
printf 'Kopf\nFactory: Factory-%s\n' "$MISSING_REF_429" > "$TMP_429/factory-luecke.md"
git -C "$TMP_429" add factory-luecke.md
run_adr_prefix_429 "$TMP_429"
assert_exit 0 "$ADR_RC_429" "#461 AK461.2: Factory-${MISSING_REF_429} ohne Datei unter docs/factory/adr/ → exit 0"
assert_contains_286 "$ADR_OUT_429" "factory-luecke.md:2: Factory-$MISSING_REF_429" "#461 AK461.2: die Warnung nennt Datei:Zeile: Factory-ADR-NNN"
assert_contains_286 "$ADR_OUT_429" "Warnung" "#461 AK461.2: die Ausgabe ist als Warnung gekennzeichnet"
assert_contains_286 "$ADR_OUT_429" "Factory-Update" "#461 AK461.2: die Warnung nennt das ausstehende Factory-Update als mögliche Ursache"
assert_contains_286 "$ADR_OUT_429" "Tippfehler" "#461 AK461.2: die Warnung nennt den Tippfehler als mögliche Ursache"

# 3e. Fehlt docs/factory/adr/ ganz, wird auch eine sonst existierende Factory-ADR nur gewarnt – kein Abbruch, kein Fehler.
mv "$TMP_429/docs/factory/adr" "$TMP_429/docs/factory/adr-weg"
run_adr_prefix_429 "$TMP_429"
assert_exit 0 "$ADR_RC_429" "#461 Fehlerszenario: docs/factory/adr/ fehlt → exit 0 (nur Warnungen)"
assert_contains_286 "$ADR_OUT_429" "gut.md:1: $FACTORY_REF_461" "#461 Fehlerszenario: docs/factory/adr/ fehlt → Factory-ADR-Verweis als Warnung"
mv "$TMP_429/docs/factory/adr-weg" "$TMP_429/docs/factory/adr"

# 3f. Unzulässige Präfixe (#461 E2): jedes Wort vor -ADR-NNN außer genau Factory/App → fail-closed, Verweis samt Präfix.
#     Gemischte Zeile (gültig/Lücke/Tippfehler): jeder Verweis wird einzeln bewertet.
printf 'Kopf\nFactroy-%s\nfactory-%s\n#155-%s\nFoo-Bar-%s\n%s/Factory-%s/Factroy-%s\nX%s\n' \
  "$MISSING_REF_429" "$MISSING_REF_429" "$APP_REF_429" "$APP_REF_429" \
  "$APP_REF_429" "$MISSING_REF_429" "$APP_REF_429" "$APP_REF_429" > "$TMP_429/praefix.md"
git -C "$TMP_429" add praefix.md
run_adr_prefix_429 "$TMP_429"
assert_exit 1 "$ADR_RC_429" "#461 AK461.4: unzulässiges Präfix vor -ADR-NNN → exit 1 (fail-closed)"
assert_contains_286 "$ADR_OUT_429" "praefix.md:2: Factroy-$MISSING_REF_429" "#461 AK461.4: Tippfehler im Präfix (Factroy-) mit Datei:Zeile gemeldet"
assert_contains_286 "$ADR_OUT_429" "praefix.md:3: factory-$MISSING_REF_429" "#461 AK461.4: Präfix in falscher Schreibung (factory-) gemeldet"
assert_contains_286 "$ADR_OUT_429" "praefix.md:4: 155-$APP_REF_429" "#461 AK461.4: Ziffern-Präfix (155-) gemeldet, auch wenn die Nummer existiert"
assert_contains_286 "$ADR_OUT_429" "praefix.md:5: Foo-Bar-$APP_REF_429" "#461 AK461.4: mehrteiliges Präfix (Foo-Bar-) gemeldet"
assert_contains_286 "$ADR_OUT_429" "praefix.md:6: Factroy-$APP_REF_429" "#461 AK461.4: Tippfehler-Präfix in gemischter Zeile einzeln gemeldet"
assert_contains_286 "$ADR_OUT_429" "praefix.md:7: X$APP_REF_429" "#461 AK461.4: ohne Bindestrich angeklebtes Präfix (X…ADR-NNN) gemeldet"
# 3g. Fehler und Warnung zugleich (#461 AK461.6): Zeile 6 trägt zusätzlich die Factory-Lücke → exit 1, getrennt erkennbar.
assert_contains_286 "$ADR_OUT_429" "praefix.md:6: Factory-$MISSING_REF_429" "#461 AK461.6: die Factory-Lücke der gemischten Zeile erscheint neben den Fehlern"
ERRORS_PART_461="$(sed -n '/Fehler/,/Warnung/p' <<< "$ADR_OUT_429")"
WARNINGS_PART_461="$(sed -n '/Warnung/,$p' <<< "$ADR_OUT_429")"
assert_contains_286 "$ERRORS_PART_461" "praefix.md:2: Factroy-$MISSING_REF_429" "#461 AK461.6: Fehler stehen im Fehler-Block"
assert_absent "$ERRORS_PART_461" "praefix.md:6: Factory-$MISSING_REF_429" "#461 AK461.6: die Warnung steht nicht im Fehler-Block"
assert_contains_286 "$WARNINGS_PART_461" "praefix.md:6: Factory-$MISSING_REF_429" "#461 AK461.6: die Warnung steht im Warnungs-Block"
assert_absent "$WARNINGS_PART_461" "praefix.md:2: Factroy-" "#461 AK461.6: ein Fehler steht nicht im Warnungs-Block"
git -C "$TMP_429" rm -q --cached praefix.md; rm -f "$TMP_429/praefix.md"

# 4. Fail-closed: lässt sich die Projekt-Dateimenge nicht bestimmen (ungültiger Lock), ist das rot, nicht still grün.
printf 'kein json\n' > "$TMP_429/factory.lock"
run_adr_prefix_429 "$TMP_429"
assert_exit 1 "$ADR_RC_429" "#429 AK429.7: Projekt-Dateimenge nicht bestimmbar (ungültiger factory.lock) → exit 1 (fail-closed)"
assert_contains_286 "$ADR_OUT_429" 'ownership-check' "#429 AK429.7: die Meldung nennt die gescheiterte Quelle (ownership-check)"
rm -rf "$TMP_429"
trap - EXIT INT TERM
eval "$PREV_TRAPS_429"

# 5. Echter Repo-Stand: alle lebenden projekteigenen Verweise sind umgeschrieben.
REAL_OUT_429="$(bash "$ADR_PREFIX_CHECK_429" 2>&1)"
REAL_RC_429=$?
assert_exit 0 "$REAL_RC_429" "#429 AK429.7: adr-prefix-check.sh ist auf dem echten Repo-Stand grün"
assert_absent "$REAL_OUT_429" "Warnung" "#461 AK461.7: adr-prefix-check.sh warnt auf dem echten Repo-Stand nicht"
if [ "$REAL_RC_429" -ne 0 ] || grep_in "$REAL_OUT_429" -qF -- "Warnung"; then printf '%s\n' "$REAL_OUT_429"; fi

# ─── AK429.8: relative Markdown-Links beider Lessons-Indizes lösen auf ──────
# Eigener Prüfer statt scripts/checks/adr-links-check.sh: jener prüft nur Links auf ADR-Ziele, die Indizes verlinken
# aber Lesson-Dateien (der Fund aus #428 – 8 tote Lesson-Links – lief dort grün durch).
# dead_md_links_429 <datei> → je totem relativen .md-Link `Zeile:Ziel ` (leer = ok); Links relativ zum Verzeichnis der Datei.
dead_md_links_429() {
  local dir line_link line link
  dir="$(dirname "$1")"
  grep -noE '\]\([^)#:]+\.md' "$1" | sed 's/:](/:/' | sort -u | while IFS= read -r line_link; do
    line="${line_link%%:*}" link="${line_link#*:}"
    [ -e "$dir/$link" ] || printf '%s:%s ' "$line" "$link"
  done
}
for index_429 in docs/factory/lessons/INDEX.md docs/project/lessons/INDEX.md docs/factory/PROJECT-CONTEXT.md; do
  # Fehlt die Datei, bliebe der Link-Prüfer still leer – vorher Existenz assertieren.
  assert_true "$([ -f "$FACTORY_ROOT/$index_429" ]; echo $?)" "#429 AK429.8: $index_429 existiert"
  dead_429="$(dead_md_links_429 "$FACTORY_ROOT/$index_429")"
  assert_true "$([ -z "$dead_429" ]; echo $?)" "#429 AK429.8: $index_429 hat keine toten relativen Links${dead_429:+ ($index_429:$dead_429)}"
done

# ─── AK429.3/AK429.5: projekteigene Aspekt-Labels ────────────────────────────
CONFIG_429="$FACTORY_ROOT/factory.config.yml"
CONTEXT_429="$FACTORY_ROOT/docs/factory/PROJECT-CONTEXT.md"
if [ "$HAS_YQ" = 1 ]; then
  labels_429="$(yq eval-all '. as $i ireduce ({}; . * $i)' "$FACTORY_ROOT/factory.defaults.yml" "$CONFIG_429" \
    | yq '.labels.aspects[], .labels.aspects_extra[]' -)"
  grep -qxF -- 'build-pipeline' <<< "$labels_429"
  assert_exit 0 "$?" "#429 AK429.3: die zulässige Label-Menge (aspects + aspects_extra) enthält build-pipeline"
  grep -qxF -- 'factory-pipeline' <<< "$labels_429"
  assert_exit 1 "$?" "#429 AK429.3: die zulässige Label-Menge enthält factory-pipeline nicht mehr"
  drift_429="$(label_drift_431 "$FACTORY_ROOT/factory.defaults.yml" "$CONFIG_429" \
    "$FACTORY_ROOT/docs/factory/guidelines/git-workflow.md" "$CONTEXT_429")"
  assert_true "$([ -z "$drift_429" ]; echo $?)" "#429 AK429.3: Drift-Guard label_drift_431 gegen die echten Dateien ist leer${drift_429:+ ($drift_429)}"
else
  skip_yq "#429 AK429.3: Label-Menge und Drift-Guard"
fi
bash "$CHECKS_DIR/config-validation-check.sh" > /dev/null 2>&1
assert_exit 0 "$?" "#429 AK429.3: config-validation-check ist mit der neuen Config grün"

# AK429.5: keine projekteigene Datei bietet das umgezogene Label an (übernommene Dateien deckt nothra/dev-factory#124).
for file_429 in factory.config.yml docs/factory/PROJECT-CONTEXT.md CONTRIBUTING.md README.md CLAUDE.md; do
  grep -qF -- 'factory-pipeline' "$FACTORY_ROOT/$file_429"
  assert_exit 1 "$?" "#429 AK429.5: $file_429 nennt factory-pipeline nicht mehr"
done

# AK429.4: „Projekt-Labels" beschreibt build-pipeline mit Ankern, Abgrenzung zu factory.lock und Zweifelsregel.
context_flat_429="$(flat_286 "$CONTEXT_429")"
for needle_429 in '| `build-pipeline` |' 'deploy-gate.yml' 'deploy-freeze-release.yml' '`ci.yml`' 'scripts/project/' \
    'vercel.json' 'factory.lock' 'nothra/dev-factory' 'Im Zweifel'; do
  assert_contains_286 "$context_flat_429" "$needle_429" "#429 AK429.4: PROJECT-CONTEXT.md → Projekt-Labels nennt „${needle_429}“"
done

# AK429.6: Factory-Arbeit findet in nothra/dev-factory statt und kommt per Release + Update-PR; kein GitLab-Template mehr.
for file_429 in CLAUDE.md README.md CONTRIBUTING.md; do
  flat_429="$(flat_286 "$FACTORY_ROOT/$file_429")"
  assert_contains_286 "$flat_429" 'nothra/dev-factory' "#429 AK429.6: $file_429 verweist für Factory-Arbeit auf nothra/dev-factory"
  assert_contains_286 "$flat_429" 'factory-update.yml' "#429 AK429.6: $file_429 nennt den Update-PR (factory-update.yml)"
done
grep -qF -- 'gitlab.dm-drogeriemarkt.com' "$FACTORY_ROOT/README.md"
assert_exit 1 "$?" "#429 AK429.6: README.md verweist nicht mehr auf das alte GitLab-Template"
# Keine Rest-Begriffe des alten Templates neben dem neuen Verweis (Review #429, Doku-Drift).
for file_429 in README.md CONTRIBUTING.md; do
  for old_term_429 in 'dm-Factory' 'dm Development Factory' 'Factory-Template'; do
    grep -qF -- "$old_term_429" "$FACTORY_ROOT/$file_429"
    assert_exit 1 "$?" "#429 AK429.6: $file_429 nennt das alte Template nicht mehr („${old_term_429}“)"
  done
done
contrib_flat_429="$(flat_286 "$FACTORY_ROOT/CONTRIBUTING.md")"
assert_absent "$contrib_flat_429" 'oder auf den **Factory-Harness**' \
  "#429 AK429.6: CONTRIBUTING.md → Beitragsarten bietet Factory-Arbeit nicht als Beitrag hier an"
