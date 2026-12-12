---
status: decided
lane: backlog
rank: 20
blocked_by: []
---
# Decision: BET-096 Explore native specs versus OpenSpec only
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-04-01

## Door type
- [ ] 2-way door (reversible — safe to try, easy to undo)
- [x] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Unknown — usage of native spec folding is not measured yet.
- **Usability risk**: Unknown.
- **Feasibility risk**: Low — the question is maintenance cost, not buildability.
- **Business viability risk**: Low — no revenue impact.

## Why now
- Status: exploring, not decided.
- Question: does native spec folding (`spec-delta.ts`) earn its maintenance cost, or should oprim delegate the how to OpenSpec only? Invariants (BET-087) are a point in favour of native.
- Next step: discovery.md with evidence of usage.

## Alternatives considered
- Decide now without evidence — rejected: dropping native specs would be a 1-way door.

## Expected outcomes
- A decision (keep native / OpenSpec only) backed by usage evidence.

## Kill criteria / rollback trigger
- To be set when the exploration becomes a decision.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>

## Notes
- Exploring — Decision stays Defer until discovery is done. Dropping native specs would be a 1-way door.
