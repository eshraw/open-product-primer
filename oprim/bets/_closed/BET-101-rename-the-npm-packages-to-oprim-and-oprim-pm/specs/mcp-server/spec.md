## MODIFIED Requirements

### Requirement: oprim SHALL run an MCP server over stdio via `oprim mcp`
`npx -y oprim mcp` starts a local stdio MCP server rooted at the current working directory, with no global install and no network listener.

#### Scenario: Server starts and lists its tools
- **GIVEN** a project with an `oprim/` workspace
- **WHEN** an MCP client launches `npx -y oprim mcp` in the project root and requests the tool list
- **THEN** the server responds with `create_bet`, `update_bet`, `close_bet`, `status`, `validate` and `measure`
- **AND** it opens no network port

#### Scenario: No workspace
- **GIVEN** a directory with no `oprim/` workspace
- **WHEN** any tool is called
- **THEN** the tool returns an error naming `oprim init` and writes nothing

### Requirement: `oprim init` and `oprim update` SHALL write committed project-level MCP config for each detected agent unless `--no-mcp` is given
The config launches `npx -y oprim mcp`. Claude → `.mcp.json`; Cursor → `.cursor/mcp.json`; Gemini → `.gemini/settings.json`. Existing files are merged: only the `oprim` server entry is added or refreshed.

#### Scenario: Claude and Cursor detected
- **GIVEN** a project with `.claude/` and `.cursor/` and no MCP config files
- **WHEN** `oprim init` runs
- **THEN** `.mcp.json` and `.cursor/mcp.json` each contain an `oprim` server entry running `npx -y oprim mcp`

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
- **THEN** `.codex/config.toml` has an `[mcp_servers.oprim]` table with `command = "npx"` and `args = ["-y", "oprim", "mcp"]`
- **AND** any other table or key in `.codex/config.toml` is unchanged
