# Design: BET-085 Move bet lifecycle and state into bet frontmatter

## Goal
A bet's state lives in one place: the YAML frontmatter of its own `bet.md`. The board is computed from those files every time it's read. Nothing else stores lane, order, dependencies or lifecycle (PDR-003). An agent can create, prioritize and close a bet by editing files alone (PDR-002).

## The format (v4)

```
oprim/bets/
  BET-085-move-bet-lifecycle-and-state-into-bet/
    bet.md            ← was bet-decision.md
    design.md, tasks.md, specs/…   (unchanged)
  _closed/
    BET-084-triage-pending-bets-to-freeze-new/
      bet.md
```

`bet.md` starts with mandatory frontmatter:

```yaml
---
status: decided          # decided | done | killed   (BET-086 adds `exploring`)
lane: now                # now | next | later | backlog   (decided bets only)
rank: 10                 # lower comes first within a lane; sparse: 10, 20, 30 …
blocked_by: [BET-084, checkout:BET-012]
---
# Decision: BET-085 Move bet lifecycle and state into bet frontmatter
```

| Fact | One place | Was |
|---|---|---|
| Lifecycle | `status` | folder (`pending/` vs `archived/`) + `- Decision:` line |
| Lane | `lane` | `sequence.yaml` bucket |
| Order within lane | `rank` | position in `sequence.yaml` list |
| Dependencies | `blocked_by` | `sequence.yaml` `blocked_by` + `unlocks` |
| Required PDRs | `## Links` → `PDRs:` | `sequence.yaml` `requires_pdrs` + `## Links` |
| WIP limit | `oprim/config.yaml` `sequencing.wip_limits` | `sequence.yaml` `wip_limits` + config (already duplicated) |
| Title | the `# Decision: BET-NNN <title>` heading | heading + `sequence.yaml` `title` (+ OKF `title`) |
| Closed? | `status: done/killed`, **and** the `_closed/` folder | — |

The folder is the one deliberate duplicate of a fact (`status` ⇔ `_closed/`). The bet allows it so `ls oprim/bets/` stays a cheap "what's open" signal. `validate` holds the two together as a required check, so they can't drift silently.

### Decisions (taken with the owner, 2026-12-12)
1. **`status: decided | done | killed`.** It replaces the body's `- Decision: Build now | Defer | Kill` line. "Build now" and "Defer" were really lane statements: `now`/`next` versus `later`/`backlog`. "Kill" becomes `status: killed` plus a move to `_closed/`. BET-086 adds `exploring` before `decided`.
2. **Sparse integer `rank`.** Lower comes first; ties are broken by bet ID. New bets and migrated bets get multiples of 10. To insert between 10 and 20, write 15. Only one file changes. Renumbering a crowded lane is a rare, explicit action, never an implicit side effect.
3. **Drop OKF entirely.** Remove the `okf.enabled` toggle, the init prompt, `oprim/index.md` and the OKF fields (`type`, `title`, `description`, `tags`, `timestamp`). Bet frontmatter holds state only. PDR, review and note formats are otherwise untouched; notes keep their minimal frontmatter until BET-086.
4. **Migration via `oprim migrate`.** It detects a v3 layout and converts it losslessly and idempotently. `update` and `validate` point at it when they see v3; nothing migrates implicitly.

### Derived, never stored
- **`unlocks`.** It's the inverse of `blocked_by` and is computed when a view needs it.
- **Board.** Open bets grouped by `lane`, sorted by `(rank, id)`.
- **"Blocked".** A bet is blocked while any unqualified `blocked_by` entry is an open bet. A `blocked_by` that points at a closed bet is satisfied, not dangling.
- **Generated views** (`sequence-view.md`, `decisions-view.md`). They're deleted along with their scripts. `oprim status` renders the board on demand; that is the computed view.

## Core library: `lib/bets.ts`
One module reads the bet directories, and every consumer goes through it. That way the CLI today and the MCP server (BET-088) share the exact same semantics.

- `loadBets(root): { bets: Bet[], problems: Problem[], layout: 'v4' | 'v3' }`, where
  `Bet = { id, dir, title, status, lane?, rank?, blocked_by, closed: boolean, body }`.
  It parses frontmatter with `js-yaml`. A missing or invalid frontmatter becomes a `Problem`, never a throw.
