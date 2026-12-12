---
status: decided
lane: later
rank: 80
blocked_by: [BET-085, BET-086, BET-087, BET-088, BET-089, BET-090, BET-091, BET-092, BET-093, BET-094]
---
# Decision: BET-095 Cut the README to a lean v4 introduction
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-04-01

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — the pitch is done by line 40 today.
- **Usability risk**: Low — less to read.
- **Feasibility risk**: Low — docs only.
- **Business viability risk**: Low — no revenue impact.

## Why now
- The pitch is done by line 40. The remaining 350 lines are reference material and portfolio.
- Scope: README ≈ 80 lines (pitch, install, first bet, the loop, three workflows). Move portfolio to `docs/portfolio.md`, CLI/MCP/config to `docs/reference.md`, and keep WORKFLOW.md aligned with the v4 lifecycle. Last: it describes the end state.

## Alternatives considered
- Rewrite now — rejected: it would describe a model that is still changing.

## Expected outcomes
- README: 393 lines → ≈ 80; someone new understands and runs a first bet from the README alone.

## Kill criteria / rollback trigger
- n/a.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>

## Notes
- Blocked by BET-084 → BET-094.
