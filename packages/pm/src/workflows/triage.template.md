---
name: oprim-triage
description: Route each open pm/inbox.md item to a product idea (exploring bet), portfolio idea, personal task or discard — one question per item
---

Work through the open items in `pm/inbox.md` and route each one. One question per item; nothing is written to a product workspace without the user confirming the exact target.

**Interactive prompts:** Use the **AskUserQuestion tool** for every question in this skill — do not write questions as plain text.

## Steps

### 1. Load the inbox and the product registry
- Read `pm/inbox.md`. Open items are lines starting with `- [ ]`; skip `- [x]` lines and the empty placeholder `-`. If there are no open items, say "Inbox is empty" and stop.
- Read `products:` from `oprim/config.yaml`. Each entry's `source` names a `remote_context.sources` entry, which has either a local `path:` or a `git:` URL. Note which products are local and which are git.
- Skim `pm/wiki/products/*.md` for each product's vocabulary (features, people, metrics) — you use it only to guess the likely product.

### 2. Route each item — exactly one question per item
Process items top to bottom. For each, ask one AskUserQuestion with the item text in the question and these options, putting your best guess first and marking it "(Recommended)":
- **Idea in <product>** — an exploring bet in the most likely product from `products:` and `pm/wiki/products/` (add one option for a second candidate only if it is genuinely close)
- **Portfolio idea** — an exploring bet in this workspace's `oprim/bets/`
- **Personal task** — goes to `pm/STATE.md`
- **Discard**

The user can always pick "Other" to name a different product or stop triaging. If they stop, leave the remaining items unchecked and go to step 4.

### 3. Apply the choice
Notes are exploring bets: a `bet.md` with frontmatter `status: exploring` and `blocked_by: []` (no `lane`/`rank`), a `# Decision: BET-NNN <title>` heading, the item under `## Why now`, and every other section left as the `oprim-why` bet template placeholders.
- **Idea in a local product**: show the target path (`<product path>/oprim/bets/BET-NNN-<slug>/bet.md`, NNN = that workspace's max `BET-(\d+)` across `oprim/bets/` and `oprim/bets/_closed/` + 1, zero-padded to 3) and the content you will write, and ask for confirmation. Only on "yes", write it (title from the item, `## Why now` = the item text plus any context) and record destination `<product>:BET-NNN`. On "no", leave the item unchecked.
- **Idea in a git product** (or a product with no local path): do not write into the product. Append a handoff entry to `outputs/handoffs/<product>.md` (create it with a `# Handoffs for <product>` heading if missing): `- <YYYY-MM-DD> idea candidate: <item text> (from inbox)`. Record destination `<product>:handoff`.
- **Portfolio idea**: create an exploring bet `oprim/bets/BET-NNN-<slug>/bet.md` in this workspace the same way (the `oprim-why` skill's exploring path). Record destination `BET-NNN`.
- **Personal task**: append `- <item text>` under `## In progress` in `pm/STATE.md` (create the section if missing). Record destination `pm/STATE.md`.
- **Discard**: change nothing except the inbox line. Record destination `discarded`.

### 4. Check off routed items
For every routed item, change its line in `pm/inbox.md` from `- [ ] …` to `- [x] … → <destination>` (e.g. `→ checkout:BET-012`, `→ BET-004`, `→ pm/STATE.md`, `→ discarded`). Edit only those lines; leave unrouted items and all other lines untouched.

### 5. Report
One line per routed item with its destination, then the count of items still open. Append `- <YYYY-MM-DD> oprim-triage` under `## Last commands` in `pm/STATE.md`.
