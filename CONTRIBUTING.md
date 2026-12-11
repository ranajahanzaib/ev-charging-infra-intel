# Contributing

Contributions to ChargeAtlas are welcome. Issues and pull requests should describe the user need, the proposed change, and any effects on data provenance or audit interpretation.

## Development setup

Requirements: Node.js 24, pnpm 12, and Go 1.27. Docker is optional for the local PostGIS service.

```sh
git clone https://github.com/ranajahanzaib/ev-charging-infra-intel.git
cd ev-charging-infra-intel
cp .env.example .env
make setup
make dev
```

Use `make dev-fixture` to exercise the interface without AFDC credentials. Fixture records are fabricated and must not be reported as real station observations.

## Before opening a pull request

Run the checks relevant to the change:

```sh
make test
make lint
make audit
make build
```

For changes to calculations, include tests for eligibility, missing values, boundary cases, and evidence references. For changes that alter source interpretation, update the relevant methodology and data dictionary pages. Keep API keys and other credentials out of source files, issues, pull requests, logs, and fixtures.

Pull requests should explain what changed, how it was checked, and any known limitations. Link related issues when applicable.

## Reporting issues

Use the issue templates for bug reports and feature requests. Remove personal information and secrets from logs, screenshots, and example requests before posting them publicly. Follow the [Code of Conduct](CODE_OF_CONDUCT.md) when participating in the project.
