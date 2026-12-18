## MODIFIED Requirements

### Requirement: oprim init SHALL scaffold a portfolio workspace when run with --mode portfolio
`oprim init --mode portfolio` SHALL create everything product-mode init creates, plus `oprim/handbook/{overview,principles,glossary}.md`, `oprim/objectives/` and `outputs/handoffs/` (where `oprim-portfolio` writes delegation handoffs), and SHALL write `mode: portfolio` to `oprim/config.yaml`. It SHALL NOT create `STATE.md`, `inbox.md`, `wiki/` or `pm/`; those belong to the PM copilot (`pm-copilot`). Init SHALL NOT overwrite any of these files when they already exist.

#### Scenario: Fresh portfolio init
- **GIVEN** an empty directory
- **WHEN** the user runs `oprim init --mode portfolio`
- **THEN** all product-mode scaffold files exist
- **AND** `oprim/handbook/overview.md`, `oprim/handbook/principles.md`, `oprim/handbook/glossary.md` and the `oprim/objectives/`, `outputs/handoffs/` directories exist
- **AND** no `STATE.md`, `inbox.md`, `wiki/` or `pm/` exists
- **AND** `oprim/config.yaml` contains `mode: portfolio`

#### Scenario: Re-running portfolio init preserves human-written files
- **GIVEN** a portfolio workspace where `oprim/handbook/overview.md` has been edited
- **WHEN** the user runs `oprim init --mode portfolio` again
- **THEN** `oprim/handbook/overview.md` is unchanged

#### Scenario: Product init is unchanged
- **WHEN** the user runs `oprim init` without `--mode` (or with `--mode product`)
- **THEN** the created files and their contents are byte-identical to the output before this change

### Requirement: Portfolio personal files SHALL live outside oprim/ and never be parsed by the CLI
Personal files (`outputs/` at the root, and the copilot's `pm/`) SHALL live outside `oprim/`, so remote-context resolution (which exports only `oprim/`) never shares them with products. The core CLI SHALL NOT parse their content and SHALL NOT require them to exist.

#### Scenario: Remote context export excludes personal files
- **GIVEN** a portfolio workspace with content in `pm/inbox.md` and `outputs/handoffs/`
- **WHEN** a product resolves that workspace with `oprim context --source <portfolio>`
- **THEN** the printed content includes files under `oprim/` only

#### Scenario: No personal files
- **GIVEN** a portfolio workspace with no `STATE.md`, `inbox.md`, `wiki/` or `pm/`
- **WHEN** `oprim validate --ci` runs
- **THEN** no check about personal files is reported
