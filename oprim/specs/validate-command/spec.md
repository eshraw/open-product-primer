## Invariants

### Rule: INV-VALIDATE-01 validate never writes to the workspace
- enforced-by: packages/cli/src/__tests__/validate-command.test.ts
- source: PDR-002
`oprim validate`, with or without `--diff`, only reads; CI can run it on any checkout.

### Rule: INV-VALIDATE-02 A REMOVED invariant without a stated reason always fails a default validate run
- enforced-by: packages/cli/src/__tests__/validate-checks.test.ts
- source: PDR-004

## Requirements

### Requirement: oprim SHALL provide a standalone validate command with a CI-appropriate exit code
The system SHALL provide `oprim validate`, which aggregates sequence-integrity checks, skill-version-drift checks, and this bet's new bet/spec checks (`bet-definition-of-done`, `spec-delta-drift-detection`, `cross-bet-conflict-detection`) into a single report, and SHALL exit with a non-zero status code if any check marked `required` fails.

#### Scenario: Validate passes
- **WHEN** `oprim validate` runs in a project with no required check failures
- **THEN** the command prints a passing summary and exits with status code 0

#### Scenario: Validate fails on a required check
- **WHEN** `oprim validate` runs and at least one required check fails (e.g. a dangling `blocked_by` reference is treated as required)
- **THEN** the command prints the failing check and exits with a non-zero status code

### Requirement: validate SHALL support machine-readable JSON output
The system SHALL support `oprim validate --json`, which SHALL print a single JSON object to stdout containing the full list of checks (name, pass, required, note) and does not print the human-readable report.

#### Scenario: JSON output shape
- **WHEN** `oprim validate --json` runs
- **THEN** stdout is a single valid JSON document with a `checks` array (each entry having `name`, `pass`, `required`, and optional `note` fields) and no other human-readable text

### Requirement: validate SHALL support a strict mode that fails on any check, not only required ones
The system SHALL support `oprim validate --strict`, under which the command exits with a non-zero status code if **any** check fails, including checks marked `required: false` (e.g. skill-version drift, WIP limit warnings).

#### Scenario: Strict mode fails on a non-required warning
- **WHEN** `oprim validate --strict` runs and a non-required check (e.g. `agent: Claude skill oprim-bet is out of date`) fails, with all required checks passing
- **THEN** the command exits with a non-zero status code

#### Scenario: Non-strict mode tolerates the same warning
- **WHEN** `oprim validate` (without `--strict`) runs under the same conditions as the previous scenario
- **THEN** the command exits with status code 0, printing the warning as non-blocking

### Requirement: validate SHALL flag invariants that have no enforced-by
For every `### Rule:` block in `oprim/specs/*/spec.md` and under `## ADDED/MODIFIED Requirements` in an open bet's spec delta, `oprim validate` and `oprim doctor` SHALL report a non-required failing check when its `- enforced-by:` line is missing, empty or a `<placeholder>`.

#### Scenario: Missing enforced-by in current truth
- **GIVEN** `oprim/specs/foo/spec.md` with `### Rule: INV-FOO-01 …` and no `- enforced-by:` line
- **WHEN** `oprim validate` runs
- **THEN** it reports a non-required failing check `invariant: INV-FOO-01 in foo has no enforced-by`
- **AND** the exit code is 0 unless `--strict` is passed

### Requirement: validate SHALL reject malformed or duplicate invariant IDs
A `### Rule:` header that does not start with `INV-<TAG>-<NN>`, or an INV ID that appears twice in one current-truth file or one delta file, SHALL be a required failing check.

#### Scenario: Rule without an ID
- **WHEN** `oprim validate` runs and `oprim/specs/foo/spec.md` holds `### Rule: never delete bets`
- **THEN** it reports a required failing check naming `foo` and the header

### Requirement: validate SHALL require a stated reason for removing an invariant
For every `### Rule:` under `## REMOVED Requirements` in an open bet's spec delta, `oprim validate` SHALL report a required failing check unless the INV ID appears in that bet's `bet.md` or in a PDR listed on its `- PDRs:` line (PDR-004).

#### Scenario: Removal with no reason
- **GIVEN** BET-010's delta removes `INV-FOO-01` and neither its `bet.md` nor its linked PDRs mention `INV-FOO-01`
- **WHEN** `oprim validate` runs
- **THEN** it reports a required failing check `invariant: BET-010 removes INV-FOO-01 in foo without a stated reason (PDR-004)`

#### Scenario: Removal with a reason
- **GIVEN** BET-010's `bet.md` says "INV-FOO-01 is wrong because …"
- **WHEN** `oprim validate` runs
- **THEN** no removal check fails for BET-010
