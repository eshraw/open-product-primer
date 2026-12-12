---
name: oprim-bet
description: Create a new bet directory and bet.md in oprim/bets/ — a decided bet placed at the end of the backlog lane by its own frontmatter, or an exploring idea off the board
---

Create a new bet in `oprim/bets/`. Its `bet.md` frontmatter places it on the sequencing board — creating a bet writes no other file.

**Interactive prompts:** Use the **AskUserQuestion tool** for every question in this skill — do not write questions as plain text.

## What you're creating

A bet is a product decision you're committing to explore: a problem worth solving, a hypothesis worth testing, or a direction worth taking. You'll name it, explain why now, and set a kill criterion so you know when to stop.

A bet starts in one of two states:
- **Exploring** (`status: exploring`) — an idea worth keeping but not yet a decision. It needs only a title and a why-now, gets a normal `BET-NNN` ID, and stays off the board (no `lane`, no `rank`, no WIP).
- **Decided** (`status: decided`) — a commitment on the board. It needs a real kill criterion.

A thought not yet worth a bet can go as a line in `oprim/inbox.md` (a plain markdown list — no frontmatter, no IDs, never validated).

## Steps

### 0. Capture an idea or make a decision?
If the user is asking to **decide an existing exploring bet**, skip to "Deciding an exploring bet" below.
Otherwise ask: "Capture this as an **exploring** idea (title + why now only, off the board) or a **decided** bet (on the board, needs a kill criterion)?" Remember the answer for steps 4–5.

### 1. Get the bet title
Display the naming convention before asking:

> **Naming tip:** Use "verb + object [for context]"
> - Good: "Improve bet naming for scannability"
> - Bad: "Naming"

If not provided, ask: "What is the title of this bet?"

After receiving the title, validate: if fewer than 4 words OR fewer than 25 characters:
- Show: "Warning: this title may be too vague to scan at a glance."
- Suggest a reformulation, e.g. "Consider: 'Improve <what> for <why>'"
- Ask: "Proceed with this title anyway? (y/N)"
  - If "n" or Enter: ask for a revised title and re-validate
  - If "y": proceed with the original title

### 2. Assign the next BET ID
Scan both `oprim/bets/` (open bets) and `oprim/bets/_closed/` (closed bets) for directories whose names match `BET-(\d+)(-[^/]*)?` (handles both `BET-NNN/` and `BET-NNN-<slug>/`). Extract the numeric part from each match. Assign max+1, zero-padded to 3 digits. Default `001` if none found in either location.

### 2b. Derive the slug
From the bet title: lowercase all characters, replace any character that is not a letter or digit with a hyphen, collapse consecutive hyphens to one, strip leading/trailing hyphens, truncate to 40 characters at the last hyphen boundary. This becomes `<slug>`. Example: "Add title slugs to bet directories for scannability" → `add-title-slugs-to-bet-dirs-for`.

### 3. Check the workspace
If `oprim/` is not found: report and stop — advise `oprim init`. If `oprim/sequence.yaml` or `oprim/bets/pending/` exists, the workspace is still on the v3 layout: report and stop — advise `oprim migrate`.

### 3b. Check for custom rules
Read `oprim/config.yaml`. If it has a non-empty `rules.bet` value, treat it as additional guidance from the team — factor it into the questions you ask in step 4 and reflect it in the generated `bet.md` content. If `rules.bet` is absent or empty, skip this step; behavior is unchanged.

<!-- oprim:portfolio:start -->
### 3c. Ask about assumptions first
Before drafting any bet content, ask 2–3 questions about the assumptions it rests on — who it is for, what evidence says the problem is real, and what would have to be true for it to work — and wait for the answers. Use the answers to shape everything you draft next, and record any assumption the user could not answer as an open question in the draft. (If `rules.bet` in `oprim/config.yaml` is a map, its `text` key is the custom guidance from the step above; `ask_first: false` there turns this step off.)
<!-- oprim:portfolio:end -->

### 4. Gather content
**Exploring:** ask only for the Why now (and Owner, optional). Skip the rest of step 4, steps 4a and 4b; in step 5 keep every other section as its template placeholder (shown in angle brackets) — don't fabricate content.

**Decided:** ask: Owner, Review date (YYYY-MM-DD), Why now, Alternatives considered, Expected outcomes (metric: baseline → target in timeframe), Kill criteria / rollback trigger, PDR links (optional). The kill criterion is required: if the user can't give one, offer to capture the bet as exploring instead — `oprim validate` fails a decided bet whose kill criterion is missing or still a placeholder.

Then ask about reversibility:
- "Is this a **2-way door** (reversible — easy to undo, safe to try) or a **1-way door** (hard to reverse — requires high confidence)?"

