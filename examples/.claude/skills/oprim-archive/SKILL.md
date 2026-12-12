---
name: oprim-archive
description: Close a bet — sets status done or killed in its bet.md frontmatter, folds any spec deltas under its specs/ directory into oprim/specs/ current truth, and moves it to oprim/bets/_closed/
---

## Step 0: Check relevant product decisions
Invoke the `oprim:context` skill using the Skill tool. If matching PDRs are surfaced, review them before proceeding. If no PDRs match or `oprim/decisions/` is empty, the skill exits silently — continue to Step 1 immediately.

Close a bet: set `status: done` (or `killed`) in its `bet.md` frontmatter, merge its spec deltas into current truth (if present, and only when it shipped), and move it to `oprim/bets/_closed/`. Closing a bet edits no other bet's file.

**Interactive prompts:** Use the **AskUserQuestion tool** for every question in this skill — do not write questions as plain text.

## Steps

### 1. Get the bet ID

If provided as an argument (e.g., `/oprim:archive BET-005`), use it directly.

If not provided, ask: "Which bet ID would you like to archive? (e.g., BET-005)"

Normalize the input: accept `bet-005`, `005`, `5`, or `BET-005` — always treat as `BET-NNN` zero-padded to 3 digits.

### 1b. Done or killed?

Unless the context already says (e.g. the linked OpenSpec change was just archived, which means it shipped), ask: "Did BET-NNN ship (done) or was it killed?" Default: done. A **killed** bet keeps its spec deltas unfolded — skip Step 4 for it.

### 2. Resolve the bet directory

If `oprim/sequence.yaml` or `oprim/bets/pending/` exists, the workspace is still on the v3 layout: report "Run `oprim migrate` first" and stop.

Look for the bet directory directly under `oprim/bets/` (open bets) using two patterns:
1. Exact match: `oprim/bets/BET-NNN/` (legacy non-slug format)
2. Slug variant: any directory starting with `BET-NNN-` (e.g., `BET-NNN-<slug>/`)

Use whichever pattern matches. Call this the **resolved directory name**.

If multiple directories match (e.g., both `BET-NNN/` and `BET-NNN-slug/` exist):
- Report: "Ambiguous: found multiple directories for BET-NNN: [list them]. Please archive manually."
- Stop.

If neither pattern matches:
- Report: "Bet BET-NNN was not found among the open bets in oprim/bets/ (it may already be closed in oprim/bets/_closed/). Nothing was changed."
- Stop.

### 3. Check for active dependencies, concurrent spec-delta conflicts, and incomplete tasks.md

Read the frontmatter of every other open bet (`oprim/bets/BET-*/bet.md`, not `_closed/`) and find each one whose `blocked_by` list contains the target bet ID. (There is no `unlocks` field — it is the inverse of `blocked_by`.)

Separately, if `oprim/bets/<resolved-dir>/specs/` exists: for each `<capability>/spec.md` delta file under it, extract every `### Requirement:` header from its `## ADDED`/`## MODIFIED`/`## REMOVED Requirements` sections. Then scan every other open bet directory directly under `oprim/bets/` (excluding the bet being archived and `_closed/`) for a `specs/<capability>/spec.md` file for the same capability; if one exists, extract its `### Requirement:` headers too. Flag any header that matches (whitespace-insensitive) between the archiving bet's delta and another still-active bet's delta as an **overlap**.

Separately, if `oprim/bets/<resolved-dir>/tasks.md` exists: count the number of unchecked `- [ ]` items in it. If one or more remain, flag this as an **incomplete-tasks warning**. If `tasks.md` doesn't exist, or every item is checked (`- [x]`), this contributes nothing to the warning.

If any of blocked_by dependents, delta overlaps, or an incomplete tasks.md are found:
- Show a combined warning listing each dependent entry, each overlapping requirement, and (if applicable) the incomplete-tasks count.

  Example:
  ```
  ⚠ Warning: BET-005 is referenced by open bets:
    - BET-007 (blocked_by: [BET-005])
    - BET-008 (blocked_by: [BET-005, BET-006])
  ⚠ Warning: BET-005's delta for requirement "The system SHALL ..." in capability foo overlaps with active bet BET-009's delta for the same requirement. Archiving BET-005 now applies its version to oprim/specs/foo/spec.md; if BET-009 archives later, its version will overwrite this requirement again (last-write-wins — no 3-way merge is attempted).
  ⚠ Warning: BET-005's tasks.md has 3 unchecked item(s) — implementation may be incomplete.
  ```
- Ask: "Archive BET-NNN anyway? (y/N)"
  - If "n" or Enter: stop, no changes made.
  - If "y": proceed. Do **not** edit the dependent bets: a `blocked_by` entry naming a closed bet counts as satisfied.

