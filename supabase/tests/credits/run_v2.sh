#!/usr/bin/env bash
# Local test of credits v2 (lots, plans, journal) on a throwaway Postgres 16. A v1-era balance and hold are seeded
# before v2 is applied, to test the conversion. Usage: PGPORT=55439 PGHOST=127.0.0.1 bash run_v2.sh
set -euo pipefail
cd "$(dirname "$0")"
M=../../migrations
P="psql -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists credits_v2" -c "create database credits_v2"
$P -d credits_v2 -f 00_stubs.sql
$P -d credits_v2 -f $M/20261218235900_report_orders.sql
$P -d credits_v2 -f $M/20261219000000_credits_v1.sql 2>/dev/null
$P -d credits_v2 -f $M/20261219000100_credits_report_orders.sql
B=00000000-0000-0000-0000-00000000000b
$P -d credits_v2 -c "select credits_grant('$B', 50, 'adjust', 'admin', 'v1', 'v1-seed', 'admin:test'); select credits_hold('$B', 'geolog_q', 'question', 'qL', 10, 'q:qL', 'site')" >/dev/null
$P -d credits_v2 -f $M/20261219000200_credits_v2_lots.sql
$P -d credits_v2 -f $M/20261219000300_credits_v2_refresh.sql
$P -d credits_v2 -f 20_tests_v2.sql > "${TMPDIR:-/tmp}/credits_v2_tests.log" 2>&1 || true; echo "ok: $(grep -c "NOTICE:  ok" "${TMPDIR:-/tmp}/credits_v2_tests.log")"; grep -A3 ERROR "${TMPDIR:-/tmp}/credits_v2_tests.log" | head -6 || true
$P -d credits_v2 -f 30_tests_refresh.sql > "${TMPDIR:-/tmp}/credits_v2_refresh.log" 2>&1 || true; echo "refresh ok: $(grep -c "NOTICE:  ok" "${TMPDIR:-/tmp}/credits_v2_refresh.log")"; grep -A3 ERROR "${TMPDIR:-/tmp}/credits_v2_refresh.log" | head -6 || true
$P -d credits_v2 -f $M/20261219000400_credits_v21_bonus_guard.sql 2>&1 | grep -v NOTICE || true
$P -d credits_v2 -f 40_tests_v21.sql > "${TMPDIR:-/tmp}/credits_v21.log" 2>&1 || true; echo "v2.1 ok: $(grep -c "NOTICE:  ok" "${TMPDIR:-/tmp}/credits_v21.log")"; grep -A3 ERROR "${TMPDIR:-/tmp}/credits_v21.log" | head -6 || true
Q="psql -U postgres -q -tA -d credits_v2"
U=00000000-0000-0000-0000-00000000000b
$Q -c "select credits_grant('$U', 100, 'adjust', 'admin', 'race', 'race-seed', 'admin:test')" >/dev/null
W0=$($Q -c "select balance from credit_wallets where user_id='$U'")
for i in $(seq 1 20); do $Q -c "set role service_role; select credits_spend('$U','block_open','block','R$i',10,'race-$i','site')->>'ok'" | grep -v SET & done | sort | uniq -c
wait
echo "race: balance before $W0, after $($Q -c "select balance||'|'||held from credit_wallets where user_id='$U'") (expect 0|0)"
echo "invariant (expect t): $($Q -c "select not exists (select 1 from credit_wallets w where w.balance <> coalesce((select sum(left_n) from credit_lots l where l.user_id = w.user_id),0)) and not exists (select 1 from credit_lots l where left_n <> (select coalesce(sum(n),0) from credit_lot_moves m where m.lot_id = l.id))")"
# v2.1 race: 10 new accounts with the same Gmail at the same moment → exactly one bonus
$Q -c "insert into marketplace_accounts select ('e1000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,10) i"
for i in $(seq 1 10); do $Q -c "set role service_role; select credits_signup_bonus(('e1000000-0000-0000-0000-'||lpad('$i',12,'0'))::uuid, 'race.mail+$i@gmail.com', 'RD$i', 'RI$i')->>'outcome'" | grep -v SET & done | sort | uniq -c
wait
echo "bonus race (expect 1 granted): $($Q -c "select count(*) from credit_bonus_claims where email_norm = 'racemail@gmail.com' and outcome = 'granted'")"
