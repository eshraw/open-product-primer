# oprim reference

The details behind the [README](../README.md): the workspace layout, the CLI, the MCP server, `oprim/config.yaml`, specs and invariants, measurement and remote context. For the lifecycle, see [WORKFLOW.md](../WORKFLOW.md). For a workspace spanning several products, see [portfolio.md](portfolio.md).

## The workspace

```
oprim/
├── config.yaml           # project config: spec framework, agents, rules, WIP limits, remote context
├── decisions/            # PDRs: PDR-NNN-<slug>.md
├── bets/                 # open bets: BET-NNN-<slug>/bet.md
│   └── _closed/          # closed bets (status: done | killed)
├── specs/                # current truth per capability (native specs only)
├── inbox.md              # optional throwaway capture, never validated
└── templates/            # bet.md, pdr.md, discovery.md
```

`oprim/` owns **why, order and outcomes**. **What and how** belongs to OpenSpec (`openspec/changes/`) or to oprim's native specs, never both. Bets never restate requirements; specs never restate prioritization.

### Bets

A bet's state is its `bet.md` frontmatter. There is no other index:

```yaml
---
status: decided      # exploring | decided | done | killed
lane: now            # now | next | later | backlog (only while decided)
rank: 10             # sparse integer, lower first (only while decided)
blocked_by: []       # bet IDs; another product's as checkout:BET-012 (no space)
outcomes: [...]      # optional measurement contract, see Measurement
---
```

Any other key is a required `validate` failure. The body holds the door type (1-way/2-way), a risk profile (value, usability, feasibility, viability), why now, alternatives, expected outcomes, kill criteria, links (`PDRs:`, `Spec (delta):`, `OpenSpec change:`) and, once reviewed, `## Outcome`.

- **Exploring** bets are ideas: a title and a why-now, no `lane`/`rank`, off the board and outside the WIP limit.
- **Decided** bets are on the board and must have a filled-in kill criterion.
- **Closed** bets (`done` or `killed`) drop `lane`/`rank` and move to `oprim/bets/_closed/`.

### The board

Computed on every read: open decided bets grouped by `lane`, sorted by `(rank, id)`. `unlocks` is derived from `blocked_by`, and a closed blocker counts as satisfied. The Now WIP limit is `sequencing.wip_limits.now` in `oprim/config.yaml`. Moving a bet edits only its `lane` and `rank` (between 10 and 20 → 15).

### PDRs

Product Decision Records, `oprim/decisions/PDR-NNN-<slug>.md`: durable policy, shaped like an Architecture Decision Record (context, decision, alternatives, consequences). A PDR is superseded, never edited in place, and belongs to no single bet. Bets cite it on their `PDRs:` line.

## CLI

`oprim --help` lists six commands. Workflow actions (creating, sequencing, closing bets) are agent skills, not commands.

### `oprim init`

Sets up oprim with no questions, or upgrades an existing workspace. Re-running is safe: existing files and config values are kept.

- Spec framework: the one in `oprim/config.yaml`, else `native`.
- Agents: `--agent <name>` (repeatable), else `agents:` in the config, else every agent detected (`.claude/` → claude, `.cursor/` → cursor, `AGENTS.md` → codex, `GEMINI.md` → gemini, `.poolside/`, `.vibe/`, `.qwen/`, `.kimi/`, `.dsh/`).
- `--advanced` asks about the spec framework, agents and Claude mods instead.
- `--mode portfolio` creates a portfolio workspace ([portfolio.md](portfolio.md)).
- `--name <name>` overrides the project name; `--no-mcp` skips the MCP config.

**Upgrading.** On an older workspace, `init` first renames `primer/` to `oprim/`, converts the v3 layout (`sequence.yaml`, `bets/pending/`, `bets/archived/`) to frontmatter, folds notes into exploring bets, `criteria.yaml` into `outcomes:` and KPI review files into `## Outcome`, then rewrites legacy-format specs. Each step is planned and verified in memory first; if any step finds a problem, nothing is written and every problem is listed.

### `oprim update`

Refreshes the agent skills, the Claude hooks, the MCP config and the Claude mods listed under `claude_mods:` in `oprim/config.yaml`. It also adds config keys introduced since the workspace was created, without touching values you set. `--no-mcp` skips the MCP config.

### `oprim status [ID]`

Prints the board with each Now/Next bet's door type and risk inline, then `EXPLORING` and `HYGIENE` (overdue `Review date`, Now/Next bets with no `outcomes:`). `oprim status BET-012` or `oprim status PDR-002` shows one artifact. `--json` prints the same model. `--portfolio` is the cross-product view ([portfolio.md](portfolio.md)). `status` never writes, except `--portfolio --write`.

### `oprim validate`

The health check and CI gate. It checks the workspace scaffold, bet frontmatter and board health, skill drift, a promoted bet without `outcomes:`, spec deltas that no longer match current truth, two open bets touching the same requirement or invariant, invariants, legacy formats, remote-context sources, agent setup and Claude hooks.

```bash
oprim validate                  # exits non-zero only on a required failure
oprim validate --ci             # exits non-zero on any failing check
oprim validate --json           # { "checks": [...] }
oprim validate --diff BET-012   # preview folding the bet's spec delta, writing nothing
```

Machine-local checks (measurement credentials, OpenSpec/Graphify presence, MCP config) are informational and never fail a run, so a checkout validates the same in CI as on a laptop:

```yaml
- name: Validate oprim workspace
  run: npx oprim validate --ci
```

### `oprim measure <BET-ID>`

