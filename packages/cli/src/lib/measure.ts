import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { resolveBetDir, betFileIn, parseBetFile, validateOutcomes, loadBets, OUTCOME_SOURCE_TYPES } from './bets';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AmplitudeDefinition {
  event: string;
  aggregation: string;
  denominator_event?: string | null;
}

/** The definition of a warehouse metric (`bigquery` or `databricks`, BET-093). */
export interface WarehouseDefinition {
  table: string;
  metric_column: string;
  filter: string;
  aggregation: string;
  denominator_query?: string | null;
}

export type OutcomeSourceType = (typeof OUTCOME_SOURCE_TYPES)[number];

export interface CriteriaMetric {
  id: string;
  name: string;
  baseline: number;
  target: number;
  timeframe: string;
  launch_date: string | null;
  source: {
    type: OutcomeSourceType;
    definition: AmplitudeDefinition | WarehouseDefinition;
  };
  segment?: string | null;
}

// ─── Loading a bet's outcomes: block (BET-086) ───────────────────────────────

export type LoadedOutcomes =
  | { ok: true; betId: string; betDir: string; metrics: CriteriaMetric[] }
  | { ok: false; reason: 'not-found' | 'no-outcomes' | 'invalid'; message: string };

/**
 * The metrics in a bet's `outcomes:` frontmatter block. The bet is resolved open or closed via
 * `resolveBetDir()`. `criteria.yaml` is never read — a leftover one is a doctor/validate failure
 * pointing at `oprim init`.
 */
export function loadBetOutcomes(projectRoot: string, betIdInput: string): LoadedOutcomes {
  const resolved = resolveBetDir(projectRoot, betIdInput);
  const file = resolved ? betFileIn(resolved.dir) : null;
  if (!resolved || !file) return { ok: false, reason: 'not-found', message: `Bet not found: ${betIdInput}` };

  const { frontmatter, error } = parseBetFile(fs.readFileSync(file, 'utf-8'));
  if (!frontmatter) return { ok: false, reason: 'invalid', message: `${resolved.id}: ${error}` };
  const raw = frontmatter.outcomes;
  if (raw === undefined || raw === null || (Array.isArray(raw) && raw.length === 0)) {
    const legacy = fs.existsSync(path.join(resolved.dir, 'criteria.yaml'))
      ? " (it still has a criteria.yaml — run 'oprim init' to move it into bet.md)"
      : '';
    return { ok: false, reason: 'no-outcomes', message: `${resolved.id} has no outcomes to measure${legacy}` };
  }
  const problems = validateOutcomes(raw);
  if (problems.length > 0) {
    return { ok: false, reason: 'invalid', message: `${resolved.id}: invalid outcomes — ${problems.join('; ')}` };
  }
  return { ok: true, betId: resolved.id, betDir: resolved.dir, metrics: raw as CriteriaMetric[] };
}

export interface DateWindow {
  start: string;
  end: string;
}

export interface MetricResult {
  id: string;
  name: string;
  source: string;
  actual: number | null;
  target: number;
  status: 'hit' | 'missed' | 'pending';
  notes: string | null;
}

// ─── Date window ──────────────────────────────────────────────────────────────

