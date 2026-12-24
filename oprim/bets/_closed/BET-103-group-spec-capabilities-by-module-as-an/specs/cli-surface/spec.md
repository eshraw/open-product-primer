## ADDED Requirements

### Requirement: oprim init and oprim update SHALL accept --modules to turn on the modules layout
With `--modules`, `oprim init` and `oprim update` SHALL set `specs.layout: modules` in `oprim/config.yaml` without a prompt for it, say so in one line, and move no spec. `--modules` SHALL apply only to native specs in a product workspace. With `mode: portfolio`, another `spec_framework`, or (for `update`) no `oprim/config.yaml`, the command SHALL print the reason and exit non-zero before writing anything.

#### Scenario: New monorepo
- **GIVEN** a repository with no `oprim/`
- **WHEN** the user runs `oprim init --modules`
- **THEN** no prompt is shown, and `oprim/config.yaml` has `specs.layout: modules`

#### Scenario: Existing flat workspace
- **GIVEN** a flat workspace with 12 capabilities
- **WHEN** the user runs `oprim update --modules`
- **THEN** `specs.layout: modules` is added, and all 12 capabilities stay where they are and stay valid

#### Scenario: Portfolio workspace
- **WHEN** the user runs `oprim update --modules` in a workspace with `mode: portfolio`
- **THEN** the command says a portfolio holds no specs, exits non-zero, and changes no file

## MODIFIED Requirements

### Requirement: oprim init SHALL ask zero questions by default
`oprim init` without `--advanced` SHALL resolve every choice without a prompt: spec framework = the persisted value, else `native` (portfolio: `none`); spec layout = `--modules`, else the persisted value, else flat; agents = `--agent` flags, else the configured `agents:`, else the auto-detected agent environments; Claude mods = the configured `claude_mods:` (none on a first run), with no function-hooks question. It SHALL end with a single next-step line. `oprim init --advanced` SHALL keep the interactive framework, agent, mods and function-hooks prompts. It SHALL also ask whether the repository specs several modules, with no as the default, only when specs are native and neither the flag nor the config has set the layout.

#### Scenario: First run in a repo with .claude/
- **GIVEN** a repository with `.claude/` and no `oprim/`
- **WHEN** the user runs `oprim init`
- **THEN** no prompt is shown, `oprim/config.yaml` has `spec_framework: native` and `agents: [claude]`, no Claude mod is installed, and the last line names `oprim-why`

#### Scenario: No agent environment detected
- **GIVEN** a repository with no known agent environment
- **WHEN** the user runs `oprim init`
- **THEN** no prompt is shown, the workspace is scaffolded with no agents, and the output says to re-run with `--agent <name>`

#### Scenario: Advanced init keeps the prompts
- **WHEN** the user runs `oprim init --advanced`
- **THEN** the framework, agent and Claude-mods prompts are shown as before

#### Scenario: Advanced init asks about modules
- **GIVEN** a repository with no `oprim/`
- **WHEN** the user runs `oprim init --advanced`, picks native specs and says yes to several modules
- **THEN** `oprim/config.yaml` has `specs.layout: modules`
