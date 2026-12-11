# Data dictionary

| Field                            | Meaning                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| `snapshot_id`                    | SHA-256 content identifier for the full AFDC station record array.                   |
| `total_results`                  | AFDC matching station-record count for the query, not a port count.                  |
| `id`                             | Authoritative AFDC station identifier.                                               |
| `ev_dc_fast_num`                 | AFDC DC fast EVSE port count; null is unknown, distinct from zero.                   |
| `ev_connector_types`             | Connector types returned for a station.                                              |
| `along_miles`                    | Cumulative distance from route start to the station's nearest route projection.      |
| `offset_miles`                   | Straight-line lateral distance from station to route geometry.                       |
| `excluded_unknown_dc_fast_count` | Records inside the corridor buffer whose DC fast port count is missing.              |
| `excluded_no_dc_fast_ports`      | Records inside the corridor buffer with a known zero or negative DC fast port count. |
| `excluded_missing_coordinates`   | Records with invalid or absent coordinates, excluded from projection.                |

The raw AFDC station object remains embedded in each downloaded snapshot for source traceability.
