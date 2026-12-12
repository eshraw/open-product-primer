---
name: oprim-reconcile
description: Detect and fix drift across linked oprim artifacts (PDR, bet, spec)
---

## Step 0: Check relevant product decisions
Invoke the `oprim:context` skill using the Skill tool. If matching PDRs are surfaced, review them before proceeding. If no PDRs match or `oprim/decisions/` is empty, the skill exits silently — continue to Step 1 immediately.

Detect drift across linked oprim artifacts — PDR ↔ bet, bet ↔ criteria, bet ↔ review — and fix it with the user's per-item confirmation. Reconcile never batch-applies a fix; every proposed change is surfaced individually before it's written.

**Interactive prompts:** Use the **AskUserQuestion tool** for every question in this skill — do not write questions as plain text.

## What you're doing

oprim artifacts reference each other (a bet's `## Links` section names PDRs, other bets and specs) but nothing currently checks those references stay valid as artifacts are renamed, moved, or archived. Reconcile is a read-then-confirm-then-write pass over that link graph — it detects drift, proposes a specific fix per item, and only writes a fix the user confirms. This is distinct from `oprim doctor`, which reports sequencing-board and skill-drift issues but never writes a fix itself.

## Steps

### 1. Scan `bet.md` `## Links` sections
For every `bet.md` under `oprim/bets/` and `oprim/bets/_closed/`, read its `## Links` section and check each reference:
- `PDRs: PDR-NNN, ...` — for each ID (skip "None"), verify a matching `oprim/decisions/PDR-NNN-*.md` exists
- `Notes:` / `Related bets:` `BET-NNN, ...` — for each ID, verify a matching bet directory exists in `oprim/bets/` or `oprim/bets/_closed/`. A `NOTE-NNN` ID is a drift entry of its own: notes are now exploring bets, so the fix is to run `oprim migrate` (which rewrites NOTE IDs) rather than to edit by hand
- `Spec (delta): <path>` — verify the path exists
- `OpenSpec change: <path>` — skip if the value is still a placeholder (e.g. "to be filled when promoted" or "None"); otherwise verify the path exists

Record a drift entry for every reference that fails to resolve: which bet, which link line, which ID/path is missing.

### 2. Check for legacy locations
KPI reviews live as dated entries under each bet's `## Outcome` section and the measurement contract is the bet's `outcomes:` frontmatter block, so they cannot drift from their bet. If `oprim/notes/`, `oprim/reviews/` or any bet `criteria.yaml` still exists, record one drift entry for it whose fix is to run `oprim migrate`.

### 3. (Reserved)
Nothing to scan: reviews and criteria travel inside `bet.md`.

### 4. Report detected drift
If no drift was found in steps 1–2, report "No drift detected across PDR/bet/spec links" and stop.

Otherwise, list every drift entry found:

**Detected drift:**
- BET-NNN `## Links`: `PDRs` references PDR-XXX, which does not exist at `oprim/decisions/PDR-XXX-*.md`
- `oprim/notes/` still exists — run `oprim migrate`

### 5. Propose and confirm a fix, one item at a time
For each drift entry, propose a specific fix:
- A dangling PDR/Notes ID in a `## Links` line → propose removing that ID from the comma-separated list (or replacing the line with "None" if it was the only entry)
- A `Spec (delta)` or `OpenSpec change` path that no longer resolves → propose removing that link line entirely
- A legacy `oprim/notes/`, `oprim/reviews/` or `criteria.yaml` → propose running `oprim migrate`; never move or rewrite those files by hand

Ask: "Apply this fix? (y/N)" for each entry individually.
- If confirmed: apply only that fix to the relevant file, then move to the next drift entry.
- If declined: leave the artifact unchanged and move to the next drift entry.

### 6. Report what was fixed
Summarize: how many drift entries were found, how many fixes were applied, how many were declined or left for manual follow-up.
