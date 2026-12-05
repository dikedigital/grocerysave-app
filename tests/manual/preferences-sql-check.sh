#!/usr/bin/env bash
# Runs the preferences upsert (UPSERT_PREFERENCES_SQL in server/src/services/preferences.ts, the exact
# text the server sends) in psql against TEST_DATABASE_URL, with parameters as `pg` sends them:
#   1-5  the merge: each save changes only the fields it names; home null clears both coordinates
#   6    another user is untouched
#   7    the schema defaults equal the TECH_SPEC 6.3 defaults
#   8    what the schema itself refuses, and what only the API refuses
#   9    two sessions at once: B waits for A's uncommitted first save, then both changes are kept (D-162)
# It EMPTIES the users table (and everything hanging off it): the database name must contain "test" (D-90).
# Usage (repository root): TEST_DATABASE_URL=postgres://... bash tests/manual/preferences-sql-check.sh
set -euo pipefail
url=${TEST_DATABASE_URL:?TEST_DATABASE_URL is not set}
name=$(node -e 'console.log(new URL(process.argv[1]).pathname.slice(1))' "$url")
case "$name" in *test*) ;; *) echo "refusing to wipe database \"$name\": the name must contain \"test\"" >&2; exit 1 ;; esac
cd "$(dirname "$0")/../.."

if [ "$(psql "$url" -XAtc "SELECT to_regclass('public.user_preferences') IS NOT NULL")" != t ]; then
  echo "(no schema yet: applying server/migrations/001_init.sql)"
  psql "$url" -Xq -v ON_ERROR_STOP=1 -f server/migrations/001_init.sql
fi
sql=$(LOG_LEVEL=silent npx tsx -e "import('./server/src/services/preferences.ts').then((m) => process.stdout.write(m.UPSERT_PREFERENCES_SQL))")
A=00000000-0000-4000-8000-000000000001; B=00000000-0000-4000-8000-000000000002; C=00000000-0000-4000-8000-000000000003
COLS='included_chains, excluded_chains, max_stores, travel_cost_per_km, travel_mode, home_latitude, home_longitude, notify_deals, deal_threshold_pct'

echo "## The statement"; echo; echo "$sql"; echo
psql "$url" -X -q <<EOF
\pset footer off
SET client_min_messages = warning;
TRUNCATE users CASCADE;
INSERT INTO users (id, email, password_hash) VALUES ('$A','a@x.test','x'), ('$B','b@x.test','x'), ('$C','c@x.test','x');
PREPARE up AS $sql;
\echo '## 1. first save of user A, {maxStores: 5}: a row with 5 and the defaults'
EXECUTE up('$A', '{}', '{}', 5, 0, 'driving', NULL, NULL, true, 10, '{maxStores}');
\echo '## 2. {travelMode: "walking"}: the parameters carry the default maxStores 3, but maxStores was not sent, so it stays 5'
EXECUTE up('$A', '{}', '{}', 3, 0, 'walking', NULL, NULL, true, 10, '{travelMode}');
\echo '## 3. {home: {lat: 29.2, lng: -81.045}, includedChains: ["freshmart", "harvest"]}'
EXECUTE up('$A', '{"freshmart","harvest"}', '{}', 3, 0, 'driving', 29.2, -81.045, true, 10, '{includedChains,home}');
\echo '## 4. {home: null}: both coordinates cleared, everything else kept'
EXECUTE up('$A', '{}', '{}', 3, 0, 'driving', NULL, NULL, true, 10, '{home}');
\echo '## 5. a full save'
EXECUTE up('$A', '{"greenleaf"}', '{"sunrise","cornercoop"}', 8, 0.35, 'walking', -90, 180, false, 100, '{includedChains,excludedChains,maxStores,travelCostPerKm,travelMode,home,notifyDeals,dealThresholdPct}');
\echo '## 6. user B: no row (nothing above touched it)'
SELECT count(*) AS rows_for_b FROM user_preferences WHERE user_id = '$B';
\echo '## 7. a row with only user_id (user C) holds the schema defaults = TECH_SPEC 6.3: {} {} 3 0 driving null null t 10'
INSERT INTO user_preferences (user_id) VALUES ('$C');
SELECT $COLS FROM user_preferences WHERE user_id = '$C';
\echo '## 8. values the API refuses, sent straight to Postgres'
\echo '   maxStores 9 (CHECK), travel cost 1e8 (numeric(10,2)), threshold 1000 (numeric(5,2)): refused by the schema'
EXECUTE up('$B', '{}', '{}', 9, 0, 'driving', NULL, NULL, true, 10, '{maxStores}');
EXECUTE up('$B', '{}', '{}', 3, 100000000, 'driving', NULL, NULL, true, 10, '{travelCostPerKm}');
EXECUTE up('$B', '{}', '{}', 3, 0, 'driving', NULL, NULL, true, 1000, '{dealThresholdPct}');
\echo '   threshold 100.5 and latitude 95: ACCEPTED by the schema (no such limits there); only the API stops them'
EXECUTE up('$B', '{}', '{}', 3, 0, 'driving', 95, 0, true, 100.5, '{dealThresholdPct,home}');
DELETE FROM user_preferences WHERE user_id = '$B';
EOF

echo; echo "## 9. two saves at once for user B (no row yet): A {maxStores: 7} holds its insert open 2 s; B {travelMode: walking} starts 0.5 s later"
psql "$url" -X -q <<EOF > /tmp/prefs-session-a.$$ 2>&1 &
\pset footer off
PREPARE up AS $sql;
BEGIN;
SELECT 'A saved maxStores 7, not committed: ' || clock_timestamp()::time(3) AS "A";
\o /dev/null
EXECUTE up('$B', '{}', '{}', 7, 0, 'driving', NULL, NULL, true, 10, '{maxStores}');
\o
SELECT pg_sleep(2);
SELECT 'A commits: ' || clock_timestamp()::time(3) AS "A";
COMMIT;
EOF
sleep 0.5
psql "$url" -X -q <<EOF > /tmp/prefs-session-b.$$ 2>&1
\pset footer off
PREPARE up AS $sql;
SELECT 'B starts: ' || clock_timestamp()::time(3) AS "B";
\o /dev/null
EXECUTE up('$B', '{}', '{}', 3, 0, 'walking', NULL, NULL, true, 10, '{travelMode}');
\o
SELECT 'B finished: ' || clock_timestamp()::time(3) AS "B";
EOF
wait
grep -h ': ' /tmp/prefs-session-a.$$ /tmp/prefs-session-b.$$ | sort -t: -k2 | sed 's/^ */   /'
rm -f /tmp/prefs-session-a.$$ /tmp/prefs-session-b.$$
echo "   final row (expected 7 and walking: neither save lost):"
psql "$url" -XAtc "SELECT '   max_stores ' || max_stores || ', travel_mode ' || travel_mode FROM user_preferences WHERE user_id = '$B'"
psql "$url" -Xqc "TRUNCATE users CASCADE" 2>/dev/null
