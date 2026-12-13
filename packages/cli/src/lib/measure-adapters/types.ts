import type { CriteriaMetric, OutcomeSourceType } from '../measure';

export interface AdapterContext {
  projectRoot: string;
  env: NodeJS.ProcessEnv;
  /** The adapter's optional package, already loaded by the runner (never null when `run` is called). */
  sdk: unknown;
}

export interface ExecutionResult {
  actual: number | null;
  notes: string | null;
}

/**
 * One measurement source (BET-093). `oprim measure` and `oprim validate` read only this table, so
 * a new source is one file plus one entry in `index.ts`.
 */
export interface MeasureAdapter {
  type: OutcomeSourceType;
  /** Name used in error notes, e.g. "BigQuery error: …". */
  label: string;
  /** Environment variables that must all be set before the metric is executed. */
  env: readonly string[];
  /** Optional peer dependency the adapter loads lazily; none for `fetch`-based sources. */
  pkg?: string;
  /** Definition file generation; absent for sources with nothing to query (`manual`). */
  definition?: { file: (metric: CriteriaMetric) => string; render: (metric: CriteriaMetric) => string };
  /** Execution; absent → the metric is always `pending` with `pendingNote`. */
  run?: (definitionPath: string, ctx: AdapterContext) => Promise<ExecutionResult>;
  pendingNote?: string;
}
