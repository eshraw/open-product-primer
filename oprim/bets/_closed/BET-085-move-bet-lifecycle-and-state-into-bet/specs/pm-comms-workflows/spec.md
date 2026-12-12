## MODIFIED Requirements

### Requirement: /oprim:prioritize SHALL propose board changes without applying them
A bundled `prioritize` workflow (`modes: [portfolio]`) SHALL rank pending bets in the portfolio and, read-only, across products by OKR fit (linked active objectives), risk profile and door type, using `oprim ovw --portfolio --json` as input. It SHALL output the ranking with a one-line rationale per bet and a proposed `lane`/`rank` frontmatter diff for the portfolio's own bets only, and SHALL NOT modify any `bet.maml`. Changes to a product board SHALL be phrased as suggestions to that product's owner.

#### Scenario: Proposal only
- **WHEN** the user runs `/oprim:prioritize`
- **THEN** a ranked list and a proposed diff are shown
- **AND** every `bet.md` in the portfolio and products is unchanged

#### Scenario: Product board suggestion
- **GIVEN** `checkout:BET-031` serves no active objective and sits in Now
- **WHEN** `/oprim:prioritize` runs
- **THEN** the output contains a suggestion addressed to `checkout`'s owner, not a diff to `checkout`'s board
