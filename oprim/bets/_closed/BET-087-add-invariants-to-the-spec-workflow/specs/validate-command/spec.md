## ADDED Requirements

### Rule: INV-VALIDATE-01 validate never writes to the workspace
- enforced-by: packages/cli/src/__tests__/validate-command.test.ts
- source: PDR-002
`oprim validate`, with or without `--diff`, only reads; CI can run it on any checkout.

### Rule: INV-VALIDATE-02 A REMOVED invariant without a stated reason always fails a default validate run
- enforced-by: packages/cli/src/__tests__/validate-checks.test.ts
- source: PDR-004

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
