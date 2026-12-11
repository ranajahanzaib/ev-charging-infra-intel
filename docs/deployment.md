# Deployment

ChargeAtlas currently supports local development. `docker compose up -d postgis` starts the optional local PostGIS service after a local-only `POSTGRES_PASSWORD` is set in `.env`. The API and importer do not connect to that database.

Hosted deployment, map tiles, scheduled refresh, object storage, production API access controls, and production secret management are not configured. The current service is not a production deployment target. See [Current capabilities and limitations](limitations.md).
