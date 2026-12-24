# oprim-how reference

## Where specs live
- `oprim/specs/<capability>/spec.md` is **current truth**. Only closing a bet (`oprim-why` → Close a bet) writes it. Its layout: an optional preamble (`# <capability> Specification`, `## Purpose`), then an optional `## Invariants`, then one flat `## Requirements` section.
- `oprim/bets/BET-NNN-<slug>/specs/<capability>/spec.md` is the open bet's **delta**, using `## ADDED Requirements`, `## MODIFIED Requirements` and `## REMOVED Requirements`. This skill writes only deltas.
- **Capability slug**: lowercase, every non-letter/digit becomes `-`, collapse and trim hyphens. Exception: `_system` holds cross-capability invariants (tag `SYS`).
- **Layout**: `specs.layout` in `oprim/config.yaml`. Absent or `flat`: every capability is `specs/<capability>/`, so never write a nested path and don't mention modules. `modules`: see below.

### Modules layout
Only when `specs.layout: modules`. A capability is then either shared (`specs/<capability>/`) or inside a module (`specs/<module>/<capability>/`), in current truth and in deltas alike. Wherever this file says `specs/<capability>/`, use that path.
- For a new capability, ask which module it belongs to. Offer the existing modules (folders in `oprim/specs/` with no `spec.md` of their own) and "none (shared)".
- A folder is a capability or a module, never both, and modules don't nest. `oprim validate` fails otherwise.
- `oprim/specs/<module>/_system/spec.md` holds invariants for the whole module, with a tag such as `SEARCH-SYS` (`INV-SEARCH-SYS-01`). Load it along with the workspace's `_system` and the capability's own.
- If the module has no `oprim/specs/<module>/README.md`, offer to write a short overview: what the module is for and who owns it. Don't list its capabilities; the folders do. It is not a spec, so write it directly. If the user declines, continue without it.
- To move a capability into a module, `git mv` its folder in `oprim/specs/` **and** in every open bet's `specs/`, and fix the `Spec (delta):` links. A delta left behind can recreate the old folder when its bet closes.

## Invariants
Scenarios are examples. An invariant says what must never break:
```markdown
### Rule: INV-<TAG>-<NN> <what must never happen or always hold>
- enforced-by: <test path, oprim validate check, or manual: <owner>>
- source: <PDR-NNN or BET-NNN> (optional)
<optional one-paragraph elaboration>
```
- TAG is uppercase letters, digits and hyphens; NN is two or more digits.
- The ID is the identity, so rewording the statement keeps it.
- Keep a capability to 3–7 invariants. If one reads like an example, it is a scenario.

## Requirement IDs
A `### Requirement:` header may start with a stable ID: `<TAG>-<NN>`, uppercase, two or more digits (`### Requirement: SEA-01 Search SHALL ignore case`).
- IDs are optional. Follow what the capability already does. With one, the ID is the identity; without one, the header text is.
- An ID appears once per capability. Give a new requirement the next free number.
- Adding, changing or dropping an ID changes the identity: write a REMOVED and an ADDED entry.
- `ISO-8601` and `SHA-256` look like IDs. Don't start a header with one ("The SHA-256 digest SHALL …").

## Spec delta
1. **Capability**: ask for its name and what it does in one or two sentences.
2. **Load invariants first.** Read `## Invariants` in `oprim/specs/<capability>/spec.md` and `oprim/specs/_system/spec.md` (and the module's `_system`, in a modules layout), if they exist, before drafting anything. Every requirement must be consistent with them. If the bet conflicts with one, say so and handle it as a MODIFIED or REMOVED invariant (step 4). Never quietly write around it.
3. **Delta type, per requirement:**
   - **ADDED**: a new requirement. Its ID or header must not already be in current truth.
   - **MODIFIED / REMOVED**: list the `### Requirement:` headers in current truth and have the user pick one. If the header starts with an ID, keep the ID and reword the rest freely. Otherwise the header must match exactly (ignoring case and whitespace). An entry that matches nothing blocks closing the bet. If current truth doesn't exist yet, only ADDED is possible.
4. **Invariants touched**: ask whether this bet adds, changes or removes one.
   - **ADDED**: use the next free NN for the TAG, a statement, and an `enforced-by`. If nothing enforces it yet, add the test as a task and name it.
   - **MODIFIED**: keep the existing ID. If the change allows more than before, treat it as a removal.
   - **REMOVED or weakened**: this is a 1-way door (PDR-004). Ask why. Write the reason into the bet's `bet.md` naming the INV ID (e.g. under `## Why now`: "Removes INV-FOO-01 because …") and tick its 1-way door box. `oprim validate` fails a REMOVED invariant whose ID appears neither in `bet.md` nor in a PDR the bet names.
5. **Requirements**: write each as SHALL/SHOULD/MAY, with at least one scenario (WHEN and THEN; GIVEN and AND are optional). A REMOVED entry needs only its header.
6. **design.md and tasks.md**: write these only if neither exists yet in the bet folder.
   - `design.md` covers the approach, key decisions, alternatives and risks. Its first line after the title is `Invariants touched: <IDs, or none>`.
   - `tasks.md` uses `## N. <heading>` sections with `- [ ] N.M <task>` items, and always starts with:
     ```markdown
     ## 0. Before writing code
     - [ ] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).
     ```
   - If `design.md` already exists, the only edit allowed is adding newly touched IDs to its `Invariants touched:` line.
7. **Write the delta**, appending to the matching section if the file exists. Include only sections that have entries. If current truth has no title or Purpose (always so for a new capability), start the delta with `# <capability> Specification` and a `## Purpose` section: closing the bet copies them. If it has them, leave them out: the fold keeps its own. Put every requirement under one of the three headings, or the fold refuses:
```markdown
## ADDED Requirements

### Rule: INV-<TAG>-<NN> <what must never break>
- enforced-by: <test, check or manual owner>

### Requirement: <capability> SHALL <statement>
<one-sentence elaboration>

#### Scenario: <title>
- **GIVEN** <context>
- **WHEN** <trigger>
- **THEN** <outcome>

## MODIFIED Requirements

### Requirement: <exact current-truth header, or its ID and a new title>
<revised elaboration and scenarios>

## REMOVED Requirements

### Requirement: <exact current-truth header>

### Rule: <INV ID> <its statement>
```
8. **Link and report.** Add `- Spec (delta): oprim/bets/<dir>/specs/<capability>/spec.md` to the bet's `## Links`. Keep the bet's `outcomes:` with the bet; never copy them into the spec. Report the paths and the ADDED/MODIFIED/REMOVED summary. Nothing becomes current truth until the bet is closed as done.

To promote a bet with several capabilities, repeat this per capability. Take them from the bet's `## Capabilities` list, or derive one from its title.

## Promote to OpenSpec
1. **Change name**: `bet-NNN-<short-kebab-summary>`.
2. **Propose**: invoke `/openspec-propose` (or `/opsx:propose`) with that name and the bet's why and outcomes as context. Do not create a partial change directory by hand. It needs `proposal.md`, `design.md`, `tasks.md` and `specs/<capability>/spec.md` for every capability, each with WHEN/THEN scenarios.
3. **Link**: add the change path to the bet's `## Links` (`- OpenSpec change: …`), and the bet ID to the proposal's `## Context`. Never copy `outcomes:` into the proposal.
4. **Check**: confirm all four artifacts exist, creating any that are missing. Then report what remains for engineering.
