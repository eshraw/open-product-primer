// BET-088 — `oprim measure` as data, shared by the CLI command and the MCP `measure` tool
// (INV-MCP-03). It never prints: progress goes to the optional `onEvent` callback, which the CLI
// renders and the MCP server ignores (stdout is the MCP channel there).
import * as fs from 'fs';
import * as path from 'path';
import { type CriteriaMetric, type MetricResult, classifyStatus, loadBetOutcomes, writeRunResult } from './measure';
import { MEASURE_ADAPTERS } from './measure-adapters';
import { installHint, loadOptionalPackage } from './optional-package';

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
  /** Loads an adapter's optional package; tests inject one. Defaults to `loadOptionalPackage()`. */
  loadPackage?: (pkg: string, projectRoot: string) => unknown | null;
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
    const def = MEASURE_ADAPTERS[metric.source.type].definition;
    if (!def) continue;
    const file = def.file(metric);
    fs.writeFileSync(path.join(measurementsDir, file), def.render(metric), 'utf-8');
    definitions.push(file);
    emit({ kind: 'generated', file });
  }

  const base = { ok: true as const, betId, measurementsDir, definitions };
  if (opts.dryRun) {
    return { ...base, dryRun: true, runDate: null, runFile: null, results: [], summary: { hit: 0, missed: 0, pending: 0 } };
  }

  emit({ kind: 'executing' });
  const loadPackage = opts.loadPackage ?? loadOptionalPackage;
  const results: MetricResult[] = [];

  // Sequential on purpose: one query at a time avoids burst rate limits.
  for (const metric of metrics) {
    const type = metric.source.type;
    const adapter = MEASURE_ADAPTERS[type];
    if (!adapter.run || !adapter.definition) {
      results.push(pendingResult(metric, type, adapter.pendingNote ?? `${type} metric — nothing to execute`));
      continue;
    }

    // INV-MEASURE-02 — missing credentials or SDK leave the metric pending; the run goes on.
    const missing = adapter.env.filter((v) => !env[v]);
    if (missing.length > 0) {
      const reason = `${missing.join(', ')} not set`;
      emit({ kind: 'skipped', metric, reason });
      results.push(pendingResult(metric, type, `${reason} — metric skipped`));
      continue;
    }
    let sdk: unknown = null;
    if (adapter.pkg) {
      try {
        sdk = loadPackage(adapter.pkg, projectRoot);
      } catch (err) {
        const notes = `${adapter.pkg} failed to load: ${(err as Error).message}`;
        emit({ kind: 'error', metric, notes });
        results.push(pendingResult(metric, type, notes));
        continue;
      }
      if (sdk === null) {
        const reason = `${adapter.pkg} not installed — run: ${installHint(adapter.pkg)}`;
        emit({ kind: 'skipped', metric, reason });
        results.push(pendingResult(metric, type, reason));
        continue;
      }
    }

    try {
      const { actual, notes } = await adapter.run(path.join(measurementsDir, adapter.definition.file(metric)), { projectRoot, env, sdk });
      const result: MetricResult = { id: metric.id, name: metric.name, source: type, actual, target: metric.target, status: classifyStatus(actual, metric.target), notes };
      emit({ kind: 'measured', metric, result });
      results.push(result);
    } catch (err) {
      const notes = `${adapter.label} error: ${(err as Error).message}`;
      emit({ kind: 'error', metric, notes });
      results.push(pendingResult(metric, type, notes));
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
