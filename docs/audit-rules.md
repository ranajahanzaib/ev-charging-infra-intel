# Audit rules

Current rule version: `corridor-v1`.

- Route needs at least two valid geographic coordinates and nonzero length.
- Buffer and gap parameters cannot be negative.
- Duplicate nonzero AFDC station IDs are counted once.
- A station is eligible when its nearest route projection is within the configured lateral buffer.
- Eligible station inventory is limited to AFDC status `E`, `public` access, and a known DC fast port count greater than zero. Planned, temporarily unavailable, private, unknown-access, unknown-fast-count, and zero-port records are tallied separately.
- Route start and end are included as gap boundaries.
- The acceptable-gap corridor share is the fraction of route miles in consecutive-site intervals no longer than the configured gap threshold; it does not represent road access or driveable reach.
- Missing or invalid station coordinates increment the excluded-record count.
- `sites_per_100_miles` and `ports_per_100_miles` are null when the denominator is zero.
- Reliability evidence is not inferred from station inventory.

The corridor API does not calculate road-access detours, connector-filtered eligibility, custom status/access eligibility, or route-level high-power coverage.
