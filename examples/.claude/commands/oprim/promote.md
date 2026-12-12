---
name: "OPRIM: Promote"
description: Promote a note into a bet, or a prioritized bet into a capability spec
category: Workflow
tags: [workflow, primer]
---

Promote a note into a bet, or a prioritized bet into a capability spec.


Promote an atomic note into a bet, or a prioritized bet into a capability spec. The promotion path is determined solely by the prefix of the ID argument — there is no separate command for each.

**Input**: Specify an ID (e.g., `/oprim:promote BET-042` or `/oprim:promote NOTE-005`) or omit to be prompted.

### 0. Determine the promotion path from the ID prefix
- `BET-` → **A. Bet → native oprim spec**
- `NOTE-` → **B. Note → Bet**
- Anything else → report "Unrecognized ID prefix — expected BET- or NOTE-" and stop. Do not silently do nothing.

## A. Bet → native oprim spec

1. **Locate the bet** — read `oprim/bets/BET-XXX/bet.md`
2. **Validate status** — the bet must be open: `status: decided` in its frontmatter, directly under `oprim/bets/` (a bet in `oprim/bets/_closed/` cannot be promoted)
3. **Check authority boundary** — confirm primer artifact owns why/order/outcome only
4. **Generate the native spec delta(s)** — for each capability listed under the bet's `## Capabilities` section (or a single capability derived from the bet title if none is listed), invoke the `oprim-spec` skill with this bet as context to write `oprim/bets/BET-XXX/specs/<capability>/spec.md` — a delta using `## ADDED`/`## MODIFIED`/`## REMOVED Requirements` headers reflecting the bet's why/outcome. No OpenSpec change directory is created and OpenSpec need not be installed. Nothing is written to `oprim/specs/<capability>/spec.md` (current truth) at promote time — that only happens when this bet is archived.
5. **Link artifacts** — add `- Spec (delta): oprim/bets/BET-XXX/specs/<capability>/spec.md` (one line per capability) to the `bet.md` `## Links` section
6. **Copy criteria** — if `oprim/bets/BET-XXX/criteria.yaml` exists, note it alongside the spec link
7. **Report** — show what was created and linked, and note that merge-on-archive will fold the delta into `oprim/specs/` when the bet archives

## B. Note → Bet

1. **Locate the note** — read `oprim/notes/NOTE-XXX-<slug>.md`
2. **Assign the next BET ID** — scan both `oprim/bets/` and `oprim/bets/_closed/` for directories matching `BET-(\d+)(-[^/]*)?`, max+1 zero-padded to 3 digits (default 001) — same convention `oprim-bet` uses
3. **Derive the slug** from the note's title (lowercase, non-alphanumeric → hyphen, collapse/trim hyphens, truncate to 40 chars at a hyphen boundary)
4. **Draft the bet** — write `oprim/bets/BET-NNN-<slug>/bet.md` from the standard bet structure, pre-filling only `## Why now` from the note's body. Leave `Alternatives considered`, `Expected outcomes`, and `Kill criteria / rollback trigger` as template placeholders — draft from the note, don't fabricate content it doesn't support. Ask for `Owner` and `Review date`; default `Date` to today (no `- Decision:` line — state lives in the frontmatter set in the next step).
5. **Place the new bet on the board** — give its `bet.md` the frontmatter `status: decided`, `lane: backlog`, `rank: <highest backlog rank + 10, or 10>`, `blocked_by: []` — the frontmatter is what places it on the board; no other file is edited
6. **Link back** — add `Bets: BET-NNN` to the note (creating or extending its `## Bets` section)
7. **Report** — show the new bet's path and flag that `Alternatives considered`, `Expected outcomes`, and `Kill criteria` still need authoring before this bet can itself be promoted
