## ADDED Requirements

### Rule: INV-SPECFMT-01 Folding a delta never drops a requirement or invariant the delta does not REMOVE
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: BET-083
Every block in current truth that the delta does not explicitly MODIFY or REMOVE is in the fold result, and so is the preamble, byte-for-byte.

### Rule: INV-SPECFMT-02 A current-truth file without invariants folds to exactly the output it had before invariants existed
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: BET-087
No `## Invariants` heading is ever written for a capability with no `### Rule:` blocks.

### Rule: INV-SPECFMT-03 An invariant is identified by its INV ID, never by its statement text
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: PDR-004
Rewording an invariant's statement is a MODIFY of the same ID, never a remove plus an add.

### Requirement: Specs SHALL express invariants as `### Rule:` blocks with an INV ID, an enforced-by line and an optional source line
An invariant is a `### Rule: INV-<TAG>-<NN> <statement>` block, where TAG is uppercase letters, digits and hyphens and NN is two or more digits, followed by a `- enforced-by: <test, check or manual owner>` line, an optional `- source: <PDR-NNN|BET-NNN>` line, and an optional elaboration. In current truth, invariants sit in a `## Invariants` section between the preamble and `## Requirements`; in a delta, they sit in the existing `## ADDED/MODIFIED/REMOVED Requirements` sections. Cross-capability invariants live in `oprim/specs/_system/spec.md` with tag `SYS`.

#### Scenario: Invariant read from current truth
- **GIVEN** `oprim/specs/validate-command/spec.md` with a `## Invariants` section holding `### Rule: INV-VALIDATE-01 validate never writes to oprim/`
- **WHEN** `readCurrentTruth()` reads it
- **THEN** it returns one rule with ID `INV-VALIDATE-01` and every `### Requirement:` block under `## Requirements`

#### Scenario: Rule inside a delta section
- **GIVEN** a delta whose `## ADDED Requirements` holds a `### Requirement:` block followed by a `### Rule: INV-X-01 …` block
- **WHEN** the delta is parsed
- **THEN** the rule is its own block and is not appended to the requirement's body

### Requirement: Folding SHALL apply ADDED, MODIFIED and REMOVED to invariants by ID and write them under `## Invariants`
`foldDelta()` SHALL match a delta's `### Rule:` blocks to current truth by INV ID (case-insensitive), replace a MODIFIED one in place, delete a REMOVED one, append ADDED ones, and write current truth as preamble, then `## Invariants` (only if any remain), then `## Requirements`.

#### Scenario: Reworded invariant is modified, not duplicated
- **GIVEN** current truth with `### Rule: INV-X-01 never write files`
- **AND** a delta with `## MODIFIED Requirements` holding `### Rule: INV-X-01 never write files outside oprim/`
- **WHEN** the delta is folded
- **THEN** the result holds exactly one `INV-X-01` block, with the new statement

#### Scenario: First invariant for a capability
- **GIVEN** current truth with only `## Requirements`
- **AND** a delta adding `### Rule: INV-X-01 …`
- **WHEN** the delta is folded
- **THEN** the result has `## Invariants` holding the rule, placed above `## Requirements`

## MODIFIED Requirements

### Requirement: Current-truth specs SHALL use an optional preamble followed by a single flat Requirements section
A file at `oprim/specs/<capability>/spec.md` SHALL consist of optional preamble lines (e.g. `# <capability> Specification`, `## Purpose`), then an `## Invariants` section holding every `### Rule:` block (present only when the capability has at least one invariant), then exactly one `## Requirements` section holding every `### Requirement:` block. Delta headings (`## ADDED Requirements`, `## MODIFIED Requirements`, `## REMOVED Requirements`) are the *legacy* format when they appear in a current-truth file.

#### Scenario: Canonical file
- **GIVEN** `oprim/specs/note-authoring/spec.md` with a title, a `## Purpose` section and a `## Requirements` section
- **WHEN** `oprim doctor` runs
- **THEN** no spec-format warning is shown for `note-authoring`

#### Scenario: Canonical file with invariants
- **GIVEN** `oprim/specs/validate-command/spec.md` with a `## Invariants` section above `## Requirements`
- **WHEN** `oprim doctor` runs
- **THEN** no spec-format warning is shown for `validate-command`

#### Scenario: Legacy file detected
- **GIVEN** `oprim/specs/bet-archiving/spec.md` whose requirements sit under `## ADDED Requirements`
- **WHEN** `oprim doctor` runs
- **THEN** it shows a non-required warning `spec: bet-archiving uses legacy delta headings — run 'oprim migrate --specs'`

### Requirement: Folding SHALL refuse when current truth has requirements it could not parse
If the current-truth file contains lines matching `^### Requirement:` or `^### Rule:` but the parser collects fewer blocks than there are such lines, `foldDelta()` SHALL throw an error naming the file and both counts, and `/oprim:archive` SHALL stop without writing current truth or moving the bet.

#### Scenario: Unknown section heading
- **GIVEN** a current-truth file with 4 `### Requirement:` lines, 2 of them under an unrecognised `## Requirements (deprecated)` heading
- **WHEN** a delta is folded into it
- **THEN** the fold throws `cannot fold into oprim/specs/<capability>/spec.md: found 4 requirement headers but parsed 2`
- **AND** the file is unchanged

#### Scenario: Invariant under an unknown heading
- **GIVEN** a current-truth file with a `### Rule: INV-X-01 …` line under `## Notes`
- **WHEN** a delta is folded into it
- **THEN** the fold throws and the file is unchanged
