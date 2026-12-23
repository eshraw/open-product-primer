<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo/oprim-wordmark-dark.svg">
    <img alt="oprim" src="docs/brand/logo/oprim-wordmark.svg" width="320">
  </picture>
</p>

<h3 align="center">Your agent knows how. Teach it why.</h3>

<p align="center">Open Product Primer · works with Claude Code, Cursor, Codex, Gemini and more</p>

<p align="center"><img alt="oprim init, oprim status and oprim validate in a terminal" src="docs/brand/launch/oprim-cli-demo.gif" width="720"></p>

You're about to build something, and nobody has written down why: what problem it solves, why now, and what would make you stop. **`oprim`** puts that decision in your repo, next to the code, where your AI coding agent can read it and keep it up to date.

oprim owns **why, order and outcomes**: bets, product decisions (PDRs), the Now/Next/Later board and the metrics that say whether a bet worked. It also owns **what and how** by default, with its own spec deltas, so one tool covers the whole loop. If you already use [OpenSpec](https://github.com/Fission-AI/OpenSpec), it can hand the how to that instead.

## Install

```bash
npm install -g oprim
cd your-project
oprim init
```

`oprim init` asks no questions. It creates `oprim/`, installs the agent skills for every agent it finds (Claude Code, Cursor, Codex, Gemini and others), and registers the optional `oprim` MCP server.

## Your first bet

Open your agent and ask:

> Create a bet: add CSV export, because three customers asked for it this month. Kill it if fewer than 5% of active users export within 30 days.

The `oprim-why` skill asks for anything missing, then writes `oprim/bets/BET-001-add-csv-export/bet.md`:

```markdown
---
status: decided
lane: backlog
rank: 10
blocked_by: []
---
# Decision: BET-001 Add CSV export
## Why now
## Alternatives considered
## Expected outcomes
## Kill criteria / rollback trigger
```

The frontmatter is the bet's whole state. Moving or closing a bet edits that one file. Then:

```bash
oprim status      # the board, computed from every bet's frontmatter
oprim validate    # the health check; --ci in a pipeline
```

Not ready to commit? Ask for an *exploring* bet instead: a title and a why-now, off the board until you decide it.

## The loop

```mermaid
flowchart LR
    Explore["explore<br/>(optional)"] --> Bet["decide a bet"]
    Bet --> Seq["sequence it"]
    Seq --> Spec["spec it"]
    Spec --> Build["build it"]
    Build --> Close["close it<br/>done or killed"]
    Close --> Review["measure and<br/>review"]
```

1. **Decide.** A bet has a why, alternatives, an expected outcome and a kill criterion. It lands at the end of the backlog.
2. **Sequence.** Move it to `now` when there's room under the WIP limit and nothing blocks it.
3. **Spec.** Write a spec delta (requirements, scenarios, invariants, `design.md`, `tasks.md`), or promote the bet to an OpenSpec change.
4. **Build** against that spec.
5. **Close** the bet as done or killed. Done folds its spec delta into `oprim/specs/`, the current truth, and moves the bet to `oprim/bets/_closed/`.
6. **Measure and review.** `oprim measure BET-001` checks the bet's `outcomes:` metrics; a KPI review goes under the bet's `## Outcome`, so one file reads why → result → verdict.

[WORKFLOW.md](WORKFLOW.md) walks through each step.

## Three skills

You talk to your agent; it follows one of three skills, the same files for every agent:

| Skill | Use it to |
|---|---|
| `oprim-why` | explore a problem, create or decide a bet, record a PDR, sequence the board, set outcome metrics, add a KPI review, close a bet |
| `oprim-how` | write a decided bet's spec delta with invariants, `design.md` and `tasks.md`, or promote it to OpenSpec |
| `oprim-portfolio` | in a portfolio workspace: objectives, delegating bets to product teams, ranking across products |

Teams customize them with `rules:` in `oprim/config.yaml`, not by editing the skills.

## Try it first

[`examples/`](examples/) is a small workspace for a mock todo app: a closed bet with its spec and KPI review, a decided bet, an exploring one and two PDRs. Run `npx oprim init` there and ask your agent to decide, spec or close a bet.

## More

- [docs/brand](docs/brand/README.md): the brand guide, logo files and design tokens
- [WORKFLOW.md](WORKFLOW.md): the lifecycle step by step
- [docs/reference.md](docs/reference.md): CLI, MCP server, `oprim/config.yaml`, specs and invariants, remote context
- [docs/portfolio.md](docs/portfolio.md): one workspace across several products
- [packages/pm](packages/pm/README.md): the PM copilot, a daily loop and comms drafts on top of oprim

MIT licensed. Source in [`packages/cli/`](packages/cli/).
