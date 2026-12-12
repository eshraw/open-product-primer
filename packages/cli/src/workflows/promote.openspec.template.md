
Promote a decided bet into a capability spec. Only a `BET-` ID is accepted.

**Input**: Specify a bet ID (e.g., `/oprim:promote BET-042`) or omit to be prompted.

### 0. Check the ID prefix
- `BET-` → **A. Bet → OpenSpec change**
- `NOTE-` → report "Notes are now exploring bets — run `oprim migrate` to convert `oprim/notes/`, then promote the resulting BET ID once it is decided" and stop. Change no file.
- Anything else → report "Unrecognized ID prefix — expected BET-" and stop. Do not silently do nothing.

## A. Bet → OpenSpec change

1. **Locate the bet** — read `oprim/bets/BET-XXX/bet.md`
2. **Validate status** — the bet must be open: `status: decided` in its frontmatter, directly under `oprim/bets/` (a bet in `oprim/bets/_closed/` cannot be promoted). If it is `status: exploring`, refuse: say it must be decided first (the `oprim-bet` skill — which requires a filled-in `## Kill criteria / rollback trigger`), and change no file
3. **Check authority boundary** — confirm primer artifact owns why/order/outcome only
4. **Create OpenSpec change** — derive the change name as `bet-NNN-<slug>` where `NNN` is the zero-padded bet number (e.g. BET-004 → `bet-004`) and `<slug>` is a short kebab-case summary of the change. Then invoke the `/openspec-propose` skill (or `/opsx:propose`) with that name to create the change directory with **all required artifacts**: `proposal.md`, `design.md`, `tasks.md`, and `specs/<capability>/spec.md` for every capability listed under `## Capabilities`.
   - Pass the bet decision content as context so the proposal reflects the bet's why/outcome
   - **Do not manually create a partial change directory** — the propose skill ensures no artifact is omitted
   - The spec file(s) are mandatory: each capability modified or added must have WHEN/THEN scenarios under `## ADDED Requirements` or `## MODIFIED Requirements`
5. **Link artifacts**:
   - Add OpenSpec change path to `bet.md` `## Links` section
   - Add bet ID to OpenSpec proposal `## Context` section
6. **Keep the outcomes with the bet** — the measurement contract stays in the bet's `outcomes:` frontmatter; reference the bet ID from the proposal, never copy the outcomes into it
7. **Verify completeness** — confirm the change directory contains:
   - `proposal.md`
   - `design.md`
   - `tasks.md`
   - `specs/<capability>/spec.md` for each capability in `## Capabilities`
   If any artifact is missing, create it before reporting done.
8. **Report** — show what was linked and what remains for engineering
