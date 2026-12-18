## MODIFIED Requirements

### Requirement: Project initialization SHALL scaffold a complete oprim workspace
The system SHALL provide `oprim init` that creates a project-local workspace under `oprim/` with config, sequencing file, decision/bet/review directories, and starter templates.

#### Scenario: Initialize oprim in a new repository
- **WHEN** a user runs `oprim init` at the repository root
- **THEN** the command creates `oprim/config.yaml`, `oprim/decisions/`, `oprim/bets/` (with `oprim/bets/_closed/`), `oprim/reviews/`, and `oprim/templates/` with default starter files
- **AND** no `primer/` directory is created

#### Scenario: Re-run init on an existing oprim project
- **WHEN** a user runs `oprim init` in a repository that already contains `oprim/` artifacts
- **THEN** the command completes successfully and preserves existing user-authored content under `oprim/`
