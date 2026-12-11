# Current capabilities and limitations

ChargeAtlas currently runs as a local application backed by immutable JSON snapshots. Its outputs describe the selected snapshot and user-provided geometry; they are not live service or commercial feasibility assessments.

## Data and persistence

- AFDC import requires an API key. No real station inventory is bundled.
- The API reads JSON snapshots. PostgreSQL/PostGIS migrations are included but are not connected to ingestion or API queries.
- Charging-unit CSV/API joins and a separate normalized power dataset are not implemented.
- AFDC `limit=all` ingestion is not checkpointed or resumable. The active snapshot remains unchanged if an import fails.
- The included fixture contains fabricated records for local testing. It is labeled as synthetic in the application and is not evidence about real stations.

## Analysis and interface

- Corridor geometry can be supplied as GeoJSON. GPX upload, address routing, map drawing, road-network detours, and a sourced I-95 Virginia–North Carolina geometry are not available.
- The overview map is an illustrative outline. It does not plot stations, state boundaries, or charging gaps.
- Site assessment and candidate comparison use nearby inventory only. Address search, map selection, saved comparisons, and persisted audit history are not available.
- The application has no populated reliability evidence registry or NEVI uptime assessment.
- Corridor results can be exported as JSON or CSV. PDF/HTML reports and site, comparison, reliability, and NEVI exports are not available.
- The API supports station filtering and pagination. Bounding-box queries, rate limiting, ETags, caching, and database-backed spatial queries are not implemented.

## Operations and validation

- Local development is supported. Production hosting, Cloudflare/R2/D1 serving, scheduled imports, and production secret management are not configured.
- Automated CI runs tests, linting, type checking, builds, and a production JavaScript dependency audit. PostGIS integration, end-to-end, and Go vulnerability database checks are not part of CI.
- Accessibility features are present, but a full WCAG 2.2 AA audit, screen-reader review, keyboard-only review, and contrast measurement have not been completed.
