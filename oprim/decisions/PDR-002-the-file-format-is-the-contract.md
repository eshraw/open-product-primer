# PDR-002: The file format is the contract

## Status
Proposed

## Context
Users call oprim from their agent UI (Claude, Codex, Cursor, Gemini, …), not from the CLI, and not every agent UI has a shell. Today the loop depends on prose instructions per agent (9 agents rendered separately, `install-agent.ts` ≈ 1,000 lines), plus CLI commands and hooks. The v4 simplification needs a fixed point everything else can be measured against.

## Decision
The `oprim/` file format is the contract. An agent must be able to run the full loop (create, decide, build, close, review) with file reads and writes alone. MCP tools and the CLI are optional accelerators over the same format: they may make an operation deterministic, but they never hold state or behaviour that the files do not.

## Alternatives considered
- CLI as the contract — rejected: many agent UIs have no shell.
- MCP as the contract — rejected: setup costs vary per agent and file-only mode must keep working when MCP is absent.
- Per-agent rendering as the contract — rejected: that's the duplication v4 removes.

## Consequences
- Positive: any agent that can edit files can use oprim; MCP and CLI share one core library and can be added or dropped without changing the format.
- Trade-offs: the format must be simple enough for an agent to edit correctly without tools (e.g. ID assignment, board order); deterministic helpers become a convenience rather than a guarantee.
- Follow-ups: every v4 bet states how its change works with files alone; `validate` is the check that a hand-edited workspace is still valid.

## Evidence
oprim v4 simplification brief (2026-12-12).

## Related
- Bets: v4 simplification bets (BET-084 → BET-096)
- OpenSpec: None
- Supersedes: None
