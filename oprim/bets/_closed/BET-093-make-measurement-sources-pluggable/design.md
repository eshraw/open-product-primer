# Design: BET-093 Make measurement sources pluggable

Invariants touched: INV-MEASURE-01, INV-MEASURE-02 (both new)

## Approach
- **Optional peer dependencies, not plugin packages.** Adapters stay in the core as lazily imported modules. `@google-cloud/bigquery` moves from `dependencies` to `peerDependencies` with `peerDependenciesMeta.optional: true`; `@databricks/sql` is added the same way. Amplitude keeps using `fetch`. A user with a warehouse metric runs `npm i -D <sdk>` once.
- **One adapter table.** `lib/measure-adapters/index.ts` maps `source.type` → `{ definitionFile(metric), generate(metric), env: string[], pkg?: string, run(file, env) }`. `amplitude.ts`, `bigquery.ts`, `databricks.ts` and `manual.ts` each export one adapter. `measure-run.ts` loops metrics → adapter, with no per-source `if`. `health-checks.ts` derives its `info` checks (env vars + package resolvable via `require.resolve`) from the same table.
- **Databricks SQL** reuses the BigQuery generator (same definition fields). Only table quoting differs: BigQuery wraps `project.dataset.table` in one pair of backticks, while Databricks writes `catalog.schema.table` as given. `generateWarehouseSQL(metric, dialect)` is shared, and `generateBigQuerySQL()` stays as a thin wrapper.
- **Agent MCP connectors**: unchanged. An agent may run the generated `.sql` through its own connector and record the actual in a KPI review. The `oprim-why` reference gets one line saying so; no code is needed.

## Key decisions
- The source type lives only in `outcomes[].source.type` (PDR-003: one fact, one place). There is no adapter registry in `config.yaml`.
- A missing SDK is a `pending` metric with an install hint, never a thrown error (INV-MEASURE-02). TypeScript compiles without the SDKs installed: lazy `import()` with local minimal types instead of `typeof import(...)`.
- Neither SDK is a `devDependency`: `runMeasurement()` takes an injectable `loadPackage`, so tests drive the adapters with fakes, and the repo builds and tests exactly as a user without the SDKs would.

## Alternatives considered
- Separate `@open-product-primer/measure-*` plugin packages: rejected for now, since that means more packages to publish for three small adapters. It can be revisited if third-party adapters show up.
- Agent MCP only (drop SQL adapters): rejected, because `oprim measure` in CI would lose BigQuery support.

## Risks
- Peer-dep resolution under `npx oprim`: an SDK installed in the project is not visible to an npx-cached CLI. Mitigation: resolve the SDK from the project root first (`createRequire(path.join(root, 'package.json'))`), then from the CLI's own location.
- `@databricks/sql` API drift: the adapter is kept to `connect → openSession → executeStatement → fetchAll → close`, which is the same in 1.x and 3.x (peer range `>=1.8.0`). 3.x requires Node ≥22.
