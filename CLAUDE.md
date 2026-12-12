# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

All development commands run from `packages/cli/`:

```bash
cd packages/cli
npm install        # install dependencies
npm run build      # compile TypeScript → dist/
npm run dev        # watch mode
npm test           # run all tests (vitest)
npm test -- --reporter=verbose  # verbose output
npx vitest run src/__tests__/detect.test.ts  # run a single test file
```

To test the CLI locally (`dist/` is not tracked in git — run `npm run build` first; CI fails if anything under `packages/cli/dist/` is committed):
```bash
node dist/cli.js init
node dist/cli.js doctor
node dist/cli.js validate
```

Releases publish automatically via GitHub Actions when a `v*` tag is pushed to `main`.

### `oprim validate`

A standalone, CI-runnable counterpart to `oprim doctor`: it aggregates bet-integrity (frontmatter state + board health), skill-version-drift, bet definition-of-done, spec-delta drift, and cross-bet conflict checks into one report and exits non-zero when a check fails, so a team can gate a merge or release on it (`doctor` never sets a non-zero exit code).

```bash
oprim validate                    # human-readable report; exits non-zero only on a required check failure
oprim validate --json             # print { "checks": [...] } instead of the human-readable report
oprim validate --strict           # exit non-zero on ANY failing check, not only required ones
oprim validate --diff <BET-ID>    # preview a bet's specs/<capability>/spec.md delta folded into
                                   # oprim/specs/<capability>/spec.md, without writing any files
```

Suggested CI usage (e.g. a GitHub Actions step gating a PR merge):
```yaml
- name: Validate oprim workspace
  run: npx oprim validate --strict --json
```

## Architecture

This repo is itself an `oprim`-managed project — the `oprim/` workspace and `.claude/` configs here are live data produced by the tool.

### Source layout (`packages/cli/src/`)

