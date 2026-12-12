### Bet authoring (oprim-bet)
Create a new bet in `oprim/bets/`; its `bet.md` frontmatter places it on the board (no other file is edited).

1. Show naming tip: "verb + object [for context] — e.g. 'Improve bet naming for scannability'"
2. Ask for the bet title. Validate: fewer than 4 words OR fewer than 25 chars → warn, suggest reformulation, ask "Proceed anyway? (y/N)".
3. Assign next BET ID: scan `oprim/bets/BET-(\d+)` and `oprim/bets/_closed/BET-(\d+)` dirs, max+1 zero-padded to 3 digits (default 001).
4. Check `oprim/` exists — stop if not, advise `oprim init`; if `oprim/sequence.yaml` or `oprim/bets/pending/` exists, stop and advise `oprim migrate`.
4b. Read `oprim/config.yaml`'s `rules.bet` — if non-empty, apply it as additional guidance and reflect it in the generated content; if empty, behavior is unchanged.
<!-- oprim:portfolio:start -->
4c. Before drafting any bet content, ask 2–3 questions about the assumptions it rests on and wait for the answers (skip if `rules.bet.ask_first` is false).
<!-- oprim:portfolio:end -->
5. Gather: owner, review date (YYYY-MM-DD), why now, alternatives, expected outcomes, kill criteria, PDR links.
5b. Only if `oprim/config.yaml` has `mode: portfolio` or `oprim context list` labels a registered source `portfolio`: ask which Active objective(s) the bet serves and add `- Objectives: OBJ-NNN` (local) or `<source>:OBJ-NNN` (portfolio source), or `None`, to `## Links`; otherwise omit that line.
6. Write `oprim/bets/BET-NNN-<slug>/bet.md` starting with the mandatory frontmatter `status: decided`, `lane: backlog`, `rank: <highest backlog rank + 10, or 10>`, `blocked_by: []`, then all fields (no `- Decision:` line).
7. Edit no other file — there is no `sequence.yaml`; `oprim status` computes the board from frontmatter.
8. Ask: "Scaffold a discovery.md now? (y/N)" — if "y", write `oprim/bets/BET-NNN-<slug>/discovery.md`.
9. Report what was created.