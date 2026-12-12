---
status: decided
lane: later
rank: 30
blocked_by: [BET-085]
---
# Decision: BET-090 Reduce the CLI to setup, status and CI
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-04-01

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — the CLI isn't the daily interface.
- **Usability risk**: Low — fewer, clearer commands.
- **Feasibility risk**: Low — merges existing code.
- **Business viability risk**: Low — no revenue impact.

## Why now
- The CLI isn't the daily interface. Overlapping commands add surface area.
- Scope: keep `init`, `status [ID]`, `validate [--ci]`, `update`. Merge doctor into validate. Merge ovw, list and show into status. Fold migrate into init. `status` shows the board, overdue review dates and open bets with no outcome.

## Alternatives considered
- Keep all commands as aliases — rejected: surface area stays in docs and tests.

## Expected outcomes
- CLI commands: ~12 → ≤ 4, sharing the core library with MCP.

## Kill criteria / rollback trigger
- n/a.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>

## Notes
- Blocked by BET-085.
