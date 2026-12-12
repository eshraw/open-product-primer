## MODIFIED Requirements

### Requirement: oprim ovw --portfolio SHALL render every product's board deterministically
In portfolio mode, `oprim ovw --portfolio` SHALL resolve each `products:` entry whose status is not `sunset` through remote context, compute its board from its bets' frontmatter (a not-yet-migrated v3 product is read read-only from its `sequence.yaml`), and print per product: name, owner/squad, Now and Next entries (ID + title), and Now load as `<count>/<wip_limits.now>`. It SHALL also print the portfolio's own Now/Next. Output SHALL be computed from files only, with no agent involvement, and SHALL be identical across runs for identical inputs. Outside portfolio mode `--portfolio` SHALL exit non-zero with a message naming `mode: portfolio`.

#### Scenario: Two products
- **GIVEN** products `checkout` (Now: 2 of limit 2) and `search` (Now: 1 of limit 3)
- **WHEN** the user runs `oprim ovw --portfolio`
- **THEN** the output has a section per product showing `checkout now 2/2` and `search now 1/3` with their Now/Next bets

#### Scenario: Stale or unreachable product
- **GIVEN** `search` is a git source that fails to fetch but has a cached clone
- **WHEN** the user runs `oprim ovw --portfolio`
- **THEN** the `search` section is shown with a `(stale)` marker
- **AND** a product with no cache is listed as `unreachable` rather than aborting the command

#### Scenario: Used in a product workspace
- **WHEN** the user runs `oprim ovw --portfolio` in a workspace with no `mode: portfolio`
- **THEN** the command exits non-zero with `--portfolio requires mode: portfolio in oprim/config.yaml`

### Requirement: The portfolio view SHALL be available as JSON and as a parseable markdown file
`--json` SHALL print the full view model as JSON. `--write` SHALL write `oprim/portfolio-view.md` as plain markdown tables, with no frontmatter. Terminal output SHALL contain no ANSI codes when stdout is not a TTY.

#### Scenario: JSON
- **WHEN** the user runs `oprim ovw --portfolio --json`
- **THEN** stdout parses as JSON with keys `products`, `dependencies`, `coverage`, `hygiene`

#### Scenario: Markdown
- **WHEN** the user runs `oprim ovw --portfolio --write`
- **THEN** `oprim/portfolio-view.md` starts with `# Portfolio view` and contains one table per section

### Requirement: Doctor and validate SHALL check WIP limits per product and across the portfolio
In portfolio mode, `oprim doctor` and `oprim validate` SHALL emit a non-required failure for each product whose Now count exceeds its own `wip_limits.now`, and, when the portfolio's `oprim/config.yaml` sets `sequencing.wip_limits.portfolio_now`, for a total Now count (portfolio + all non-sunset products) above it.

#### Scenario: Portfolio-wide WIP exceeded
- **GIVEN** `wip_limits.portfolio_now: 5`, portfolio Now 1, `checkout` Now 2, `search` Now 3
- **WHEN** `oprim doctor` runs
- **THEN** it shows a non-required failure `portfolio: WIP limit exceeded (6 active across 3 workspaces, limit 5)`
