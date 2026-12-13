# oprim example: todo-app-demo

A small `oprim/` workspace for a mock todo app, so you can see what oprim keeps before you set it up on your own project. Every file is a real oprim file: `oprim status` and `oprim validate` read it as they would yours.

## What's here

| File | What it shows |
|------|---------------|
| `oprim/decisions/PDR-001-…`, `PDR-002-…` | Two product decisions (PDRs): no nested projects, local storage only |
| `oprim/bets/_closed/BET-001-…/` | A finished bet (`status: done`): why, outcome metric, spec delta, `design.md`, `tasks.md`, and a KPI review under `## Outcome` |
| `oprim/specs/task-management/spec.md` | Current truth, folded from BET-001's delta when it closed |
| `oprim/bets/BET-002-…/` | A decided bet in the `now` lane, with an `outcomes:` block and a kill criterion |
| `oprim/bets/BET-003-…/` | An exploring bet: an idea with only a "why now", off the board until it is decided |

A bet's state lives in its `bet.md` frontmatter (`status`, `lane`, `rank`, `blocked_by`, `outcomes`). There is no other index.

## Try it

From this directory:

```bash
npx oprim init        # install the agent skills (no questions asked)
npx oprim status      # the board: BET-002 in now, BET-003 exploring
npx oprim validate    # the health check
```

`init` writes the `oprim-why` and `oprim-how` skills for the agents listed in `oprim/config.yaml` (pass `--agent cursor`, for example, to choose). They are generated, not committed: `.gitignore` here keeps them out of git.

Then open this directory in your agent and ask it, for example:

- "Decide BET-003: due dates, with a kill criterion" (`oprim-why`)
- "Write the spec delta for BET-002" (`oprim-how`)
- "Close BET-002 as done" (`oprim-why`: folds the delta into `oprim/specs/`, moves the bet to `_closed/`)
