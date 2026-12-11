#!/bin/sh
set -eu
provided_data_file="${CHARGEATLAS_DATA_FILE-}"
if [ -f .env ]; then set -a; . ./.env; set +a; fi
if [ -n "$provided_data_file" ]; then CHARGEATLAS_DATA_FILE="$provided_data_file"; export CHARGEATLAS_DATA_FILE; fi
find_port() {
  prefix="$1"
  start="$2"
  end="$3"
  port="$start"
  while [ "$port" -le "$end" ]; do
    if ! lsof -nP -iTCP:"$port" -sTCP:LISTEN -t >/dev/null 2>&1; then printf '%s' "$port"; return 0; fi
    port=$((port + 1))
  done
  printf 'No free %s port in range %s-%s\n' "$prefix" "$start" "$end" >&2
  return 1
}
web_port="$(find_port web 3000 3010)"
api_port="$(find_port API 8080 8090)"
API_ADDR="127.0.0.1:$api_port" WEB_ORIGIN="http://localhost:$web_port" GOCACHE="$(pwd)/.cache/go-build" go run ./services/api &
api_pid=$!
cleanup() { kill "$api_pid" 2>/dev/null || true; }
trap cleanup EXIT INT TERM
export NEXT_PUBLIC_CHARGEATLAS_API_URL="http://localhost:$api_port"
printf 'ChargeAtlas web: http://localhost:%s\nChargeAtlas API: http://localhost:%s\n' "$web_port" "$api_port"
WATCHPACK_POLLING="${WATCHPACK_POLLING:-true}" WATCHPACK_POLLING_INTERVAL="${WATCHPACK_POLLING_INTERVAL:-1000}" pnpm --filter @chargeatlas/web exec next dev --webpack -p "$web_port"
