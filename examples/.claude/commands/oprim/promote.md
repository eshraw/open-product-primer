---
name: "OPRIM: Promote"
description: Promote a decided bet into a capability spec
category: Workflow
tags: [workflow, primer]
---

Promote a decided bet into a capability spec.


Promote a decided bet into a capability spec. Only a `BET-` ID is accepted.

**Input**: Specify a bet ID (e.g., `/oprim:promote BET-042`) or omit to be prompted.

### 0. Check the ID prefix
- `BET-` → **A. Bet → native oprim spec**
- `NOTE-` → report "Notes are now exploring bets — run `oprim migrate` to convert `oprim/notes/`, then promote the resulting BET ID once it is decided" and stop. Change no file.
- Anything else → report "Unrecognized ID prefix — expected BET-" and stop. Do not silently do nothing.

## A. Bet → native oprim spec

1. **Locate the bet** — read `oprim/bets/BET-XXX/bet.md`
2. **Validate status** — the bet must be open: `status: decided` in its frontmatter, directly under `oprim/bets/` (a bet in `oprim/bets/_closed/` cannot be promoted). If it is `status: exploring`, refuse: say it must be decided first (the `oprim-bet` skill — which requires a filled-in `## Kill criteria / rollback trigger`), and change no file
3. **Check authority boundary** — confirm primer artifact owns why/order/outcome only
4. **Generate the native spec delta(s)** — for each capability listed under the bet's `## Capabilities` section (or a single capability derived from the bet title if none is listed), invoke the `oprim-spec` skill with this bet as context to write `oprim/bets/BET-XXX/specs/<capability>/spec.md` — a delta using `## ADDED`/`## MODIFIED`/`## REMOVED Requirements` headers reflecting the bet's why/outcome. No OpenSpec change directory is created and OpenSpec need not be installed. Nothing is written to `oprim/specs/<capability>/spec.md` (current truth) at promote time — that only happens when this bet is archived.
5. **Link artifacts** — add `- Spec (delta): oprim/bets/BET-XXX/specs/<capability>/spec.md` (one line per capability) to the `bet.md` `## Links` section
6. **Keep the outcomes with the bet** — the measurement contract stays in the bet's `outcomes:` frontmatter; the spec delta never copies it
7. **Report** — show what was created and linked, and note that merge-on-archive will fold the delta into `oprim/specs/` when the bet archives
