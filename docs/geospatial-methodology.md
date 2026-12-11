# Geospatial methodology

Route length is the sum of haversine distances between consecutive GeoJSON coordinates. Stations are projected onto every route segment using a local equirectangular plane centered on the station, then assigned the cumulative distance to the closest projection. Lateral distance controls inclusion in the configured buffer.

Charging gaps use projected along-route station positions sorted in route order. The first and last intervals from the route endpoints are included. Station identifiers are deduplicated before metrics are computed. Stations with invalid or missing coordinates are counted in the exclusion field.

This method is appropriate for corridor screening, not road-network routing. It does not calculate highway exits, access roads, detours, travel times or physical access to a site. Very long segments and routes with complex loops should be split or supplied as road-following geometry. The current implementation does not perform geometry topology validation or antimeridian handling.
