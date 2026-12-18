# The oprim workflow

The life of a decision, from an idea to a measured outcome. The [README](README.md) has the short version; [docs/reference.md](docs/reference.md) has the file formats and commands.

You drive every step by asking your agent. It follows the `oprim-why` skill (why, order, outcomes) or the `oprim-how` skill (what and how), and edits files under `oprim/`. With the `oprim` MCP server available, it uses its tools (`create_bet`, `update_bet`, `close_bet`, …), which write the same files.

```mermaid
flowchart LR
    Explore["1. explore<br/>(optional)"] --> Bet["2. decide a bet"]
    Bet --> Seq["3. sequence"]
    Seq --> Out["4. set outcomes"]
    Out --> Spec["5. spec"]
    Spec --> Build["6. build"]
    Build --> Close["7. close"]
    Close --> Review["8. measure and review"]
    PDR["PDR<br/>(any time)"] -.-> Bet
```

Only the bet is required. Everything else is there when it helps.

## 1. Explore (optional)

Not every idea is ready to be a decision. Ask the agent to explore a problem: it lists related PDRs and bets (flagging a closed bet that covered the same ground), then compares your candidate framings side by side. Exploring writes nothing.

To keep an idea without deciding it, ask for an **exploring bet**: a `BET-NNN` with a title and a why-now, `status: exploring`, no lane and no rank. It stays off the board and outside the WIP limit until you decide it.

For a thought not yet worth a bet, add a line to `oprim/inbox.md`.

## 2. Decide a bet

A bet is a commitment: this problem, now, for this outcome, and this is what would make us stop. Ask for one (or to decide an exploring bet) and `oprim-why`:

1. asks whether it is exploring or decided, and checks the title is specific enough to scan ("Improve bet naming for scannability", not "Naming");
2. picks the next `BET-NNN` across open and closed bets, and a slug from the title;
3. asks for the door type (1-way or 2-way), the risks (value, usability, feasibility, viability), why now, alternatives, expected outcomes and a kill criterion, one question at a time, leaving a placeholder for anything you don't give;
4. writes `oprim/bets/BET-NNN-<slug>/bet.md` with `status: decided`, `lane: backlog` and a rank at the end of the backlog.

A decided bet without a real kill criterion fails `oprim validate`. A bet cites the PDRs it depends on in its `PDRs:` line instead of restating policy.

## 3. Sequence

The board is computed from every open bet's frontmatter: grouped by `lane` (`now`, `next`, `later`, `backlog`), ordered by `rank`. `oprim status` prints it. Ask the agent to sequence the board whenever it needs attention: after a new bet, after closing one, or when Now looks wrong. It suggests moves in order:

1. Now is over `sequencing.wip_limits.now`: defer the extras.
2. A Now bet is blocked by an open bet: defer it until the blocker closes. A closed blocker counts as resolved.
3. Now has room and a Next bet has no open blockers: pull it in.
4. A bet's `PDRs:` line names a PDR that doesn't exist.

Each move is shown as before and after, and edits only that bet's `lane` and `rank` once you confirm.

## 4. Set outcomes (before building)

Write down what "worked" means while it's still a prediction. Ask to set the bet's outcomes: per metric, a baseline, target, timeframe, launch date and source (Amplitude, BigQuery, Databricks or manual). They go in the bet's `outcomes:` frontmatter. `validate` flags a bet that was specced or promoted with no outcomes.

## 5. Spec

This is the hand-off from why to how. Ask `oprim-how` to spec a decided bet. What it does depends on `integrations.spec_framework`:

- **`native`**: reads current truth and its invariants for each capability the bet touches, then writes a delta at `oprim/bets/BET-NNN-<slug>/specs/<capability>/spec.md`: ADDED, MODIFIED and REMOVED requirements with scenarios, and invariants by ID. The first pass also writes `design.md` (the approach, and the invariants it touches) and `tasks.md`, which starts with "never violate an invariant; propose a delta instead". Nothing becomes current truth yet.
- **`openspec`**: promotes the bet with `/opsx:propose` into a full OpenSpec change, and links the change and the bet to each other.
- **`none`**: no specs; the bet records that.

An exploring bet can't be specced: decide it first.

## 6. Build

Outside oprim by design. Build against the spec: the bet's `tasks.md`, or the OpenSpec change. oprim tracks the decision and the contract, not the code.

## 7. Close

Ask to close the bet as **done** or **killed**. `oprim-why` (or the MCP `close_bet` tool):

1. warns about open bets blocked by it, other open bets whose deltas touch the same requirements, and unchecked `tasks.md` items, and asks before going on;
2. for **done**, folds each spec delta into `oprim/specs/<capability>/spec.md`: ADDED appends, MODIFIED replaces the matching requirement, REMOVED deletes it. A killed bet's delta stays unfolded;
3. sets `status: done` or `killed`, drops `lane` and `rank`, and moves the bet to `oprim/bets/_closed/`.

`oprim validate --diff BET-NNN` previews the fold. With OpenSpec on Claude Code, archiving the change (`/opsx:archive`) prompts you to close the linked bet.

## 8. Measure and review

Once there is post-launch data:

- `oprim measure BET-NNN` reads the bet's `outcomes:`, writes a definition per metric to its `measurements/` folder, runs them and records a dated run. Without credentials or a warehouse SDK the metric stays `pending`, with a hint.
- Ask for a KPI review. It goes under the bet's `## Outcome` as `### YYYY-MM-DD KPI review`: baseline, target and actual per metric, hit or missed, and notes on decision quality. Did the assumptions hold?

Closed bets keep their outcomes, so a review can come weeks after closing, and one file reads why → result → verdict. Results feed the next bets, PDRs and the board.

## Any time: PDRs

A Product Decision Record holds durable policy, shaped like an [Architecture Decision Record](https://adr.github.io/): context, decision, alternatives, consequences. Where an ADR answers "why Postgres over Mongo", a PDR answers "why no paywalled features on mobile". Ask for one whenever a policy question comes up, before, during or after any bet. It lives at `oprim/decisions/PDR-NNN-<slug>.md`, belongs to no single bet, and is superseded rather than edited.

## Keeping it honest

`oprim validate` checks what spans the lifecycle: bet frontmatter and the board, decided bets without a kill criterion, promoted bets without outcomes, spec deltas that drifted from current truth, two open bets touching the same requirement or invariant, and installed skills that drifted from the bundled version (`oprim update` refreshes them). Run `oprim validate --ci` as a merge gate.
