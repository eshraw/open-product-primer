## MODIFIED Requirements

### Requirement: Open Product Primer SHALL be installable as a global CLI package
The system SHALL provide a globally installable CLI (npm package `oprim`) that exposes at minimum `init`, `update`, and `validate` commands for project setup and maintenance.

#### Scenario: Install CLI on developer machine
- **WHEN** a user installs the Open Product Primer CLI globally
- **THEN** the `oprim` command is available in the shell
