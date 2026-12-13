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
