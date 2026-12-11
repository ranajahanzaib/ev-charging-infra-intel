.PHONY: setup dev dev-fixture api ingest-afdc validate-data test lint audit build
GOCACHE ?= $(CURDIR)/.cache/go-build
setup:
	pnpm install --frozen-lockfile --store-dir .pnpm-store
	GOCACHE=$(GOCACHE) go mod download
dev:
	./scripts/dev.sh
dev-fixture:
	CHARGEATLAS_DATA_FILE=fixtures/stations.json ./scripts/dev.sh
api:
	./scripts/api.sh
ingest-afdc:
	./scripts/ingest-afdc.sh
validate-data:
	GOCACHE=$(GOCACHE) go test ./packages/audit-engine ./services/ingestion ./services/api
test:
	GOCACHE=$(GOCACHE) go test ./...
lint:
	cd apps/web && pnpm lint && pnpm typecheck
audit:
	pnpm audit --prod --filter @chargeatlas/web
build:
	GOCACHE=$(GOCACHE) go build ./services/api ./services/ingestion
	pnpm --filter @chargeatlas/web build
