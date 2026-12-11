# Changelog

Notable changes to ChargeAtlas are recorded here. This changelog follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- AFDC snapshot ingestion and provenance-aware local API.
- Corridor and proposed-site inventory audits.
- Candidate comparison, paginated station explorer, and data-quality view.
- Labeled synthetic fixtures for offline workflow testing.
- GitHub Actions checks for Go and web application changes.

### Changed

- Local PostGIS startup requires a password set in `.env`.
- Dependency versions are pinned and installs use the frozen lockfile.
