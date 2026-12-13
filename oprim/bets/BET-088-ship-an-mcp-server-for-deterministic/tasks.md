# Tasks: BET-088 Ship an MCP server for deterministic operations

## 0. Before writing code
- [ ] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).

## 1. Unknowns
- [ ] 1.1 Confirm whether Codex reads project-scoped MCP config (`.codex/config.toml`); if not, remove the Codex SHOULD requirement from `specs/mcp-server/spec.md`
- [ ] 1.2 Confirm the Gemini CLI project settings key for MCP servers (`.gemini/settings.json` → `mcpServers`)

## 2. Shared core
- [ ] 2.1 Extract `status`, `validate` and `measure` logic into data-returning library functions; CLI commands call them unchanged in output
- [ ] 2.2 Add `lib/bet-ops.ts` with `planCreateBet`, `planUpdateBet`, `planCloseBet` and `applyPlan()` (plan-verify-write)
- [ ] 2.3 `planCloseBet`: fold every capability delta via `foldDelta()`, set final status, drop lane/rank, move to `_closed/`, unchecked `tasks.md` items as warnings

## 3. MCP server
- [ ] 3.1 Add `@modelcontextprotocol/sdk` dependency, lazily imported
- [ ] 3.2 Add `commands/mcp.ts` (`oprim mcp`, stdio) and register it in `cli.ts`
- [ ] 3.3 Register `create_bet`, `update_bet`, `close_bet`, `status`, `validate`, `measure` with input schemas; no-workspace error naming `oprim init`

## 4. Agent config
- [ ] 4.1 Add `lib/mcp-config.ts`: merge-only `oprim` entry for `.mcp.json`, `.cursor/mcp.json`, `.gemini/settings.json` (and `.codex/config.toml` if 1.1 holds)
- [ ] 4.2 Wire into `init` and `update`; add `--no-mcp`
- [ ] 4.3 Add info-level `Check` support and a per-agent MCP status entry in `validate` that never affects the exit code, including `--strict`

## 5. Tests
- [ ] 5.1 `__tests__/mcp-server.test.ts`: each mutating tool followed by `validate` on the temp workspace (INV-MCP-01)
- [ ] 5.2 Failure paths (no kill criterion, cycle, unfoldable delta, close via update) leave the workspace byte-identical (INV-MCP-02)
- [ ] 5.3 Parity: `status`/`validate`/`measure` tool output equals CLI `--json` output on one fixture (INV-MCP-03)
- [ ] 5.4 `__tests__/mcp-config.test.ts`: other servers untouched, refresh is idempotent, `--no-mcp` writes nothing (INV-MCP-04)
- [ ] 5.5 Server lists exactly the six tools over stdio

## 6. Docs
- [ ] 6.1 Update CLAUDE.md (source layout, `oprim mcp`, `--no-mcp`) and the CLI README
