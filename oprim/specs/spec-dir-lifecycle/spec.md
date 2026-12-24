# spec-dir-lifecycle Specification

## Purpose
Where capability specs live, in current truth and in a bet's deltas, and which folders count as a capability or a module.

## Invariants

### Rule: INV-SPECDIR-01 No `spec.md` is ever ignored: it is read as a capability or reported as a required failure
- enforced-by: packages/cli/src/__tests__/spec-layout.test.ts
- source: BET-103
This covers every `spec.md` at any depth under `oprim/specs/` and under an open bet's `specs/`, in either layout.

### Rule: INV-SPECDIR-02 The modules layout is never turned on implicitly
- enforced-by: packages/cli/src/__tests__/spec-layout.test.ts
- source: BET-103
Only `--modules`, a yes in `oprim init --advanced`, or a hand edit of `oprim/config.yaml` turns it on. Finding nested folders does not.

## Requirements

### Requirement: An active bet's native spec changes SHALL be written as a delta under the bet's own directory
While a bet is open (not yet closed), the native spec-authoring skill SHALL write capability spec changes to `oprim/bets/BET-NNN-<slug>/specs/<capability>/spec.md`, using `## ADDED Requirements`, `## MODIFIED Requirements`, and `## REMOVED Requirements` headers, rather than writing directly to `oprim/specs/`.

#### Scenario: Native spec authoring writes a delta during an active bet
- **WHEN** a user invokes native spec authoring for a capability while `BET-NNN` is open (not closed)
- **THEN** the resulting delta is written to `oprim/bets/BET-NNN-<slug>/specs/<capability>/spec.md` and `oprim/specs/<capability>/spec.md` is left unchanged

#### Scenario: Delta uses OpenSpec-compatible headers
- **WHEN** a delta spec file is generated
- **THEN** it uses `## ADDED Requirements`, `## MODIFIED Requirements`, or `## REMOVED Requirements` section headers with `### Requirement:` and `#### Scenario:` entries beneath them

### Requirement: Multiple bets SHALL be able to carry delta specs against the same capability concurrently
The system SHALL NOT prevent two or more active bets from each holding a delta spec file for the same capability under their own bet directories.

#### Scenario: Two active bets target the same capability
- **WHEN** `BET-010` and `BET-011` are both active and both have written delta specs for the `foo` capability
- **THEN** both `oprim/bets/BET-010.../specs/foo/spec.md` and `oprim/bets/BET-011.../specs/foo/spec.md` exist simultaneously with no error

### Requirement: This lifecycle model SHALL apply only to the spec layer, not to PDRs
The change/current delta-merge model introduced by this bet SHALL NOT apply to `oprim/decisions/` (PDRs), which continue to evolve exclusively via supersession (`Status: ... | Superseded by PDR-YYY`).

#### Scenario: PDR evolution unaffected
- **WHEN** a PDR's decision changes
- **THEN** the change is recorded via supersession as before, and no delta-spec mechanism is invoked or expected for PDRs

### Requirement: oprim SHALL maintain current truth at oprim/specs/, flat by default
The system SHALL treat `oprim/specs/<capability>/spec.md` as the current-truth spec set, with no `current/` nesting. When `oprim/config.yaml` has `specs.layout: modules`, `oprim/specs/<module>/<capability>/spec.md` SHALL be current truth as well. A capability's name is its folder path below `specs/`, with `/` as the separator on every platform (`search/usage-tracking`).

#### Scenario: Current truth read directly
- **WHEN** any tooling or agent needs to know a capability's current requirements
- **THEN** it reads `oprim/specs/<capability>/spec.md` directly, with no intermediate "current" subdirectory

#### Scenario: Two modules with the same capability name
- **GIVEN** the modules layout, with `oprim/specs/search/usage-tracking/spec.md` and `oprim/specs/export/usage-tracking/spec.md`
- **WHEN** `oprim validate` runs
- **THEN** it reads two separate capabilities, `search/usage-tracking` and `export/usage-tracking`

### Requirement: Requirements naming a `<capability>` path SHALL cover a capability inside a module
In the modules layout, every requirement in this workspace that names `specs/<capability>/spec.md` SHALL be read as also covering `specs/<module>/<capability>/spec.md`, for current truth and for a bet's delta. Validation, `--diff`, conflict detection, closing a bet and spec migration SHALL all find capabilities through one shared listing.

