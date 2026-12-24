## Invariants

### Rule: INV-SPECFMT-01 Folding a delta never drops a requirement or invariant the delta does not REMOVE
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: BET-083
Every block in current truth that the delta does not explicitly MODIFY or REMOVE is in the fold result, and so is the preamble, byte-for-byte.

### Rule: INV-SPECFMT-02 Folding never writes an `## Invariants` heading for a capability with no invariants
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: BET-087
A capability with no `### Rule:` blocks in its current truth or in the delta gets no trace of the invariant layer.

### Rule: INV-SPECFMT-03 An invariant is identified by its INV ID, never by its statement text
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: PDR-004
Rewording an invariant's statement is a MODIFY of the same ID, never a remove plus an add.

### Rule: INV-SPECFMT-04 A fold never leaves out content without refusing or naming it in a note
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: BET-102
This covers the delta and current truth. Requirement and invariant blocks are never left out with only a note: if one can't be placed, the fold refuses. The bodies of blocks a delta REMOVEs or replaces, and a legacy `## REMOVED Requirements` section, are not left-out content.

### Rule: INV-SPECFMT-05 A fold never writes two requirements, or two invariants, with the same identity
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: BET-102

## Requirements

### Requirement: Current-truth specs SHALL use an optional preamble followed by a single flat Requirements section
A file at `oprim/specs/<capability>/spec.md` SHALL consist of optional preamble lines (e.g. `# <capability> Specification`, `## Purpose`), then an `## Invariants` section holding every `### Rule:` block (present only when the capability has at least one invariant), then exactly one `## Requirements` section holding every `### Requirement:` block. Delta headings (`## ADDED Requirements`, `## MODIFIED Requirements`, `## REMOVED Requirements`) are the *legacy* format when they appear in a current-truth file.

#### Scenario: Canonical file
- **GIVEN** `oprim/specs/note-authoring/spec.md` with a title, a `## Purpose` section and a `## Requirements` section
- **WHEN** `oprim validate` runs
- **THEN** no spec-format warning is shown for `note-authoring`

#### Scenario: Canonical file with invariants
- **GIVEN** `oprim/specs/validate-command/spec.md` with a `## Invariants` section above `## Requirements`
- **WHEN** `oprim validate` runs
- **THEN** no spec-format warning is shown for `validate-command`

#### Scenario: Legacy file detected
- **GIVEN** `oprim/specs/bet-archiving/spec.md` whose requirements sit under `## ADDED Requirements`
- **WHEN** `oprim validate` runs
- **THEN** it shows a non-required warning `spec: bet-archiving uses legacy delta headings — run 'oprim init'`

### Requirement: Reading current truth SHALL find requirements in both canonical and legacy files
`parseCurrentTruthHeaders()` and the current-truth side of `foldDelta()` SHALL collect every `### Requirement:` block under `## Requirements`, and, for a legacy file, under `## ADDED Requirements` and `## MODIFIED Requirements`, in file order. Blocks under a legacy `## REMOVED Requirements` section SHALL NOT be treated as current requirements.

#### Scenario: MODIFIED delta against a legacy file
- **GIVEN** a legacy current-truth `doctor-sequence-integrity` with 3 requirements under `## ADDED Requirements`
- **AND** an active bet with a MODIFIED delta for `Validate warns on dangling blocked_by references`
- **WHEN** `oprim validate` runs
- **THEN** no `spec-delta: … no longer matches current truth` failure is reported

### Requirement: Folding a delta SHALL never drop existing requirements or preamble
`foldDelta()` SHALL return every current-truth requirement not explicitly MODIFIED or REMOVED by the delta, in its original order, followed by ADDED blocks. It SHALL keep every non-empty preamble above the requirements section byte-for-byte, SHALL keep text that sits between `## Requirements` or `## Invariants` and its first block, and SHALL always write the result in the canonical format.

#### Scenario: ADDED-only delta into a legacy file
- **GIVEN** legacy `workflow-schema-authoring` with 3 requirements
- **AND** BET-075's delta adding 2 requirements
- **WHEN** `oprim validate --diff BET-075` previews the fold
- **THEN** the preview for `workflow-schema-authoring` contains 5 requirements under one `## Requirements` header

#### Scenario: Preamble kept
- **GIVEN** `note-authoring` starting with `# note-authoring Specification` and a `## Purpose` section
- **WHEN** any delta is folded into it
- **THEN** the result starts with the same title and Purpose lines, followed by `## Requirements`

#### Scenario: Introduction under the Requirements heading kept
- **GIVEN** current truth with a paragraph between `## Requirements` and its first `### Requirement:`
- **WHEN** any delta is folded into it
- **THEN** the paragraph is still there, above the first requirement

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

