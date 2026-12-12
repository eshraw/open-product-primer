### Inbox triage (oprim-triage)
Route each open `inbox.md` item — one question per item, no product writes without confirmation.

1. Read open `- [ ]` lines in `inbox.md`, `products:` from `oprim/config.yaml` (local `path:` vs `git:` sources), and `wiki/products/*.md`.
2. Per item, ask one question: idea in <most likely product> (first), portfolio idea, personal task, discard. An idea is an exploring bet (`status: exploring`, `blocked_by: []`, no lane/rank; the item under `## Why now`).
3. Local product: show target `<path>/oprim/bets/BET-NNN-<slug>/bet.md` (next BET ID there), write only on confirmation. Git product: append an idea candidate to `outputs/handoffs/<product>.md` instead. Portfolio idea: create an exploring bet in `oprim/bets/`. Personal task: add under `## In progress` in `STATE.md`. Discard: no other change.
4. Rewrite routed lines as `- [x] … → <destination>` (e.g. `→ checkout:BET-012`, `→ discarded`); touch nothing else.
5. Report destinations and open count; append `- <date> /oprim:triage` under `## Last commands` in `STATE.md`.
