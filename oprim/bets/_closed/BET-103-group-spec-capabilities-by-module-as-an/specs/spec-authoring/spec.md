## ADDED Requirements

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
