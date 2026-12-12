---
status: decided
lane: later
rank: 40
blocked_by: [BET-085, BET-089]
---
# Decision: BET-091 Make init ask zero questions by default
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-04-01

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — friction at init is the first impression.
- **Usability risk**: Low — fewer decisions for a newcomer.
- **Feasibility risk**: Low — defaults already exist.
- **Business viability risk**: Low — no revenue impact.

## Why now
- 6 prompts ask about concepts a newcomer hasn't met yet.
- Scope: default `init` asks nothing: native specs, auto-detected agents, everything optional off. Prints one next step. Current prompts move behind `--advanced`. Portfolio mode stays a flag.

## Alternatives considered
- Shorten the prompts — rejected: still asks about unknown concepts.

## Expected outcomes
- Time from install to first bet file: unmeasured today → under 60 seconds.

## Kill criteria / rollback trigger
- Defaults lead to a wrong setup for most users (track via issues) → restore the key prompts.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>

## Notes
- Blocked by BET-085, BET-089.
