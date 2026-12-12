
Promote a decided bet into a capability spec. Only a `BET-` ID is accepted.

**Input**: Specify a bet ID (e.g., `/oprim:promote BET-042`) or omit to be prompted.

### 0. Check the ID prefix
- `BET-` → **A. Bet → spec (no framework configured)**
- `NOTE-` → report "Notes are now exploring bets — run `oprim migrate` to convert `oprim/notes/`, then promote the resulting BET ID once it is decided" and stop. Change no file.
- Anything else → report "Unrecognized ID prefix — expected BET-" and stop. Do not silently do nothing.

## A. Bet → spec (no framework configured)

1. **Locate the bet** — read `oprim/bets/BET-XXX/bet.md`
2. **Validate status** — the bet must be open: `status: decided` in its frontmatter, directly under `oprim/bets/` (a bet in `oprim/bets/_closed/` cannot be promoted). If it is `status: exploring`, refuse: say it must be decided first (the `oprim-bet` skill — which requires a filled-in `## Kill criteria / rollback trigger`), and change no file
3. **Report and stop** — no speccing framework is configured (`integrations.spec_framework: none`). Add `- Spec: none (no speccing framework configured)` to the `bet.md` `## Links` section. No spec artifact is created.
