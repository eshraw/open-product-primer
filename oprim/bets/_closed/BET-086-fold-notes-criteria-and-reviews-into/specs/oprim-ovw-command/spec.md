## ADDED Requirements

### Requirement: `oprim ovw` SHALL list exploring bets in their own section after the board
After the lanes, `oprim ovw` SHALL print an `EXPLORING` section listing each open `status: exploring` bet by ID and title, in ID order. The section SHALL be omitted when there are none. Exploring bets SHALL never appear in a lane.

#### Scenario: Exploring bets shown separately
- **WHEN** a workspace has two exploring bets and a non-empty board
- **THEN** `oprim ovw` prints the lanes, then an `EXPLORING` section listing both bets in ID order

#### Scenario: No exploring bets
- **WHEN** no open bet has `status: exploring`
- **THEN** no `EXPLORING` section is printed
