#!/usr/bin/env bash
# Local test of credits v1 on a throwaway Postgres 16 (not Supabase): stubs mimic Supabase roles and default grants,
# and CONVEYOR's report_orders/report_order_new (contract 18.12). Usage: PGPORT=55439 PGHOST=127.0.0.1 bash run.sh
set -euo pipefail
cd "$(dirname "$0")"
M=../../migrations
P="psql -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists credits_test" -c "create database credits_test"
$P -d credits_test -f 00_stubs.sql
$P -d credits_test -f $M/20261218235900_report_orders.sql
$P -d credits_test -f $M/20261219000000_credits_v1.sql 2>/dev/null
$P -d credits_test -f $M/20261219000100_credits_report_orders.sql
$P -d credits_test -f 10_tests.sql 2>&1 | grep -c '^psql.*NOTICE:  ok' | xargs -I{} echo "ok: {}"
U=00000000-0000-0000-0000-00000000000b
Q="psql -U postgres -q -tA -d credits_test"
$Q -c "select credits_grant('$U', 100, 'adjust', 'admin', 'race', 'race-seed', 'admin:test')" >/dev/null
for i in $(seq 1 20); do $Q -c "set role service_role; select credits_spend('$U','block_open','block','R$i',10,'race-$i','site')->>'ok'" | grep -v SET & done | sort | uniq -c
wait
echo "balance after race (expect 0|0): $($Q -c "select balance||'|'||held from credit_wallets where user_id='$U'")"
$Q -c "select credits_grant('$U', 100, 'adjust', 'admin', 'race2', 'race-seed-2', 'admin:test')" >/dev/null
for i in $(seq 1 10); do $Q -c "set role service_role; select report_order_create('$U', array['M-44-30-(10e-5b-25)'], 'same-click')->>'repeat'" | grep -v SET & done | sort | uniq -c
wait
echo "orders after 10 same clicks (expect 1): $($Q -c "select count(*) from report_orders where user_id='$U'") · wallet (expect 70|30): $($Q -c "select balance||'|'||held from credit_wallets where user_id='$U'")"
