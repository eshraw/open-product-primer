# oprim-why reference

## The bet file

A bet lives at `oprim/bets/BET-NNN-<slug>/bet.md` while open and at `oprim/bets/_closed/BET-NNN-<slug>/` once closed. Its frontmatter is its whole state, and the board is computed from it. There is no `sequence.yaml`, no generated view and no registry, so a normal action edits exactly one file.

```
---
status: decided            # exploring | decided | done | killed
lane: backlog              # now | next | later | backlog — only while decided
rank: 30                   # sparse integer, lower first — only while decided
blocked_by: []             # bet IDs; another product's as checkout:BET-012 (no space)
outcomes: [...]            # optional, see Outcomes
---
```

Never add any other key. An **exploring** bet has `status: exploring` and `blocked_by: []`, with no `lane` and no `rank`: it is off the board. A closed bet has no `lane` and no `rank`.

**Next ID.** Look in both `oprim/bets/` and `oprim/bets/_closed/` for directories named `BET-(\d+)(-…)?`. Use the highest number + 1, zero-padded to 3 digits (`001` if there are none).

**Slug.** Lowercase the title, turn every non-letter/digit into `-`, collapse repeated hyphens, trim them from the ends, then cut to 40 characters at the last hyphen.

**End of backlog.** Take the highest `rank` among open bets with `lane: backlog` and add 10, or use `10` if there are none. Never renumber other bets.

Body template:
```
# Decision: BET-NNN <title>
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: <today YYYY-MM-DD>
- Owner: <owner>
- Review date: <YYYY-MM-DD>

## Door type
- [ ] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: <Low / Medium / High> — <rationale>
- **Usability risk**: <Low / Medium / High> — <rationale>
- **Feasibility risk**: <Low / Medium / High> — <rationale>
- **Business viability risk**: <Low / Medium / High> — <rationale>

## Why now
- <why now>

## Alternatives considered
- <alternative — why rejected>

## Expected outcomes
- <metric: baseline → target in timeframe>

## Kill criteria / rollback trigger
- <condition and action>

## Links
- PDRs: <PDR-IDs or None>
- OpenSpec change: <to be filled when promoted>

## Outcome
```

## Explore
This step is read-only: it never writes a `bet.md`.
1. Ask for the problem or opportunity.
2. List related PDRs (see SKILL.md), plus bets open or closed whose title or `## Why now` mention the keywords. Mark which are exploring ideas. Flag a closed bet with a similar problem: this ground may have been covered before.
3. Ask for the candidate framings. For each, get a one-line description and its main tradeoff or risk.
4. Compare them side by side. Don't recommend one unless asked. Once the user converges, hand off to **Create a bet**.

## Create a bet
With MCP, call `create_bet` with the gathered fields. It assigns the ID, slug and rank. Without MCP, write the file yourself as below.

1. Ask whether this is an **exploring** idea (title and why-now only, off the board) or a **decided** bet (on the board). A thought not yet worth a bet can go as a line in `oprim/inbox.md`.
2. **Title**: verb + object [for context]. If it has fewer than 4 words or fewer than 25 characters, warn that it may be too vague, suggest a rewording, and ask whether to keep it.
3. **Exploring**: ask for the Why now (and Owner, optional). Keep every other section as its placeholder.
4. **Decided**: ask for Owner, Review date, **Why now**, Alternatives considered, **Expected outcomes** (metric: baseline → target in timeframe), **Kill criteria / rollback trigger**, and PDR links. Then ask about the door type (2-way or 1-way) and each of the four risks (Low/Medium/High, with a reason).
   - **Gate:** a bet may be written as `status: decided` only when its why now, expected outcome and kill criterion are all filled with real content, not placeholders. If any is missing, ask for it. If the user can't give one, offer to save the bet as exploring instead. `oprim validate` fails a decided bet whose kill criterion is missing or a placeholder.
