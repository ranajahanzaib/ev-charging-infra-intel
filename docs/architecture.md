# Architecture

The repository is a pnpm workspace with a Next.js App Router frontend, a standard-library Go HTTP API, a Go ingestion command, a dependency-free Go audit engine, and PostgreSQL/PostGIS schema migrations.

The local API reads one active JSON snapshot from `CHARGEATLAS_DATA_FILE`. Ingestion writes an immutable content-hash named snapshot and then atomically replaces the active JSON file, so an interrupted import does not replace the previous snapshot. The API does not read from PostgreSQL. The PostGIS migration defines a relational schema, but database persistence is not part of the current service.

```text
AFDC API → ingestion command → immutable JSON snapshot → Go API → Next.js
                                                    ↘ audit engine
```

Secrets remain server-side. The browser calls the local API; it never receives the AFDC key.
