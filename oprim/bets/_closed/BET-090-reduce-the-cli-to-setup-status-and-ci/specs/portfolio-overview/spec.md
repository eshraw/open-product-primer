## MODIFIED Requirements

### Requirement: oprim ovw --portfolio SHALL render every product's board deterministically
In portfolio mode, `oprim status --portfolio` SHALL resolve each `products:` entry whose status is not `sunset` through remote context, compute its board from its bets' frontmatter (a not-yet-migrated v3 product is read read-only from its `sequence.yaml`), and print per product: name, owner/squad, Now and Next entries (ID + title), and Now load as `<count>/<wip_limits.now>`. It SHALL also print the portfolio's own Now/Next. Output SHALL be computed from files only, with no agent involvement, and SHALL be identical across runs for identical inputs. `--json` and `--write` keep their meaning. Outside portfolio mode `--portfolio` SHALL exit non-zero with a message naming `mode: portfolio`.

#### Scenario: Two products
- **GIVEN** products `checkout` (Now: 2 of limit 2) and `search` (Now: 1 of limit 3)
- **WHEN** the user runs `oprim status --portfolio`
- **THEN** the output has a section per product showing `checkout now 2/2` and `search now 1/3` with their Now/Next bets

#### Scenario: Stale or unreachable product
- **GIVEN** `search` is a git source that fails to fetch but has a cached clone
- **WHEN** the user runs `oprim status --portfolio`
- **THEN** the `search` section is shown with a `(stale)` marker
- **AND** a product with no cache is listed as `unreachable` rather than aborting the command

#### Scenario: Used in a product workspace
- **WHEN** the user runs `oprim status --portfolio` in a workspace with no `mode: portfolio`
- **THEN** the command exits non-zero with `--portfolio requires mode: portfolio in oprim/config.yaml`
