---
status: killed
blocked_by: []
---
# Decision: BET-097 Two-tier frontmatter avoids coupling note discoverability to OKF opt-in
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-07-24
- Owner: <name>

## Why now
Notes need to stay discoverable (searchable by tag/type) even in projects that declined the OKF opt-in — so unlike `bet-decision`/`pdr`/`kpi-review`, notes always carry a minimal frontmatter tier (`type`/`title`/`tags`/`timestamp`). Only the upgrade to a `description` field is gated behind `okf.enabled`. This decouples "can this note be found later" from an unrelated feature flag, directly addressing BET-013's kill criterion ("notes are never referenced").

## Alternatives considered
- <alternative + reason>

## Expected outcomes
- <metric: baseline -> target in timeframe>

## Kill criteria / rollback trigger
- <condition and action>

## Links
- Related bets: BET-013
- OpenSpec change: <to be filled when promoted>

## Notes
- Migrated from NOTE-001 by oprim migrate (BET-086).
- Tags: okf, promotion

## Outcome
### 2026-12-13 Decision
- Killed: the premise is gone. BET-085 dropped OKF (frontmatter is mandatory, no `okf.enabled` toggle), and BET-086 folded notes into `status: exploring` bets, which already carry required frontmatter and show in `oprim status` under `EXPLORING`.
- Not carried forward: filtering exploring bets by tag would be a new bet (a new frontmatter key in `loadBets()`), not this one.
