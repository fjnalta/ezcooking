#!/bin/sh
# Runs a command with an empty, disposable database: scripts/test-db.sh <command>
# Uses the locally installed MySQL or MariaDB server, the regular databases are not touched.
# Set TEST_DB_HOST (and TEST_DB_PORT, TEST_DB_USER, TEST_DB_PASSWORD, TEST_DB_NAME) to use another server.
set -eu

if [ -n "${TEST_DB_HOST:-}" ]; then
    exec "$@"
fi

dir=$(mktemp -d)
pid=
cleanup() {
    [ -z "$pid" ] || { kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null; } || true
    rm -rf "$dir"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

server=$(command -v mariadbd || command -v mysqld) || { echo "mysqld not found, install MySQL or set TEST_DB_HOST" >&2; exit 1; }
port=${TEST_DB_PORT:-33306}

if "$server" --version | grep -qi mariadb; then
    mariadb-install-db --no-defaults --datadir="$dir/data" --auth-root-authentication-method=normal >"$dir/log" 2>&1 || { cat "$dir/log" >&2; exit 1; }
else
    "$server" --no-defaults --initialize-insecure --datadir="$dir/data" >"$dir/log" 2>&1 || { cat "$dir/log" >&2; exit 1; }
fi

# the socket path has to be short
printf 'CREATE DATABASE ezcooking_test;\n' >"$dir/init.sql"
"$server" --no-defaults --datadir="$dir/data" --socket="$dir/s" --pid-file="$dir/pid" --bind-address=127.0.0.1 \
    --port="$port" --init-file="$dir/init.sql" >>"$dir/log" 2>&1 &
pid=$!

export TEST_DB_HOST=127.0.0.1 TEST_DB_PORT="$port" TEST_DB_USER=root TEST_DB_PASSWORD= TEST_DB_NAME=ezcooking_test
"$@"
