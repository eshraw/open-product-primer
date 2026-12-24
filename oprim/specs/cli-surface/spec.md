## Invariants

### Rule: INV-CLI-01 `oprim --help` lists exactly init, update, status, validate, measure and context; `mcp` stays callable but hidden
- enforced-by: packages/cli/src/__tests__/cli-surface.test.ts
- source: BET-090
A new public command needs a bet that changes this invariant. Agents start `oprim mcp` themselves, so people never need to see it.

### Rule: INV-CLI-02 `oprim status` never writes to the workspace, except `status --portfolio --write`, which writes only `oprim/portfolio-view.md`
- enforced-by: packages/cli/src/__tests__/status-command.test.ts
- source: PDR-002

### Rule: INV-CLI-03 `oprim init` on an existing workspace upgrades it only through a verified plan, and a plan with a problem writes nothing
- enforced-by: packages/cli/src/__tests__/init-upgrade.test.ts
- source: PDR-003
The plan-verify-write rule of `migrate-v4.ts` and `migrate-fold.ts` still applies when `init` runs them.

### Rule: INV-CLI-04 `oprim init` without `--advanced` never prompts; every choice comes from flags, the existing config, detection or a default
- enforced-by: packages/cli/src/__tests__/init-defaults.test.ts
- source: BET-091
A prompt asks a newcomer about concepts they have not met yet. The interactive choices live behind `--advanced`.

## Requirements

### Requirement: The oprim CLI SHALL expose four core commands plus measure and context
The public commands SHALL be `init` (setup and upgrade), `update` (refresh skills, hooks, mods and MCP config), `status [ID]` (read the board or one artifact) and `validate` (health and CI gate). `measure` and `context` SHALL stay until their own bets move them. `mcp` SHALL be registered as a hidden command. `doctor`, `ovw`, `list`, `show`, `migrate` and `claude-mods` SHALL NOT be registered.

#### Scenario: Help output
- **WHEN** a user runs `oprim --help`
- **THEN** the command list shows `init`, `update`, `status`, `validate`, `measure` and `context`, and nothing else

#### Scenario: MCP server still starts
- **WHEN** an agent runs `oprim mcp`
- **THEN** the stdio MCP server starts as before

### Requirement: A retired command SHOULD exit non-zero with a one-line pointer to its replacement
Running `oprim doctor`, `ovw`, `list`, `show`, `migrate` or `claude-mods` SHALL NOT perform the old behaviour. It SHOULD print one line naming the replacement (`validate`, `status`, `status`, `status <ID>`, `init`, `update` with `claude_mods:` in `oprim/config.yaml`) and exit with code 1. The pointer is not an alias, and no retired command or flag appears in `--help`.

#### Scenario: Old doctor habit
- **WHEN** a user runs `oprim doctor`
- **THEN** oprim prints `oprim doctor was merged into oprim validate` and exits with code 1

### Requirement: Current-truth requirements naming a retired command SHALL be read as naming its replacement
Wherever a current-truth requirement says `oprim doctor` or `Doctor`, `oprim ovw`, `oprim list`, `oprim show`, `oprim migrate` or `oprim claude-mods`, the behaviour belongs to `oprim validate`, `oprim status`, `oprim status`, `oprim status <ID>`, `oprim init` and `oprim update` with `claude_mods:` respectively. Closing this bet rewrites that wording in current truth. No other meaning of those requirements changes.

#### Scenario: Remote-context reachability
- **GIVEN** `remote-context-doctor-validation` requires `oprim doctor` to check each git source
- **WHEN** `oprim validate` runs in a workspace with a git source
- **THEN** validate reports that source's reachability check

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
