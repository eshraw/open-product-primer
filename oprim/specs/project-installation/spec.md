## Requirements

### Requirement: Open Product Primer SHALL be installable as a global CLI package
The system SHALL provide a globally installable CLI (for example via npm package `@open-product-primer/cli`) that exposes at minimum `init`, `update`, and `validate` commands for project setup and maintenance.

#### Scenario: Install CLI on developer machine
- **WHEN** a user installs the Open Product Primer CLI globally
- **THEN** the `open-product-primer` command is available in the shell
- **AND** the `oprim` bin alias resolves to the same CLI entrypoint

### Requirement: Project initialization SHALL scaffold a complete oprim workspace
The system SHALL provide `oprim init` that creates a project-local workspace under `oprim/` with config, sequencing file, decision/bet/review directories, and starter templates.

#### Scenario: Initialize oprim in a new repository
- **WHEN** a user runs `oprim init` at the repository root
- **THEN** the command creates `oprim/config.yaml`, `oprim/decisions/`, `oprim/bets/` (with `oprim/bets/_closed/`), `oprim/reviews/`, and `oprim/templates/` with default starter files
- **AND** no `primer/` directory is created

#### Scenario: Re-run init on an existing oprim project
- **WHEN** a user runs `oprim init` in a repository that already contains `oprim/` artifacts
- **THEN** the command completes successfully and preserves existing user-authored content under `oprim/`

### Requirement: Initialization SHALL detect OpenSpec and Graphify integrations and write config to oprim/
The system SHALL detect optional OpenSpec and Graphify installations during init and SHALL write integration settings to `oprim/config.yaml`.

#### Scenario: Init in repository with OpenSpec present
- **WHEN** `openspec/` exists and the user runs `oprim init`
- **THEN** `oprim/config.yaml` enables OpenSpec integration with the detected changes directory

#### Scenario: Init in repository without Graphify output
- **WHEN** `graphify-out/` does not exist and the user runs `oprim init`
- **THEN** initialization succeeds with Graphify integration disabled in `oprim/config.yaml`

### Requirement: Update SHALL refresh agent command integrations
`oprim update` SHALL refresh the oprim skills for supported AI tools from the package. When `oprim/config.yaml` contains an `agents:` list, update SHALL install for the declared agents; otherwise it SHALL fall back to detecting `.claude/` and `.cursor/` by directory presence. It SHALL remove oprim commands and skills from earlier versions (see `agent-skills`).

#### Scenario: Refresh for config-declared agents
- **WHEN** a user runs `oprim update` in a project with `agents: [claude, cursor]` in config
- **THEN** the command refreshes the oprim skills in both `.claude/skills/` and `.cursor/skills/`, regardless of which directories existed before

#### Scenario: Refresh by legacy detection
- **WHEN** a user runs `oprim update` in an initialized project with no `agents:` in config
- **THEN** the command refreshes the oprim skills for the detected assistant environments

### Requirement: Validate SHALL validate oprim/ scaffold
The system SHALL provide `oprim validate` that reports scaffold validity, config schema compatibility, optional ecosystem integrations, and optional measurement credentials.

#### Scenario: Run health check after init
- **WHEN** a user runs `oprim validate` after initialization
- **THEN** the command reports pass/fail for the `oprim/` scaffold, config version, and detected integrations

#### Scenario: Validate detects legacy primer/ directory
- **WHEN** `primer/` exists in the project root but `oprim/` does not
- **THEN** `oprim validate` reports a failure: "primer/ detected — run `oprim init` to rename to oprim/"

### Requirement: Installation documentation SHALL define reproducible setup steps
The system SHALL document a minimal setup path that includes global install, per-project init, validate validation, and update refresh, comparable to OpenSpec and Graphify onboarding flows. Documentation SHALL use the brand name **Open Product Primer** and refer to the short form **`oprim`** for daily CLI and agent usage.

#### Scenario: Onboard a new project using documented steps
- **WHEN** a new team member follows the installation guide
- **THEN** they can bootstrap an initialized Open Product Primer workspace and verify readiness with `oprim validate` without manual template copying

