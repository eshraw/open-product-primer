---
name: oprim-review
description: Append a dated KPI review entry under a bet's Outcome section, pre-filled from its outcomes block with actuals gathered from the user
---

## Step 0: Check relevant product decisions
Invoke the `oprim:context` skill using the Skill tool. If matching PDRs are surfaced, review them before proceeding. If no PDRs match or `oprim/decisions/` is empty, the skill exits silently — continue to Step 1 immediately.

Append a KPI review to the bet's own `bet.md`, as a dated entry under its `## Outcome` section. A closed bet then reads why → result → verdict in one file. Never write a file under `oprim/reviews/` (that directory is retired; `oprim migrate` folds old reviews into `bet.md`).

**Interactive prompts:** Use the **AskUserQuestion tool** for every question in this skill — do not write questions as plain text.

## Steps

### 1. Identify the bet
If not provided, ask: "Which bet are you reviewing? (e.g. BET-042)"
Find its directory, open (`oprim/bets/BET-NNN[-<slug>]/`) or closed (`oprim/bets/_closed/BET-NNN[-<slug>]/`). If none is found, report that and stop.

### 1b. Check for custom rules
Read `oprim/config.yaml`. If it has a non-empty `rules.review` value, treat it as additional guidance from the team — factor it into the questions you ask in step 4 and reflect it in the generated review content. If `rules.review` is absent or empty, skip this step; behavior is unchanged.

### 2. Load the outcomes block and check for a run result

Read the `outcomes:` list in the bet's `bet.md` frontmatter (pre-fills each metric's name, baseline and target).
If there is none: tell the user the metric table will be empty, advise adding metrics by hand or running the `oprim-criteria` skill first, and continue.

**Check for measurement run result:** Scan the bet's `measurements/` directory for files matching `run-*.yaml` (written by `oprim measure`). If any exist, sort by filename (date-based) and read the most recent.

**If a run result exists:** offer its actuals and statuses as the defaults for every metric — the user can accept or override each. Note the run date — include "Actuals from run: YYYY-MM-DD" in the entry.

**If no run result exists:** proceed to step 3 to gather actuals manually.

### 3. Gather actuals per metric (when no run result, or the user overrides it)
For each metric show name/baseline/target and ask: "What was the actual result? (number or 'pending')"

Status logic:
- actual >= target → `hit`
- actual < target → `missed`
- 'pending' or not provided → `pending`

### 4. Get review metadata
Ask: reviewer name, decision quality notes.

### 5. Append the entry under `## Outcome`
Use today's date. If `bet.md` has no `## Outcome` section, add one at the end of the file first. Append the entry at the end of the `## Outcome` section, after any earlier entries — leave earlier entries and every other part of the file (frontmatter included) unchanged:
```markdown
### YYYY-MM-DD KPI review

**Reviewed by:** <reviewer>
**Actuals from run:** YYYY-MM-DD  ← include only when a run result was used

| Metric | Baseline | Target | Actual | Status |
|--------|----------|--------|--------|--------|
| <name> | <baseline> | <target> | <actual> | <status> |

#### Decision quality
<notes>

#### Actions
- [ ] Record the verdict: close the bet as done or killed (the `oprim-archive` skill)
- [ ] Update affected PDRs
- [ ] Re-sequence impacted bets
```

### 6. Report what was appended
