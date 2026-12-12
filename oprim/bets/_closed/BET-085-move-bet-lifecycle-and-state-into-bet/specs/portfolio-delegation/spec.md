## MODIFIED Requirements

### Requirement: /oprim:delegate SHALL create a linked product bet only after explicit confirmation for local-path products
A bundled `delegate` workflow (`modes: [portfolio]`) invoked as `/oprim:delegate <BET-NNN> --to <product>` SHALL resolve `<product>` through `products:` → `remote_context.sources`. For a local-path source it SHALL show the full product bet draft, its target path and its `lane: backlog` / `rank` frontmatter, and SHALL write nothing to the product until the user confirms. It SHALL assign the product bet's ID from the product's own `oprim/bets/{pending,archived}/` using the same rule as `oprim-bet`.

#### Scenario: Confirmed local delegation
- **GIVEN** portfolio bet `BET-004` and product `checkout` registered with `path: ../checkout` whose highest bet is `BET-030`
- **WHEN** the user runs `/oprim:delegate BET-004 --to checkout` and confirms
- **THEN** `../checkout/oprim/bets/BET-031-<slug>/bet.md` is created with `- Delegated from: <portfolio>:BET-004`
- **AND** `BET-031` is created at the end of `checkout`'s backlog lane by its own frontmatter
- **AND** the portfolio bet gains `- Delegated to: checkout:BET-031`

#### Scenario: Declined local delegation
- **WHEN** the user declines the confirmation
- **THEN** no file in `../checkout` is created or modified
- **AND** the portfolio bet is unchanged

### Requirement: A delegated portfolio bet SHALL follow the product bet's status without copying it
The portfolio bet SHALL store only the qualified reference. Its delegated status (product lane, open/closed, frontmatter `status`) SHALL be read from the product at display time by the reference resolver and SHALL NOT be written into any portfolio file.

#### Scenario: Product closes the delegated bet
- **GIVEN** `checkout:BET-031` has moved to `oprim/bets/_closed/`
- **WHEN** `oprim ovw --portfolio` runs
- **THEN** portfolio `BET-004` is shown as delegated → `checkout:BET-031 (closed)`
- **AND** no portfolio file was modified