- `computeBoard(bets): { now, next, later, backlog }`. Open bets only, sorted by `(rank, id)`.
- `nextBetId(root)`. Max over `bets/` and `bets/_closed/`, plus 1.
- `resolveBetDir(root, id)`. Matches `BET-NNN` and `BET-NNN-<slug>`, open or closed; `BET-01` never matches `BET-012`. It replaces `bet-meta.ts`'s pending-only lookup, `spec-delta.ts`'s `resolveBetDirectory()` and `artifacts.ts`'s `listBets()`.
- **v3 read-only mode.** When it's pointed at a workspace that still has `sequence.yaml` or `bets/pending/`, `loadBets` synthesizes the same `Bet[]` from the v3 files and reports `layout: 'v3'`. Only `RefResolver` uses this, for **remote** sources: a v4 portfolio must still render a product repo that hasn't migrated yet, and we can't migrate someone else's repo. For the local workspace, v3 is a required `validate` failure that points to `oprim migrate`.

### Consumers to switch over
`commands/status.ts`, `commands/ovw.ts`, `commands/list.ts`/`show.ts`, `lib/integrity.ts`, `lib/validate-checks.ts`, `lib/spec-delta.ts` (bet-dir resolution and active-bet scan), `lib/bet-meta.ts`, `lib/artifacts.ts`, `lib/portfolio/{refs,view,delegation,objectives,wip}.ts`. BET-090 later merges `ovw`/`list`/`show` into `status`. This bet only repoints them.

