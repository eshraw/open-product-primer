---
status: killed
blocked_by: []
---
# Decision: BET-099 Invert id and title in sequence.yaml to improve visibility
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-08-11
- Owner: <name>

## Why now
sequence.yaml entries currently list `id:` before `title:` in each bet block. Since the title is the human-readable, scannable part and the ID is mostly a cross-reference key, flipping the field order (title first, then id) would make the board easier to visually parse when skimming now/next/later/backlog — especially as the list grows. This is a small formatting change to the YAML structure itself (and any tooling/templates that generate it), not a data model change.

## Alternatives considered
- <alternative + reason>

## Expected outcomes
- <metric: baseline -> target in timeframe>

## Kill criteria / rollback trigger
- <condition and action>

## Links
- Related bets: BET-046
- OpenSpec change: <to be filled when promoted>

## Notes
- Migrated from NOTE-003 by oprim migrate (BET-086).
- Tags: usability

## Outcome
### 2026-12-17 Decision
- Killed: the premise is gone. BET-085 removed `sequence.yaml`; bet state is now `bet.md` frontmatter, which has no `id:`/`title:` keys to reorder (the ID comes from the folder, the title from the heading).
- Not carried forward: `oprim status` already prints fixed-width IDs followed by aligned titles, so the board stays scannable without a title-first layout.
