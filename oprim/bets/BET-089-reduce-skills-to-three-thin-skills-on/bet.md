---
status: decided
lane: later
rank: 20
blocked_by: [BET-085, BET-086]
---
# Decision: BET-089 Reduce skills to three thin skills on one format
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-04-01

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — 27 workflows competing for routing is a known problem.
- **Usability risk**: Medium — current users relearn three entry points.
- **Feasibility risk**: Medium — every target agent must accept the shared AGENTS.md + SKILL.md format.
- **Business viability risk**: Low — no revenue impact.

## Why now
- 27 workflows compete for routing in agent UIs. Per-agent rendering of 9 agents × up to 4 files is the bulk of install code. There are two naming styles (`oprim-bet` vs `/oprim:promote`).
- Scope: 3 skills (`oprim-portfolio`, `oprim-why`, `oprim-how`), each pointing to one short reference file (format and rules). Each skill uses MCP tools if available and writes files directly otherwise. One output format (AGENTS.md + SKILL.md). Drop per-agent command variants. One naming scheme. Simplify `install-agent.ts` to match.
- Core-value guard: the why skill must still require why, expected outcome and kill criterion before a bet is `decided`; thinning the prose must not drop those prompts.

## Alternatives considered
- Keep 27 workflows, improve descriptions — rejected: routing is still crowded and install code stays large.
- Keep per-agent rendering for richer agents — rejected: that's the duplication being removed.

## Expected outcomes
- Skills a new user sees: 27 → 3.
- `install-agent.ts`: ≈1,000 lines → most of it removed.

## Kill criteria / rollback trigger
- A target agent can't consume the shared format → keep a per-agent variant only for that agent.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>

## Notes
- Blocked by BET-085, BET-086. Soft dependency on BET-088 (MCP).
