<!-- oprim:start -->

## oprim workflows

### Bet authoring (oprim-bet)
Create a new bet in `oprim/bets/`; its `bet.md` frontmatter places it on the board (no other file is edited).
A bet is **exploring** (`status: exploring`: an idea — title + why now only, no `lane`/`rank`, off the board) or **decided** (on the board, needs a real kill criterion). Throwaway thoughts can go as a line in `oprim/inbox.md` (never validated).

0. Ask: capture an exploring idea or a decided bet? (To decide an existing exploring bet, see step 10.)

1. Show naming tip: "verb + object [for context] — e.g. 'Improve bet naming for scannability'"
2. Ask for the bet title. Validate: fewer than 4 words OR fewer than 25 chars → warn, suggest reformulation, ask "Proceed anyway? (y/N)".
3. Assign next BET ID: scan `oprim/bets/BET-(\d+)` and `oprim/bets/_closed/BET-(\d+)` dirs, max+1 zero-padded to 3 digits (default 001).
4. Check `oprim/` exists — stop if not, advise `oprim init`; if `oprim/sequence.yaml` or `oprim/bets/pending/` exists, stop and advise `oprim migrate`.
4b. Read `oprim/config.yaml`'s `rules.bet` — if non-empty, apply it as additional guidance and reflect it in the generated content; if empty, behavior is unchanged.
5. Exploring: gather only why now (owner optional) and keep every other section as its `<placeholder>`; skip 5b. Decided: gather owner, review date (YYYY-MM-DD), why now, alternatives, expected outcomes, kill criteria (required — if there is none, offer exploring instead), PDR links.
5b. Only if `oprim/config.yaml` has `mode: portfolio` or `oprim context list` labels a registered source `portfolio`: ask which Active objective(s) the bet serves and add `- Objectives: OBJ-NNN` (local) or `<source>:OBJ-NNN` (portfolio source), or `None`, to `## Links`; otherwise omit that line.
6. Write `oprim/bets/BET-NNN-<slug>/bet.md` starting with the mandatory frontmatter — decided: `status: decided`, `lane: backlog`, `rank: <highest backlog rank + 10, or 10>`, `blocked_by: []`; exploring: `status: exploring`, `blocked_by: []` only — then all fields (no `- Decision:` line), ending with an empty `## Outcome` section (KPI reviews append to it).
7. Edit no other file — there is no `sequence.yaml`; `oprim status` computes the board from frontmatter.
8. Ask: "Scaffold a discovery.md now? (y/N)" — if "y", write `oprim/bets/BET-NNN-<slug>/discovery.md`.
9. Report what was created.
10. Deciding an exploring bet: refuse — naming `## Kill criteria / rollback trigger` and changing nothing — while that section is missing or only a `<placeholder>`; otherwise set `status: decided`, `lane: backlog`, `rank: <highest backlog rank + 10, or 10>` in one edit and change nothing else.

