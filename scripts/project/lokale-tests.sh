#!/usr/bin/env bash
# lokale-tests.sh – DB-Tests und benannte E2E-Specs gegen eine eigene lokale Testdatenbank (#504, ADR-070).
#
#   bash scripts/project/lokale-tests.sh db [--coverage] [testdatei …]
#   bash scripts/project/lokale-tests.sh e2e <spec> …
#
# Nur der Einstieg: lädt .env.local (Werte der Shell haben Vorrang) und übergibt an lokale-tests.ts.
# Läuft über die Erlaubnis `Bash(bash scripts/*)`, auch im automatischen Pipeline-Lauf.

set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
exec pnpm exec dotenv -e .env.local -- tsx scripts/project/lokale-tests.ts "$@"