#### Scenario: Close a bet with a module delta
- **GIVEN** the modules layout, and BET-010 with an all-ADDED delta at `specs/search/usage-tracking/spec.md`
- **WHEN** BET-010 is closed as done
- **THEN** the delta is folded into `oprim/specs/search/usage-tracking/spec.md`, and the folded list names `search/usage-tracking`

#### Scenario: Conflicts stay within one capability
- **GIVEN** the modules layout, and two open bets that both modify `USE-01`, one in `search/usage-tracking` and one in `export/usage-tracking`
- **WHEN** `oprim validate` runs
- **THEN** no cross-bet conflict is reported

### Requirement: A folder under specs/ SHALL be a capability or a module, never both
In the modules layout, a folder directly under `specs/` that holds `spec.md` is a capability, and one that only has `spec.md` files in its subfolders is a module. Flat capabilities SHALL stay valid beside modules. `oprim validate` SHALL report a required failing check, naming the path, for a folder that is both, for a `spec.md` more than two folders deep, for a `spec.md` directly in `specs/`, and for a module named `_system`.

#### Scenario: Shared capability beside a module
- **GIVEN** the modules layout, with `oprim/specs/auth/spec.md` and `oprim/specs/search/ranking/spec.md`
- **WHEN** `oprim validate` runs
- **THEN** both are read as capabilities, and no layout failure is reported

#### Scenario: Folder that is both
- **GIVEN** the modules layout, with `oprim/specs/search/spec.md` and `oprim/specs/search/ranking/spec.md`
- **WHEN** `oprim validate` runs
- **THEN** it reports a required failing check naming `search`

#### Scenario: Nested too deep
- **GIVEN** the modules layout, with `oprim/specs/search/ui/ranking/spec.md`
- **WHEN** `oprim validate` runs
- **THEN** it reports a required failing check naming that path

### Requirement: A nested spec SHALL be a failure in the flat layout
In the flat layout, a `spec.md` below `specs/<folder>/<subfolder>/`, in current truth or an open bet's delta, SHALL be a required failing `oprim validate` check whose note names `oprim update --modules`. A `spec.md` directly in `specs/` SHALL be a required failing check too.

#### Scenario: Nested delta without the option
- **GIVEN** no `specs.layout` key, and BET-010 with a delta at `specs/search/usage-tracking/spec.md`
- **WHEN** `oprim validate` runs
- **THEN** it reports a required failing check naming BET-010 and the path, and its note names `oprim update --modules`

#### Scenario: Flat workspace unchanged
- **GIVEN** a workspace with only `oprim/specs/<capability>/spec.md` files and no `specs.layout` key
- **WHEN** `oprim validate` runs
- **THEN** the checks are the same as before the modules layout existed

### Requirement: A misplaced delta SHALL block folding
`oprim validate` SHALL report a required failing check when a bet's delta path would make a folder both a capability and a module once folded. Closing the bet as done SHALL refuse and write nothing, and `--diff` SHALL print the reason and exit non-zero, for that case and for every layout failure in the bet's own `specs/`. Closing a bet as killed SHALL NOT be blocked by its layout.

#### Scenario: Delta names a module as a capability
- **GIVEN** the modules layout, with `oprim/specs/search/ranking/spec.md`, and BET-010 with a delta at `specs/search/spec.md`
- **WHEN** BET-010 is closed as done
- **THEN** the close is refused, naming `search`, and no file changes

#### Scenario: Nested delta in the flat layout
- **GIVEN** no `specs.layout` key, and BET-010 with a delta at `specs/search/usage-tracking/spec.md`
- **WHEN** BET-010 is closed as done
- **THEN** the close is refused, and no file changes

### Requirement: A module MAY have an overview and its own invariants
`oprim/specs/<module>/README.md` is the module's overview. The CLI SHALL NOT parse it or require it. `oprim/specs/<module>/_system/spec.md` SHALL be an ordinary capability that holds the invariants spanning the module, as `oprim/specs/_system/spec.md` does for the whole workspace.

#### Scenario: Module overview
- **GIVEN** the modules layout, with `oprim/specs/search/README.md` and `oprim/specs/search/ranking/spec.md`
- **WHEN** `oprim validate` runs
- **THEN** no check mentions the README
