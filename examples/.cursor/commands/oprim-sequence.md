---
name: /oprim-sequence
id: oprim-sequence
category: Workflow
description: Validate and update the primer sequencing board
---

Validate the primer sequencing board and suggest rebalancing if needed. The board is computed from open bets' `bet.md` frontmatter (`lane`, `rank`, `blocked_by`) — no board file exists.

**Steps**

1. **Read board** — group open bets (`oprim/bets/BET-*/bet.md`, not `_closed/`) by `lane`, sorted by `rank` then ID (or run `oprim status --json`); stop and advise `oprim migrate` if `oprim/sequence.yaml` exists
2. **Check WIP limits** — compare the `now` count against `sequencing.wip_limits.now` in `oprim/config.yaml`
3. **Validate blockers** — for each bet in `now`, confirm every `blocked_by` entry names a closed bet (under `oprim/bets/_closed/`) or is absent
4. **Validate PDR preconditions** — confirm every PDR on the bet's `## Links` `PDRs:` line exists in `oprim/decisions/`
5. **Report violations** — list any WIP excess, unresolved blockers, or missing PDRs
6. **Suggest moves** — recommend bets to defer to `next` or `later` to resolve violations
7. **Apply a confirmed move** — edit only the moved bet's `lane:`/`rank:` frontmatter; ranks are sparse integers (between 10 and 20 → 15), so no other bet's file changes
