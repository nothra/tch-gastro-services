#!/usr/bin/env bash
# DB-Integrationstests im CI-Job `test` (#357) – von run-project-tests.sh gesourct. Nutzt Helfer und Variablen der
# aufrufenden Suite. Prüft die Verdrahtung in ci.yml; dass ein Lauf ohne DATABASE_URL abbricht, prüft
# db/test-database-guard.test.ts.

echo ""
echo "#357 DB-Integrationstests im CI-Job test:"

CI_YML_357="$FACTORY_ROOT/.github/workflows/ci.yml"
test_job_357="$(ci_job_block test "$CI_YML_357")"

assert_contains_286 "$test_job_357" 'steps:' "#357: Positivkontrolle – der Job-Block test ist nicht leer"
assert_absent "$test_job_357" 'secrets.' "#357 AK10: der Job test referenziert kein Repository-Secret"

if [ "$HAS_YQ" = 1 ]; then
  ci_query_357() { yq "$1" "$CI_YML_357"; }

  ci_image_357="$(ci_query_357 '.jobs.test.services.postgres.image')"
  local_image_357="$(yq '.services.db.image' "$FACTORY_ROOT/docker-compose.yml")"
  assert_true "$([ -n "$local_image_357" ] && [ "$ci_image_357" = "$local_image_357" ]; echo $?)" \
    "#357 AK7: der Postgres-Service nutzt dasselbe Image wie docker-compose.yml ($local_image_357)"

  # Ohne TCP-Prüfung (-h) meldet pg_isready schon den temporären Init-Server des Images bereit, der danach neu startet.
  assert_contains_286 "$(ci_query_357 '.jobs.test.services.postgres.options')" 'pg_isready -h 127.0.0.1' \
    "#357 AK7: der Job wartet per Health-Check über TCP auf die Datenbank"

  assert_contains_286 "$(ci_query_357 '.jobs.test.env.DATABASE_URL')" '@localhost:5432/' \
    "#357 AK7/AK10: DATABASE_URL zeigt auf den Service des Jobs"

  # Schrittfolge: Migration vor dem Test-Gate; beide ohne Bedingung und ohne Fehler-Unterdrückung (AK9).
  step_index_357() {
    ci_query_357 ".jobs.test.steps | to_entries | .[] | select(.value.run // \"\" | contains(\"$1\")) | .key"
  }
  migrate_index_357="$(step_index_357 'drizzle-kit migrate')"
  gate_index_357="$(step_index_357 'FACTORY_TEST_COMMAND')"
  assert_true "$([ -n "$migrate_index_357" ] && [ -n "$gate_index_357" ] && [ "$migrate_index_357" -lt "$gate_index_357" ]; echo $?)" \
    "#357 AK9: die Migration läuft als eigener Schritt vor dem Test-Gate"
  assert_true "$([ "$(ci_query_357 "[.jobs.test.steps[] | select(has(\"if\") or has(\"continue-on-error\"))] | length")" = 0 ]; echo $?)" \
    "#357 AK9: kein Schritt im Job test hat if oder continue-on-error – eine rote Migration stoppt die Tests"
  assert_true "$([ "$(ci_query_357 ".jobs.test.steps[${migrate_index_357:-0}].run")" = 'pnpm exec drizzle-kit migrate' ]; echo $?)" \
    "#357 AK9: der Migrationsschritt unterdrückt den Exit-Code nicht"
else
  skip_yq "#357 AK7/AK9: Service, DATABASE_URL und Schrittfolge im Job test"
fi
