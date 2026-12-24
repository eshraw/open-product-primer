## ADDED Requirements

### Requirement: oprim/config.yaml SHALL support an optional specs.layout key
`specs.layout` SHALL accept `flat` or `modules`. An absent key SHALL mean `flat`, and no command SHALL add the key to say so. Any other value SHALL be read as `flat` and be a required failing `oprim validate` check. Setting the key SHALL leave every other line of the file unchanged.

#### Scenario: Plain update adds nothing
- **WHEN** a user runs `oprim update` without `--modules` on a config with no `specs:` key
- **THEN** the file still has no `specs:` key

#### Scenario: Unknown value
- **WHEN** `oprim validate` runs and `oprim/config.yaml` has `specs.layout: nested`
- **THEN** it reports a required failing check naming `nested`, `flat` and `modules`

#### Scenario: Comments and order kept
- **GIVEN** a config with comments and `specs.layout: flat`
- **WHEN** the user runs `oprim update --modules`
- **THEN** only the `layout:` line changes to `modules`
