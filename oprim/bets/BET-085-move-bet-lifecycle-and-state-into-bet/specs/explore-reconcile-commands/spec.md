## MODIFIED Requirements

### Requirement: The oprim CLI SHALL provide an `explore` command for think-first investigation before a bet is drafted
`/oprim:explore` gives a user a way to investigate a problem and compare candidate framings without committing to a bet, filling the gap between "I noticed something" and the existing bet-drafting flow.

#### Scenario: Explore a problem before committing to a bet
- **GIVEN** a user has an open problem or opportunity with no bet drafted yet
- **WHEN** they run `/oprim:explore`
- **THEN** oprim surfaces related PDRs and notes, and guides the user through comparing candidate framings or approaches
- **AND** no `bet.md` is written during explore itself

#### Scenario: Explore hands off to bet drafting
- **GIVEN** a user has narrowed exploration down to a single candidate framing they want to commit to
- **WHEN** they finish an `/oprim:explore` session
- **THEN** oprim points them to `/oprim:bet` to draft the decision artifact
- **AND** explore does not itself write a `bet.md`