Reads the bet's `outcomes:`, writes one definition file per metric to the bet's `measurements/` folder, runs them and records `measurements/run-YYYY-MM-DD.yaml`. `--dry-run` writes the definitions only. See [Measurement](#measurement).

### `oprim context`

Cross-repository citing. See [Remote context](#remote-context).

## MCP server

`oprim init` and `oprim update` register an `oprim` stdio MCP server in `.mcp.json`, `.cursor/mcp.json`, `.gemini/settings.json` and `.codex/config.toml`, merging into existing files. Its tools are `create_bet`, `update_bet`, `close_bet`, `status`, `validate` and `measure`.

The tools touch only `oprim/` files, keep no state, and write nothing when a call fails. `status`, `validate` and `measure` run the same code as the CLI. The server is an accelerator: every skill step also works with plain file edits.

## `oprim/config.yaml`

| Key | What it does |
|---|---|
| `mode` | `product` (default when absent) or `portfolio` |
| `agents` | agents to install skills for |
| `integrations.spec_framework` | `native`, `openspec` or `none` |
| `sequencing.wip_limits.now` | Now WIP limit |
| `context` | free text the skills read: stack, conventions |
| `rules.why`, `rules.how`, `rules.portfolio` | extra guidance for a skill: a string, or `{ text, ask_first }`. `ask_first: true` makes the agent ask about assumptions before drafting (default on in portfolio mode) |
| `claude_mods` | optional Claude Code plugins, installed by `oprim update` |
| `remote_context` | sources this workspace cites |

### Claude Code extras

For Claude Code, `init` also installs two hooks: when an OpenSpec change is archived with `/opsx:archive`, the session stop hook asks to close the linked bet. Two optional mods, listed under `claude_mods:`, move `validate` checks to write time:

- `spec-delta-drift-interceptor`: a MODIFIED/REMOVED requirement drifting from current truth
- `cross-bet-conflict-live-check`: two open bets touching the same requirement

## Specs and invariants

With `spec_framework: native`, current truth for a capability is `oprim/specs/<capability>/spec.md`: an optional preamble, an optional `## Invariants` section, then one flat `## Requirements` section of RFC 2119 requirements with Gherkin scenarios. An open bet's proposed change is a delta at `oprim/bets/BET-NNN-<slug>/specs/<capability>/spec.md`, with `## ADDED/MODIFIED/REMOVED Requirements` sections. The first `oprim-how` pass also writes `design.md` and `tasks.md` beside it.

Closing a bet as done folds the delta: ADDED appends, MODIFIED replaces the matching block, REMOVED deletes it. Requirements match by header, ignoring whitespace. A killed bet's delta is not folded.

Scenarios are examples. **Invariants** state what must never break:

```markdown
### Rule: INV-VALIDATE-01 validate never writes to the workspace
- enforced-by: packages/cli/src/__tests__/validate-command.test.ts
- source: PDR-002
```

An invariant matches by its `INV-<TAG>-<NN>` ID, never its wording. Cross-capability invariants live in `oprim/specs/_system/spec.md`. Removing one is a 1-way door: `validate` fails a REMOVED invariant unless its ID appears in the bet or a PDR it links. A missing `enforced-by` is a warning. `oprim-how` reads invariants before drafting, and its `tasks.md` starts with: never write code that violates an invariant; propose a delta instead.

With `spec_framework: openspec`, `oprim-how` promotes the bet with `/opsx:propose` and links the change from the bet. With `none`, there are no specs.

## Measurement

`outcomes:` in a bet's frontmatter holds one entry per metric: id, name, baseline, target, timeframe, launch date and a source.

| `source.type` | Definition file | Needs |
|---|---|---|
| `amplitude` | `amplitude-<id>.json` | `AMPLITUDE_API_KEY` |
| `bigquery` | `bigquery-<id>.sql` | `npm i -D @google-cloud/bigquery`, `GOOGLE_APPLICATION_CREDENTIALS` |
| `databricks` | `databricks-<id>.sql` | `npm i -D @databricks/sql`, `DATABRICKS_HOST`, `DATABRICKS_HTTP_PATH`, `DATABRICKS_TOKEN` |
| `manual` | none | record the actual in a KPI review |

A missing SDK or credential leaves the metric `pending` with a hint; it never fails. If your agent has its own warehouse connector, it can run the generated SQL and record the actual in a KPI review.

A KPI review is a `### YYYY-MM-DD KPI review` entry under the bet's `## Outcome`: baseline, target, actual and status per metric, then decision-quality notes.

## Remote context

One project can cite another's `oprim/` workspace read-only, for example a service citing a platform team's PDRs.

| Command | What it does |
|---|---|
| `oprim context init [--description <text>]` | make this workspace citable: writes `.oprim-context/context.yaml` |
| `oprim context register --name <name> (--git <url> \| --local <path>)` | add a source to this workspace's `remote_context` |
| `oprim context list` | list sources by identity, without pulling content |
| `oprim context [--source <name>]` | print the resolved workspace content of every source, or one |

Git sources are cloned into `~/.oprim/remote-context-cache/`, fetched at most every 5 minutes; if a fetch fails, the last good clone is served as stale. Local paths are read live.

### Cross-product references

Cite an artifact in a source as `<source>:<ID>`, with `BET-NNN`, `PDR-NNN` or `OBJ-NNN`: `checkout:BET-012`, `platform:PDR-003`. An unqualified ID means this workspace. Write no space after the colon: `[checkout:BET-012]` is a list of strings in YAML, `[checkout: BET-012]` is a map.

`validate` resolves qualified references in open bets' `blocked_by` and `## Links`, fetching each source once:

| Situation | Result |
|---|---|
| unknown source name | required failure |
| source reachable, artifact missing | required failure |
| source unreachable, no cache | warning |
| served from a stale cache | pass, marked `(stale)` |
