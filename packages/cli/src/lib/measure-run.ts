// BET-088 — `oprim measure` as data, shared by the CLI command and the MCP `measure` tool
// (INV-MCP-03). It never prints: progress goes to the optional `onEvent` callback, which the CLI
// renders and the MCP server ignores (stdout is the MCP channel there).
import * as fs from 'fs';
import * as path from 'path';
import {
  type CriteriaMetric,
  type MetricResult,
  classifyStatus,
  generateAmplitudeDefinition,
  generateBigQuerySQL,
  loadBetOutcomes,
  runAmplitudeMetric,
  runBigQueryMetric,
  writeRunResult,
} from './measure';

export type MeasureEvent =
  | { kind: 'start'; betId: string }
  | { kind: 'executing' }
  | { kind: 'generated'; file: string }
  | { kind: 'skipped'; metric: CriteriaMetric; reason: string }
  | { kind: 'measured'; metric: CriteriaMetric; result: MetricResult }
  | { kind: 'error'; metric: CriteriaMetric; notes: string };

export type MeasureOutcome =
  | { ok: false; reason: 'not-found' | 'no-outcomes' | 'invalid'; message: string }
  | {
      ok: true;
      betId: string;
      measurementsDir: string;
      definitions: string[];
      dryRun: boolean;
      runDate: string | null;
      runFile: string | null;
      results: MetricResult[];
      summary: { hit: number; missed: number; pending: number };
    };

export interface MeasureOptions {
  dryRun?: boolean;
  env?: NodeJS.ProcessEnv;
  today?: string;
  onEvent?: (e: MeasureEvent) => void;
}

function pendingResult(metric: CriteriaMetric, source: CriteriaMetric['source']['type'], notes: string): MetricResult {
  return { id: metric.id, name: metric.name, source, actual: null, target: metric.target, status: 'pending', notes };
}

export async function runMeasurement(projectRoot: string, betIdInput: string, opts: MeasureOptions = {}): Promise<MeasureOutcome> {
  const emit = opts.onEvent ?? (() => undefined);
  const env = opts.env ?? process.env;

  const loaded = loadBetOutcomes(projectRoot, betIdInput);
  if (!loaded.ok) return { ok: false, reason: loaded.reason, message: loaded.message };
  const { betId, betDir, metrics } = loaded;

  const measurementsDir = path.join(betDir, 'measurements');
  fs.mkdirSync(measurementsDir, { recursive: true });
  emit({ kind: 'start', betId });

  const definitions: string[] = [];
  for (const metric of metrics) {
    if (metric.source.type === 'amplitude') {
      const file = `amplitude-${metric.id}.json`;
      fs.writeFileSync(path.join(measurementsDir, file), JSON.stringify(generateAmplitudeDefinition(metric), null, 2), 'utf-8');
      definitions.push(file);
      emit({ kind: 'generated', file });
    } else if (metric.source.type === 'bigquery') {
      const file = `bigquery-${metric.id}.sql`;
      fs.writeFileSync(path.join(measurementsDir, file), generateBigQuerySQL(metric), 'utf-8');
      definitions.push(file);
      emit({ kind: 'generated', file });
    }
  }

  const base = { ok: true as const, betId, measurementsDir, definitions };
  if (opts.dryRun) {
    return { ...base, dryRun: true, runDate: null, runFile: null, results: [], summary: { hit: 0, missed: 0, pending: 0 } };
  }

  emit({ kind: 'executing' });
  const results: MetricResult[] = [];
  const amplitudeKey = env['AMPLITUDE_API_KEY'];
  const hasGoogleCreds = !!env['GOOGLE_APPLICATION_CREDENTIALS'];

  for (const metric of metrics) {
    if (metric.source.type === 'amplitude') {
      if (!amplitudeKey) {
        emit({ kind: 'skipped', metric, reason: 'AMPLITUDE_API_KEY not set' });
        results.push(pendingResult(metric, 'amplitude', 'AMPLITUDE_API_KEY not set — metric skipped'));
        continue;
      }
      try {
        const { actual, notes } = await runAmplitudeMetric(path.join(measurementsDir, `amplitude-${metric.id}.json`), amplitudeKey);
        const result: MetricResult = { id: metric.id, name: metric.name, source: 'amplitude', actual, target: metric.target, status: classifyStatus(actual, metric.target), notes };
        emit({ kind: 'measured', metric, result });
        results.push(result);
      } catch (err) {
        const notes = `Amplitude error: ${(err as Error).message}`;
        emit({ kind: 'error', metric, notes });
        results.push(pendingResult(metric, 'amplitude', notes));
      }
    } else if (metric.source.type === 'bigquery') {
      if (!hasGoogleCreds) {
        emit({ kind: 'skipped', metric, reason: 'GOOGLE_APPLICATION_CREDENTIALS not set' });
        results.push(pendingResult(metric, 'bigquery', 'GOOGLE_APPLICATION_CREDENTIALS not set — metric skipped'));
        continue;
      }
      try {
        const { actual, notes } = await runBigQueryMetric(path.join(measurementsDir, `bigquery-${metric.id}.sql`));
        const result: MetricResult = { id: metric.id, name: metric.name, source: 'bigquery', actual, target: metric.target, status: classifyStatus(actual, metric.target), notes };
        emit({ kind: 'measured', metric, result });
        results.push(result);
      } catch (err) {
        const notes = `BigQuery error: ${(err as Error).message}`;
        emit({ kind: 'error', metric, notes });
        results.push(pendingResult(metric, 'bigquery', notes));
      }
    } else if (metric.source.type === 'manual') {
      // BET-090 — nothing to query: the actual is recorded by hand in a KPI review.
      results.push(pendingResult(metric, 'manual', 'manual metric — record the actual in a KPI review'));
    }
  }

  const runDate = opts.today ?? new Date().toISOString().slice(0, 10);
  writeRunResult(betId, measurementsDir, results, runDate);
  const count = (s: MetricResult['status']) => results.filter((r) => r.status === s).length;
  return {
    ...base,
    dryRun: false,
    runDate,
    runFile: `run-${runDate}.yaml`,
    results,
    summary: { hit: count('hit'), missed: count('missed'), pending: count('pending') },
  };
}
