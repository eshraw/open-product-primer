## MODIFIED Requirements

### Requirement: Warehouse SDKs SHALL be optional peer dependencies that the user installs
`@google-cloud/bigquery` and `@databricks/sql` SHALL be listed in `peerDependencies` with `peerDependenciesMeta.<name>.optional: true`, and SHALL NOT appear in `dependencies`. Amplitude SHALL use the built-in `fetch` and needs no package.

#### Scenario: Core install pulls no warehouse SDK
- **WHEN** a user runs `npm install oprim`
- **THEN** neither `@google-cloud/bigquery` nor `@databricks/sql` is installed

#### Scenario: SDK not installed
- **GIVEN** a `bigquery` metric with `GOOGLE_APPLICATION_CREDENTIALS` set and `@google-cloud/bigquery` not installed
- **WHEN** the user runs `oprim measure BET-NNN`
- **THEN** the metric is recorded `pending` with the note `@google-cloud/bigquery not installed — run: npm i -D @google-cloud/bigquery`, the other metrics still run, and the command exits as it would for any pending metric
