# Portfolio mode

A **portfolio workspace** is one oprim repo spanning several products: company-wide context, objectives and cross-product order. Each product keeps its own oprim workspace, its own bets and its own specs. The portfolio never holds specs, and products cite it read-only through [remote context](reference.md#remote-context). [PDR-001](../oprim/decisions/PDR-001-separate-portfolio-and-product-authority.md) records the split.

## Set up

```bash
oprim init --mode portfolio
```

This writes `mode: portfolio` and `integrations.spec_framework: none`, installs the `oprim-why` and `oprim-portfolio` skills, and adds:

```
oprim/
├── handbook/        # overview.md, principles.md, glossary.md: written by people, citable by products
└── objectives/      # OBJ-NNN-<slug>.md, citable by products
outputs/handoffs/    # delegation handoffs for git products, never exported
```

Everything under `oprim/` is citable; `outputs/` is outside it, so it is never exported. Re-running `init` overwrites none of these and keeps the mode. Converting a workspace between modes is not supported. The PM's personal files (state, inbox, wiki, comms drafts) belong to the [PM copilot](../packages/pm/README.md), in its own `pm/` folder.

`validate` fails an unknown `mode:` value and, in portfolio mode, any spec framework other than `none` or a `specs/` folder under a bet.

## Products

A product is a `products:` entry naming a registered `remote_context` source. It never carries its own `git:` or `path:`:

```yaml
remote_context:
  enabled: true
  sources:
    - name: checkout
      git: git@github.com:acme/checkout.git
products:
  - source: checkout        # must name a remote_context source
    owner: Dana             # optional: owner, squad, objectives, status
    squad: payments
    status: active          # active | paused | sunset (default active)
```

Register a source with `oprim context register --name checkout --git <url>` (or `--local <path>`). A product registers the portfolio the same way, and the portfolio's `oprim context init` marks its identity as `portfolio`, which `oprim context list` shows.

## Objectives

Ask the `oprim-portfolio` skill to create an objective. It writes `oprim/objectives/OBJ-NNN-<slug>.md`:

```markdown
# OBJ-002: Grow repeat purchases

## Status
Active                    # Active | Achieved | Dropped | Superseded by OBJ-MMM

## Period
2027-Q1

## Key results
- Repeat-purchase rate: 18% → 25% by end of quarter

## Rationale
Why this objective, why this period.
```

Bets link objectives in `## Links`: unqualified in the portfolio, qualified from a product. A `products:` entry's `objectives:` takes the same references.

```markdown
## Links
- Objectives: OBJ-001, acme-portfolio:OBJ-002
```

`oprim-why` asks for objectives only in a portfolio, or in a product that registered a portfolio source. `validate` then reports:

| Situation | Result |
|---|---|
| unqualified `OBJ-NNN` that does not exist | required failure |
| qualified `<source>:OBJ-NNN` that does not exist | required failure |
| open bet with no objective, where a portfolio exists | warning |
| bet linked only to Achieved, Dropped or Superseded objectives | warning |

## Delegating a bet

Ask `oprim-portfolio` to delegate a portfolio bet to a product. It drafts a product bet from the portfolio bet (title, why now, outcomes, kill criterion, objectives), asks fresh for owner, review date, door type and risks, and links the two both ways. They then evolve independently:

```markdown
# portfolio: oprim/bets/BET-004-…/bet.md
- Delegated to: checkout:BET-031

# checkout: oprim/bets/BET-031-…/bet.md
- Delegated from: acme-portfolio:BET-004
```

The `Delegated from` qualifier is the name the *product* registered the portfolio under.

- **Local products** (`path:`): the skill shows the full bet and its path, and writes nothing until you confirm. The product team reviews and commits it.
- **Git products** (`git:`): the skill writes `outputs/handoffs/<product>-BET-NNN.md` (a note and the ready-to-paste bet) and records `Delegated to: <product>:pending-handoff`. Once the team has created the bet, ask to link it (`--link BET-MMM`).

Delegation never writes to the remote-context cache, never commits, branches or pushes, in any repository. The portfolio never stores the product bet's status.

`validate` checks every pair:

| Situation | Result |
|---|---|
| forward link with a matching back-link, or `pending-handoff` | pass |
| product bet missing, back-link missing, or naming another bet | required failure |
| product back-link with no forward link | required failure |
| product unreachable | warning |

## Prioritizing

Ask `oprim-portfolio` to prioritize. It ranks open bets across the portfolio and its products by objective fit (Active objectives only), risk and door type, shows those inputs per bet with a one-line rationale, and proposes a `lane`/`rank` diff for the portfolio's own bets plus suggestions for product owners. It never edits a `bet.md`.

## The portfolio view

```bash
oprim status --portfolio           # every workspace's Now/Next with load, then problems
oprim status --portfolio --json    # the same model as JSON
oprim status --portfolio --write   # write oprim/portfolio-view.md
```

- **Boards**: the portfolio's own Now/Next, then each non-sunset product with owner, squad and Now load against its own WIP limit. A git source served from cache is marked `(stale)`; one with no cache is listed as unreachable.
- **Dependencies**: qualified `blocked_by` entries that don't resolve, or are out of order.
- **Delegations**: each `Delegated to` target with the product bet's live lane, `closed`, or `pending handoff`.
- **Coverage**: Active objectives with no Now/Next bet anywhere, and Now/Next bets linked to no objective.
- **Hygiene**: open bets past their `Review date`, and promoted bets with no `outcomes:`.

In portfolio mode `validate` also warns when a product's Now exceeds its `wip_limits.now`, or total Now across the portfolio and its products exceeds `sequencing.wip_limits.portfolio_now`.