## Validation (doctor + validate)
| Check | Severity |
|---|---|
| v3 layout present locally (`sequence.yaml` or `bets/pending/` or `bets/archived/`) | required: "run `oprim migrate`" |
| `bet.md` missing, frontmatter missing or unparseable, unknown `status` | required |
| `decided` bet without a valid `lane` or integer `rank` | required |
| `status` and folder disagree (`done`/`killed` outside `_closed/`, `decided` inside it) | required |
| Two directories with the same BET ID | required |
| Closed bet still carries `lane`/`rank` | non-required (stale, harmless) |
| Unqualified `blocked_by` names no known bet | non-required (same as today's dangling check) |
| `blocked_by` parsed as a YAML map (`checkout: BET-012`) | non-required (same as today) |
| `blocked_by` cycle among open bets | non-required (new: cheap to compute once the graph is in one place) |
| `now` lane count > `sequencing.wip_limits.now` | non-required (same as today) |
| Qualified `blocked_by` | handed to `checkCrossProductRefs`, unchanged |

Gone: the dangling-`unlocks` check (there's no `unlocks` field any more), the malformed-`sequence.yaml` check, and the "on the board but no bet dir" / "bet dir but not on the board" drift states (`not on board` disappears from the portfolio view).

PDR-004: none of these removals weakens an invariant. Each one guarded against a second copy of a fact, and that copy no longer exists. The invariants it protected (every open bet has exactly one lane and position; every dependency names a real bet) are now checked against the single source.

## Migration: `oprim migrate` (v3 → v4)
Plan everything in memory, verify, then write. Any verification failure means nothing is written and every problem is reported.

1. **Detect.** v3 if `oprim/sequence.yaml`, `oprim/bets/pending/` or `oprim/bets/archived/` exists. If the workspace is already v4, report "already v4" and make no changes. This runs after the existing `primer/` → `oprim/` step, and `--specs` stays as it is.
2. **Map each bet.**
   - `pending/X` → `bets/X`; `archived/X` → `bets/_closed/X`; `bet-decision.md` → `bet.md`.
   - `status`: archived → `done`, unless `- Decision: Kill` → `killed`. Pending with `Kill` → `killed` and moved to `_closed/`. Otherwise → `decided`.
   - `lane` = its `sequence.yaml` bucket. A pending, non-killed bet missing from `sequence.yaml` → `backlog`, ranked after the listed ones, and reported.
   - `rank` = (position in its bucket + 1) × 10.
   - `blocked_by` = its own `blocked_by` ∪ { A | this ID ∈ A.`unlocks` }. Nothing an `unlocks` entry said is lost.
   - `requires_pdrs` → unioned into the `## Links` `PDRs:` line (or replaces `None`).
   - The `- Decision:` line is removed from `## Status`. OKF frontmatter fields are dropped (reported per bet).
   - In-body paths `oprim/bets/pending/…` and `oprim/bets/archived/…` (e.g. `Spec (delta):` links) → rewritten to the new location.
3. **Workspace files.** `sequence.yaml` `wip_limits.now` → `config.yaml` `sequencing.wip_limits.now` (the `sequence.yaml` value wins and the difference is reported). Remove the `okf:` key. Delete `sequence.yaml`, `sequence-view.md`, `decisions-view.md`, `scripts/generate-sequence-view.js`, `scripts/generate-decisions-view.js` (and `scripts/` if empty), and `index.md`.
4. **Verify before writing.** Every `sequence.yaml` entry maps to exactly one bet directory (an orphan entry aborts the run). `computeBoard()` over the planned frontmatter equals the v3 board: same lanes, same order. Each bet's planned `blocked_by` ⊇ its v3 `blocked_by`. The bet count is identical before and after. Every body is byte-identical apart from the listed edits.
5. **Write.** Use `fs.renameSync` for the directory moves, which preserves `design.md`, `tasks.md`, `specs/` and `criteria.yaml` untouched, then write the files. Print a report with one line per bet plus every reported item.

`config-merge.ts` must keep editing raw text when it removes `okf:` and sets `sequencing.wip_limits`, so untouched lines aren't reformatted.

## Skills and templates (`packages/cli/src/workflows/`)
They're rewritten to the v4 format. The instructions say "edit frontmatter"; no step tells the agent to edit `sequence.yaml`:
- `bet`: create `bets/BET-NNN-<slug>/bet.md` with `status: decided`, `lane: backlog`, `rank` = max backlog rank + 10, `blocked_by: []`. ID scan across `bets/` and `bets/_closed/`.
- `sequence`: triage and moves edit `lane`/`rank` in the moved bet only. No view regeneration.
- `archive`: set `status: done` (or `killed`), drop `lane`/`rank`, fold deltas, move to `_closed/`. The dependents warning reads other bets' `blocked_by`.
- `promote`, `spec-authoring`, `criteria`, `review`, `note`, `explore`, `reconcile`, `pdr` (drop decisions-view regeneration), plus the portfolio workflows (`delegate`, `prioritize`, `plan-week`, `start-day`, `stakeholder-update`, `roadmap-comms`): path and field updates only.
- `templates.ts`: `betTemplate` gains the frontmatter and loses `- Decision:`. Remove `okfFrontmatter`, `indexTemplate`, `sequenceTemplate` and the two view-script templates. `init` stops writing `sequence.yaml`, `scripts/` and `index.md`, and stops asking the OKF question.
- `on-stop.sh`: drop the "Now lane has capacity" awk block, which parses `sequence.yaml` and would otherwise go silently dead. The `/oprim:bet` and `/oprim:promote` nudges stay (they aren't drift checks; BET-089/090 can cut them).

## Out of scope (named so they aren't silently dropped)
- **Removing `oprim-reconcile`.** Its remaining checks (PDR, NOTE and spec links; review → bet) guard artifact types that BET-086 folds into `bet.md`. 085 strips only its pending/archived paths. Removal moves to BET-086, and the bet's expected outcome is updated to say so.
- Folding notes, criteria and reviews into `bet.md`, and the `exploring` status: BET-086.
- Merging `ovw`/`list`/`show` into `status`, and doctor into validate: BET-090.

## Risks
- **Lossless migration of real repos.** Mitigated by the plan → verify → write order, an abort with no writes, and fixture tests built from this repo's own v3 workspace (17 open and 66 archived bets, with Kill and Defer decisions among them).
- **Agents hand-editing YAML wrongly** (e.g. `rank: "10"`, a missing `---`). `validate` reports each one as a required failure with the file and field. The format is four flat keys on purpose.
- **Remote v3 products.** A v4 portfolio reads them through v3 read-only mode in `loadBets`. That reader is kept for at least one minor release after v4, and its removal will be announced in the CHANGELOG.
