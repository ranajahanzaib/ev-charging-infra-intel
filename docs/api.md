# Local API

The standard-library Go API defaults to `127.0.0.1:8080`. Audit request bodies are limited to 2 MiB. Corridor routes accept 2–500 vertices, a buffer up to 100 miles, and a gap threshold up to 500 miles. Site radii are limited to 100 miles; candidate comparisons accept 2–20 sites.

| Method | Route                                                                  | Purpose                                                  |
| ------ | ---------------------------------------------------------------------- | -------------------------------------------------------- |
| GET    | `/health`                                                              | Process health.                                          |
| GET    | `/api/v1/dataset`                                                      | Active snapshot summary or explicit unconfigured status. |
| GET    | `/api/v1/stations?state=VA&limit=100&offset=0&q=charger&network=tesla` | Filter and paginate imported stations.                   |
| POST   | `/api/v1/audits/corridor`                                              | Deterministic corridor inventory audit.                  |
| POST   | `/api/v1/audits/site`                                                  | Inventory context around one proposed site.              |
| POST   | `/api/v1/audits/compare`                                               | Compare 2–20 proposed sites using the same radius.       |
| GET    | `/api/v1/data-quality`                                                 | Overlapping issue counts for the active snapshot.        |

Corridor request example:

```json
{
  "route": [
    { "lon": -77, "lat": 38 },
    { "lon": -76, "lat": 37 }
  ],
  "buffer_miles": 5,
  "max_gap_miles": 50
}
```

The corridor UI can export the returned audit result as JSON or CSV. The CSV includes one summary row and eligible station rows; source snapshot and rule version are retained.

Site request example: `{"name":"Candidate A","longitude":-77,"latitude":38,"radius_miles":20}`. Comparison accepts an object with a `candidates` array of the same shape. Responses preserve unknown power as unknown and include excluded in-radius records. Proximity does not establish road access, charger availability, demand, reliability, or commercial feasibility. Station listing returns at most 500 items per page; the explorer uses 100.

Site results include deterministic assessment recommendations with rule ID/version, observed metric, evidence station IDs, and candidate-radius scope. They are prompts for further investigation, not investment advice.

Dataset, station, audit, and quality responses include `mode`: `authoritative`, `fixture`, or `unconfigured`. A source description containing “fixture” or “synthetic” is classified as fixture and the UI marks it as fabricated test data. Without an active snapshot, station queries and audits return `503`; dataset and quality requests return an explicit unconfigured response.
