#!/bin/sh
set -eu
if [ -f .env ]; then set -a; . ./.env; set +a; fi
export GOCACHE="$(pwd)/.cache/go-build"
exec go run ./services/ingestion