### Requirement: oprim update SHALL read agents from primer/config.yaml when present
When `primer/config.yaml` contains a non-empty `agents:` list, `oprim update` SHALL install skills and commands for exactly those agents rather than detecting agent environments by directory presence.

#### Scenario: Update respects config-declared agents
- **WHEN** `primer/config.yaml` contains `agents: [claude]` and only `.cursor/` exists in the project root
- **THEN** `oprim update` installs Claude skills only, ignoring the `.cursor/` directory

#### Scenario: Update falls back to directory detection when agents field is absent
- **WHEN** `primer/config.yaml` exists but has no `agents:` field (legacy project)
- **THEN** `oprim update` detects `.claude/` and `.cursor/` by directory presence and installs for whichever are found

#### Scenario: Update with empty agents list
- **WHEN** `primer/config.yaml` contains `agents: []`
- **THEN** `oprim update` reports that no agents are configured and suggests running `oprim init` to select agents

### Requirement: oprim validate SHALL validate configured agent environments
When `primer/config.yaml` contains an `agents:` list, `oprim validate` SHALL check that each declared agent's config directory exists and report a failure for any that are missing.

#### Scenario: Validate reports missing directory for declared agent
- **WHEN** `primer/config.yaml` declares `agents: [claude]` but `.claude/` does not exist
- **THEN** `oprim validate` reports a failure: Claude Code environment declared in config but `.claude/` directory not found

#### Scenario: Validate passes when all declared agent directories exist
- **WHEN** all agents listed in `agents:` have their config directories present
- **THEN** `oprim validate` reports a pass for the agent environment check

#### Scenario: Validate skips agent directory check when agents field is absent
- **WHEN** `primer/config.yaml` has no `agents:` field
- **THEN** `oprim validate` does not report failures for missing agent directories (legacy detection-based behavior)

### Requirement: oprim CLI help output SHALL identify the program as `oprim`
The CLI program name shown in `--help` output SHALL be `oprim`. The description SHALL lead with `oprim`, not "Open Product Primer".

#### Scenario: User runs oprim --help
- **WHEN** a user runs `oprim --help`
- **THEN** the help output identifies the program as `oprim`
- **AND** the description reads `oprim — product decisions, sequencing, and KPI tracking`
- **AND** "Open Product Primer" does not appear in the output

### Requirement: oprim init SHALL display `oprim` in its banner and command description
The `oprim init` command description (shown in `--help`) and the console banner printed during initialization SHALL use `oprim`, not "Open Product Primer".

#### Scenario: User runs oprim init --help
- **WHEN** a user runs `oprim init --help`
- **THEN** the command description reads `Initialize oprim in the current repository`
- **AND** "Open Product Primer" does not appear

#### Scenario: User runs oprim init
- **WHEN** a user runs `oprim init`
- **THEN** the opening banner reads `oprim — initializing project workspace...`
- **AND** "Open Product Primer" does not appear in the banner

### Requirement: oprim validate SHALL display `oprim` in its banner and command description
The `oprim validate` command description and the console banner printed during health check SHALL use `oprim`, not "Open Product Primer".

#### Scenario: User runs oprim validate --help
- **WHEN** a user runs `oprim validate --help`
- **THEN** the command description reads `Check oprim install health and integration readiness`
- **AND** "Open Product Primer" does not appear

#### Scenario: User runs oprim validate
- **WHEN** a user runs `oprim validate`
- **THEN** the opening banner reads `oprim — health check`
- **AND** "Open Product Primer" does not appear in the banner

### Requirement: oprim init SHALL generate a README template that leads with `oprim`
The README template written by `oprim init` to the project SHALL use `oprim` as the heading and leading identifier, not "Open Product Primer".

#### Scenario: oprim init generates README template
- **WHEN** a user runs `oprim init` in a repository
- **THEN** the generated README begins with `# oprim` as the top-level heading
- **AND** the introductory sentence identifies the tool as `oprim`, not "Open Product Primer"
