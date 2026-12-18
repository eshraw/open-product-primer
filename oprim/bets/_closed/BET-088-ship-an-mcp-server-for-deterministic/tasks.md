# Tasks: BET-088 Ship an MCP server for deterministic operations

## 0. Before writing code
- [x] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).

## 1. Unknowns
- [x] 1.1 Confirm whether Codex reads project-scoped MCP config — yes, `.codex/config.toml` `[mcp_servers.<name>]`, trusted projects only; requirement raised to SHALL
- [x] 1.2 Confirm the Gemini CLI project settings key for MCP servers (`.gemini/settings.json` → `mcpServers`)

## 2. Shared core
- [x] 2.1 Extract `status`, `validate` and `measure` logic into data-returning library functions; CLI commands call them unchanged in output
- [x] 2.2 Add `lib/bet-ops.ts` with `planCreateBet`, `planUpdateBet`, `planCloseBet` and `applyPlan()` (plan-verify-write)
- [x] 2.3 `planCloseBet`: fold every capability delta via `foldDelta()`, set final status, drop lane/rank, move to `_closed/`, unchecked `tasks.md` items as warnings

## 3. MCP server
- [x] 3.1 Add `@modelcontextprotocol/sdk` dependency, lazily imported
- [x] 3.2 Add `commands/mcp.ts` (`oprim mcp`, stdio) and register it in `cli.ts`
- [x] 3.3 Register `create_bet`, `update_bet`, `close_bet`, `status`, `validate`, `measure` with input schemas; no-workspace error naming `oprim init`

## 4. Agent config
- [x] 4.1 Add `lib/mcp-config.ts`: merge-only `oprim` entry for `.mcp.json`, `.cursor/mcp.json`, `.gemini/settings.json` and `.codex/config.toml`
- [x] 4.2 Wire into `init` and `update`; add `--no-mcp`
- [x] 4.3 Add info-level `Check` support and a per-agent MCP status entry in `validate` that never affects the exit code, including `--strict`

## 5. Tests
- [x] 5.1 `__tests__/mcp-server.test.ts`: each mutating tool followed by `validate` on the temp workspace (INV-MCP-01)
- [x] 5.2 Failure paths (no kill criterion, cycle, unfoldable delta, close via update) leave the workspace byte-identical (INV-MCP-02)
- [x] 5.3 Parity: `status`/`validate`/`measure` tool output equals CLI `--json` output on one fixture (INV-MCP-03)
- [x] 5.4 `__tests__/mcp-config.test.ts`: other servers untouched, refresh is idempotent, `--no-mcp` writes nothing (INV-MCP-04)
- [x] 5.5 Server lists exactly the six tools (in-process via InMemoryTransport; stdio smoke-tested manually against dist/)

## 6. Docs
- [x] 6.1 Update CLAUDE.md (source layout, `oprim mcp`, `--no-mcp`) and the CLI README
