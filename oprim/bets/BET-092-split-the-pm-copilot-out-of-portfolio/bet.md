---
status: decided
lane: now
rank: 10
blocked_by: [BET-086]
---
# Decision: BET-092 Split the PM copilot out of portfolio mode
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-04-01

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Medium — some portfolio users may use the daily loop and the decision model together.
- **Usability risk**: Medium — a second package to install for copilot users.
- **Feasibility risk**: Low — the workflows are already separate files.
- **Business viability risk**: Low — no revenue impact.

## Why now
- The daily loop (capture, triage, ingest, start-day, plan-week), comms (stakeholder-update, roadmap-comms, publish), personas and Claude mods aren't the decision model. They're a PM copilot built on top of it.
- Scope: portfolio keeps objectives, prioritize, delegate and the cross-product view. Everything else moves to a separate package or plugin with its own `pm/` folder.

## Alternatives considered
- Keep everything in core behind portfolio mode — rejected: core install and docs stay heavy.

## Expected outcomes
- The core package installs only why, how and portfolio.

## Kill criteria / rollback trigger
- Existing portfolio users depend on the coupling → keep the copilot in core behind a flag.

## Links
- PDRs: PDR-001, PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>
- Spec (delta): oprim/bets/BET-092-split-the-pm-copilot-out-of-portfolio/specs/pm-copilot/spec.md
- Spec (delta): oprim/bets/BET-092-split-the-pm-copilot-out-of-portfolio/specs/portfolio-workspace-mode/spec.md
- Spec (delta): oprim/bets/BET-092-split-the-pm-copilot-out-of-portfolio/specs/workflow-schema-authoring/spec.md
- Spec (delta): oprim/bets/BET-092-split-the-pm-copilot-out-of-portfolio/specs/reviewer-personas/spec.md

## Notes
- Blocked by BET-086 (per the brief's sequencing note: runs in parallel with BET-093 once BET-086 is in).
- 2026-12-13: scope narrowed — Claude mods stay in core (they are spec checks, not PM workflows); upgrades leave existing copilot files in place. See design.md.
