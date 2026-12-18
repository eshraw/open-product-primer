# PDR-003: One fact, one place. One action, one file

## Status
Proposed

## Context
A bet's state lives in four places today: the bet file, its folder (`pending/` vs `archived/`), `sequence.yaml`, and generated views (`sequence-view.md`, `decisions-view.md`). Reconcile, the drift hooks and half of `doctor` exist only to catch drift between them. Notes, criteria and reviews are separate artifact types for what are stages of one bet, which adds IDs, a promote step and duplicated content.

## Decision
- No fact is stored twice. Anything derivable is computed (board, rollups), not written.
- No registry that must be kept in sync with the files it describes.
- A normal action (create, prioritize, decide, close) edits exactly one file; closing a bet may also move its folder.
- A new artifact type is added only for a genuinely new question, not for a new stage of an existing one.

## Alternatives considered
- Keep the duplication and improve drift detection — rejected: the checks become the product's main maintenance cost.
- Generated views committed alongside sources — rejected: they're a second copy that drifts as soon as someone edits by hand.

## Consequences
- Positive: no reconcile step; much smaller `doctor`/`validate`; a closed bet reads why → result → verdict in one file.
- Trade-offs: cross-bet views (board, dependency order) have to be computed every time; a format migration from v3 is required.
- Follow-ups: v4 bets that add a file or field must name the one place it lives.

## Evidence
oprim v4 simplification brief (2026-12-12).

## Related
- Bets: v4 simplification bets (BET-084 → BET-096)
- OpenSpec: None
- Supersedes: None
