## MODIFIED Requirements

### Requirement: The `close_bet` tool SHALL close a bet by folding its spec deltas, setting its final status, and moving it to `_closed/`
It takes `id` and `status` (`done` or `killed`). It folds every `specs/<capability>/spec.md` delta into `oprim/specs/<capability>/spec.md` with `foldDelta()`, sets the status, drops `lane`/`rank`, and moves the bet folder to `oprim/bets/_closed/`. Every note of a fold is returned as a warning.

#### Scenario: Close a done bet with a delta
- **GIVEN** BET-088 has a delta at `specs/mcp-server/spec.md`
- **WHEN** `close_bet` is called with `id: BET-088, status: done`
- **THEN** the delta is folded into `oprim/specs/mcp-server/spec.md` in the canonical format
- **AND** BET-088's frontmatter has `status: done` and no `lane` or `rank`
- **AND** the folder is at `oprim/bets/_closed/BET-088-ship-an-mcp-server-for-deterministic/`

#### Scenario: Unchecked tasks warn but do not block
- **GIVEN** the bet's `tasks.md` has unchecked items
- **WHEN** `close_bet` is called
- **THEN** the bet is closed and the tool returns the unchecked tasks as a warning

#### Scenario: A delta that cannot fold blocks the close
- **GIVEN** a MODIFIED or REMOVED block in the delta has no match in current truth, whether or not the capability already has a spec
- **WHEN** `close_bet` is called
- **THEN** the tool returns the unmatched headers and writes nothing — no spec, frontmatter or folder change

#### Scenario: Dropped delta section is a warning
- **GIVEN** the delta for an existing capability has an `## Open questions` section
- **WHEN** `close_bet` is called with `status: done`
- **THEN** the bet is closed and a warning names the capability and `Open questions`
