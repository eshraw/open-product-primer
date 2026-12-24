## Invariants

### Rule: INV-SPECAUTH-01 The spec skill never removes or weakens an invariant without a recorded reason
- enforced-by: oprim validate (invariant removal check); manual review for MODIFIED weakening
- source: PDR-004

## Requirements

### Requirement: oprim SHALL provide a native spec-authoring skill producing RFC 2119 + Gherkin capability specs
The system SHALL provide a skill that generates a capability spec containing RFC 2119 (SHALL/SHOULD/MAY) requirements and Gherkin (`#### Scenario` GIVEN/WHEN/THEN) scenarios, and writes it to `oprim/specs/<capability>/spec.md`, without requiring OpenSpec to be installed.

#### Scenario: Generate a native capability spec
- **WHEN** a user invokes the native spec-authoring skill with a capability name and description
- **THEN** the skill writes `oprim/specs/<capability>/spec.md` containing at least one `### Requirement:` with a `SHALL`/`SHOULD`/`MAY` statement and at least one `#### Scenario:` with `WHEN`/`THEN` steps

#### Scenario: Native spec generation works with no OpenSpec installed
- **WHEN** a project has no `openspec/` directory and no OpenSpec CLI available
- **THEN** the native spec-authoring skill still completes successfully and produces a valid spec file

### Requirement: Speccing framework selection SHALL offer a native option alongside OpenSpec and none
`promptFrameworkSelection()` SHALL offer `openspec`, `native`, and `none` as mutually exclusive choices when prompted during `oprim init` or `oprim update`.

#### Scenario: User selects native framework at init
- **WHEN** a user runs `oprim init` and selects `native` at the framework-selection prompt
- **THEN** no OpenSpec scaffolding is installed and the project is configured to use native spec authoring

#### Scenario: User selects none
- **WHEN** a user selects `none` at the framework-selection prompt
- **THEN** neither OpenSpec scaffolding nor native spec-authoring skills are installed

### Requirement: The selected speccing framework SHALL be persisted in oprim/config.yaml
The system SHALL persist the selected framework as `integrations.spec_framework` (`openspec` | `native` | `none`) in `oprim/config.yaml`, readable by any agent and by `oprim validate`, in addition to any Claude-specific hooks configuration.

#### Scenario: Framework persisted after init
- **WHEN** `oprim init` completes with a framework selection
- **THEN** `oprim/config.yaml` contains `integrations.spec_framework` set to the selected value

#### Scenario: Framework persisted after update
- **WHEN** `oprim update` runs on a project with an existing `oprim/config.yaml` lacking `integrations.spec_framework`
- **THEN** the key is added with the currently-active framework value, and no other existing config values are changed

#### Scenario: Non-Claude agent reads the framework selection
- **WHEN** a non-Claude agent or `oprim validate` inspects `oprim/config.yaml`
- **THEN** the selected speccing framework is discoverable from `integrations.spec_framework` without reading any Claude-specific files

### Requirement: The spec skill SHALL load invariants before scenarios and capture invariants touched
`oprim-spec` SHALL read the `## Invariants` of the target capability (and `_system`) before drafting requirements, ask which invariants the bet adds, modifies or removes, write them as `### Rule:` blocks in the delta, and record an `Invariants touched:` line in the bet's `design.md`. It SHOULD keep a capability to 3–7 invariants and add them only when a bet touches the capability.

#### Scenario: Removing an invariant
- **GIVEN** the user wants to remove `INV-FOO-01`
- **WHEN** `oprim-spec` writes the delta
- **THEN** it asks for the reason, records it in `bet.md` with the ID, and marks the bet a 1-way door

### Requirement: Generated tasks SHALL tell the implementing agent never to violate an invariant
The `tasks.md` that `oprim-spec` drafts SHALL start with a task to read the invariants of every touched capability, never write code that violates one, and propose a spec delta instead.

#### Scenario: First spec pass for a bet
- **WHEN** `oprim-spec` drafts `tasks.md`
- **THEN** its first section is `## 0. Before writing code`, holding the invariant task

### Requirement: The skills SHALL describe requirement IDs and delta preambles the way the fold treats them
`oprim-how` SHALL tell the agent that a requirement ID is optional, that a requirement with one is matched by it, and that a delta may start with a title and `## Purpose` when the capability has none. The by-hand close steps in `oprim-why` SHALL give the same result as `foldDelta()`: the same matching, the same refusals, and the same dropped sections reported.

#### Scenario: Agent rewords a requirement with an ID
- **WHEN** the user asks to reword `SEA-01` through `oprim-how`
- **THEN** the agent writes one MODIFIED entry that keeps `SEA-01` and changes the rest of the header

#### Scenario: New capability
- **WHEN** `oprim-how` writes the first delta for a capability
- **THEN** the delta starts with `# <capability> Specification` and a `## Purpose` section

### Requirement: The skills SHALL follow the configured spec layout
`oprim-how` SHALL read `specs.layout` from `oprim/config.yaml`. In the modules layout it SHALL ask which module a new capability belongs to, offering the existing modules and "none (shared)", and SHALL load the invariants of `oprim/specs/_system/`, of the module's `_system/` and of the capability. In the flat layout it SHALL never write a nested path. The by-hand close steps in `oprim-why` SHALL use the same paths and refusals as the CLI.

#### Scenario: New capability in a module
- **GIVEN** the modules layout with a `search` module
- **WHEN** the user specs a new `ranking` capability and picks `search`
- **THEN** the delta is written to the bet's `specs/search/ranking/spec.md`

#### Scenario: First capability of a module
- **GIVEN** the modules layout
- **WHEN** the user names a module that has no `README.md`
- **THEN** the agent offers to write `oprim/specs/<module>/README.md`, and continues without it if the user declines

#### Scenario: Flat workspace
- **GIVEN** no `specs.layout` key
- **WHEN** the user specs a new capability
- **THEN** no question about modules is asked
