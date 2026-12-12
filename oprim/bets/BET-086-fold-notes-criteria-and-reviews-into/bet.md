---
status: decided
lane: now
rank: 10
blocked_by: [BET-085]
---
# Decision: BET-086 Fold notes, criteria and reviews into the bet file
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-02-15

## Door type
- [ ] 2-way door (reversible — safe to try, easy to undo)
- [x] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — fewer artifact types is the direct ask.
- **Usability risk**: Medium — existing note and review users lose a familiar file.
- **Feasibility risk**: Medium — `oprim measure` must read the `outcomes:` block; migrating notes/criteria/reviews must be lossless.
- **Business viability risk**: Low — no revenue impact.

## Why now
- Notes, criteria and reviews are stages of a bet, not new questions. Separate types duplicate content and add a promote step.
- Scope: a note becomes a bet with `status: exploring` (removes `notes/`, NOTE IDs, `capture`, promote NOTE). `criteria.yaml` becomes an `outcomes:` frontmatter block. `reviews/` becomes dated entries under `## Outcome` in `bet.md`. Optional `oprim/inbox.md` for throwaway capture. Absorbs BET-019's quick-capture goal.
- Capabilities: note-authoring, criteria-authoring, kpi-review-authoring, bet-authoring.
- Core-value guard: an `exploring` bet may lack a kill criterion, but moving to `decided` must require one — otherwise one-file-per-decision weakens.

## Alternatives considered
- Keep notes as a separate light type — rejected: a note that matters becomes a bet anyway, and the promote step duplicates content.
- Keep criteria.yaml as a sidecar — rejected: the expected outcome belongs with the why.

## Expected outcomes
- Artifact types per change: 4 (note, bet, criteria, review) → 1.
- A closed bet reads why → result → verdict in one file.

## Kill criteria / rollback trigger
- `oprim measure` can't run from the frontmatter `outcomes:` block → keep criteria.yaml as a sidecar.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/note-authoring/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/bet-authoring/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/sequencing-board/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/doctor-sequence-integrity/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/oprim-ovw-command/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/criteria-authoring/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/kpi-review-authoring/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/measurement-generation/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/measurement-execution/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/bet-definition-of-done/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/project-migration/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/list-show-status-commands/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/cross-product-references/spec.md
- Spec (delta): oprim/bets/BET-086-fold-notes-criteria-and-reviews-into/specs/openspec-promotion-contract/spec.md

## Notes
- Blocked by BET-085. 1-way door: format change, needs migration.
