# ChargeAtlas

ChargeAtlas is an open-source workspace for reviewing public EV charging inventory and auditing charging coverage along user-supplied routes. It keeps station counts, port counts, connector power, geographic proximity, and published reliability evidence distinct.

ChargeAtlas does not provide demand forecasts, route navigation, live charger availability, or commercial feasibility estimates.

![ChargeAtlas infrastructure overview showing synthetic fixture metrics, network distribution, and state inventory](docs/screenshots/overview.png)
_Infrastructure overview running locally in synthetic fixture mode (`make dev-fixture`)._

## Current capabilities

- AFDC station snapshot ingestion with immutable content-addressed snapshots.
- A Go API and deterministic corridor audit engine.
- GeoJSON LineString corridor input with configurable lateral buffer and gap threshold.
- Proposed-site inventory assessments and same-radius comparisons for candidate coordinates.
- Paginated station search and snapshot-level data-quality counts.
- Corridor audit JSON and CSV downloads.
- A PostGIS schema for relational station, evidence, and audit data. The current API reads JSON snapshots.
- An explicitly labeled synthetic fixture for offline interface and workflow testing.

The current implementation is a local research and screening tool. Production mapping, database-backed queries, saved audits, reliability evidence, NEVI assessment, and full report generation are not available. See [Known limitations](docs/limitations.md).

## Screenshots

### Corridor auditor

Audits operating public DC fast-charging coverage along a GeoJSON `LineString` route, reporting gap violations, eligible sites, and JSON/CSV exports.

![Corridor auditor showing route metrics, gap violations, and eligible sites](docs/screenshots/corridor-audit.png)

### Proposed-site assessment

Compares nearby DC fast-charging inventory, power-rating coverage, and nearest competitors around one or more candidate coordinates.

![Proposed-site assessment comparing two candidate coordinates](docs/screenshots/site-assessment.png)

### Station explorer and data quality

Searchable, state-filterable station table and snapshot-level data-quality counts.

![Station explorer filtered by state](docs/screenshots/station-explorer.png)

![Data quality counts for the active snapshot](docs/screenshots/data-quality.png)

## Requirements

- Node.js 24
- pnpm 12
- Go 1.27
- Docker, only when running the optional PostGIS service

## Run locally

```sh
cp .env.example .env
make setup
make dev
```

The development script prints the frontend and API URLs. It selects the next available ports when the defaults are occupied. Without an imported AFDC snapshot, data-driven screens show an unconfigured state.

To exercise the interface without API credentials, run:

```sh
make dev-fixture
```

Fixture records are fabricated. The application labels this mode and its results as test data; do not cite them as real station observations. `make dev` uses the data path configured in `.env` again.

## Import AFDC inventory

Request an API key from the [National Laboratory of the Rockies developer network](https://developer.nlr.gov/signup/). Add the key to `.env` as `AFDC_API_KEY`, then run:

```sh
make ingest-afdc
```

The key is read by the Go ingestion process and sent in an HTTPS request only to `developer.nlr.gov`; the configured endpoint is validated and redirects are not followed. The key is not sent to the browser. The importer requests U.S. electric station records with `limit=all`, validates the response, writes a content-addressed snapshot, and activates it only after the import completes. It does not use offset pagination because the [AFDC all-stations endpoint](https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/) does not document that parameter.

AFDC station data is provided under the source's own [data download terms](https://afdc.energy.gov/data_download). The MIT license in this repository applies to ChargeAtlas code and documentation; it does not replace the source terms for AFDC data. DOE, NLR, and Alliance names or marks do not imply endorsement.

## Corridor audits

Open **Auditing → Corridor auditor** and provide a GeoJSON LineString, Feature, or FeatureCollection containing a LineString. The API projects eligible stations onto the route geometry, includes route-end boundary gaps, and reports omitted records.

The buffer is straight-line distance from each station to the supplied geometry. It is not a road detour or proof of highway access. Inventory status does not show real-time charger availability or station-level reliability.

## Site and station review

Open **Site assessment** and enter one candidate per line as `name, longitude, latitude`. A single row produces a nearby-inventory assessment; multiple rows produce a comparison using the same radius and snapshot. The **Station explorer** supports name or AFDC ID search and state filtering. The **Data quality** page reports overlapping source-record conditions.

These screens describe inventory only. They do not estimate demand, profitability, or site feasibility.

## API examples

```sh
curl http://localhost:8080/health
curl http://localhost:8080/api/v1/dataset
curl 'http://localhost:8080/api/v1/stations?state=VA&limit=100'
```

Corridor audits accept a route as longitude/latitude objects:

```sh
curl -X POST http://localhost:8080/api/v1/audits/corridor \
  -H 'Content-Type: application/json' \
  -d '{"route":[{"lon":-77.0,"lat":38.0},{"lon":-76.0,"lat":37.0}],"buffer_miles":5,"max_gap_miles":50}'
```

The endpoint list and request shapes are documented in [docs/api.md](docs/api.md). When `make dev` chooses a non-default port, use the API URL printed by the script.

## Optional PostGIS service

Set a local-only `POSTGRES_PASSWORD` in `.env` before starting PostGIS:

```sh
docker compose up -d postgis
```

The API and importer do not currently connect to PostgreSQL. The PostGIS schema is provided for development and is not a production persistence layer.

## Checks

```sh
make test
make lint
make audit
make build
```

GitHub Actions runs these checks for pushes and pull requests. See [Contributing](CONTRIBUTING.md) for setup and change guidelines.

## Documentation

- [Architecture](docs/architecture.md)
- [Data sources and licensing](docs/data-sources.md)
- [Data dictionary](docs/data-dictionary.md)
- [Geospatial methodology](docs/geospatial-methodology.md)
- [Audit rules](docs/audit-rules.md)
- [Reliability methodology](docs/reliability-methodology.md)
- [NEVI evidence](docs/nevi-evidence.md)
- [API](docs/api.md)
- [Deployment](docs/deployment.md)
- [Accessibility](docs/accessibility.md)
- [Known limitations](docs/limitations.md)
- [Security policy](.github/SECURITY.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)

## License & Custom Work

[![Hire me](https://img.shields.io/badge/Open%20to%20work-work%40withrana.com-brightgreen)](mailto:work@withrana.com) [![LinkedIn](https://img.shields.io/badge/LinkedIn-workwithrana-0A66C2?style=flat&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/workwithrana)
[![Upwork](https://img.shields.io/badge/Upwork-Hire%20Me-14A800?style=flat&logo=upwork&logoColor=white)](https://www.upwork.com/freelancers/~01bbcf6edb91a8df5f)
[![Contra](https://img.shields.io/badge/Contra-Hire%20Me-000000?style=flat)](https://contra.com/ranajahanzaib/)

**License:** MIT, see [LICENSE](LICENSE). Free for personal, academic, and commercial use. Third-party data and services remain subject to their own terms.

**Author:** Rana Jahanzaib

**Need this built for your stack?** Email me what you're working on: work@withrana.com
