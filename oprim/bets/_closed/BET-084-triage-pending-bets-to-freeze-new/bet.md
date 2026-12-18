---
status: done
blocked_by: []
---
# Decision: BET-084 Triage pending bets to freeze new surface area
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-01-15

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — it only changes what is on the board.
- **Usability risk**: Low — it's a review, with no new UI.
- **Feasibility risk**: Low — read and judge 14 bets.
- **Business viability risk**: Low — deferring keeps options open.

## Why now
- Each mod, graph or integration adds to doctor, install and docs; the core loop needs to shrink first.
- 9 of the 14 pending bets add mods, graphs or integrations.
- Scope: review every pending bet against the v4 model and propose keep, defer or kill. Defer the mod and graph bets (BET-055 → BET-073) unless they survive v4 unchanged. Re-check BET-019 (quick capture — the brief says it folds into Bet 4 / BET-088, but its goal maps to BET-086: `status: exploring` + `inbox.md`) and BET-082 (Databricks, folded into BET-093).

## Alternatives considered
- Keep building mods alongside v4 — rejected: every mod touches the install, doctor and docs code v4 is rewriting.

## Expected outcomes
- The pending list holds only v4 work or bets compatible with it: 9 of 14 incompatible today → 0 by the review date.

## Kill criteria / rollback trigger
- n/a — triage itself has no kill condition.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>

## Outcome (2026-12-12)
- Expected outcome met: the pending list holds only v4 work (BET-085 → BET-096) and 5 deferred bets (BET-057, 067, 069, 070, 073; review 2027-06-01).
- Killed and archived: BET-014 (→ BET-089), BET-019 (→ BET-086), BET-049, BET-055, BET-060, BET-064 (→ BET-090), BET-068, BET-082 (→ BET-093). Archived already-killed BET-005.
- Verdict: done.
