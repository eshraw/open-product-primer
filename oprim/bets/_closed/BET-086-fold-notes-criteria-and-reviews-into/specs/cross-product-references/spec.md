## MODIFIED Requirements

### Requirement: oprim SHALL recognise qualified references of the form <source>:<ID>
A qualified reference SHALL match `^([a-z0-9][a-z0-9-]*):((BET|PDR|OBJ)-\d+)$`. The qualifier SHALL be a `remote_context.sources` name. An unqualified ID SHALL always refer to the current workspace. A `<source>:NOTE-NNN` reference SHALL be reported as unsupported (non-required), pointing at `oprim migrate` in the source.

#### Scenario: Parse a qualified bet reference
- **WHEN** the resolver parses `checkout:BET-012`
- **THEN** it returns `{ source: "checkout", kind: "BET", id: "BET-012" }`

#### Scenario: Unqualified ID stays local
- **WHEN** the resolver parses `BET-012`
- **THEN** it returns a local reference and does not consult any remote source

#### Scenario: Legacy NOTE reference
- **WHEN** an open bet's `## Links` contains `checkout:NOTE-004`
- **THEN** doctor reports a non-required warning that NOTE references are no longer supported

### Requirement: Qualified references SHALL resolve through remote context in both product and portfolio mode
The resolver SHALL use `resolveFull()` from `lib/remote-context.ts` and look the ID up in the source's workspace: `BET` in `oprim/bets/` then `oprim/bets/_closed/` (directory `BET-NNN` or `BET-NNN-<slug>`), `PDR` in `oprim/decisions/PDR-NNN-*.md`, `OBJ` in `oprim/objectives/OBJ-NNN-*.md`. It SHALL report the artifact's state (the bet's frontmatter `status`, the `## Status` value for PDRs/objectives) read at resolution time and SHALL NOT write it anywhere. Each source SHALL be resolved at most once per command invocation.

#### Scenario: Reference to a closed bet
- **GIVEN** `checkout`'s workspace has `oprim/bets/_closed/BET-012-add-wallet/`
- **WHEN** the resolver resolves `checkout:BET-012`
- **THEN** it returns `found` with the bet's frontmatter `status` (e.g. `done`) as its state

#### Scenario: Reference to an exploring bet
- **GIVEN** `checkout`'s workspace has an open BET-013 with `status: exploring`
- **WHEN** the resolver resolves `checkout:BET-013`
- **THEN** it returns `found` with state `exploring`

#### Scenario: Product cites a portfolio PDR
- **GIVEN** a product workspace (no `mode` key) with source `acme-portfolio` registered
- **AND** the portfolio has `oprim/decisions/PDR-003-data-retention.md`
- **WHEN** a product bet's `## Links` contains `acme-portfolio:PDR-003` and `oprim doctor` runs
- **THEN** the reference resolves and no failure is reported

#### Scenario: Many references to one git source
- **GIVEN** 20 references to `checkout:` in one workspace
- **WHEN** `oprim validate` runs
- **THEN** `checkout` is cloned or fetched at most once
