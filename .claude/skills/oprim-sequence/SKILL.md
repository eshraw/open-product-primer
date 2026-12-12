---
name: oprim-sequence
description: Validate and update the primer sequencing board — triage mode computes board health and surfaces specific suggestions; seeded mode targets a specific context
---

## Step 0: Check relevant product decisions
Invoke the `oprim:context` skill using the Skill tool. If matching PDRs are surfaced, review them before proceeding. If no PDRs match or `oprim/decisions/` is empty, the skill exits silently — continue to Step 1 immediately.

Manage the primer sequencing board. The board is not stored anywhere: it is computed from the frontmatter of every open bet's `oprim/bets/BET-*/bet.md` (`lane`, `rank`, `blocked_by`). Moving a bet edits only that bet's frontmatter.

**Interactive prompts:** Use the **AskUserQuestion tool** for every question in this skill — do not write questions as plain text.

## Entry modes

**Triage mode** — no intention provided: reads board state, computes health, surfaces specific actionable suggestions.
**Seeded mode** — context pre-provided (e.g. from a lifecycle hook): skips full triage and targets the most relevant move for that context.

## Steps

### 1. Determine mode

If lifecycle context was provided as an argument or pre-seeded in the conversation (e.g. `bet-created`, `bet-promoted`, or a specific bet ID was just archived), enter **Seeded mode** — go to Step 2B.

Otherwise, enter **Triage mode** — go to Step 2A.

### 2A. Triage mode — compute board health

Build the board: read the frontmatter of every `oprim/bets/BET-*/bet.md` (ignore `oprim/bets/_closed/`), group the bets by `lane` (`now`, `next`, `later`, `backlog`) and sort each lane by `rank` (lower first; ties by bet ID). Prefer `oprim status --json` when the CLI is available — it prints exactly this board. If `oprim/sequence.yaml` or `oprim/bets/pending/` exists, the workspace is on the v3 layout: stop and advise `oprim migrate`. Read the WIP limit from `sequencing.wip_limits.now` in `oprim/config.yaml`. Compute:

- **WIP utilization**: count bets with `lane: now` vs `sequencing.wip_limits.now`
- **WIP violations**: bets in `now` that exceed the WIP limit
- **Blocked Now bets**: bets in `now` whose `blocked_by` names a bet that is still open (a directory under `oprim/bets/`, not `_closed/`). A blocker that is closed counts as resolved.
- **Ready-to-pull bets**: bets in `next` whose `blocked_by` is empty or names only closed bets
- **PDR gaps**: bets in any lane whose `## Links` `PDRs:` line names a PDR ID not found in `oprim/decisions/`

Surface **ranked suggestions**, most urgent first:
1. WIP violations → name each excess bet, suggest deferring to `next` or `later`
2. Blocked Now bets → name the bet and its unresolved blocker, suggest deferring until blocker resolves
3. Open Now slot (count < `sequencing.wip_limits.now`) with a ready Next bet → name a specific bet to pull into `now`
4. PDR gaps → name the bet and missing PDR, suggest creating it first

Each suggestion must name the exact bet ID, current lane, target lane, and reason.

If the board is healthy (no violations, no ready moves): report current WIP utilization and state the board is healthy. Offer to move something anyway if the user wants.

After surfacing suggestions, ask: "Which move would you like to make?"

### 2B. Seeded mode — target specific context

Use the provided context to jump to the most relevant suggestion:

- `bet-created`: A new bet just landed in backlog. Check if `now` has an open slot and `next` has a ready bet to pull. If so, suggest the specific bet to pull. Otherwise, confirm the new bet is in backlog and the board looks healthy.
- `bet-promoted`: A bet was just promoted to an OpenSpec change. Verify the bet is still correctly sequenced and surface any resequencing action the promotion warrants.
- Bet archived (e.g. "BET-011 was archived"): Check if `now` dropped below `sequencing.wip_limits.now`. If so, find the most ready bet in `next` and suggest pulling it.

If no relevant move is found for the provided context, fall back to Triage mode (Step 2A).

### 3. Validate the requested move

Before executing any move, verify all three constraints:

**WIP limit**: Moving a bet to `now` must not push the count above `sequencing.wip_limits.now`. If it would, explain the violation and suggest deferring an existing `now` bet first.

**Blocker resolution**: Moving a bet to `now` requires its `blocked_by` list to be empty or to name only closed bets. If unresolved, name each unresolved blocker.

**PDR preconditions**: Moving a bet to `now` requires every PDR on its `## Links` `PDRs:` line to exist as a file in `oprim/decisions/`. If any are missing, name them and suggest creating them first.

If the move is invalid: explain which constraint failed and suggest the nearest valid alternative. Do not proceed to Step 4.

### 4. Preview and confirm

Pick the new `rank` first. Ranks are sparse integers (10, 20, 30 …), lower first:
- To place the bet between two bets, pick a free integer between their ranks (between 10 and 20 → 15).
- To place it first in a lane, pick an integer below the lane's lowest rank (lowest 10 → 5); last, the highest rank + 10; into an empty lane, 10.
- Only if no free integer exists between the neighbours, renumber that one lane in steps of 10 — and say so in the preview, because it edits other bets' files.

Show the exact frontmatter change before writing. Name the bet that will move: its ID, title, source lane and rank, target lane and rank.

```
Before:  BET-005  lane: next  rank: 20   (now: 1/2 slots filled)
After:   BET-005  lane: now   rank: 10   (now: 2/2 slots filled)
```

Ask: "Apply this change? (y/N)"
- If "n" or Enter: stop, no changes made.
- If "y": proceed to Step 5.

### 5. Edit the moved bet's frontmatter

In the moved bet's `bet.md`, change only `lane:` and `rank:` in the frontmatter (`rank` stays a bare integer — `rank: 15`, never `rank: "15"`). Do not edit any other bet's file (except a renumbering you announced in Step 4) and do not create or regenerate any board file — `oprim status` computes the board on demand.

### 6. Report what was done
