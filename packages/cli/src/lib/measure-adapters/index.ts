// BET-093 — the one table of measurement sources, keyed by `outcomes[].source.type`.
// `lib/measure-run.ts` and `lib/health-checks.ts` read only this table: no per-source branch.
import type { OutcomeSourceType } from '../measure';
import { amplitudeAdapter } from './amplitude';
import { bigqueryAdapter } from './bigquery';
import { databricksAdapter } from './databricks';
import type { MeasureAdapter } from './types';

export type { AdapterContext, ExecutionResult, MeasureAdapter } from './types';

const manualAdapter: MeasureAdapter = {
  type: 'manual',
  label: 'Manual',
  env: [],
  // BET-090 — nothing to query: the actual is recorded by hand in a KPI review.
  pendingNote: 'manual metric — record the actual in a KPI review',
};

export const MEASURE_ADAPTERS: Record<OutcomeSourceType, MeasureAdapter> = {
  amplitude: amplitudeAdapter,
  bigquery: bigqueryAdapter,
  databricks: databricksAdapter,
  manual: manualAdapter,
};
