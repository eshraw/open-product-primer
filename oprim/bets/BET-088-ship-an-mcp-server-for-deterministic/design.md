# Design: mcp-server (BET-088)
Invariants touched: INV-MCP-01, INV-MCP-02, INV-MCP-03, INV-MCP-04 (all added)

## Approach
- **Transport and entrypoint.** Add an `oprim mcp` subcommand (`src/commands/mcp.ts`) that starts a stdio server built with `@modelcontextprotocol/sdk`. The project root is the server's working directory. There is no network listener and no hosted mode.
- **One core, two front-ends.** The tools are thin adapters over `lib/`. Where today's logic sits in a command file (`status`, `validate`, `measure`), move it into a pure function that returns data, and have both the CLI command and the MCP tool call it. This gives INV-MCP-03 by construction, so the tests check parity rather than reimplementation.
- **Mutations use plan-verify-write.** Add a new `lib/bet-ops.ts` with `planCreateBet`, `planUpdateBet` and `planCloseBet`. Each returns `{ writes, moves, problems, warnings }` and does no I/O beyond reading. A shared `applyPlan()` runs only when `problems` is empty (INV-MCP-02), the same pattern as `migrate-v4.ts`/`migrate-fold.ts`. After an apply, the tests run `validate` on the workspace (INV-MCP-01).
  - `planCreateBet`: `nextBetId()`, a slug from the title (the same rule the `oprim-bet` skill uses), and the rank = backlog max + 10. Frontmatter comes from `renderFrontmatter()`; the body comes from the bet template plus the given sections. A decided bet must pass `hasKillCriterion()`.
  - `planUpdateBet`: rewrite only the frontmatter block, then re-run the `loadBets()` validation and `findBlockedByCycles()` on the in-memory result.
  - `planCloseBet`: run `foldDelta()` for each capability delta. Any throw becomes a problem. Set the final status, drop lane/rank, move the folder to `_closed/`, and read unchecked items from `tasks.md` as warnings. This is the deterministic version of `workflows/archive.template.md`, so the skill prose can later call the tool (BET-089).
- **Agent config.** Add a new `lib/mcp-config.ts`. JSON targets (`.mcp.json`, `.cursor/mcp.json`, `.gemini/settings.json`) are parsed, then only `mcpServers.oprim` is set, then written back with 2-space indent. Codex `.codex/config.toml` gets a text-level edit of the `[mcp_servers.oprim]` table only, in the spirit of `config-merge.ts`, so no TOML dependency and no reformatting. `init`/`update` call it per detected agent unless `--no-mcp` is given (INV-MCP-04).
- **validate.** Add a per-agent MCP status entry. `Check` needs an info level that never counts as a failure, even under `--strict`. Today non-required failures fail `--strict`, so add `info: true` (or a severity field) rather than reusing `required: false`.

## Alternatives considered
- **Shell out from the tools to the CLI.** Rejected: it's slower, it parses text, and it breaks parity when output formats change.
- **A tool per frontmatter field** (`set_lane`, `set_rank`, …). Rejected: one `update_bet` keeps the tool list small, and one call is one file edit (PDR-003).
- **Write a global MCP config** (`~/.claude.json` etc.). Rejected: it isn't committed, so teammates don't get it, and it reaches outside the project.

## Risks
- **Codex project config support is unconfirmed.** The requirement is a SHOULD. Confirm it first (task 1.1). If it's unsupported, remove the requirement from the delta before closing.
- **Bundle size and startup.** The MCP SDK adds a dependency to a package run via `npx`. Keep the import lazy, inside `commands/mcp.ts`, so the other CLI commands don't load it.
- **Skill drift.** Until BET-089 lands, skills still do these operations in prose, so there are two paths to the same result. The parity tests cover the tool side only.
