# Open Product Primer

Every developer hits the same moment: you're about to build something and haven't written down why — what problem it solves, why now, and what would make you stop. **`oprim`** gives that decision a home in your repo.

Install `oprim`, run `oprim init` to set up your workspace, then use `oprim-bet` in your AI coding agent to capture your first decision. That's the core loop.

## What it does

oprim stores the decisions that precede implementation — why you're building something, in what order, and whether it worked. It always answers **why / order / outcomes**, and can optionally also own **what / how** for each change, either alongside your implementation planning tool (OpenSpec) or on its own via native specs — plus a traceability layer (Graphify) if you use one:

| Layer | Tool | Artifacts |
|-------|------|-----------|
| Decision & sequencing | oprim | `oprim/` |
| Implementation planning | OpenSpec (`opsx`), or oprim's own native specs | `openspec/changes/`, or `oprim/specs/` |
| Semantic traceability | Graphify | `graphify-out/` |

`oprim init` defaults to `native` specs; pick `openspec` or `none` with `oprim init --advanced` — see [Native specs](#native-specs) below.

## The workflow

```mermaid
flowchart LR
    Idea["oprim-bet<br/>(status: exploring, optional)"] --> Bet["oprim-bet<br/>(status: decided)"]
    Bet --> Promote["/oprim:promote"]
    Promote --> Build["build it"]
    Build --> Archive["/oprim:archive"]
    Archive --> Measure["oprim measure /<br/>oprim-review"]
    Promote -.->|hands off to| Specs["OpenSpec or<br/>native specs"]

    Bet -.->|lane: backlog| Board["board computed from bet.md frontmatter<br/>validated anytime via /oprim:sequence"]
    Archive -.->|status: done/killed| Board
```

1. **Capture** an idea as an *exploring* bet (optional — title and why-now only, off the board), or go straight to a *decided* **bet** — a committed decision with a why, alternatives, expected outcome and kill criterion. Deciding an exploring bet requires a real kill criterion
2. Every bet lands in the sequencing board's backlog automatically (its own `bet.md` frontmatter says `lane: backlog`); `/oprim:sequence` validates and rebalances the Now/Next/Later board at any point, not just here — run it whenever the board needs a health check
3. **Promote** (`/oprim:promote BET-XXX`) hands the bet to OpenSpec or native specs for the what/how — define success first with `oprim-criteria` (an `outcomes:` block in the bet's frontmatter)
4. Build against that spec
5. **Archive** (`/oprim:archive BET-XXX`) folds any spec delta into current truth, closes the bet out (`status: done` or `killed`), and moves it to `oprim/bets/_closed/`
6. **Measure and review** (`oprim measure`, `oprim-review`) compare outcomes against the `outcomes:` set in step 3; each review is a dated entry under the bet's `## Outcome` section, so a closed bet reads why → result → verdict in one file

See [`WORKFLOW.md`](WORKFLOW.md) for the full walkthrough of each stage, what artifact it produces, and what happens if you skip it.

## Installation

```bash
npm install -g @open-product-primer/cli@latest
```

## Quick start

```bash
cd your-project
oprim init    # scaffold oprim/ workspace
oprim doctor  # verify setup
oprim update  # install /oprim:* assistant commands
```

Want to try oprim before setting it up on your own project? Clone this repo and open [`examples/`](examples/) — a ready-to-use `oprim/` workspace for a mock todo app, no `oprim init` required. Open it in Claude Code and run the `oprim-tutorial` skill for a guided walk through the full bet → spec → archive cycle.

## CLI reference

### `oprim init`

Creates the project-local `oprim/` workspace. Idempotent — safe to re-run; existing decision artifacts and config values are preserved. Existing repos with `primer/` should run `oprim migrate` first.

Asks no questions: native specs, skills for every AI agent it detects (`.claude/`, `.cursor/`, `AGENTS.md`, `GEMINI.md`, …), no optional Claude mods, then one next step. `--agent <name>` (repeatable) picks agents explicitly, `--name <project-name>` overrides the directory-name project name, and `--advanced` brings back the prompts for spec framework, agents and Claude mods.

**Creates:**

```
oprim/
├── config.yaml           # project config, integration flags, spec framework, rules, WIP limits
├── decisions/            # PDR artifacts
├── bets/                 # open bets: BET-NNN-<slug>/bet.md (state in its frontmatter)
│   └── _closed/           # closed bets (status: done | killed)
├── inbox.md               # optional throwaway capture — plain list, never validated
└── templates/             # ready-to-use templates
    ├── pdr.md
    ├── bet.md
    └── discovery.md
```

Detects OpenSpec (`openspec/`) and Graphify (`graphify-out/`) and enables integration flags in `oprim/config.yaml` without requiring those tools to be present.

`oprim/config.yaml` also carries a free-text `context:` block (language, tech stack, project conventions), per-artifact `rules:` (`bet`/`pdr`/`spec`/`review` — custom instructions folded into bet/PDR/spec/review generation prompts when set), and a `remote_context:` block (`enabled`, `sources: []`) for citing other projects' oprim workspaces — see `oprim context` below. All default to empty/inert and don't change generation behavior until set.

#### Portfolio mode — `oprim init --mode portfolio`

A **portfolio workspace** is a PM's own oprim repo spanning several products: company-wide context, objectives and cross-product ordering, while each product keeps its own oprim instance. See [PDR-001](oprim/decisions/PDR-001-separate-portfolio-and-product-authority.md) for the authority split. `--mode portfolio` writes `mode: portfolio` and `integrations.spec_framework: none` (no framework prompt — a portfolio never holds specs), creates everything product mode creates, and adds:

```
oprim/
├── handbook/             # overview.md, principles.md, glossary.md — human-written, citable by products
└── objectives/           # OKRs — OBJ-NNN-<slug>.md, written by oprim-objective, citable by products
STATE.md                  # personal working state — never exported
inbox.md                  # capture-first inbox — never exported
wiki/                     # append-only knowledge: log.md, people/, products/, decisions/
outputs/                  # comms drafts and handoffs
```

Everything under `oprim/` is citable by products through remote context; the root personal files are outside `oprim/`, so they are never exported, and the CLI never parses them. Re-running init never overwrites any of these files, and a plain `oprim init` re-run keeps the workspace's existing mode. Converting an existing workspace between modes is not supported. A config with no `mode:` key is a product workspace — nothing is ever added to existing product configs.

`oprim doctor` / `oprim validate` report an unknown `mode:` value as a required failure; in portfolio mode they also require `spec_framework: none` and no `specs/` under pending bets, and warn (non-required) when a personal file is missing.

Products are linked by naming an existing `remote_context` source — never with their own `git`/`path` (one linking mechanism, PDR-001):

```yaml
remote_context:
  enabled: true
  sources:
    - name: checkout
      git: git@github.com:acme/checkout.git
products:
  - source: checkout        # must be a remote_context.sources name
    owner: Dana             # optional metadata — owner, squad, objectives, status
    squad: payments
    status: active          # active | paused | sunset (default active)
```

In portfolio mode `doctor`/`validate` report a `products:` entry whose `source` is not registered, or that carries its own `git`/`path`, as a required failure.

#### Objectives (OKRs)

Objectives are first-class portfolio artifacts at `oprim/objectives/OBJ-NNN-<slug>.md`, written by the portfolio-only `oprim-objective` workflow (template: `oprim/templates/objective.md`):

```markdown
# OBJ-002: Grow repeat purchases

## Status
Active                    # Active | Achieved | Dropped | Superseded by OBJ-MMM

## Period
2027-Q1

## Key results
- Repeat-purchase rate: 18% → 25% by end of quarter

## Rationale
Why this objective, why this period.
```

Bets link objectives in their `## Links` section — unqualified in the portfolio itself, qualified from a product — and a `products:` entry's `objectives:` takes the same references:

```markdown
## Links
- PDRs: PDR-001
- Objectives: OBJ-001, acme-portfolio:OBJ-002
```

`oprim-bet` asks for objectives (and writes the `- Objectives:` line) only in a portfolio workspace or a product with a registered portfolio source. `oprim doctor` / `oprim validate` then report:

| Situation | Result |
|---|---|
| unqualified `OBJ-NNN` that does not exist (bet Links or `products[].objectives`) | required failure |
| qualified `<source>:OBJ-NNN` that does not exist | required failure (cross-product reference check — reported once) |
| pending bet with no objective link, in a portfolio or a product with a portfolio source | non-required warning |
| pending bet with no objective link, in a product with no portfolio source | nothing |
| bet linked only to `Achieved` / `Dropped` / `Superseded` objectives | non-required warning naming them |

#### Delegating a bet to a product (portfolio mode only)

`/oprim:delegate BET-NNN --to <product>` turns a portfolio bet into a product team's bet without copying it. The two bets are linked both ways and then evolve independently:

```markdown
# portfolio oprim/bets/BET-004-…/bet.md
## Links
- Delegated to: checkout:BET-031

# checkout oprim/bets/BET-031-…/bet.md
## Links
- Objectives: acme-portfolio:OBJ-002
- Delegated from: acme-portfolio:BET-004
```

The product bet is drafted from the portfolio bet (title, why now, outcomes, kill criteria, objectives qualified to the portfolio); owner, review date and risks are asked fresh because the product owns them. The `Delegated from` qualifier is whatever name the *product* registered the portfolio under.

- **Local products** (`path:` source): the full bet, its target path and its backlog frontmatter are shown first, and nothing is written to the product until you confirm. Then the bet is created with the product's next free `BET-NNN` at the end of its backlog lane (by its own frontmatter), and the portfolio bet gets its `Delegated to` line. The product team reviews and commits it.
- **Git products** (`git:` source): oprim writes `outputs/handoffs/<product>-BET-NNN.md` (a note to the owner and the ready-to-paste bet, frontmatter included) and records `- Delegated to: <product>:pending-handoff`. Once the team has created the bet, `/oprim:delegate BET-NNN --to <product> --link BET-MMM` replaces the placeholder.

**Never-push guarantee:** delegation never writes under the remote-context cache, never creates commits or branches, and never pushes — in any repository.

The portfolio never stores the delegated bet's status: `oprim ovw --portfolio` lists each delegation with the product bet's live lane (or `closed`) and, when it is not `decided`, its frontmatter `status`. In portfolio mode `doctor`/`validate` check every pair:

| Situation | Result |
|---|---|
| `Delegated to: <product>:BET-MMM` with a matching `Delegated from` back-link | pass |
| `<product>:pending-handoff` | pass, annotated `pending handoff` |
| product bet missing, back-link missing, or back-link naming another bet | required failure |
| product bet says `Delegated from` a portfolio bet that doesn't list it back | required failure |
| handoff applied by the product but still `pending-handoff` in the portfolio | non-required — run `--link` |
| product unreachable | non-required |

#### The PM daily loop (portfolio mode only)

Five workflows are installed only in a portfolio workspace, for every agent. They work with zero linked products and need no calendar or chat integration — if such tools are available in the session they are used, otherwise they are skipped silently.

| Step | Workflow | What it does |
|---|---|---|
| Capture | `oprim-capture "<text>"` | Appends `- [ ] <YYYY-MM-DD HH:MM> <text>` to `inbox.md`. No questions, no routing. |
| Triage | `/oprim:triage` | One question per open inbox item: an idea (exploring bet) in a product, a portfolio idea, personal task (`STATE.md`) or discard. Local products are written only after you confirm the target path; git products get a handoff in `outputs/handoffs/`. Routed lines become `- [x] … → checkout:BET-012`. |
| Ingest | `/oprim:ingest <meeting note>` | Appends dated entries to `wiki/log.md`, `wiki/people/`, `wiki/products/`, `wiki/decisions/` (append-only), then proposes one destination per decision; nothing outside `wiki/` without confirmation, nothing in a product without a second one. |
| Start day | `/oprim:start-day` | A one-screen day plan from `STATE.md`, open inbox items and the boards (`oprim ovw --portfolio --json`, falling back to `oprim status --json`). |
| Plan week | `/oprim:plan-week` | Asks "what has to be true by Friday?" and lays out the week. |

`start-day` and `plan-week` maintain four sections of `STATE.md`: `Focus`, `In progress`, `Blockers` and `Last commands` (an append-only log of PM workflow runs).

**Ask first.** In portfolio mode `oprim-bet`, `oprim-pdr` and `oprim-criteria` ask 2–3 questions about the assumptions a draft rests on before drafting it. Turn it off per workflow, or on in a product workspace, with a map-shaped rule (string rules keep working as plain guidance):

```yaml
rules:
  bet: "Always link an objective"   # string: custom guidance only
  pdr:
    text: "Cite evidence"           # map: guidance + ask_first toggle
    ask_first: false
```

Product-mode installs are byte-identical unless a product sets `ask_first: true`.

#### Prioritization, comms and reviewer personas (portfolio mode only)

Four more workflows turn the boards into proposals and drafts. None of them changes a board or sends anything: outputs land in `outputs/` (personal, never exported through remote context) for you to edit and act on.

| Workflow | What it does |
|---|---|
| `/oprim:prioritize` | Ranks pending bets across the portfolio and its products by objective fit (Active objectives only), risk profile and door type, showing those inputs per bet with a one-line rationale. Outputs a proposed `lane`/`rank` frontmatter diff for the portfolio's own bets and suggestions addressed to product owners — it never edits any `bet.md`. |
| `/oprim:stakeholder-update` | Asks audience (exec / eng / sales / customers) and period, reads the boards, objectives, KPI reviews and bet decisions, and writes `outputs/<period-end>-stakeholder-update-<audience>.md`. |
| `/oprim:roadmap-comms` | Same inputs, a now / next / exploring roadmap at `outputs/<period-end>-roadmap-comms-<audience>.md`. |
| `/oprim:publish <ref>` | Renders a Notion-compatible PRD from a local or qualified bet or PDR (decision, `outcomes:`, specs) to `outputs/publish/<ref>.md`, headed "Source of truth: `<ref>` in git". Uploads to Notion only when you explicitly ask and a Notion tool is available; never reads back. |

Comms drafts start with `> DRAFT — verify before sending.`, cite every bet as `<source>:BET-NNN`, write `[TBD — confirm with <owner>]` instead of inventing a commitment, and ask about the audience first (the `ask_first` rule above applies: `rules.stakeholder-update` / `rules.roadmap-comms`).

**Reviewer personas (Claude only).** A portfolio install with Claude also writes three subagents to `.claude/agents/`:

| Agent | Reviews |
|---|---|
| `c-level` | a bet decision — strategic fit, opportunity cost, risk |
| `eng-lead` | a bet's spec deltas or `design.md` — testability, scope, hidden complexity |
| `data-eng` | a bet's `outcomes:` block (or its decision) — measurability, events/tables, baselines |

Ask Claude to "have the c-level agent review BET-004". Each persona appends one dated `## <persona> perspective` section and never edits existing content; re-reviewing appends a new section. The data-eng review is appended to `bet.md` below the body — never inside the frontmatter, so the `outcomes:` block `oprim measure` reads is untouched. Fork a persona like any workflow with `oprim/workflows/persona-<name>.template.md`.

### `oprim update`

Refreshes `/oprim:*` assistant commands for detected AI tools (Claude Code, Cursor, Codex, Gemini, Poolside, Mistral Vibe). Also additively merges any `oprim/config.yaml` schema keys introduced since the project was last updated — adding missing keys with their defaults, never touching values you've already set.

### `oprim doctor`

Reports pass/fail status for:

- oprim/ scaffold and config
- OpenSpec and Graphify integrations (optional)
- measurement environment variables (`AMPLITUDE_API_KEY`, `GOOGLE_APPLICATION_CREDENTIALS`)
- bets missing `discovery.md`
- bet frontmatter (valid `status`/`lane`/`rank`/`blocked_by`, folder agrees with `status`, no duplicate IDs; a v3 `sequence.yaml` layout is a required failure pointing to `oprim migrate`) and board health (WIP limit overruns, dangling or cyclic `blocked_by`; qualified `<source>:<ID>` entries are left to the cross-product check)
- cross-product `<source>:<ID>` references (see *Cross-product references* below)
- installed Claude skills that have drifted from the bundled versions (run `oprim update` to refresh)
- registered `remote_context` sources (reachable, identity resolves, name matches)
- installed assistant commands and hooks

### `oprim migrate`

Brings an older workspace up to date, in place:

1. Renames a legacy `primer/` directory to `oprim/` (skipped when `oprim/` exists).
2. Converts the v3 layout (`oprim/sequence.yaml`, `oprim/bets/pending/`, `oprim/bets/archived/`) to v4: each bet's state moves into its `bet.md` frontmatter (`status` from archived/`Decision: Kill`, `lane` and `rank` from its `sequence.yaml` position, `blocked_by` merged with the inverse of `unlocks`, `requires_pdrs` folded into its `PDRs:` line), open bets move to `oprim/bets/`, closed ones to `oprim/bets/_closed/`, `wip_limits` moves to `oprim/config.yaml`, and `sequence.yaml`, the generated views, their scripts, `index.md` and the `okf:` key are removed.

3. Folds notes, criteria contracts and KPI reviews into `bet.md` (BET-086): each `oprim/notes/NOTE-NNN-*.md` becomes a new `status: exploring` bet (next free BET IDs, in NOTE order; body under `## Why now`, tags under `## Notes`), each bet's `criteria.yaml` becomes its `outcomes:` frontmatter block entry for entry, each `oprim/reviews/YYYY-MM-DD-BET-NNN-*.md` becomes a `### YYYY-MM-DD KPI review` entry under that bet's `## Outcome` (open or closed, in date order), and local `NOTE-NNN` references are rewritten to the new BET IDs.

Each conversion is planned and verified (same board, no lost dependency, every note/metric/review exactly once, bodies otherwise unchanged) before anything is written; on any problem — e.g. a `sequence.yaml` entry with no bet directory, a review for a bet that doesn't exist, or a bet with both `criteria.yaml` and an `outcomes:` block — nothing is written and every problem is listed. Re-running on an up-to-date workspace is a no-op. Run `oprim update` afterwards to refresh agent skills. A *remote* source still on v3 keeps working read-only from a v4 workspace until it migrates.

`oprim migrate --specs` separately rewrites legacy current-truth specs to the canonical format.

### `oprim measure <bet-id>`

Generates and runs KPI measurements for a bet (open or closed) from the `outcomes:` block in its `bet.md` frontmatter: writes Amplitude event definitions and BigQuery SQL to `oprim/bets/BET-XXX/measurements/`, then executes them (requires `AMPLITUDE_API_KEY` / `GOOGLE_APPLICATION_CREDENTIALS` as applicable) and records a dated run result. Use `--dry-run` to generate the definition files without calling either API.

### `oprim ovw`

Prints the sequencing board (`now`/`next`/`later`/`backlog`) with each `now`/`next` bet annotated inline with its door type (1-way/2-way) and risk profile (value/usability/feasibility/viability), read from `bet.md`. Follows with an advisory section flagging things like an empty or overloaded `now` lane, a 1-way door bet with no 2-way door "unrisker" in flight, doors sequenced in the wrong order, or elevated risk without a mitigation plan.

#### `oprim ovw --portfolio` (portfolio mode only)

One deterministic view across every product, read from files through remote context (no agent involvement):

```bash
oprim ovw --portfolio           # per-workspace Now/Next with load (e.g. "checkout now 2/2"), then problem sections
oprim ovw --portfolio --json    # the same view model as JSON (products, dependencies, delegations, coverage, hygiene)
oprim ovw --portfolio --write   # write oprim/portfolio-view.md (plain markdown tables)
```

- **Boards** — the portfolio's own Now/Next, then each non-sunset `products:` entry with owner/squad and Now load against its `wip_limits.now`. A git source served from cache is marked `(stale)`; one with no cache is listed as `unreachable` instead of aborting.
- **Dependencies** — qualified `blocked_by` entries that don't resolve, or that are out of order (blocked bet in Now, blocker in Later/Backlog or off its board and not closed).
- **Delegations** — each portfolio bet's `Delegated to` targets with the product bet's live lane or `closed` state, or `pending handoff`.
- **Coverage** — active objectives with no Now/Next bet anywhere (directly, or via a `Delegated to`/`Delegated from` link), and Now/Next bets linked to no objective.
- **Hygiene** — pending bets whose `Review date` has passed, and promoted bets with no `outcomes:` block.

In portfolio mode `doctor`/`validate` also warn (non-required) when a product's Now exceeds its own `wip_limits.now`, or when total Now across the portfolio and its products exceeds `sequencing.wip_limits.portfolio_now` in the portfolio's `oprim/config.yaml`.

### `oprim context`

Manage citable connections between oprim workspaces across repositories:

| Subcommand | Description |
|---|---|
| `oprim context init [--description <text>]` | Declare the current project as a citable remote context — writes `.oprim-context/context.yaml` |
| `oprim context register --name <name> (--git <url> \| --local <path>) [--description <text>]` | Register another project's context as a source in this project's `oprim/config.yaml` |
| `oprim context list` | List registered sources with their canonical identity/description, without pulling full content |
| `oprim context [--source <name>]` | Print the fully resolved `oprim/` workspace content of every registered source (or just one) |

Git sources are cloned into a throttled local cache (`~/.oprim/remote-context-cache/`); local-path sources are always read live. `oprim doctor` validates that every registered source still resolves.

## Key concepts

### Product Decision Records (PDRs)

Durable product policy decisions stored at `oprim/decisions/PDR-XXX-name.md`. Separate from bet prioritization decisions so policy is never duplicated across initiative artifacts.

### Bet decisions

Say you're deciding whether to rewrite a legacy service, cut a feature that isn't landing, or invest in a new capability. Before you build, you write a *bet*: what's the problem, why tackle it now, and what outcome would tell you it worked. That artifact lives at `oprim/bets/BET-XXX-<slug>/bet.md` and links to relevant policy decisions (PDRs) so you're not restating policy each time. Its state is frontmatter at the top of that file — `status` (`exploring` | `decided` | `done` | `killed`), `lane` (`now` | `next` | `later` | `backlog`) and a sparse integer `rank` for a decided bet, `blocked_by`, and optionally its measurement contract as `outcomes:` — so moving or closing a bet edits that one file. A decided bet must have a filled-in kill criterion; an exploring bet is an idea kept off the board until it is decided. Open bets sit directly under `oprim/bets/`; closed bets move to `oprim/bets/_closed/`.

### Sequencing board

The Now/Next/Later board is computed on every read from open bets' frontmatter: grouped by `lane`, ordered by `rank` then ID. `unlocks` is derived (the inverse of `blocked_by`), and a closed blocker counts as satisfied. The Now WIP limit is `sequencing.wip_limits.now` in `oprim/config.yaml`. `oprim status` prints the board (`--json` for scripts); `/oprim:sequence` checks its health and moves bets by editing their `lane`/`rank`.

### Outcomes (criteria contracts)

The `outcomes:` block in a bet's `bet.md` frontmatter — one entry per metric with baseline, target, timeframe, launch date and data source (Amplitude or BigQuery). `oprim measure` reads it; `oprim validate` checks its shape and flags a promoted bet without one.

### KPI reviews

Dated `### YYYY-MM-DD KPI review` entries under a bet's `## Outcome` section — post-launch metric comparison and decision-quality reflection. Outcomes feed back into bet decisions, PDRs, and sequencing.

### Exploring bets

An idea worth keeping but not yet a decision is a bet with `status: exploring`: a normal `BET-NNN` ID and directory, only a title and why-now required, no `lane`/`rank`, never on the board or counted against WIP (`oprim ovw` lists them in an `EXPLORING` section). Deciding one requires a real kill criterion. Anything not yet worth a bet can go as a line in the optional `oprim/inbox.md`.

### Native specs

An opt-in alternative (or complement) to OpenSpec, chosen at `oprim init` time (`integrations.spec_framework: native`). Current truth for a capability lives at `oprim/specs/<capability>/spec.md`, written in Gherkin; an in-flight bet's proposed ADDED/MODIFIED/REMOVED delta lives at `oprim/bets/BET-XXX/specs/<capability>/spec.md` until `/oprim:archive` folds it into current truth. The first `oprim-spec` pass for a bet also scaffolds `design.md` (technical approach) and `tasks.md` (a flat, checkbox implementation list matching OpenSpec's own convention) alongside the spec delta; later passes for the same bet only touch the spec delta. A `tasks.md` with unchecked items makes `/oprim:archive` warn before archiving, so implementation completeness is visible without asking.

Scenarios are examples. **Invariants** state what must never break. They go in the same `spec.md`, under `## Invariants` above `## Requirements`:

```markdown
### Rule: INV-VALIDATE-01 validate never writes to the workspace
- enforced-by: packages/cli/src/__tests__/validate-command.test.ts
- source: PDR-002
```

An invariant is identified by its `INV-<TAG>-<NN>` ID. A bet's delta can ADD, MODIFY or REMOVE one in the usual delta sections; cross-capability invariants go in `oprim/specs/_system/spec.md`. Removing or weakening an invariant is a 1-way door (PDR-004): `oprim validate` fails a REMOVED invariant unless its ID is mentioned in the bet's `bet.md` or a PDR it links. It also flags an invariant with no `enforced-by` (non-required, so it fails only with `--strict`) and two open bets that touch the same invariant. `oprim-spec` reads invariants before drafting scenarios. Its `tasks.md` always starts with: never write code that violates an invariant; propose a delta instead.

### Remote context

Lets one project cite another project's `oprim/` workspace as read-only context — for example, a service repo citing a platform repo's PDRs. The cited project runs `oprim context init` once to become citable; the citing project runs `oprim context register` to add it as a source. See `oprim context` above.

A portfolio workspace's `oprim context init` also writes `mode: portfolio` into its identity, and `oprim context list` labels such sources `portfolio`.

### Cross-product references

Any oprim artifact in a registered source can be cited as `<source>:<ID>`, where `<source>` is a `remote_context.sources` name and `<ID>` is `BET-NNN`, `PDR-NNN` or `OBJ-NNN` — e.g. `checkout:BET-012`, `acme-portfolio:PDR-003`. An unqualified ID always means the current workspace. A leftover `<source>:NOTE-NNN` is only warned about — notes are now exploring bets, so cite the BET ID the source's `oprim migrate` assigned. Write it **without a space** after the colon: `[checkout:BET-012]` is a string in YAML, `[checkout: BET-012]` is a map (doctor warns about that).

Qualified references are recognised, in both product and portfolio mode, in an open bet's `blocked_by` frontmatter and in its `## Links` lines (`PDRs`, `Objectives`, `Delegated to`, `Delegated from`, `Cross-product`). `oprim doctor` / `oprim validate` resolve each one through remote context — each source is fetched at most once per run — and report the artifact's live state (bets their frontmatter `status`, PDRs/objectives their `## Status`). Nothing is copied into the citing repo.

| Outcome | Result |
|---|---|
| unknown qualifier | required failure |
| source reachable, artifact missing | required failure |
| source unreachable, no cache | non-required failure |
| source unreachable, served from last-known-good cache | pass, annotated `(stale)` |

## Agent commands

Install with `oprim update`, then use in Claude Code, Cursor, Codex, Gemini, Poolside, or Mistral Vibe:

| Command | Description |
|---------|-------------|
| `/oprim:promote BET-XXX` | Promote a prioritized bet to an OpenSpec (or native spec) change with criteria linking |
| `/oprim:sequence` | Validate the sequencing board and suggest rebalancing |
| `/oprim:archive` | Archive a completed bet — move it out of the active board |
| `/oprim:context-init` | Guided Q&A to declare the current project a citable remote context |
| `/oprim:explore` | Investigate a problem and compare candidate framings before a bet is drafted (read-only, hands off to `/oprim:bet`) |
| `/oprim:reconcile` | Detect and fix drift across linked PDR/bet/spec artifacts, one confirmed fix at a time |
| `oprim-bet` | Create a new bet directory and `bet.md` — decided (end of the backlog, by its own frontmatter) or exploring (an idea, off the board) — or decide an exploring bet |
| `oprim-pdr` | Create a new Product Decision Record with an auto-assigned ID |
| `oprim-criteria` | Create or append to a bet's `outcomes:` metric contract in its frontmatter |
| `oprim-review` | Append a dated KPI review under a bet's `## Outcome`, pre-filled from its `outcomes:` |
| `oprim-objective` | Portfolio mode only — create an objective (OKR) with an auto-assigned `OBJ-NNN` ID, or supersede one |
| `/oprim:delegate BET-NNN --to <product>` | Portfolio mode only — delegate a bet to a product with two-way links (confirmed write for local products, handoff file for git products; never pushes) |

## Authority boundaries

Open Product Primer owns **why / order / outcomes**.
**What / how** for each change is owned by OpenSpec, or by oprim's own native specs if that framework is selected — never both.

Primer artifacts never duplicate implementation requirements.
Spec artifacts (OpenSpec or native) never duplicate prioritization rationale.
The link between the layers is the promotion contract (`/oprim:promote`).

## npm package

Package: `@open-product-primer/cli`
Bin aliases: `oprim`, `open-product-primer`
Source: `packages/cli/`

Releases are published via GitHub Actions on `v*` tags using [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) (see `.github/workflows/release.yml`).