export function computeDateWindow(launchDate: string | null, timeframe: string): DateWindow | null {
  if (!launchDate) return null;
  const match = timeframe.match(/^(\d+)\s+days/);
  if (!match) return null;
  const days = parseInt(match[1], 10);
  const start = new Date(launchDate + 'T00:00:00Z');
  const end = new Date(launchDate + 'T00:00:00Z');
  end.setUTCDate(end.getUTCDate() + days);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

// ─── Amplitude generator ──────────────────────────────────────────────────────

export function generateAmplitudeDefinition(metric: CriteriaMetric): Record<string, unknown> {
  const def = metric.source.definition as AmplitudeDefinition;
  const window = computeDateWindow(metric.launch_date ?? null, metric.timeframe);
  const isDenominator = !!def.denominator_event;

  const events: Array<{ event_type: string }> = [{ event_type: def.event }];
  if (isDenominator && def.denominator_event) {
    events.push({ event_type: def.denominator_event });
  }

  const result: Record<string, unknown> = {
    chart_type: isDenominator ? 'funnel' : 'event_count',
    events,
    aggregation: def.aggregation,
  };

  if (window) {
    result['window'] = window;
  } else {
    result['_comment'] = 'launch_date required to compute window';
  }

  const segmentFilters: string[] = [];
  if (metric.segment) segmentFilters.push(metric.segment);
  result['segment_filters'] = segmentFilters;

  return result;
}

// ─── Warehouse SQL generator (BigQuery, Databricks) ──────────────────────────

/**
 * BigQuery and Databricks SQL differ only in identifier quoting here: BigQuery takes a whole
 * `project.dataset.table` path in one pair of backticks; Databricks (`catalog.schema.table`) would
 * read that as one identifier, so its table is written as given.
 */
export type SQLDialect = 'bigquery' | 'databricks';

export function generateWarehouseSQL(metric: CriteriaMetric, dialect: SQLDialect): string {
  const def = metric.source.definition as WarehouseDefinition;
  const window = computeDateWindow(metric.launch_date ?? null, metric.timeframe);
  const table = dialect === 'bigquery' ? `\`${def.table}\`` : def.table;

  const windowComment = window
    ? `-- Window: ${window.start} to ${window.end}`
    : '-- launch_date required to compute window';

  const header = [
    `-- Metric: ${metric.name}`,
    `-- Baseline: ${metric.baseline} | Target: ${metric.target}`,
    windowComment,
  ].join('\n');

  const dateFilter = window
    ? `  AND DATE(timestamp) BETWEEN '${window.start}' AND '${window.end}'`
    : `  -- AND DATE(timestamp) BETWEEN <start> AND <end>  -- set launch_date to enable`;

  const agg = buildSQLAggregation(def);

  if (def.denominator_query) {
    const numerator = `SELECT ${agg}\nFROM ${table}\nWHERE (${def.filter})\n${dateFilter}`;
    const indented = numerator.split('\n').join('\n  ');
    return `${header}\nSELECT (\n  ${indented}\n) / (\n  ${def.denominator_query}\n)`;
  }

  return `${header}\nSELECT ${agg}\nFROM ${table}\nWHERE (${def.filter})\n${dateFilter}`;
}

export function generateBigQuerySQL(metric: CriteriaMetric): string {
  return generateWarehouseSQL(metric, 'bigquery');
}

export function generateDatabricksSQL(metric: CriteriaMetric): string {
  return generateWarehouseSQL(metric, 'databricks');
}

function buildSQLAggregation(def: WarehouseDefinition): string {
  switch (def.aggregation) {
    case 'count_distinct':
      return `COUNT(DISTINCT ${def.metric_column})`;
    case 'count':
      return `COUNT(${def.metric_column})`;
    case 'avg':
      return `AVG(${def.metric_column})`;
    default:
      return `SUM(${def.metric_column})`;
  }
}

// ─── Status classification ────────────────────────────────────────────────────

export function classifyStatus(actual: number | null, target: number): 'hit' | 'missed' | 'pending' {
  if (actual === null) return 'pending';
  return actual >= target ? 'hit' : 'missed';
}

// ─── Run result writer ────────────────────────────────────────────────────────

export function writeRunResult(
  betId: string,
  measurementsDir: string,
  results: MetricResult[],
  runDate: string
): void {
  const data = {
    bet_id: betId,
    run_date: runDate,
    metrics: results.map((r) => ({
      id: r.id,
      name: r.name,
      source: r.source,
      actual: r.actual,
      target: r.target,
      status: r.status,
      notes: r.notes,
    })),
  };
  fs.writeFileSync(path.join(measurementsDir, `run-${runDate}.yaml`), yaml.dump(data, { indent: 2 }), 'utf-8');
}

// ─── Outcomes scanner (used by doctor) ───────────────────────────────────────

/** True when any open bet's `outcomes:` block has a metric with this `source.type`. */
export function scanOutcomesForSourceType(projectRoot: string, sourceType: string): boolean {
  return loadBets(projectRoot).bets.some((b) => !b.closed && b.outcomes.some((m) => m.source?.type === sourceType));
}
