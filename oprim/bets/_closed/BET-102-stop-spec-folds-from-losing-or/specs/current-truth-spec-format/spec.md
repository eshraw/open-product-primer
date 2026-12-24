## ADDED Requirements

### Rule: INV-SPECFMT-04 A fold never leaves out content without refusing or naming it in a note
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: BET-102
This covers the delta and current truth. Requirement and invariant blocks are never left out with only a note: if one can't be placed, the fold refuses. The bodies of blocks a delta REMOVEs or replaces, and a legacy `## REMOVED Requirements` section, are not left-out content.

### Rule: INV-SPECFMT-05 A fold never writes two requirements, or two invariants, with the same identity
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: BET-102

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

## MODIFIED Requirements

### Rule: INV-SPECFMT-02 Folding never writes an `## Invariants` heading for a capability with no invariants
- enforced-by: packages/cli/src/__tests__/spec-delta.test.ts
- source: BET-087
A capability with no `### Rule:` blocks in its current truth or in the delta gets no trace of the invariant layer.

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
