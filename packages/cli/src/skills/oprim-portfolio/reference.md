# oprim-portfolio reference

The portfolio owns company context, objectives and cross-product order. It never holds specs. Products own their bets and specs, and cite the portfolio read-only through remote context. Products are listed under `products:` in `oprim/config.yaml`. Each entry's `source` names an entry under `remote_context.sources`, which has a `path:` (local) or `git:` URL.

## Objective
1. Ask for the objective: an outcome, not a project.
2. **ID and path**: the highest `OBJ-(\d+)-` number in `oprim/objectives/` + 1, zero-padded to 3 digits. IDs are never reused. The path is `oprim/objectives/OBJ-NNN-<slug>.md`.
3. Ask for:
   - the **period** (`2027-Q1`, `2027-H1`);
   - 2–4 **key results** (`metric: baseline → target by end of period`);
   - the **rationale**, citing a PDR or handbook principle if one applies;
   - any objective it **supersedes**.
4. Write:
```
# OBJ-NNN: <title>

## Status
Active

## Period
<period>

## Key results
- <key result>

## Rationale
<rationale>
```
5. **Supersession**: if it supersedes another objective, set that objective's Status to `Superseded by OBJ-NNN`. Don't edit the bets that link to it: `oprim validate` reports bets left serving no Active objective.
6. **Report**: bets link to it with `- Objectives: OBJ-NNN`, and products with `<portfolio-source-name>:OBJ-NNN`.

## Delegate
Turn a portfolio bet into a product team's bet without copying it. The portfolio bet gets `- Delegated to: <product>:BET-MMM`, and the product bet gets `- Delegated from: <qualifier>:BET-NNN`. After that they evolve independently. `oprim validate` checks that the two links agree, and `oprim status --portfolio` reads the product bet's state live.

1. **Resolve** the open portfolio bet and the product. The product must be a `products:` entry (skip `status: sunset`) whose source is registered.
   - **Already delegated**: if the portfolio bet already says `Delegated to: <product>:BET-MMM`, stop.
   - **Pending handoff**: if it says `<product>:pending-handoff` and no `--link` was given, remind the user to pass `--link BET-MMM` once the product applies the handoff.
2. **`--link BET-MMM`** (git products, after the handoff was applied): confirm that the product bet exists and that its `## Links` has `- Delegated from: <qualifier>:BET-NNN`. If not, report what it says and stop. Otherwise replace `pending-handoff` with `BET-MMM`, suggest deleting `outputs/handoffs/<product>-BET-NNN.md`, and stop.
3. **Product IDs and qualifier**:
   - The **product bet ID** is the product's next free BET ID, counting both open and `_closed/` bets. For a git product it is only proposed.
   - The **qualifier** is the name the *product* registered this portfolio under in its own `remote_context.sources`. If it has no such entry, use this workspace's `.oprim-context/context.yaml` name, and tell the user the product must register it under that name.
4. **Draft the product bet** in the `oprim-why` bet format, at the end of the product's backlog (`status: decided`, `lane: backlog`, `rank: <its highest backlog rank + 10, or 10>`).
   - **Propose from the portfolio bet**: title, why now, expected outcomes, kill criterion, and objectives qualified as `<qualifier>:OBJ-NNN`.
   - **Ask fresh** for the owner, review date, door type and risks, because the product owns them.
   - **`## Links`**: `- PDRs: None`, `- Objectives: …`, `- Delegated from: <qualifier>:BET-NNN` and `- OpenSpec change: <to be filled when promoted>`.
   - **Old layout**: if the product is on the v3 layout (`oprim/sequence.yaml` or `oprim/bets/pending/`), stop: the product team must run `oprim init` first.
5. **Local product** (`path:`):
   - Re-scan the product's IDs.
   - Show the target path, the full file, and the line that will be added to the portfolio bet.
   - Ask "Write these files to <product>? (y/N)". Anything but an explicit yes writes nothing.
   - On yes, create the product bet and add `- Delegated to: <product>:BET-MMM` above `- OpenSpec change:` in the portfolio bet.
   - Don't commit: the product team reviews and commits it.
6. **Git product** (`git:`):
   - Write only `outputs/handoffs/<product>-BET-NNN.md` in this workspace. It holds a short note, the complete product `bet.md` (ID proposed), and the follow-up command `/oprim-portfolio delegate BET-NNN --to <product> --link <BET-MMM>`.
   - Add `- Delegated to: <product>:pending-handoff` to the portfolio bet.
   - Write nothing else.
7. **Report** what was written. For a local product, remind the user the product team commits it. For a git product, give the handoff path and the `--link` follow-up.

## Prioritize
This step only proposes: **never edit any `bet.md`**, in the portfolio or a product.

1. **Gather**:
   - `oprim status --portfolio --json`: boards, dependencies, delegations, coverage and hygiene.
   - Every open portfolio bet's frontmatter and body (`oprim status --json`).
   - Product bets via `oprim context --source <product>`.
   - `oprim/objectives/OBJ-*.md`: only Active objectives count.
   - `products:` for each product's owner and status.
2. **Ask what weighs most**: objective fit (recommended), lowest risk first, 2-way doors first, or balanced. This only breaks ties and never hides an input.
3. **For each bet**, collect:
   - its objectives, marked Active / not Active / unknown;
   - its risk letters (`V:M U:L F:L B:M`);
   - its door type (a 1-way door with high risk needs a stronger fit);
   - any unresolved or out-of-order `blocked_by`.
   There is no hidden score.
4. **Reply** with three sections:
   - **Ranking**: a table with `#`, Bet, Objectives, Risk, Door, Lane now and Rationale. Each rationale is one line naming the input that decided the position.
   - **Proposed portfolio moves**: a ```diff``` of `lane:`/`rank:` lines using sparse ranks and respecting `sequencing.wip_limits`, or "No change proposed". State that nothing was written: the user can apply it themselves or with `oprim-why` (Sequence the board).
   - **Suggestions for product owners**: one bullet per product bet whose lane looks wrong, addressed to its owner and never phrased as a diff.
5. **Offer to save** the proposal to `outputs/<YYYY-MM-DD>-prioritize.md`. Write it only if the user says yes.
