---
status: decided
lane: now
rank: 20
blocked_by: []
---
# Decision: BET-102 Stop spec folds from losing or duplicating content

## Status
- Date: 2026-12-24
- Owner: Eshane
- Review date: YYYY-MM-DD

## Door type
- [ ] 2-way door (reversible — safe to try, easy to undo)
- [x] 1-way door (hard to reverse — requires higher confidence before committing)

## Why now
- Requirements with a stable ID (`SEA-01`) can't be reworded: a MODIFIED requirement with a new title is added next to the old one, and after closing, `validate` passes with two `SEA-01` in current truth. Invariants already match by ID; requirements are the exception.
- Folding a delta for a new capability silently drops its title, `## Purpose` and extra sections. For an existing capability, the delta's extra sections are dropped the same way.
- Reproduced on 4.0.1 while exploring: a header that appears twice in current truth loses its first copy on the next fold with no note; an ADDED requirement that already exists is appended with no note; a second `## ADDED Requirements` section in a delta is dropped with its requirements.
- Scope, IDs: a requirement ID is uppercase and ends in two or more digits (`SEA-01`), detected automatically. A requirement with an ID is matched by it; one without is matched by header text, as today. Duplicate IDs or headers make the fold refuse and `validate` fail. Drift and cross-bet conflict checks use the same matching.
- Scope, sections: a new capability keeps the delta's title, Purpose and extra sections. An existing capability with no title or Purpose takes the delta's; otherwise its own is kept, and each dropped section is named in `--diff` and in the close warnings. Repeated delta sections are merged. A requirement the fold can't place makes it refuse.
- Scope, close: a MODIFIED or REMOVED block with no match in current truth blocks the close, as the `mcp-server` spec already says. Today it is folded in with a warning.
- Rewords INV-SPECFMT-02 because its text freezes the whole fold output of any capability without invariants, which also rules out taking a missing title or Purpose from a delta. What it protects (no `## Invariants` heading without invariants) stays. This is the reason for the 1-way door (PDR-004); the rest of the bet is 2-way.

## Alternatives considered
- REMOVED + ADDED to reword a requirement (today's workaround): rejected, because it hides that it is the same requirement.
- An opt-in ID pattern in `oprim/config.yaml`: rejected for now, because teams who don't know about it keep hitting the bug. It is the fallback if the kill criterion fires.
- Match on ID and let the later duplicate win (what the fold does with duplicate headers today): rejected, because two different requirements starting with the same token would be merged and one lost.
- Only warn about a dropped title or Purpose on an existing capability: rejected, because no bet could then add a Purpose to a capability that has none (72 of this repo's 73).

## Expected outcomes
- A MODIFIED or REMOVED requirement with a known ID matches whatever the rest of its title says: baseline no → yes on release.
- Cross-bet conflicts are detected by ID, and `validate` fails when a capability has the same requirement ID twice: baseline neither → both on release.
- Delta content lost in a fold without a note: baseline 3 reproduced cases (title, Purpose and extra sections; a duplicated header; a second ADDED section) → 0 on release.
- Headers without an ID match exactly as before.

## Kill criteria / rollback trigger
- Existing headers are mistaken for IDs in practice (such as `ISO-8601 …` or `SHA-256 …`) → make the ID pattern opt-in.

## Links
- PDRs: PDR-002, PDR-004
- OpenSpec change: <path once promoted>
- Spec (delta): oprim/bets/BET-102-stop-spec-folds-from-losing-or/specs/current-truth-spec-format/spec.md
- Spec (delta): oprim/bets/BET-102-stop-spec-folds-from-losing-or/specs/spec-delta-drift-detection/spec.md
- Spec (delta): oprim/bets/BET-102-stop-spec-folds-from-losing-or/specs/cross-bet-conflict-detection/spec.md
- Spec (delta): oprim/bets/BET-102-stop-spec-folds-from-losing-or/specs/spec-delta-preview/spec.md
- Spec (delta): oprim/bets/BET-102-stop-spec-folds-from-losing-or/specs/validate-command/spec.md
- Spec (delta): oprim/bets/BET-102-stop-spec-folds-from-losing-or/specs/mcp-server/spec.md
- Spec (delta): oprim/bets/BET-102-stop-spec-folds-from-losing-or/specs/spec-authoring/spec.md
