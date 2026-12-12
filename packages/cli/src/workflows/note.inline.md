### Note authoring (oprim-note)
Create a new note in `oprim/notes/` for lightweight thinking capture — not a bet, no owner or kill criterion.

1. Ask for a short title.
2. Assign next NOTE ID: scan `oprim/notes/NOTE-(\d+)-`, max+1 zero-padded to 3 digits (default 001).
3. Ask for the note body (free-form), tags, and optional related BET-IDs.
4. Tags: check against `oprim/config.yaml`'s `notes.tags` — accept and append any new tag rather than rejecting it (the vocabulary grows from usage).
5. Write `oprim/notes/NOTE-NNN-<slug>.md` with the minimal frontmatter (`type: note`, `title`, `tags`, `timestamp`) and a `## Bets` section.
6. For each related bet, append `- Notes: NOTE-NNN` to that bet's `bet.md` `## Links` section.
7. Report what was created.