Then ask about each of the four risk dimensions (Low / Medium / High + short rationale):
- "**Value risk**: Will users/customers actually use or buy this? (Low / Medium / High — and why?)"
- "**Usability risk**: Can users figure out how to use it without help? (Low / Medium / High — and why?)"
- "**Feasibility risk**: Can we build this with our current skills, time, and technology? (Low / Medium / High — and why?)"
- "**Business viability risk**: Does this solution work for the business (revenue, legal, ops)? (Low / Medium / High — and why?)"

### 4a. Link objectives (only where a portfolio exists)
This step applies only if `oprim/config.yaml` has `mode: portfolio`, or `oprim context list` labels at least one registered source `portfolio`. Otherwise skip it and leave the `- Objectives:` line out of the file in step 5.
List the available objectives — this workspace's `oprim/objectives/OBJ-NNN-*.md` and/or the portfolio source's (`oprim context --source <name>`), showing only those whose `## Status` is `Active` — and ask: "Which objective(s) does this bet serve? (comma-separated, or Enter for none)". Write each as `OBJ-NNN` when it lives in this workspace and as `<source>:OBJ-NNN` when it lives in the portfolio source. If the user picks none, write `None` (`oprim doctor` will warn that the bet is not linked to any objective).

### 4b. Compute the board position
A new bet joins the end of the backlog. Read the frontmatter of every `oprim/bets/BET-*/bet.md` (not `_closed/`). Take the highest `rank` among bets with `lane: backlog` and add 10; use `10` if the backlog is empty. Ranks are sparse integers — never renumber other bets.

### 5. Write oprim/bets/BET-NNN-<slug>/bet.md
The frontmatter is the bet's whole state (lifecycle, lane, order, dependencies) and is mandatory. For a decided bet write exactly these four keys; for an exploring bet write only `status: exploring` and `blocked_by: []` (no `lane`, no `rank`). The only other allowed key is `outcomes:` (the measurement contract), which the `oprim-criteria` skill adds later — never invent other keys.
```
---
status: decided
lane: backlog
rank: <rank from step 4b>
blocked_by: []
---
# Decision: BET-NNN <title>
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: <today YYYY-MM-DD>
- Owner: <owner>
- Review date: <review date>

## Door type
- [<x if 2-way>] 2-way door (reversible — safe to try, easy to undo)
- [<x if 1-way>] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: <Low / Medium / High> — <rationale>
- **Usability risk**: <Low / Medium / High> — <rationale>
- **Feasibility risk**: <Low / Medium / High> — <rationale>
- **Business viability risk**: <Low / Medium / High> — <rationale>

## Why now
<why-now as bullet list>

## Alternatives considered
<alternatives as bullet list>

## Expected outcomes
<outcomes as bullet list>

## Kill criteria / rollback trigger
<kill criteria as bullet list>

## Links
- PDRs: <PDR-IDs or "None">
- Objectives: <OBJ refs or "None" — only if step 4a applied; omit this line otherwise>
- OpenSpec change: <to be filled when promoted>

## Outcome
```
Leave `## Outcome` empty — KPI reviews (the `oprim-review` skill) append dated entries to it later.

### 6. Do not edit any other file
There is no `sequence.yaml` and no generated view: `oprim status` computes the board from bet frontmatter. If the bet depends on another, put the ID in `blocked_by` (e.g. `blocked_by: [BET-012]`, or `[checkout:BET-012]` for another product — no space after the colon). Moving the bet out of the backlog is `/oprim:sequence`'s job.

### 7. Prompt for optional discovery scaffolding
Ask: "Do you want to scaffold a discovery.md now? (y/N)"
- If "y": write `oprim/bets/BET-NNN-<slug>/discovery.md` from the discovery template (same structure as `oprim/templates/discovery.md`).
- If "n" or Enter: skip silently.

### 8. Report what was created
For an exploring bet, say it is off the board until decided, and that deciding it needs a kill criterion.

## Deciding an exploring bet
When the user asks to decide `BET-NNN` and its frontmatter is `status: exploring`:
1. Read its `## Kill criteria / rollback trigger` section. If it is missing, empty, or only a template placeholder (a line in angle brackets such as `- <condition and action>`), **refuse**: name the `## Kill criteria / rollback trigger` section, ask the user to fill it in (offer to help draft it), and leave the file unchanged.
2. Otherwise compute the board position as in step 4b and change the frontmatter, in one edit, to `status: decided`, `lane: backlog`, `rank: <highest backlog rank + 10, or 10>` — keeping `blocked_by` and any `outcomes:` as they are. Change nothing else.
3. Report the bet's new lane and rank.