- **`cli.ts`** — Commander entrypoint; registers all subcommands
- **`commands/`** — one file per CLI subcommand (`init` — incl. `--mode portfolio`, `update`, `doctor`, `validate`, `migrate` — `primer/` rename + v3→v4 layout, `measure`, `status`, `ovw` — incl. `--portfolio`, `context`)
- **`lib/bets.ts`** (BET-085) — the only reader of bet state. Each bet's state is mandatory `bet.md` frontmatter: `status: decided|done|killed`, `lane: now|next|later|backlog`, sparse integer `rank`, `blocked_by` (lane/rank only while `decided`). Open bets live at `oprim/bets/BET-NNN-<slug>/`, closed ones at `oprim/bets/_closed/`. `loadBets()` never throws — it returns `{ bets, problems, layout, wipLimits }`; `computeBoard()` groups open decided bets by lane, sorted by `(rank, id)`; `unlocks` is derived (`deriveUnlocks()`, inverse of `blocked_by`) and a closed blocker counts as satisfied (`openBlockers()`); also `findBlockedByCycles()`, `nextBetId()`, `resolveBetDir()` (open + closed, `BET-01` never matches `BET-012`). WIP limits live in `oprim/config.yaml` `sequencing.wip_limits.{now,portfolio_now}`. There is no `sequence.yaml`, no generated `sequence-view.md`/`decisions-view.md`, no view scripts, no `index.md` and no OKF frontmatter
- **`lib/bets-v3.ts`** — read-only v3 reader (`sequence.yaml` + `bets/pending/` + `bets/archived/`), used by `loadBets()` when `detectLayout()` sees a v3 workspace: status = archived → done, `- Decision: Kill` → killed, else decided; lane = sequence bucket (unlisted pending bets → backlog after the listed ones, in ID order); rank = (position + 1) × 10; `blocked_by` ∪ inverse `unlocks`. Locally a v3 layout is a required `doctor`/`validate` failure pointing to `oprim migrate`; remote v3 sources keep working read-only
- **`lib/migrate-v4.ts`** — `planV4Migration()` builds the whole v3→v4 conversion in memory and verifies it (board equality, `blocked_by` superset, bodies differ only by the Decision-line removal / `requires_pdrs` → `PDRs:` union / path rewrites), collecting problems (orphan `sequence.yaml` entry, stray files, duplicate IDs) instead of throwing; `applyV4Migration()` writes only a problem-free plan
- **`lib/detect.ts`** — detects OpenSpec, Graphify, and AI agent environments (`.claude/`, `.cursor/`, `AGENTS.md`, `GEMINI.md`, `.poolside/`, `.vibe/`, `.qwen/`, `.kimi/`, `.dsh/`)
- **`lib/install-agent.ts`** — orchestrates which files get written to which agent directories (hooks, tombstone cleanup, PDR-surfacing Step 0 injection); the workflow *content* itself now lives in `workflow-schema.ts`/`workflow-renderer.ts`/`workflows/*` (see below). Supports `claude`, `cursor`, `codex`, `gemini`, `poolside`, `vibe`, `qwen`, `kimi`, `dsh`. Claude gets skills + command wrappers + hooks; Poolside, Mistral Vibe, Qwen Code, and DeepSeek Harness get skills + an `AGENTS.md`-style instruction file (Vibe's `vibe.skill`, Qwen's `qwen.skill`, and DeepSeek Harness's `dsh.skill` schema gates default to mirroring `poolside.skill` when a workflow's schema declares no `vibe:`/`qwen:`/`dsh:` key, so bundled/forked schemas don't need a new key to keep working); Kimi CLI is a split-path install — detected via `.kimi/` but skills written to a project-root `.skills/` directory (not `.kimi/skills/`), per Kimi's actual skill-discovery convention, plus the same `AGENTS.md`-style instruction file (its `kimi.skill` schema gate also defaults to mirroring `poolside.skill`); DeepSeek Harness writes skills directly to `.dsh/skills/` (not split-path like Kimi), per its own documented skill-discovery convention; Codex/Gemini get inline workflow text written into `AGENTS.md`/`GEMINI.md` between `<!-- oprim:start -->` / `<!-- oprim:end -->` delimiters; Cursor gets full inline command files
- **`lib/workflow-schema.ts`** — loads a workflow's `<id>.schema.yaml` + `<id>.template.md`, resolving a project-level `oprim/workflows/<id>.{schema.yaml,template.md}` override over the CLI-bundled default (independently per file); throws an actionable, file-naming error on a malformed override rather than silently falling back. Also `workflowIdsFor(target, mode)`: which workflows each agent surface installs is derived from schemas — a workflow is in the standard install set only if it declares `order:` (sort key; bundled values reproduce the inline-block section order), targets that surface, and lists the workspace mode in `modes:` (absent → both modes, except `spec-authoring` → `[product]`). An override that omits `order`/`modes` inherits the bundled values. A new workflow needs an `order:` to be installed at all
- **`lib/workflow-renderer.ts`** — renders a resolved schema+template pair into each agent's output shape: Claude skill body / thin command wrapper, Cursor skill body / condensed inline command, and the shared Codex/Gemini/Poolside/Vibe inline instruction block
- **`workflows/`** — one `<id>.schema.yaml` + `<id>.template.md` pair per oprim workflow (`bet`, `pdr`, `note`, `criteria`, `review`, `archive`, `sequence`, `context`, `spec-authoring`, `promote`, plus the portfolio-only PM loop `capture`, `triage`, `ingest`, `start-day`, `plan-week`, `objective`, `delegate`, `prioritize`, `stakeholder-update`, `roadmap-comms` and `publish` with `modes: [portfolio]`, and the portfolio-only Claude reviewer personas `persona-c-level`, `persona-eng-lead`, `persona-data-eng` — BET-081: these declare `claude.agent: <name>` (a lowercase slug) instead of a skill/command and are written to `.claude/agents/<name>.md` via the `claude-agent` install target; `checkSkillVersionDrift` also checks them), plus bundled, non-overridable variant files (`<id>.cursor-command.md`, `<id>.inline.md`, and `promote.<framework>.template.md`) that back the condensed Cursor/Codex/Gemini/Poolside/Vibe renderings. Copied into `dist/workflows/` at build time by `scripts/copy-workflow-assets.js` (tsc does not copy non-`.ts` files)
- **`lib/workflow-rules.ts`** — BET-080 ask-first rule: `rules.<id>` in `oprim/config.yaml` is a string (guidance) or `{ text, ask_first }`; `applyAskFirstBlocks()` strips `<!-- oprim:portfolio:start/end -->` blocks (with the newlines before them) unless ask-first is on — default on in portfolio, off in product, overridden by `ask_first`. Applied to skill bodies, Cursor commands and inline sections, so product output is byte-identical by construction. Write a block as its own paragraph/list item (delimiters on their own lines) or as an inline sentence ending in a space before the end delimiter. The skill-drift check renders bundled skills with the project's mode and rules
- **`lib/workspace-mode.ts`** — the only reader of `mode:` in `oprim/config.yaml` (`readWorkspaceMode()`: absent key → `product`; `validateWorkspaceMode()`: unknown value → required failure). Commands branch on it; nothing ever writes `mode: product` into an existing config
- **`lib/portfolio/`** — portfolio-mode-only code behind a single `mode === 'portfolio'` guard (PDR-001): `templates.ts` (portfolio config + handbook/`STATE.md`/`inbox.md`/`wiki/` scaffold, kept out of `lib/templates.ts` so product templates never change), `scaffold.ts` (`scaffoldPortfolio()`, all `writeFileIfAbsent`), `checks.ts` (`runWorkspaceModeChecks()` used by `doctor` and `validate`), `products.ts` (`readProducts()`/`checkProductRegistry()` — `products:` entries only name a `remote_context` source; portfolio mode only), `objectives.ts` (BET-077, also runs in both modes — `listObjectives()`, `hasPortfolioContext()` (portfolio mode, or any source whose identity has `mode: portfolio`) and `checkObjectiveLinks()`: dangling *unqualified* `OBJ-NNN` in bet `## Links`/`products[].objectives` → required; unlinked open bet → non-required, only where a portfolio exists; bet serving only Achieved/Dropped/Superseded objectives → non-required. Qualified dangling refs are left to `checkCrossProductRefs`, and doctor/validate share one `RefResolver` between the two, so each source is fetched once), and `refs.ts` — the main exception to the guard: the `<source>:<BET|PDR|OBJ|NOTE>-NNN` cross-product reference grammar (`parseRef()`), `RefResolver` (memoises `resolveFull()` per source; relative `path:` sources resolve against the project root), `collectRefs()` (open bets' `blocked_by` frontmatter + their `## Links`) and `checkCrossProductRefs()`, run by `doctor`/`validate` in **both** modes. A BET reference's state is the bet's frontmatter `status`. `checkBetIntegrity` skips qualified `blocked_by` entries and hints on `checkout: BET-012` (YAML map). Severity: unknown qualifier / reachable-but-missing → required; unreachable with no cache → non-required; stale cache → pass `(stale)`. `RemoteContextIdentity.mode` (`.oprim-context/context.yaml`) is written as `portfolio` by `oprim context init` in a portfolio workspace and labelled by `context list`
- **`lib/portfolio/delegation.ts`** (BET-078) — read-only invariants behind the `/oprim:delegate` workflow: `findDelegations()` parses portfolio bets' `- Delegated to: <product>:BET-MMM` (or `<product>:pending-handoff`) lines; `checkDelegationLinks()` (portfolio mode, `doctor`/`validate`) requires the product bet to exist with a `- Delegated from: <qualifier>:BET-NNN` back-link, where the qualifier is compared by resolving it through the *product's* `remote_context.sources` to the portfolio (path or identity), never by string; also reports the reverse (product back-link with no forward link). `pending-handoff` passes. The view's `delegations` section reads the product bet's lane or `closed` state (and a non-`decided` status) live — never stored in the portfolio
- **`lib/bet-meta.ts`** — shared `bet.md` parsing (`resolveBetFile()`, door type, risk profile, `Review date`, `## Links` tokens) used by both `commands/ovw.ts` and the portfolio view
- **`lib/portfolio/view.ts` / `render.ts` / `wip.ts`** (BET-079) — `buildPortfolioView(projectRoot, today)` builds the `oprim ovw --portfolio` model (per-product boards via `RefResolver.resolveWorkspace()`, out-of-order/unresolved qualified `blocked_by`, objective coverage incl. `Delegated to/from`, overdue reviews and missing criteria); `today` is injected so output is deterministic. `render.ts` holds the pure terminal and `oprim/portfolio-view.md` renderers; `checkPortfolioWip()` (per-product `wip_limits.now` and portfolio-wide `wip_limits.portfolio_now`, sunset excluded) runs in `doctor`/`validate` in portfolio mode only
- **`lib/scaffold.ts`** — thin filesystem helpers (`ensureDir`, `writeFile`, `writeFileIfAbsent`)
- **`lib/templates.ts`** — YAML/Markdown template strings for the `oprim/` workspace files, including `configTemplate()` for `oprim/config.yaml`
- **`lib/config-merge.ts`** — additive, non-destructive merge of new `oprim/config.yaml` schema keys (`context`, `rules`, `remote_context`, `integrations.spec_framework`) into existing projects on `oprim update`; edits the raw text rather than parsing+re-dumping YAML so untouched lines are never reformatted
- **`lib/integrity.ts`** — `checkBetIntegrity()`: `loadBets()` problems (invalid frontmatter, status ⇔ `_closed/` folder, duplicate IDs, local v3 layout → required) plus non-required board health (Now WIP, dangling `blocked_by`, cycles) and installed-Claude-skill version drift against the bundled `install-agent.ts` content; reused as-is by `oprim validate`
- **`lib/spec-delta.ts`** — `foldDelta()` (ADDED-append / MODIFIED-replace / REMOVED-delete, matching `### Requirement:` headers whitespace-insensitively) and `findCrossBetConflicts()` (overlapping requirement headers across active bets' deltas), extracted out of `/oprim:archive`'s prose (`workflows/archive.template.md`) into shared, testable TypeScript that `oprim validate` calls deterministically; also `resolveBetDirectory()`/`normalizeBetId()`, the same bet-ID-to-directory resolution `/oprim:archive` describes
- **`lib/validate-checks.ts`** — the checks unique to `oprim validate` (not shared with `doctor`): `checkBetDefinitionOfDone()` (a promoted bet — one whose `bet.md` links a non-placeholder OpenSpec change — must have a `criteria.yaml`), `checkSpecDeltaDrift()` (a bet's MODIFIED/REMOVED delta requirement must still header-match `oprim/specs/<capability>/spec.md`), and `checkCrossBetConflicts()` (wraps `spec-delta.ts`'s `findCrossBetConflicts()` into `Check[]` entries)
- **`lib/remote-context.ts`** — resolves `remote_context.sources` entries (git or local path) declared in `oprim/config.yaml`; git sources are cloned into a throttled cache at `~/.oprim/remote-context-cache/` (identity-only sparse clone vs. full clone, see below)
- **`lib/measure.ts`** — Amplitude and BigQuery metric fetching for the `measure` subcommand
- **`__tests__/`** — Vitest tests using real temp directories (no mocking of the filesystem)

### Key design: skills as declarative schema + template pairs

Each `/oprim:*` workflow's content is a `<id>.schema.yaml` (metadata: `skillName`, `title`, `description`, per-agent targets) + `<id>.template.md` (the instructional body) pair under `packages/cli/src/workflows/`. `oprim update` re-renders them via `workflow-renderer.ts` and overwrites the installed files in the target agent directories. This means the source of truth for a workflow's wording is `workflows/<id>.template.md`, not the installed files in `.claude/skills/` — and, unlike the old string-literal-function design, a project can fork a single workflow without touching CLI TypeScript at all (see "Forking a workflow" below).

#### Forking a workflow

Drop `oprim/workflows/<id>.schema.yaml` and/or `oprim/workflows/<id>.template.md` into your own repo (matching a bundled workflow id — see the list in `workflows/` above). Either file alone is enough; the other falls back to the CLI-bundled default. The next `oprim update` renders your fork for every installed agent instead of the bundled version. This only forks that one workflow — a malformed override fails loudly (naming the file) rather than silently falling back, and `oprim doctor`'s skill-drift check will (correctly) keep flagging the installed file as differing from the CLI-bundled default, since you opted into the fork.

### Claude Code hook architecture

`oprim init/update` installs two hooks in `.claude/hooks/`:
- **`on-prompt-submit.sh`** — detects when `/opsx:archive` is invoked and writes a `.archive-pending` flag file
- **`on-stop.sh`** — on session stop, reads the flag file, finds the linked bet ID from the archived OpenSpec proposal, and blocks to prompt `/oprim:archive` co-archival

Hook registration is merged into `.claude/settings.json` (does not clobber existing hooks).

`CLAUDE_CODE_ENABLE_FUNCTION_HOOKS` is a real, official Claude Code beta feature (anthropics/claude-code#91870), not a rumor or third-party env var — relevant when assessing feasibility risk for any mod/bet proposing live in-session hooks (e.g. `BET-050`–`BET-066`).

### Authority boundaries

- `oprim/` owns **why / order / outcomes** (PDRs, bets, sequencing, KPI reviews)
- `openspec/changes/` owns **what / how** (proposals, designs, tasks, specs)
- In a **portfolio workspace** (`mode: portfolio`, see `oprim/decisions/PDR-001`), the portfolio owns company-wide context, objectives and cross-product ordering and never holds specs (`spec_framework: none`, enforced by `doctor`/`validate`); products own their own bets/specs and only cite the portfolio read-only through remote context. Citable portfolio content lives under `oprim/` (`handbook/`, `objectives/`); personal PM files (`STATE.md`, `inbox.md`, `wiki/`, `outputs/`) live at the project root so remote context never exports them
- The link between layers is the `/oprim:promote` command, which invokes `/opsx:propose` to create the OpenSpec change
- When the `native` speccing framework is selected (opt-in, alongside/instead of OpenSpec): `oprim/specs/<capability>/spec.md` is current truth; `oprim/bets/BET-NNN.../specs/<capability>/spec.md` holds an open bet's ADDED/MODIFIED/REMOVED delta until `/oprim:archive` folds it into current truth. `/oprim:archive` sets `status: done|killed`, drops `lane`/`rank` and moves the bet to `oprim/bets/_closed/`. A native-mode bet's first `oprim-spec` pass also scaffolds `design.md`/`tasks.md` alongside the spec delta; `/oprim:archive` warns if `tasks.md` still has unchecked items
- Current-truth specs have one canonical format: an optional preamble (`# <capability> Specification`, `## Purpose`) followed by a single flat `## Requirements` section. Delta headings (`## ADDED/MODIFIED/REMOVED Requirements`) belong only in a bet's delta; in current truth they are the *legacy* format. `readCurrentTruth()` in `lib/spec-delta.ts` reads both, `foldDelta()` keeps the preamble and every untouched requirement and always writes canonical, and it throws rather than fold into a file whose `### Requirement:` headers it can't all place. `oprim migrate --specs` rewrites legacy files losslessly (verified per file before writing); `oprim doctor` warns when one exists

### Remote context

A project opts into being cited by others by running `oprim context init`, which writes an identity file at `.oprim-context/context.yaml` (`name`, `version`, `description`). A *consuming* project registers that project as a source via `oprim context register --git <url>|--local <path> --name <name>`, stored under the `remote_context` block of its own `oprim/config.yaml`. `oprim context` (optionally `--source <name>`) resolves and prints each registered source's `oprim/` workspace content; `oprim context list` only resolves identity (cheap) without pulling full content. `oprim doctor` validates every registered source can still resolve. Git sources are cached under `~/.oprim/remote-context-cache/<name>-<hash>/{identity,full}/` with a 5-minute fetch throttle (`OPRIM_REMOTE_CONTEXT_THROTTLE_MS` override, cache dir override via `OPRIM_REMOTE_CONTEXT_CACHE_DIR` — both used by tests to avoid touching the real home directory); a full clone that fails after previously succeeding degrades to serving the last-known-good clone as stale rather than erroring.

### Agent detection

`detectAvailableAgents()` checks for: `.claude/` → `claude`, `.cursor/` → `cursor`, `AGENTS.md` → `codex`, `GEMINI.md` → `gemini`, `.poolside/` → `poolside`, `.vibe/` → `vibe`, `.qwen/` → `qwen`, `.kimi/` → `kimi`, `.dsh/` → `dsh`. This drives which agents are pre-checked in the interactive `oprim init` prompt.
