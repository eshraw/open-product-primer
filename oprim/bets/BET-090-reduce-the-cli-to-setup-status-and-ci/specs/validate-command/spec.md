## ADDED Requirements

### Requirement: validate SHALL run every workspace health check doctor ran
`oprim validate` SHALL also report doctor's checks. A `primer/` leftover and a missing `oprim/` are required failures. A missing `oprim/decisions/`, `oprim/bets/`, `oprim/templates/` or `oprim/config.yaml` is non-required, because the files are the contract (PDR-002): an empty folder or an absent config (defaults apply) holds no state. Legacy current-truth spec format, remote-context source reachability, configured agent environments, Claude hooks and their `settings.json` registration are non-required. Checks that depend only on the local machine, not on the checkout, SHALL be `info: true`: measurement credentials (`AMPLITUDE_API_KEY`, `GOOGLE_APPLICATION_CREDENTIALS`) and OpenSpec/Graphify presence. They are shown but never fail a run, so the same checkout validates the same on a laptop and in CI. `--json` keeps the `{ "checks": [...] }` shape and the MCP `validate` tool returns the same list (INV-MCP-03).

#### Scenario: Missing workspace
- **WHEN** `oprim/` does not exist and `oprim validate` runs
- **THEN** it reports a required failure pointing to `oprim init` and exits non-zero

#### Scenario: Missing config only
- **WHEN** `oprim/config.yaml` does not exist and `oprim validate` runs
- **THEN** it reports a non-required failure pointing to `oprim init`; the exit code is 0 without `--ci` and non-zero with `--ci`

#### Scenario: Missing credential in CI
- **GIVEN** a bet's `outcomes:` uses an amplitude metric and `AMPLITUDE_API_KEY` is unset
- **WHEN** `oprim validate --ci` runs
- **THEN** the credential check is shown as information and the exit code is unaffected by it

### Requirement: validate SHALL accept --ci as the CI gate
`oprim validate --ci` SHALL exit non-zero when any non-info check fails, as `--strict` does. `--strict` SHALL remain accepted with the same meaning and is not listed in `--help`.

#### Scenario: CI gate on a warning
- **WHEN** `oprim validate --ci` runs and only a non-required check fails
- **THEN** it exits with a non-zero status code
