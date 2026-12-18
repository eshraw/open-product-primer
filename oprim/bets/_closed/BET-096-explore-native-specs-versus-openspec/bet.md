---
status: done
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
- Question: does native spec folding (`spec-delta.ts`) earn its maintenance cost, or should oprim delegate the how to OpenSpec only? Invariants (BET-087) are a point in favour of native.

## Alternatives considered
- Decide now without evidence — rejected: dropping native specs would be a 1-way door.

## Expected outcomes
- A decision (keep native / OpenSpec only) backed by usage evidence.

## Kill criteria / rollback trigger
- If keeping native specs means a framework-specific bug or migration costs more than a bet per quarter, reopen OpenSpec-only.

## Links
- PDRs: PDR-002, PDR-003, PDR-005
- OpenSpec change: <to be filled when promoted>

## Outcome
### 2026-12-13 Decision
- Keep native specs, and make them the default (PDR-005): one tool is easier to adopt than oprim + OpenSpec. OpenSpec stays supported when configured.
- Evidence: this repo runs on native specs only (no `openspec/`, 21 closed bets with a native `Spec (delta):`); invariants, conflict checks and `validate --diff` exist only natively.
- Shipped: `oprim update` now falls back to `native` (was `none`) when `spec_framework` is unset and OpenSpec isn't enabled, and no longer prompts for a framework.
