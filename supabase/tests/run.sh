#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
database="${TEST_DATABASE:-roundsnap_test}"
psql -v ON_ERROR_STOP=1 -q -c "drop database if exists ${database}" postgres
psql -v ON_ERROR_STOP=1 -q -c "create database ${database}" postgres
psql -v ON_ERROR_STOP=1 -q -d "$database" -f "$here/platform-stub.sql"
for migration in "$root"/supabase/migrations/*.sql; do
  psql -v ON_ERROR_STOP=1 -q -d "$database" -f "$migration"
done
psql -v ON_ERROR_STOP=1 -d "$database" -f "$here/rls.test.sql"
