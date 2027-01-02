#!/usr/bin/env bash
# Corre todas las migraciones y las pruebas SQL en un Postgres 16 temporal y local.
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d); RUN=()
[ "$(id -u)" = 0 ] && { chown postgres "$D"; RUN=(runuser -u postgres --); }
trap '"${RUN[@]}" "$BIN/pg_ctl" -D "$D/d" stop -m immediate >/dev/null 2>&1; rm -rf "$D"' EXIT
"${RUN[@]}" "$BIN/initdb" -D "$D/d" -U postgres -A trust >/dev/null
"${RUN[@]}" "$BIN/pg_ctl" -D "$D/d" -o "-p 5544 -k $D -c listen_addresses=" -l "$D/log" -w start >/dev/null
P=(psql -h "$D" -p 5544 -U postgres -v ON_ERROR_STOP=1 -qAt)
"${P[@]}" -f supabase/tests/stub_local.sql
for f in supabase/migrations/*.sql; do "${P[@]}" -f "$f" 2>&1 | grep -v NOTICE || true; done
# Repetir una migración no debe romper nada.
"${P[@]}" -f supabase/migrations/0010_sesiones_y_pagos.sql 2>&1 | grep -v NOTICE || true
"${P[@]}" -f supabase/migrations/0009_odontograma.sql 2>&1 | grep -v NOTICE || true
"${P[@]}" -f supabase/migrations/0007_varios_odontologos.sql 2>&1 | grep -v NOTICE || true
"${P[@]}" -f supabase/tests/equipo.sql -f supabase/tests/busqueda.sql -f supabase/tests/odontograma.sql -f supabase/tests/pagos.sql 2>&1 | sed 's/^.*NOTICE:  //' | grep -v '^$'
echo "Todo en orden"
