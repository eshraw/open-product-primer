# Tasks: BET-093 Make measurement sources pluggable

## 0. Before writing code
- [x] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).

## 1. Adapter table
- [x] 1.1 Create `lib/measure-adapters/` with `amplitude.ts`, `bigquery.ts`, `manual.ts` moved out of `lib/measure.ts`, and `index.ts` holding the `source.type` → adapter table
- [x] 1.2 Rewrite `lib/measure-run.ts` to loop over the table with no per-source branch; keep `MeasureEvent`/`MeasureOutcome` unchanged (MCP `measure` tool, INV-MCP-03)
- [x] 1.3 Lazy SDK loader: resolve from the project root, then from the CLI; a missing module → `pending` with `<pkg> not installed — run: npm i -D <pkg>`

## 2. Databricks
- [x] 2.1 Add `databricks` to `OUTCOME_SOURCE_TYPES` in `lib/bets.ts` and the `CriteriaMetric` type
- [x] 2.2 Share the SQL generator (`generateWarehouseSQL(metric, dialect)`), and write `databricks-<id>.sql`
- [x] 2.3 `databricks.ts` adapter over `@databricks/sql`, env `DATABRICKS_HOST`/`DATABRICKS_HTTP_PATH`/`DATABRICKS_TOKEN`

## 3. Packaging
- [x] 3.1 `packages/cli/package.json`: move `@google-cloud/bigquery` to optional `peerDependencies` and add `@databricks/sql` the same way (no `devDependencies`: tests inject a fake loader)
- [x] 3.2 Make sure `npm run build` succeeds with neither SDK installed (no `typeof import()` of an SDK)

## 4. Validate
- [x] 4.1 `health-checks.ts`: derive the measurement `info` checks (env vars + package present) from the adapter table, for every used source type

## 5. Tests
- [x] 5.1 `__tests__/measure-adapters.test.ts`: INV-MEASURE-01 (no cloud SDK in `dependencies`; adapters only `import()` lazily) and INV-MEASURE-02 (missing SDK/creds → pending, other metrics still run, validate `--ci` passes)
- [x] 5.2 Databricks SQL generation and outcomes validation tests; existing `measure.test.ts` stays green

## 6. Docs
- [x] 6.1 `skills/oprim-why/reference.md` Outcomes section: list `databricks`, the install hint, and that an agent may run the generated SQL through its own MCP connector; run `oprim update` and refresh the installed skill copies
- [x] 6.2 Update CLAUDE.md's `lib/measure.ts` entry