### Criteria authoring (oprim-criteria)
Create or append to the `outcomes:` block in the frontmatter of `oprim/bets/BET-NNN-<slug>/bet.md` (the bet's measurement contract). Never write a `criteria.yaml`.

1. Ask which bet (e.g. BET-042). Verify it is open under `oprim/bets/` — if not found, stop and advise the `oprim-bet` skill.
2. Gather: metric ID (snake_case), name, baseline, target, timeframe, launch date, segment.
3. Ask source type (amplitude / bigquery).
   - Amplitude: event, aggregation (unique_users/event_count/property_sum), denominator_event.
   - BigQuery: table, metric_column, filter, aggregation, denominator_query.
4. Entry keys: `id`, `name`, `baseline`, `target`, `timeframe`, `launch_date`, `source: { type, definition }`, `segment`. If `outcomes:` exists, append to it (never overwrite prior entries); if not, add it after the existing frontmatter keys. Change no other key and nothing below the frontmatter.
5. Ask if adding more metrics.
6. Report what was created.

### PDR authoring (oprim-pdr)
Create a new Product Decision Record in `oprim/decisions/`.

1. Ask for decision title.
2. Assign next PDR ID: scan `oprim/decisions/PDR-(\d+)-`, max+1 zero-padded to 3 digits (default 001).
2b. Read `oprim/config.yaml`'s `rules.pdr` — if non-empty, apply it as additional guidance and reflect it in the generated content; if empty, behavior is unchanged.
3. Gather: context, decision, alternatives, consequences, evidence, related bets/specs.
4. Ask if superseding an existing PDR.
5. Write `oprim/decisions/PDR-NNN-<slug>.md`. If superseding, update old PDR Status.
6. Report what was created.

### KPI review (oprim-review)
Append a dated KPI review entry under the `## Outcome` section of the bet's `bet.md` (open or closed). Never write to `oprim/reviews/`.

1. Ask which bet (e.g. BET-042) and find it in `oprim/bets/` or `oprim/bets/_closed/`.
1b. Read `oprim/config.yaml`'s `rules.review` — if non-empty, apply it as additional guidance and reflect it in the generated content; if empty, behavior is unchanged.
2. Read the `outcomes:` frontmatter block for pre-fill (none → empty table; advise the `oprim-criteria` skill). Check the bet's `measurements/` for `run-*.yaml` — offer the most recent run's actuals as defaults.
3. Otherwise ask for each metric's actual value.
4. Status: actual >= target → hit; actual < target → missed; not provided → pending.
5. Ask reviewer name and decision quality notes.
6. Append `### YYYY-MM-DD KPI review` (reviewer, metric table, `#### Decision quality`, `#### Actions` checklist: record the verdict done/killed, update PDRs, re-sequence bets) at the end of `## Outcome` (create the section at the end of the file if absent). Leave earlier entries and the rest of the file unchanged.
7. Report what was appended.

### Bet archiving (oprim-archive)
Close a bet (done or killed) — edits only its own `bet.md`, then moves it to `oprim/bets/_closed/`.

1. Ask for bet ID (accept bet-005, 005, 5, BET-005 — normalize to BET-NNN), and whether it shipped (done, default) or was killed.
2. Verify the open bet directory `oprim/bets/BET-NNN[-<slug>]/` exists (stop and advise `oprim migrate` if `oprim/sequence.yaml` exists).
3. Check other open bets' frontmatter for a `blocked_by` that names the target bet — warn if found (do not edit them; a closed blocker counts as satisfied). Also check other open bet dirs for delta specs against the same requirement (matching `### Requirement:` headers, whitespace-insensitive) — warn if an overlap is found. Also check the bet's `tasks.md` (if present) for unchecked `- [ ]` items — warn with the count if any remain. Ask "Archive anyway? (y/N)" if any warning fires.
4. If the bet shipped and `oprim/bets/BET-NNN…/specs/` exists, fold each capability's `## ADDED`/`## MODIFIED`/`## REMOVED Requirements` delta into `oprim/specs/<capability>/spec.md` (matching `### Requirement:` blocks by header and `### Rule:` invariants by their `INV-<TAG>-<NN>` ID; create the current-truth file if the delta is entirely ADDED). Keep the preamble (title, `## Purpose`) and every requirement the delta doesn't MODIFY/REMOVE — including ones under legacy `## ADDED`/`## MODIFIED Requirements` headings in current truth — and write the result as preamble + `## Invariants` (only if any) + one `## Requirements` section. Stop without writing if current truth has `### Requirement:` or `### Rule:` headers you couldn't place — last-write-wins on overlaps, no 3-way merge. Skip this step entirely if no `specs/` dir is present.
5. In its `bet.md` frontmatter set `status: done` (or `killed`) and delete `lane:` and `rank:`.
6. Move directory: `oprim/bets/BET-NNN… → oprim/bets/_closed/BET-NNN…` (no board file to update).
7. Report what was done.

### Sequencing board (oprim-sequence)
Validate the primer sequencing board. It is computed from open bets' `bet.md` frontmatter (`lane`, `rank`, `blocked_by`) — no board file exists.

1. **Read board** — group open bets (`oprim/bets/BET-*/bet.md`, not `_closed/`) by `lane`, sorted by `rank` then ID (or run `oprim status --json`); stop and advise `oprim migrate` if `oprim/sequence.yaml` exists
2. **Check WIP limits** — compare the `now` count against `sequencing.wip_limits.now` in `oprim/config.yaml`
3. **Validate blockers** — for each bet in `now`, confirm every `blocked_by` entry names a closed bet (under `oprim/bets/_closed/`) or is absent
4. **Validate PDR preconditions** — confirm every PDR on the bet's `## Links` `PDRs:` line exists in `oprim/decisions/`
5. **Report violations** — list any WIP excess, unresolved blockers, or missing PDRs
6. **Suggest moves** — recommend bets to defer to `next` or `later` to resolve violations
7. **Apply a confirmed move** — edit only the moved bet's `lane:`/`rank:` frontmatter; ranks are sparse integers (between 10 and 20 → 15), so no other bet's file changes


### Problem exploration (oprim-explore)
Investigate a problem or opportunity and compare candidate framings, before any decision artifact is written. Read-only and non-committal — never writes a `bet.md`.

1. Ask for the problem or opportunity (a sentence or two).
2. Surface related PDRs: scan `oprim/decisions/PDR-*.md`, extract keywords from the problem statement, list matches by filename/title/body relevance.
3. Surface related ideas: scan open bets with `status: exploring` in their `bet.md` frontmatter the same way.
4. Surface related bets: scan `oprim/bets/` and `oprim/bets/_closed/` for bets with similar titles or "Why now" content — flag closed matches explicitly, since they may mean this ground has been covered before.
5. Ask for candidate approaches/framings (description + main tradeoff each) and present them side by side without recommending one, unless asked.
6. Report what was surfaced and, if the user has converged on a candidate, tell them to run `/oprim:bet` to draft the decision — explore does not create the bet itself.


### Artifact reconciliation (oprim-reconcile)
Detect and fix drift across linked oprim artifacts (PDR ↔ bet, bet ↔ bet, bet ↔ spec). Never batch-applies a fix — every proposed change is confirmed individually before being written.

1. Scan every `bet.md` under `oprim/bets/` and `oprim/bets/_closed/`: check each `## Links` reference (PDRs, Notes / Related bets as BET IDs, Spec (delta), OpenSpec change); a leftover `NOTE-NNN` ID points at `oprim migrate` actually resolves to an existing file/path.
2. If `oprim/notes/`, `oprim/reviews/` or a bet `criteria.yaml` still exists, record one drift entry whose fix is `oprim migrate` (reviews and outcomes now live in `bet.md`).
3. If nothing is found, report "No drift detected" and stop.
4. Otherwise, list every drift entry, propose a specific fix per entry (e.g. remove a dangling ID from a `## Links` line), and ask "Apply this fix? (y/N)" one item at a time — apply only confirmed fixes.
5. Report how many drift entries were found, fixed, and left unresolved.


<!-- oprim:end -->
