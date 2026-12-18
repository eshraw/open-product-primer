## MODIFIED Requirements

### Requirement: Bet prioritization decisions SHALL be stored separately from PDRs
The system SHALL store bet-level prioritization decisions under each bet path and SHALL NOT require duplicating durable product policy decisions in bet artifacts.

#### Scenario: Link a bet to existing product decisions
- **WHEN** a user writes or updates `primer/bets/BET-XXX/bet.md`
- **THEN** the bet decision links to one or more PDR IDs instead of restating full policy decisions
