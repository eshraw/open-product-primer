## Invariants

### Rule: INV-MCP-01 Every MCP tool reads and writes only `oprim/` workspace files, and a workspace written by a tool passes `oprim validate` exactly as a hand-edited one does
- enforced-by: packages/cli/src/__tests__/mcp-server.test.ts (every mutating tool is followed by a `validate` run on the temp workspace)
- source: PDR-002
The server holds no state between calls: no cache, database or registry that the files do not already hold. Removing the server never loses information.

### Rule: INV-MCP-02 A tool call that fails, or finds a problem, writes nothing
- enforced-by: packages/cli/src/__tests__/mcp-server.test.ts (failure-path cases assert the workspace is byte-identical before and after)
- source: PDR-003
Mutating tools plan the whole change in memory, verify it, and only then write — the same plan-verify-write pattern as `migrate-v4.ts` and `migrate-fold.ts`.

### Rule: INV-MCP-03 `status`, `validate` and `measure` return the same result as the CLI command of the same name, from the same core library function
- enforced-by: packages/cli/src/__tests__/mcp-server.test.ts (parity cases compare tool output to the CLI's `--json` output on one fixture)
- source: PDR-002

### Rule: INV-MCP-04 `oprim init`/`update` only add or refresh the `oprim` entry in an agent's MCP config, never change any other server entry or key, and write no MCP config with `--no-mcp`
- enforced-by: packages/cli/src/__tests__/mcp-config.test.ts
- source: BET-088

## Requirements

### Requirement: oprim SHALL run an MCP server over stdio via `oprim mcp`
`npx -y @open-product-primer/cli mcp` starts a local stdio MCP server rooted at the current working directory, with no global install and no network listener.

#### Scenario: Server starts and lists its tools
- **GIVEN** a project with an `oprim/` workspace
- **WHEN** an MCP client launches `npx -y @open-product-primer/cli mcp` in the project root and requests the tool list
- **THEN** the server responds with `create_bet`, `update_bet`, `close_bet`, `status`, `validate` and `measure`
- **AND** it opens no network port

#### Scenario: No workspace
- **GIVEN** a directory with no `oprim/` workspace
- **WHEN** any tool is called
- **THEN** the tool returns an error naming `oprim init` and writes nothing

### Requirement: The `create_bet` tool SHALL create a bet with the next free ID and valid frontmatter
It takes a title, `status` (`decided` or `exploring`) and the bet's body sections. It assigns the ID with `nextBetId()`, derives the slug from the title, and writes `oprim/bets/BET-NNN-<slug>/bet.md`. A `decided` bet goes to the end of the `backlog` lane; an `exploring` bet gets no lane or rank.

#### Scenario: Decided bet goes to the end of backlog
- **GIVEN** the highest bet ID in the workspace (open or closed) is BET-100 and the backlog's highest rank is 60
- **WHEN** `create_bet` is called with title "Add export" and `status: decided` and a kill criterion
- **THEN** `oprim/bets/BET-101-add-export/bet.md` is written with `status: decided`, `lane: backlog`, `rank: 70`
- **AND** the tool returns the new ID and path

#### Scenario: Decided bet without a kill criterion is refused
- **WHEN** `create_bet` is called with `status: decided` and an empty or placeholder kill criterion
- **THEN** the tool returns an error naming the `## Kill criteria / rollback trigger` section and writes nothing

#### Scenario: Exploring bet stays off the board
- **WHEN** `create_bet` is called with `status: exploring`
- **THEN** the bet is written with no `lane` or `rank` and does not appear on the board

### Requirement: The `update_bet` tool SHALL change an open bet's state by editing only its `bet.md` frontmatter
It accepts `status` (`exploring` ↔ `decided`), `lane`, `rank` and `blocked_by`, validates the result with the same rules as `loadBets()`, and leaves the bet body byte-identical.

#### Scenario: Move a bet to Now
- **GIVEN** BET-088 is `decided` in `later`
- **WHEN** `update_bet` is called with `id: BET-088, lane: now`
- **THEN** only the `lane:` line of BET-088's frontmatter changes
- **AND** the tool returns any Now-lane WIP advisory as a warning, not an error

#### Scenario: Invalid change is refused
- **WHEN** `update_bet` would give a `decided` bet a `blocked_by` cycle, an unknown lane, or a non-integer rank
- **THEN** the tool returns the problem and writes nothing

#### Scenario: Closing is not an update
- **WHEN** `update_bet` is called with `status: done` or `status: killed`
- **THEN** the tool returns an error pointing to `close_bet` and writes nothing

### Requirement: The `close_bet` tool SHALL close a bet by folding its spec deltas, setting its final status, and moving it to `_closed/`
It takes `id` and `status` (`done` or `killed`). It folds every `specs/<capability>/spec.md` delta into `oprim/specs/<capability>/spec.md` with `foldDelta()`, sets the status, drops `lane`/`rank`, and moves the bet folder to `oprim/bets/_closed/`. Every note of a fold is returned as a warning.

#### Scenario: Close a done bet with a delta
- **GIVEN** BET-088 has a delta at `specs/mcp-server/spec.md`
- **WHEN** `close_bet` is called with `id: BET-088, status: done`
- **THEN** the delta is folded into `oprim/specs/mcp-server/spec.md` in the canonical format
- **AND** BET-088's frontmatter has `status: done` and no `lane` or `rank`
- **AND** the folder is at `oprim/bets/_closed/BET-088-ship-an-mcp-server-for-deterministic/`

#### Scenario: Unchecked tasks warn but do not block
- **GIVEN** the bet's `tasks.md` has unchecked items
- **WHEN** `close_bet` is called
- **THEN** the bet is closed and the tool returns the unchecked tasks as a warning

#### Scenario: A delta that cannot fold blocks the close
- **GIVEN** a MODIFIED or REMOVED block in the delta has no match in current truth, whether or not the capability already has a spec
- **WHEN** `close_bet` is called
- **THEN** the tool returns the unmatched headers and writes nothing — no spec, frontmatter or folder change

#### Scenario: Dropped delta section is a warning
- **GIVEN** the delta for an existing capability has an `## Open questions` section
- **WHEN** `close_bet` is called with `status: done`
- **THEN** the bet is closed and a warning names the capability and `Open questions`

### Requirement: The `status`, `validate` and `measure` tools SHALL expose the CLI commands of the same name as structured results
`status` returns the computed board (lanes with ranked bets and blockers, WIP limits, exploring bets); `validate` returns the `{ checks }` result of `oprim validate --json`; `measure` takes a bet ID and returns the bet's metric results from its `outcomes:` block.

#### Scenario: Validate returns checks
- **WHEN** the `validate` tool is called
- **THEN** it returns the same checks as `oprim validate --json` and never fails the call because a check failed

#### Scenario: Measure on a bet with no outcomes
- **WHEN** `measure` is called for a bet with no `outcomes:` block
- **THEN** the tool returns an error naming the missing block, like the CLI does

### Requirement: `oprim init` and `oprim update` SHALL write committed project-level MCP config for each detected agent unless `--no-mcp` is given
The config launches `npx -y @open-product-primer/cli mcp`. Claude → `.mcp.json`; Cursor → `.cursor/mcp.json`; Gemini → `.gemini/settings.json`. Existing files are merged: only the `oprim` server entry is added or refreshed.

#### Scenario: Claude and Cursor detected
- **GIVEN** a project with `.claude/` and `.cursor/` and no MCP config files
- **WHEN** `oprim init` runs
- **THEN** `.mcp.json` and `.cursor/mcp.json` each contain an `oprim` server entry running `npx -y @open-product-primer/cli mcp`

#### Scenario: Existing servers are kept
- **GIVEN** `.mcp.json` already lists another server
- **WHEN** `oprim update` runs
- **THEN** the other server's entry is unchanged and the `oprim` entry is added or refreshed

#### Scenario: Opt out
- **WHEN** `oprim init --no-mcp` runs
- **THEN** no MCP config file is created or changed

### Requirement: `oprim init` and `oprim update` SHALL write Codex project-level MCP config when Codex is detected
The `oprim` server is added to `.codex/config.toml` as an `[mcp_servers.oprim]` table under the same merge rule. Codex loads project `.codex/` config only in trusted projects, so `init` says so in its next-step output.

#### Scenario: Codex detected
- **GIVEN** a project with `AGENTS.md` (Codex detected)
- **WHEN** `oprim init` runs
- **THEN** `.codex/config.toml` has an `[mcp_servers.oprim]` table with `command = "npx"` and `args = ["-y", "@open-product-primer/cli", "mcp"]`
- **AND** any other table or key in `.codex/config.toml` is unchanged

### Requirement: `oprim validate` SHALL report MCP config status per agent as information only
For each configured agent it reports whether the `oprim` MCP entry is present. A missing entry never fails `validate`, even with `--strict`, because the file format works without MCP (PDR-002).

#### Scenario: Missing MCP entry
- **GIVEN** Claude is configured but `.mcp.json` has no `oprim` entry
- **WHEN** `oprim validate --strict` runs
- **THEN** the report notes the missing entry and the exit code is unaffected by it