5. **Objectives**: only if `mode: portfolio`, or `oprim context list` labels a source `portfolio`. List Active objectives (`oprim/objectives/OBJ-*.md`, or the portfolio source's) and ask which ones the bet serves. Add a `- Objectives: OBJ-NNN` line to `## Links`, with `<source>:OBJ-NNN` for the portfolio's, or `None`. Otherwise leave the line out.
6. Write `oprim/bets/BET-NNN-<slug>/bet.md`. A decided bet gets `status: decided`, `lane: backlog`, `rank: <end of backlog>` and `blocked_by: [...]`. Edit no other file.
7. Ask whether to scaffold `discovery.md` (from `oprim/templates/discovery.md`).
8. Report the ID and path. For an exploring bet, say that it is off the board until decided, and that deciding it needs a kill criterion.

## Decide an exploring bet
1. Read its `## Kill criteria / rollback trigger`, `## Why now` and `## Expected outcomes`. If any is missing, empty or only placeholders (lines in angle brackets), **refuse**: name the section, offer to help draft it, and leave the file unchanged.
2. Otherwise, in one frontmatter edit, set `status: decided`, `lane: backlog` and `rank: <end of backlog>`. Keep `blocked_by` and `outcomes`. With MCP, use `update_bet { id, status: decided, lane: backlog, rank }`.

## PDR
1. Ask for the title. The ID is the highest `PDR-(\d+)-` number in `oprim/decisions/` + 1, zero-padded to 3 digits. The path is `oprim/decisions/PDR-NNN-<slug>.md`.
2. Ask for the context, the decision, alternatives (and why each was rejected), consequences (positive, trade-offs, follow-ups), evidence, related bets and OpenSpec changes, and any PDR it supersedes.
3. Write:
```
# PDR-NNN: <title>

## Status
Proposed

## Context
## Decision
## Alternatives considered
## Consequences
- Positive:
- Trade-offs:
- Follow-ups:
## Evidence
## Related
- Bets:
- OpenSpec:
- Supersedes: <PDR-ID or None>
```
4. If it supersedes a PDR, set that PDR's Status to `Superseded by PDR-NNN`.

## Sequence the board
The board groups open decided bets by `lane`, sorted by `(rank, id)`. `oprim status --json` (or the MCP `status` tool) prints it. Without those, read the frontmatter of every `oprim/bets/BET-*/bet.md`, skipping `_closed/`.

1. **Triage**: compare the `now` count with `sequencing.wip_limits.now` in `oprim/config.yaml`. Suggest moves in this order, naming each bet, its lanes and the reason:
   1. Over the WIP limit: defer the extras.
   2. Now bets whose `blocked_by` names a bet that is still open: defer them until the blocker closes. A closed blocker counts as resolved.
   3. A free Now slot and a Next bet with no open blockers: pull that bet in.
   4. Missing PDRs: a bet whose `PDRs:` line names a file that doesn't exist.
2. **Validate a move to `now`**: it must stay within WIP, have no open blockers, and every PDR it names must exist. If any check fails, say which one and suggest the nearest valid move.
3. **Pick a rank**: between two neighbours, use a free integer between their ranks (between 10 and 20, use 15). To go first, use less than the lowest rank; to go last, the highest + 10; in an empty lane, 10. Renumber a lane in steps of 10 only if there is no free integer, and say so, because that edits other bets.
4. Show `Before: BET-005 lane: next rank: 20` / `After: … lane: now rank: 10` and confirm. Then change only that bet's `lane:` and `rank:` (a bare integer). With MCP, use `update_bet { id, lane, rank }`.

## Outcomes
The `outcomes:` block in the bet's frontmatter is its measurement contract. `oprim measure` and KPI reviews read it. Never create `criteria.yaml`.
1. Find the open bet. If there is none, suggest **Create a bet**.
2. Per metric, ask for: id (snake_case), name, baseline, target, timeframe, launch date (YYYY-MM-DD or TBD) and segment (optional). Then the source:
   - `amplitude`: event, aggregation (`unique_users` | `event_count` | `property_sum`), denominator_event.
   - `bigquery`: table, metric_column, filter, aggregation (`sum` | `count` | `count_distinct` | `avg`), denominator_query.
   - `databricks`: the same fields as `bigquery`, with `table` as `catalog.schema.table`.
   - Warehouse sources need their SDK in the project (`npm i -D @google-cloud/bigquery` or `npm i -D @databricks/sql`) and credentials in the environment (`GOOGLE_APPLICATION_CREDENTIALS`; `DATABRICKS_HOST`, `DATABRICKS_HTTP_PATH`, `DATABRICKS_TOKEN`). Without them `oprim measure` reports the metric as pending. If your agent has its own connector to the warehouse, it can run the generated `measurements/<source>-<id>.sql` instead and record the actual in a KPI review.
   - `manual`: no definition. Use it only when no analytics source can measure the metric (e.g. a count of commands). `oprim measure` reports it as pending; record the actual in a KPI review.
```yaml
outcomes:
  - id: <metric_id>
    name: "<Metric name>"
    baseline: <number>
    target: <number>
    timeframe: "<N> days post-launch"
    launch_date: "<YYYY-MM-DD>"   # or null while TBD
    source:
      type: amplitude
      definition: { event: <event>, aggregation: unique_users, denominator_event: null }
    segment: null
```
3. Edit only the frontmatter: append to an existing `outcomes:` list, or add the block after the existing keys. Never change other keys or the body. Then confirm the frontmatter still parses (`oprim validate`). Ask whether to add another metric.

## KPI review
1. Find the bet, open or closed. Read its `outcomes:` to pre-fill each metric's name, baseline and target. If there are none, the table starts empty: suggest **Outcomes**.
2. If `measurements/run-*.yaml` exists in the bet folder, offer the newest run's actuals as defaults and note its date. Otherwise ask for each actual (a number or `pending`). The status is `hit` if actual ≥ target, `missed` if it is below, and `pending` otherwise. With MCP, the `measure` tool produces a run.
3. Ask for the reviewer and decision-quality notes. Append to the end of `## Outcome` (add the section if it is missing), leaving everything else unchanged:
```markdown
### YYYY-MM-DD KPI review

**Reviewed by:** <reviewer>
**Actuals from run:** YYYY-MM-DD  ← only when a run was used

| Metric | Baseline | Target | Actual | Status |
|--------|----------|--------|--------|--------|

#### Decision quality
<notes>

#### Actions
- [ ] Record the verdict: close the bet as done or killed
- [ ] Update affected PDRs
- [ ] Re-sequence impacted bets
```

## Close a bet
With MCP, call `close_bet { id, status }`. It does all of the steps below and refuses on a problem. Without MCP:
1. Normalize the ID (`5`, `bet-005` → `BET-005`). Find exactly one open directory `oprim/bets/BET-NNN[-<slug>]/`. If several match, report the ambiguity. If none match, say it may already be closed. In both cases change nothing.
2. Ask: done (shipped) or killed? The default is done.
3. **Warn** about, and ask before proceeding past:
   - open bets whose `blocked_by` names it (don't edit them: a closed blocker counts as satisfied);
   - its spec-delta requirement headers that also appear in another open bet's delta for the same capability (last write wins);
   - unchecked `- [ ]` items in its `tasks.md`.
4. **Fold spec deltas** (done only; killed bets keep their deltas unfolded). For each `specs/<capability>/spec.md`:
   - With `specs.layout: modules` in `oprim/config.yaml`, a capability may also be `specs/<module>/<capability>/`; fold it into the same path under `oprim/specs/`. Stop, before writing anything, if a delta is nested without that setting, is nested deeper, or would make a folder in `oprim/specs/` both a capability (it has a `spec.md`) and a module (its subfolders do).
   - Read the `## ADDED/MODIFIED/REMOVED Requirements` blocks: each `### Requirement:` or `### Rule:` up to the next `###`/`## ` header. Rules (invariants) match by their `INV-<TAG>-<NN>` ID; requirements match by their leading `<TAG>-<NN>` ID (uppercase, two or more digits, e.g. `SEA-01`) when they have one, otherwise by header text, ignoring case and whitespace. Merge repeated sections.
   - Current truth is `oprim/specs/<capability>/spec.md`: a preamble, then an optional `## Invariants`, then one flat `## Requirements` section. A legacy file holds `## ADDED/MODIFIED Requirements` sections: treat their blocks as current, and ignore a legacy REMOVED section.
   - If the file doesn't exist: an all-ADDED delta creates it, keeping the delta's title, Purpose and any other `## ` section. Any MODIFIED or REMOVED entry is an error, so stop.
   - Count first: if there are more `### Requirement:`/`### Rule:` lines than blocks you parsed, stop and report it.
   - Also stop, before writing anything, if: a delta requirement sits outside the three sections; current truth or the delta names the same ID or header twice (REMOVED once plus ADDED once is fine); an ADDED entry already exists; or a MODIFIED or REMOVED entry has no match.
   - ADDED appends; MODIFIED replaces the matching block whole; REMOVED deletes it. Keep everything else, and the preamble byte-for-byte. If the file has no preamble, take the delta's. Otherwise report each title or `## ` section of the delta that you leave out.
   - Write it in canonical form. `oprim validate --diff BET-NNN` previews the same fold.
5. In `bet.md`, set `status: done` (or `killed`) and delete the `lane:` and `rank:` lines. Edit nothing else.
6. Move the folder: `oprim/bets/<dir>` → `oprim/bets/_closed/<dir>`. Delete nothing.
7. Report the status, the new path and which capabilities were folded.

## Make this workspace citable
Other projects can cite this workspace read-only once it has an identity (`.oprim-context/context.yaml`).
1. If that file already exists, say so and stop.
2. Ask what the workspace covers, and who would reference it. From the answers, draft a one-sentence description under 120 characters (`oprim context list` shows it) and confirm it.
3. Run `oprim context init --description "<text>"`. If the user declines, run it without `--description` and warn that the context will show without a description.
