---
name: oprim-why
description: Decide why, in what order and with what outcome to build things. Explore a problem, create or decide a bet, record a product decision (PDR), sequence the board, set a bet's outcome metrics, append a KPI review, or close a bet as done or killed. All of it lives in oprim/ files.
---

Use this skill for the **why, order and outcome** side of oprim: bets, PDRs, the board, outcome metrics, KPI reviews and closing bets. Specs and implementation detail are `oprim-how`'s job.

## Before you act
1. **Check the workspace.** If `oprim/` is missing, stop and advise `oprim init`. If `oprim/sequence.yaml` or `oprim/bets/pending/` exists, the workspace is on the old v3 layout: stop and advise `oprim migrate`.
2. **Read `oprim/config.yaml`.** Note `mode` (absent means `product`) and `rules.why`. Older configs may name a rule per workflow instead (`rules.bet`, `rules.pdr`, `rules.criteria`, `rules.review`, `rules.sequence`, `rules.archive`, `rules.explore`): apply the one that matches the action. A rule is either a string (extra guidance) or a map `{ text, ask_first }`.
3. **Ask first** when `ask_first: true` is set on the matching rule, or when `mode: portfolio` and no `ask_first: false` is set. Before drafting, ask 2–3 questions about the assumptions the work rests on (who it is for, what evidence says the problem is real, what would have to be true), and record unanswered ones as open questions.
4. **Surface related PDRs.** Pick 3–10 distinctive keywords from the request. For each `oprim/decisions/PDR-*.md`, check its filename and first 25 lines. List matches as `PDR-NNN: <title> — <Status>` before drafting. Say nothing if none match.

## Then
Follow the matching section of [reference.md](reference.md): **Explore**, **Create a bet**, **Decide an exploring bet**, **PDR**, **Sequence the board**, **Outcomes**, **KPI review**, **Close a bet** or **Make this workspace citable**.

Ask the user one question at a time, using your agent's question tool if it has one. Never invent content the user didn't give: leave a template placeholder instead.

## Tools
If the `oprim` MCP server is available, prefer its tools: `create_bet`, `update_bet`, `close_bet`, `status`, `validate`, `measure`. They write the same files. Without them, edit the files as reference.md describes. Every step works with file reads and writes alone. Afterwards run `oprim validate` if a shell is available.