If none are found: proceed without warning.

### 4. Fold spec deltas into current truth

If the bet was killed, or `oprim/bets/<resolved-dir>/specs/` does not exist: skip this step entirely and go to Step 5 — archive behavior is unchanged from before spec deltas existed.

Otherwise, for each capability subdirectory under `oprim/bets/<resolved-dir>/specs/` containing a `spec.md`:

1. Read the delta file's `## ADDED Requirements` / `## MODIFIED Requirements` / `## REMOVED Requirements` sections. Each `### Requirement:` or `### Rule:` block runs from its header through its body and any `#### Scenario:` sub-entries, up to the next `### Requirement:`, `### Rule:` or `## ` header. A `### Rule:` block is an **invariant**; it is identified by the `INV-<TAG>-<NN>` ID at the start of its header, not by the rest of the header text.
2. Read `oprim/specs/<capability>/spec.md` if it exists. Current truth is canonically an optional **preamble** (everything above the requirements, e.g. `# <capability> Specification` and `## Purpose`) followed by an optional `## Invariants` section (its `### Rule:` blocks) and a single flat `## Requirements` section. A *legacy* file may instead hold its requirements under `## ADDED Requirements` / `## MODIFIED Requirements` headings: treat every block under those as a current requirement, in file order (if a header appears in both, keep the later MODIFIED block), and ignore blocks under a legacy `## REMOVED Requirements` heading.
   - **If it does not exist:**
     - If the delta is entirely `## ADDED Requirements` (no MODIFIED/REMOVED sections): create `oprim/specs/<capability>/spec.md` with a `## Requirements` header and append each ADDED requirement block beneath it.
     - If the delta contains any MODIFIED or REMOVED requirements: stop before moving anything and report an error — "cannot modify/remove requirement '<header>' in capability <capability> — no current-truth spec exists yet for this capability."
   - **If it does exist:**
     - **Count first.** Count every `### Requirement:` and `### Rule:` line in the file and the blocks you collected above. If you collected fewer than there are header lines (e.g. some sit under a heading you don't recognise), stop before writing or moving anything and report: "cannot fold into oprim/specs/<capability>/spec.md: found <N> requirement headers but parsed <M>".
     - **ADDED**: append the requirement block after the last existing requirement.
     - **MODIFIED**: find the existing `### Requirement:` block whose header text matches the delta's (whitespace-insensitive); replace that entire block (header, body, and scenarios) with the delta's version. If no match is found, treat it as ADDED instead (append) and note this in the final report.
     - **REMOVED**: find and delete the matching block entirely. If no match is found, note this in the final report and continue — nothing to remove.
     - **Invariants** follow the same three rules, matched by INV ID instead of header text, against the `## Invariants` blocks.
     - **Never drop anything else.** Every existing requirement or invariant not explicitly MODIFIED or REMOVED stays, in its original order. The preamble is kept byte-for-byte.
3. Write the updated `oprim/specs/<capability>/spec.md` in the canonical format: preamble, then `## Invariants` with all invariant blocks (only if there is at least one), then `## Requirements`, then all requirement blocks (a legacy file becomes canonical as a side effect). Before writing, check the result has exactly (existing − REMOVED matched + ADDED + unmatched MODIFIED) requirements; if not, stop and report rather than writing. If the `oprim` CLI is available, `oprim validate --diff <BET-ID>` prints the exact same fold as a preview — prefer matching its output.

This fold always overwrites the matched requirement wholesale — it never reconciles two bets' overlapping changes. If a later bet's archive touches the same requirement again, its version simply replaces this one (last-write-wins, confirmed by construction — no 3-way merge).

Track which capabilities were merged (and any no-match notes) for the final report.

### 5. Close the bet in its frontmatter

In `oprim/bets/<resolved-dir>/bet.md`, set the frontmatter `status:` to `done` (or `killed`) and delete the `lane:` and `rank:` lines. Leave `blocked_by` as it is. Edit nothing else in the file.

```
---
status: done
blocked_by: [BET-004]
---
```

### 6. Move the bet directory to `_closed/`

```bash
mkdir -p oprim/bets/_closed
mv oprim/bets/<resolved-dir> oprim/bets/_closed/<resolved-dir>
```

Every file in the directory moves with it; nothing is deleted. There is no `sequence.yaml` to update and no view to regenerate — the board is computed from frontmatter.

### 7. Report what was done

```
## Bet Closed

**Bet:** BET-NNN
**Status:** done | killed
**Moved to:** oprim/bets/_closed/<resolved-dir>/
**Spec deltas merged:** <capability-1>, <capability-2> (omit this line if none were folded)

The bet is preserved in full at the new location.
```