### Requirement: A requirement whose header starts with an ID SHALL be identified by that ID
A requirement ID is the leading `<TAG>-<NN>` of a `### Requirement:` header, where TAG is uppercase letters, digits and hyphens starting with a letter, NN is two or more digits, and the ID is followed by whitespace, a colon or the end of the header. A requirement with an ID SHALL be identified by the ID alone. A requirement without one SHALL be identified by its header text, ignoring case and whitespace. Folding, drift, conflict and duplicate checks SHALL all use this one identity.

#### Scenario: Reworded requirement is modified, not duplicated
- **GIVEN** current truth with `### Requirement: SEA-01 Search SHALL ignore case`
- **AND** a delta with `## MODIFIED Requirements` holding `### Requirement: SEA-01 Search SHALL ignore case and accents`
- **WHEN** the delta is folded
- **THEN** the result holds exactly one `SEA-01` requirement, with the new header, in the old one's position

#### Scenario: Requirement removed by ID
- **GIVEN** current truth with `### Requirement: SEA-01 Search SHALL ignore case`
- **WHEN** a delta that REMOVEs `### Requirement: SEA-01 Case handling` is folded
- **THEN** the result holds no `SEA-01` requirement

#### Scenario: Single-digit token is not an ID
- **GIVEN** current truth with `### Requirement: UTF-8 SHALL be the default encoding`
- **WHEN** a delta adds `### Requirement: UTF-8 files SHALL open without a prompt`
- **THEN** both requirements are in the result

### Requirement: Folding SHALL refuse duplicate requirements and invariants
`foldDelta()` SHALL throw, naming the file and the ID or header, when a canonical current-truth file holds two blocks with the same identity, when a delta names the same identity twice, or when an ADDED block has the identity of a block still in current truth after the delta's REMOVED blocks are applied. A delta MAY name one identity once under REMOVED and once under ADDED. In a legacy file, a later block with the same header text SHALL still replace the earlier one.

#### Scenario: Current truth already holds a duplicate
- **GIVEN** current truth with two `SEA-01` requirements
- **WHEN** any delta is folded into it
- **THEN** the fold throws an error naming the file and `SEA-01`, and neither requirement is lost

#### Scenario: ADDED requirement already exists
- **GIVEN** current truth with `### Requirement: Export SHALL produce a CSV file`
- **WHEN** a delta that ADDs the same header is folded
- **THEN** the fold throws an error naming that header

#### Scenario: Remove and add the same ID
- **GIVEN** current truth with a `SEA-01` requirement
- **WHEN** a delta that REMOVEs `SEA-01` and ADDs a `SEA-01` with a new title is folded
- **THEN** the result holds only the new `SEA-01`

### Requirement: Folding into a new capability SHALL keep the delta's preamble and extra sections
When no current truth exists, `foldDelta()` SHALL write the lines above the delta's first requirements heading as the preamble, and every other `## ` section after the requirements, both verbatim.

#### Scenario: Title, Purpose and open questions kept
- **GIVEN** no `oprim/specs/export/spec.md`
- **AND** a delta with `# export Specification`, `## Purpose`, `## ADDED Requirements` and `## Open questions`
- **WHEN** the delta is folded
- **THEN** the result holds the title and Purpose, then `## Requirements`, then `## Open questions`

### Requirement: Folding into an existing capability SHALL take a missing preamble from the delta and name what it drops
When current truth has no non-blank preamble line, `foldDelta()` SHALL use the delta's preamble. Otherwise it SHALL keep current truth's preamble, and add one note for each title or `## ` section of the delta that it leaves out. A part identical to current truth's own SHALL NOT be noted.

#### Scenario: Capability without a Purpose gains one
- **GIVEN** current truth that starts at `## Requirements`
- **WHEN** a delta with `# search Specification` and a `## Purpose` section is folded
- **THEN** the result starts with that title and Purpose, and no note is added

#### Scenario: Existing Purpose kept
- **GIVEN** current truth with its own `## Purpose`
- **WHEN** a delta with a different `## Purpose` and an `## Open questions` section is folded
- **THEN** the result keeps current truth's Purpose
- **AND** one note names `Purpose` and another names `Open questions`

### Requirement: Folding SHALL read every part of a delta
`foldDelta()` SHALL merge repeated `## ADDED Requirements`, `## MODIFIED Requirements` or `## REMOVED Requirements` sections in file order. It SHALL throw when a `### Requirement:` or `### Rule:` line sits outside those sections. Text between such a heading and its first block SHALL be named in a note.

#### Scenario: Two ADDED sections
- **GIVEN** a delta with two `## ADDED Requirements` sections holding one requirement each
- **WHEN** the delta is folded
- **THEN** both requirements are in the result

#### Scenario: Requirement under an unknown heading
- **GIVEN** a delta with a `### Requirement:` under `## Added Requirements`
- **WHEN** the delta is folded
- **THEN** the fold throws an error naming the delta's unplaced header
