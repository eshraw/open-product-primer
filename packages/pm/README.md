# @open-product-primer/pm

The PM copilot for [Open Product Primer](https://github.com/eshraw/open-product-primer) workspaces: a daily loop, comms drafts and reviewer personas, installed as agent skills. It sits on top of the oprim decision model (bets, PDRs, objectives, boards) and never changes it: it never writes under `oprim/`.

## Install

```bash
npm install -g @open-product-primer/pm
cd your-oprim-workspace   # run `oprim init` first
oprim-pm init
```

`oprim-pm init` asks no questions. It installs for the agents named with `--agent <name>`, else those listed under `agents:` in `oprim/config.yaml`, else the agents it detects (`.claude/`, `.cursor/`, `AGENTS.md`, `GEMINI.md`, `.poolside/`, `.vibe/`, `.qwen/`, `.kimi/`, `.dsh/`). It scaffolds `pm/` without overwriting anything. `oprim-pm update` refreshes the skills and personas.

| Command | What it does |
|---|---|
| `oprim-pm init [--agent <name>]… [--adopt-root-files]` | Install the skills and personas, scaffold `pm/` |
| `oprim-pm update [--agent <name>]…` | Refresh the skills and personas |

## Files

```
pm/
├── STATE.md      # Focus, In progress, Blockers, Last commands
├── inbox.md      # capture-first inbox
├── wiki/         # append-only: log.md, people/, products/, decisions/
└── outputs/      # comms drafts, publish/ snapshots
outputs/handoffs/ # handoffs for git products (shared with oprim-portfolio's delegate step)
```

`oprim` exports only `oprim/` through remote context, so nothing in `pm/` is shared with products.

**Upgrading a portfolio workspace from before the split.** Older `oprim init --mode portfolio` put `STATE.md`, `inbox.md`, `wiki/` and `outputs/` at the project root. `oprim-pm init --adopt-root-files` moves them into `pm/` (leaving `outputs/handoffs/` in place). If a file under `pm/` already holds different content, it reports the conflict and moves nothing.

## Daily loop

These skills need no calendar or chat integration. If such tools are available in the session they are used; otherwise they are skipped silently.

| Skill | What it does |
|---|---|
| `oprim-capture "<text>"` | Appends `- [ ] <YYYY-MM-DD HH:MM> <text>` to `pm/inbox.md`. No questions, no routing. |
| `oprim-triage` | One question per open inbox item: an idea (exploring bet) in a product, a portfolio idea, a personal task (`pm/STATE.md`) or discard. Local products are written only after you confirm the target path; git products get a handoff in `outputs/handoffs/`. |
| `oprim-ingest <meeting note>` | Appends dated entries to `pm/wiki/` (append-only), then proposes one destination per decision. Nothing outside `pm/wiki/` is written without confirmation, and nothing in a product without a second one. |
| `oprim-start-day` | A one-screen day plan from `pm/STATE.md`, open inbox items and the boards (`oprim status --portfolio --json`, falling back to `oprim status --json`). |
| `oprim-plan-week` | Asks "what has to be true by Friday?" and lays out the week. |

## Comms

None of these changes a board or sends anything. Drafts land in `pm/outputs/` for you to edit and send.

| Skill | What it does |
|---|---|
| `oprim-stakeholder-update` | Asks audience (exec / eng / sales / customers) and period, then writes `pm/outputs/<period-end>-stakeholder-update-<audience>.md` from the boards, objectives, KPI reviews and bet decisions. |
| `oprim-roadmap-comms` | Same inputs, a now / next / exploring roadmap at `pm/outputs/<period-end>-roadmap-comms-<audience>.md`. |
| `oprim-publish <ref>` | Renders a Notion-compatible PRD from a local or qualified bet or PDR to `pm/outputs/publish/<ref>.md`. Uploads to Notion only when you explicitly ask; never reads back. |

## Reviewer personas (Claude only)

With Claude selected, the copilot also writes three subagents to `.claude/agents/`:

| Agent | Reviews |
|---|---|
| `c-level` | a bet decision: strategic fit, opportunity cost, risk |
| `eng-lead` | a bet's spec deltas or `design.md`: testability, scope, hidden complexity |
| `data-eng` | a bet's `outcomes:` block (or its decision): measurability, events/tables, baselines |

Each persona appends one dated `## <persona> perspective` section and never edits existing content.

## Ask first

In a portfolio workspace the drafting skills ask about the assumptions a draft rests on before writing it. Turn it off per skill (or on in a product workspace) in `oprim/config.yaml`, then run `oprim-pm update`:

```yaml
rules:
  stakeholder-update:
    ask_first: false
```
