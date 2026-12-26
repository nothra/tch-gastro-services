#!/usr/bin/env bash
# E2E am PR im CI-Job `e2e` (#483, ADR-065) – von run-project-tests.sh gesourct. Nutzt Helfer und Variablen der
# aufrufenden Suite. Prüft die Verdrahtung in ci.yml; Skip-Wächter, Datenschalter und Playwright-Konfiguration prüfen
# die Vitest-Dateien scripts/project/tests/e2e-*.test.ts.

echo ""
echo "#483 E2E im CI-Job e2e:"

CI_YML_483="$FACTORY_ROOT/.github/workflows/ci.yml"
e2e_job_483="$(ci_job_block e2e "$CI_YML_483")"

assert_contains_286 "$e2e_job_483" 'steps:' "#483: Positivkontrolle – der Job-Block e2e ist nicht leer"
assert_absent "$e2e_job_483" 'secrets.' "#483 AK3: der Job e2e referenziert kein Repository-Secret"
assert_absent "$(cat "$FACTORY_ROOT/.github/workflows/deploy-gate.yml")" 'E2E_DATEN' \
  "#483 AK9: das Deploy-Gate setzt den Datenschalter nicht"
assert_absent "$(cat "$FACTORY_ROOT/.github/workflows/deploy-gate.yml")" 'playwright.ci.config' \
  "#483 AK9: das Deploy-Gate nutzt die PR-Konfiguration nicht"

if [ "$HAS_YQ" = 1 ]; then
  ci_query_483() { yq "$1" "$CI_YML_483"; }
  assert_equal_483() {
    assert_true "$([ "$1" = "$2" ]; echo $?)" "$3"
  }

  # AK5: Ein Filter am Trigger oder am Job ließe den Check bei manchen PRs ungemeldet.
  assert_equal_483 "$(ci_query_483 '.on | has("pull_request")')" true "#483 AK1: der Workflow läuft bei pull_request"
  assert_equal_483 "$(ci_query_483 '.on.pull_request | tag')" '!!null' "#483 AK5: der Trigger pull_request hat keinen Filter"
  # `name` und `strategy` änderten den Check-Namen, `needs` hinge ihn an einen anderen Job.
  for key_483 in if needs name strategy continue-on-error; do
    assert_equal_483 "$(ci_query_483 ".jobs.e2e | has(\"$key_483\")")" false \
      "#483 AK4/AK5: der Job e2e hat kein '$key_483' – er meldet sich immer, unter festem Namen und mit echtem Ergebnis"
  done
  assert_true "$([ "$(ci_query_483 '.jobs.e2e.timeout-minutes // 0')" -gt 0 ]; echo $?)" \
    "#483 FS2: der Job hat eine Zeitgrenze"

  local_image_483="$(yq '.services.db.image' "$FACTORY_ROOT/docker-compose.yml")"
  assert_true "$([ -n "$local_image_483" ] && [ "$(ci_query_483 '.jobs.e2e.services.postgres.image')" = "$local_image_483" ]; echo $?)" \
    "#483 AK2: der Postgres-Service nutzt dasselbe Image wie docker-compose.yml ($local_image_483)"
  assert_contains_286 "$(ci_query_483 '.jobs.e2e.services.postgres.options')" 'pg_isready -h 127.0.0.1' \
    "#483 AK2: der Job wartet per Health-Check über TCP auf die Datenbank"
  assert_contains_286 "$(ci_query_483 '.jobs.e2e.env.DATABASE_URL')" '@localhost:5432/' \
    "#483 AK2/AK3: DATABASE_URL zeigt auf den Service des Jobs"

  # FS1: Die Schritte stehen einzeln in dieser Folge; der exakte Befehl schließt `|| true` und Pipes aus.
  previous_index_483=-1
  for command_483 in \
    'pnpm build' \
    'pnpm exec drizzle-kit migrate' \
    'pnpm exec tsx db/seed.ts' \
    'pnpm exec playwright test --config playwright.ci.config.ts'; do
    index_483="$(ci_query_483 ".jobs.e2e.steps | to_entries | .[] | select(.value.run == \"$command_483\") | .key")"
    assert_true "$([ -n "$index_483" ] && [ "$index_483" -gt "$previous_index_483" ]; echo $?)" \
      "#483 AK1/FS1: eigener Schritt in richtiger Folge: $command_483"
    previous_index_483="${index_483:-$previous_index_483}"
  done
  assert_equal_483 "$(ci_query_483 '.jobs.e2e.steps[] | select(.run // "" | contains("playwright test")) | .env.E2E_DATEN')" 1 \
    "#483 AK6: der E2E-Schritt schaltet die datenanlegenden Specs frei"

  assert_equal_483 "$(ci_query_483 '[.jobs.e2e.steps[] | select(has("continue-on-error"))] | length')" 0 \
    "#483 AK4/FS1: kein Schritt unterdrückt einen Fehlschlag"
  assert_equal_483 "$(ci_query_483 '[.jobs.e2e.steps[] | select(has("if"))] | length')" 1 \
    "#483 FS1: nur ein Schritt hat eine Bedingung"
  assert_equal_483 "$(ci_query_483 '.jobs.e2e.steps[] | select(has("if")) | .if + " " + .with.path + " " + (.uses | sub("@.*", ""))')" \
    'failure() playwright-report/ actions/upload-artifact' \
    "#483 FS3: dieser Schritt lädt bei Fehlschlag den Playwright-Report hoch"
else
  skip_yq "#483 AK1/AK2/AK5/FS1–FS3: Trigger, Service, Schrittfolge und Report-Upload im Job e2e"
fi
