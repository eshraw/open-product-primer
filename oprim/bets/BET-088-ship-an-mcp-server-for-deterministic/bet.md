---
status: decided
lane: later
rank: 10
blocked_by: [BET-085, BET-086]
---
# Decision: BET-088 Ship an MCP server for deterministic operations
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-04-01

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Medium — value depends on agents' MCP support and users connecting it.
- **Usability risk**: Medium — MCP setup differs per agent.
- **Feasibility risk**: Medium — Codex project-level MCP config support needs checking.
- **Business viability risk**: Low — local stdio only, no hosted server.

## Why now
- Skills currently ask agents to assign IDs, edit the board, move folders and fold deltas from prompt text. That's fragile, and it's duplicated per agent. MCP works in any agent UI, no shell needed.
- Scope: an `oprim` MCP server with `create_bet`, `update_bet`, `close_bet` (fold deltas, move to `_closed/`), `status`, `validate`, `measure`, on the same core library as the CLI. Runs over stdio: `npx -y @open-product-primer/cli mcp`, no global install. `init`/`update` write committed project-level MCP config per detected agent (`.mcp.json`, `.cursor/mcp.json`, `.gemini/settings.json`; check Codex). `--no-mcp` opts out. `validate` reports MCP status per agent as info only. No hosted or remote server.
- Constraint (PDR-002): MCP is an accelerator; the file format must still work without it.

## Alternatives considered
- Keep deterministic steps in skill prose — rejected: fragile and duplicated per agent.
- CLI-only helpers — rejected: not every agent UI has a shell.

## Expected outcomes
- With MCP connected, agents never hand-edit IDs or state. Without it, the file format still works.

## Kill criteria / rollback trigger
- Setting up MCP across the target agents costs users more than file-only mode saves → keep file-only, drop the server.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>

## Notes
- Blocked by BET-085, BET-086.
