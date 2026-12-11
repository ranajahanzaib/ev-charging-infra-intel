# Data sources

## AFDC inventory

The primary source is the U.S. Department of Energy Alternative Fuels Data Center Alternative Fuel Stations API. The importer requests U.S. electric station records and preserves complete station objects returned by the service.

The API key is sent in the `X-Api-Key` header over HTTPS to `developer.nlr.gov`. The importer rejects other hosts and does not follow redirects, preventing the configured URL from forwarding the key to another destination.

Official references:

- [All stations endpoint](https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/)
- [Charging ports endpoint](https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/ev-charging-units/)
- [API key usage](https://developer.nlr.gov/docs/api-key/)
- [AFDC station data download format](https://afdc.energy.gov/data_download/alt_fuel_stations_format)

The all-stations API supports `limit=all` and reports `total_results` for matching station records. Its electric `station_counts` distinguishes station totals from outlet totals. The importer does not treat those values as interchangeable. The endpoint reference does not list offset pagination, so the importer does not synthesize offset pages.

The AFDC data download terms state that the data may be used for any purpose, subject to the source terms. Do not imply DOE, NLR, or Alliance endorsement. The AFDC data terms apply to source data; the repository's MIT license applies to ChargeAtlas code and documentation. Review the [current AFDC download terms](https://afdc.energy.gov/data_download) before redistributing AFDC records or derived datasets.

## Map and geographic attribution

No third-party basemap tiles are requested by the application. The overview currently shows an illustrative geographic outline and explicitly labels that it is not an inventory map. A production map layer requires a separately licensed, attributed source and is not yet configured.

## Reliability findings

The repository contains no populated reliability evidence registry. No survey result is converted into uptime, and no station-level reliability is inferred from national network findings.
