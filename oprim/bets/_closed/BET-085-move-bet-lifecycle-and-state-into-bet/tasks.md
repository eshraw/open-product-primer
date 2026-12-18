# Tasks: BET-085 Move bet lifecycle and state into bet frontmatter

## 1. Core library (`lib/bets.ts`)
- [x] 1.1 Add `loadBets()` (v4 reader: `bets/*/bet.md` + `bets/_closed/*/bet.md`, frontmatter → `Bet`, problems instead of throws)
- [x] 1.2 Add v3 read-only mode to `loadBets()` (synthesize `Bet[]` from `sequence.yaml` + `pending/` + `archived/`), reporting `layout: 'v3'`
- [x] 1.3 Add `computeBoard()` (open bets by lane, sorted by `(rank, id)`), derived `unlocks`, blocked state
- [x] 1.4 Add `nextBetId()` and `resolveBetDir()` (open + closed, slug-safe prefix match)
- [x] 1.5 Unit tests for 1.1–1.4 with real temp dirs (missing frontmatter, bad status, string rank, ties, closed-bet `blocked_by`)

## 2. Validation
- [x] 2.1 Replace `checkSequenceIntegrity` in `lib/integrity.ts` with frontmatter checks per design.md's table (required vs non-required)
- [x] 2.2 Add status ⇔ `_closed/` folder check and duplicate-ID check (required)
- [x] 2.3 Add `blocked_by` cycle detection (non-required)
- [x] 2.4 WIP check reads `config.yaml` `sequencing.wip_limits.now`; update `lib/portfolio/wip.ts` the same way
- [x] 2.5 Local v3 layout → required failure pointing to `oprim migrate`, in both `doctor` and `validate`
- [x] 2.6 Update `integrity.test.ts`, `doctor.test.ts`, `validate-command.test.ts`

## 3. Consumers
- [x] 3.1 `commands/status.ts`: render the computed board (lane, rank order, blocked marker); `--json` keeps lane keys and adds `rank`/`blocked_by`
- [x] 3.2 `commands/ovw.ts`, `list.ts`, `show.ts`, `lib/artifacts.ts`, `lib/bet-meta.ts`: go through `loadBets()`/`resolveBetDir()`; `status` comes from frontmatter, not the `- Decision:` line
- [x] 3.3 `lib/spec-delta.ts` + `lib/validate-checks.ts`: active bets = open bets; delta paths under `bets/<dir>/specs/`
- [x] 3.4 `lib/portfolio/refs.ts`: `collectRefs()` reads `blocked_by` from frontmatter; `RefResolver.resolveWorkspace()` uses `loadBets()` (v3 read-only for remote sources)
- [x] 3.5 `lib/portfolio/view.ts`, `delegation.ts`, `objectives.ts`: open/closed from `status`; drop the `not on board` state
- [x] 3.6 Update the affected tests (`status-command`, `ovw`, `list-command`, `show-command`, `portfolio-view`, `delegation`, `objectives`, `cross-product-refs`, `validate-checks`), including one remote-v3-source fixture

## 4. Init, update, templates
- [x] 4.1 `templates.ts`: bet template gets frontmatter and loses `- Decision:`; remove `okfFrontmatter`, `indexTemplate`, `sequenceTemplate`, `sequenceViewScriptTemplate`, `decisionsViewScriptTemplate`
- [x] 4.2 `init`: no OKF prompt, no `sequence.yaml`, no `scripts/`, no `index.md`; create `bets/` and `bets/_closed/`; template file is `oprim/templates/bet.md`
- [x] 4.3 `update`: stop writing view scripts and stop reading `okf.enabled`; print a one-line `oprim migrate` hint when the local layout is v3
- [x] 4.4 `lib/portfolio/templates.ts` + `scaffold.ts`: same removals in portfolio mode; drop `readOkfEnabledFromConfig` and its use in `ovw --portfolio` markdown
- [x] 4.5 Hook template `on-stop.sh`: remove the `sequence.yaml` awk "Now lane has capacity" block
- [x] 4.6 Update `templates.test.ts`, `integration.test.ts`, `portfolio.test.ts`, `product-parity.test.ts`

## 5. Workflows (skills)
- [x] 5.1 `bet`: write `bets/BET-NNN-<slug>/bet.md` with frontmatter (`decided`, `backlog`, max backlog rank + 10, `[]`); ID scan over `bets/` + `bets/_closed/`
- [x] 5.2 `sequence`: moves edit `lane`/`rank` on the moved bet only; explain sparse ranks; remove view regeneration
- [x] 5.3 `archive`: set `status: done|killed`, drop `lane`/`rank`, fold deltas, move to `bets/_closed/`; the dependents warning scans `blocked_by`
- [x] 5.4 `promote`, `spec-authoring`, `criteria`, `review`, `note`, `explore`, `reconcile`, `pdr`: path/field updates; `pdr` drops decisions-view regeneration
- [x] 5.5 Portfolio workflows (`delegate`, `prioritize`, `plan-week`, `start-day`, `stakeholder-update`, `roadmap-comms`): path/field updates
- [x] 5.6 Matching `*.inline.md` / `*.cursor-command.md` variants; re-render and update `install-agent.test.ts` snapshots

## 6. Migration (`oprim migrate`)
- [x] 6.1 Detect v3 vs v4; "already v4" no-op
- [x] 6.2 Build an in-memory plan per design.md (status, lane, rank, `blocked_by` ∪ inverse `unlocks`, `requires_pdrs` → Links, Decision line removal, OKF field drop, in-body path rewrite)
- [x] 6.3 Workspace-level plan: `wip_limits` → config (raw-text edit via `config-merge.ts`), remove `okf:`, delete `sequence.yaml`, views, scripts, `index.md`
- [x] 6.4 Verify step (orphan entries abort; board equality; `blocked_by` superset; bet count; bodies otherwise byte-identical); on failure write nothing and report all problems
- [x] 6.5 Write step + report (one line per bet, plus unboarded, killed-moved, OKF-dropped and wip-difference notes)
- [x] 6.6 Tests: fixture copied from this repo's v3 workspace; Kill in pending, Defer, unboarded bet, `unlocks` without a matching `blocked_by`, qualified `blocked_by`, orphan `sequence.yaml` entry (abort), idempotent re-run, `primer/` + v3 in one run

## 7. This repo and docs
- [x] 7.1 Run `oprim migrate` on this repo's own `oprim/` and commit the result as its own commit (migrated, plus `examples/`; skills refreshed with `oprim update` — the commit itself is left to the owner)
- [x] 7.2 Before archive, sweep `oprim/specs/` for remaining `bets/pending`, `bets/archived` and `sequence.yaml` references (≈15 capabilities beyond the deltas in this bet) and add MODIFIED deltas for each
- [x] 7.3 Update `CLAUDE.md` (architecture: `lib/bets.ts`, layout, removed views/OKF) and README sections that describe `sequence.yaml`
- [x] 7.4 CHANGELOG: breaking format change, the `oprim migrate` instruction, and remote v3 read-only support with its planned removal (`packages/cli/CHANGELOG.md` is generated by release-please, so this goes in the commit's `BREAKING CHANGE:` footer rather than a hand-edited section)
- [x] 7.5 Update BET-085's expected outcome: reconcile removal moves to BET-086 (see design.md, Out of scope)
