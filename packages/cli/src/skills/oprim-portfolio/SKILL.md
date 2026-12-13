---
name: oprim-portfolio
description: Run a portfolio workspace's cross-product decisions. Create or supersede objectives (OKRs), delegate a portfolio bet to a product with two-way links, or rank bets across products and propose board moves. Portfolio mode only.
---

Use this skill in a **portfolio workspace** for company-wide objectives, delegating bets to product teams, and proposing cross-product priorities. A single bet's lifecycle (create, decide, sequence, close) is still `oprim-why`'s job.

## Before you act
1. **Check the mode.** Read `oprim/config.yaml`. If `mode` is not `portfolio`, stop: "This runs from a portfolio workspace (`oprim init --mode portfolio`)."
2. **Read the rules.** Apply `rules.portfolio`, or the older `rules.objective`/`rules.delegate`/`rules.prioritize`. A string is extra guidance.
3. **Ask first.** It is on by default in portfolio mode; `ask_first: false` on the matching rule turns it off. Before drafting, ask 2–3 questions about the assumptions the work rests on, and record unanswered ones as open questions.
4. **Surface related PDRs** from `oprim/decisions/`, as `oprim-why` does.

## Then
Follow [reference.md](reference.md): **Objective**, **Delegate** or **Prioritize**.

Ask one question at a time, using your agent's question tool if it has one.

## Hard rules
- Never write under `~/.oprim/remote-context-cache/` (or `$OPRIM_REMOTE_CONTEXT_CACHE_DIR`). It is read-only.
- Never write into a product workspace without explicit confirmation of the exact files.
- Never run git writes (`commit`, `branch`, `push`) in any repository.
- Never copy a product bet's status or lane into a portfolio file.

## Tools
Read products with `oprim context --source <product>` and the cross-product view with `oprim status --portfolio --json` when a shell is available. Otherwise read the registered `path:` sources directly. Use the MCP `status`/`validate` tools when available. Every write here is a plain file edit.
