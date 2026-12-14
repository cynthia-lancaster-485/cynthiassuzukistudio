#!/usr/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS suzuki_rls;"
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE DATABASE suzuki_rls;"
sudo -u postgres psql -d suzuki_rls -v ON_ERROR_STOP=1 -f scripts/pg-harness.sql
sudo -u postgres psql -d suzuki_rls -v ON_ERROR_STOP=1 -f supabase/migrations/20261213120000_init.sql
sudo -u postgres psql -d suzuki_rls -v ON_ERROR_STOP=1 -f scripts/rls-test.sql
