# BET-086 design — fold notes, criteria and reviews into the bet file

## Goal
One artifact type per change. A note, a measurement contract and a KPI review are stages of a bet, so they live in `bet.md`:

| Before | After |
|---|---|
| `oprim/notes/NOTE-NNN-*.md` | a bet with `status: exploring` (off-board, no lane/rank) |
| `oprim/bets/BET-NNN-*/criteria.yaml` | `outcomes:` block in `bet.md` frontmatter |
| `oprim/reviews/YYYY-MM-DD-BET-NNN-kpi.md` | `### YYYY-MM-DD KPI review` entries under `## Outcome` in `bet.md` |
| (none) | optional, unvalidated `oprim/inbox.md` for throwaway capture |

`measurements/` (generated definitions and `run-*.yaml`) stays as a sidecar: it is machine output, not authored content.

## Key decisions
1. **`exploring` is a status, not a lane.** It sits beside `decided|done|killed` in `lib/bets.ts`. Exploring bets carry no `lane`/`rank`, are excluded from `computeBoard()` and WIP, but count as open for `nextBetId()`, `blocked_by` resolution and `resolveBetDir()`. `ovw` lists them in an `EXPLORING` section after the lanes.
2. **Core-value guard is a required check.** A `decided` bet with a missing or placeholder kill criterion fails `doctor`/`validate`. The placeholder test reuses the template text (`workflows/bet.template.md`), so the template and the check can't drift. An exploring bet may skip the kill criterion; deciding it is the gate.
3. **`outcomes:` keeps the `criteria.yaml` metric shape exactly** (`id, name, baseline, target, timeframe, launch_date, source{type,definition}, segment`). Migration is then a key move, `CriteriaMetric` in `lib/measure.ts` is reused unchanged, and only the loader changes (read `bet.md` frontmatter via `lib/bets.ts` instead of `criteria.yaml`).
4. **Frontmatter allow-list grows by one key.** `lib/bets.ts` currently treats frontmatter as exactly the state. It now allows `outcomes` and validates its shape. Any other key stays an error.
5. **Migration follows the v3→v4 pattern.** Add `planNotesMigration()`/`applyNotesMigration()` (in `lib/migrate-v4.ts` or a sibling `lib/migrate-fold.ts`): build in memory, verify, collect problems, write only a problem-free plan. `oprim migrate` runs v3→v4 first, then this one, so a v3 workspace with notes goes all the way in one command.
6. **NOTE IDs retire.** New BET IDs are assigned in NOTE order after the current max. References are rewritten during migration. `refs.ts` drops `NOTE` from the grammar, and a leftover `<source>:NOTE-NNN` is a non-required warning (the source may not have migrated yet).

## Alternatives considered
- **Exploring bets in the backlog lane.** Rejected: unranked ideas pollute the backlog and WIP math, and the point is that they are not yet decisions.
- **Write `measure` actuals into `bet.md`.** Rejected: the CLI would edit prose. Run files stay generated; the review skill offers their actuals as defaults.
- **Keep `criteria.yaml` read as a fallback.** Rejected: two sources of truth. A leftover file is a required failure pointing at `oprim migrate`.

## Risks
- **Lossy migration** (feasibility, 1-way door). Mitigated by verify-before-write: every note, metric and review must appear exactly once, and existing bet text may change only by additions and NOTE-ref rewrites.
- **`oprim measure` regression** (the bet's kill criterion). Covered by running the existing measure tests against an `outcomes:` fixture before deleting the `criteria.yaml` path.
- **Skill text still names notes/criteria/reviews** in portfolio PM workflows (`capture`, `triage`, personas). Out of scope here; owned by BET-089/BET-092. Until then those workflows should point at exploring bets where they create notes.
- **`note-authoring` current truth becomes empty** after the fold. `/oprim:archive` will leave `oprim/specs/note-authoring/spec.md` with only a `## Requirements` header; delete it by hand at archive time.
