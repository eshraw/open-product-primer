import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  computeDateWindow,
  generateAmplitudeDefinition,
  generateBigQuerySQL,
  classifyStatus,
  scanOutcomesForSourceType,
  CriteriaMetric,
} from '../lib/measure';
import { measureCommand } from '../commands/measure';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-measure-test-'));
  vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

// ─── 8.1 Date window computation ─────────────────────────────────────────────

describe('computeDateWindow', () => {
  it('computes window from standard timeframe string', () => {
    const result = computeDateWindow('2024-03-01', '30 days post-launch');
    expect(result).toEqual({ start: '2024-03-01', end: '2024-03-31' });
  });

  it('computes 7-day window correctly', () => {
    const result = computeDateWindow('2024-01-01', '7 days post-launch');
    expect(result).toEqual({ start: '2024-01-01', end: '2024-01-08' });
  });

  it('handles month boundary', () => {
    const result = computeDateWindow('2024-01-28', '30 days post-launch');
    expect(result).toEqual({ start: '2024-01-28', end: '2024-02-27' });
  });

  it('returns null when launch_date is null', () => {
    expect(computeDateWindow(null, '30 days post-launch')).toBeNull();
  });

  it('returns null when timeframe does not contain a day count', () => {
    expect(computeDateWindow('2024-03-01', 'quarterly')).toBeNull();
  });
});

// ─── 8.2 Amplitude JSON generator ────────────────────────────────────────────

const baseAmplitudeMetric: CriteriaMetric = {
  id: 'activation_rate',
  name: 'Activation Rate',
  baseline: 0.2,
  target: 0.3,
  timeframe: '30 days post-launch',
  launch_date: '2024-03-01',
  source: {
    type: 'amplitude',
    definition: {
      event: 'user_activated',
      aggregation: 'unique_users',
      denominator_event: null,
    },
  },
  segment: null,
};

describe('generateAmplitudeDefinition', () => {
  it('uses event_count chart type when no denominator', () => {
    const result = generateAmplitudeDefinition(baseAmplitudeMetric);
    expect(result['chart_type']).toBe('event_count');
    expect(result['events']).toEqual([{ event_type: 'user_activated' }]);
    expect(result['aggregation']).toBe('unique_users');
  });

  it('uses funnel chart type with denominator event', () => {
    const metric = {
      ...baseAmplitudeMetric,
      source: {
        type: 'amplitude' as const,
        definition: {
          event: 'checkout_started',
          aggregation: 'unique_users',
          denominator_event: 'page_viewed',
        },
      },
    };
    const result = generateAmplitudeDefinition(metric);
    expect(result['chart_type']).toBe('funnel');
    expect(result['events']).toEqual([{ event_type: 'checkout_started' }, { event_type: 'page_viewed' }]);
  });

  it('includes window when launch_date is set', () => {
    const result = generateAmplitudeDefinition(baseAmplitudeMetric);
    expect(result['window']).toEqual({ start: '2024-03-01', end: '2024-03-31' });
    expect(result['_comment']).toBeUndefined();
  });

  it('omits window and adds _comment when launch_date is null', () => {
    const metric = { ...baseAmplitudeMetric, launch_date: null };
    const result = generateAmplitudeDefinition(metric);
    expect(result['window']).toBeUndefined();
    expect(result['_comment']).toContain('launch_date required');
  });

  it('includes segment filter when segment is set', () => {
    const metric = { ...baseAmplitudeMetric, segment: 'country = US' };
    const result = generateAmplitudeDefinition(metric);
    expect(result['segment_filters']).toEqual(['country = US']);
  });

  it('has empty segment_filters when segment is null', () => {
    const result = generateAmplitudeDefinition(baseAmplitudeMetric);
    expect(result['segment_filters']).toEqual([]);
  });
});

// ─── 8.3 BigQuery SQL generator ───────────────────────────────────────────────

const baseBigQueryMetric: CriteriaMetric = {
  id: 'revenue_total',
  name: 'Total Revenue',
  baseline: 10000,
  target: 15000,
  timeframe: '30 days post-launch',
  launch_date: '2024-03-01',
  source: {
    type: 'bigquery',
    definition: {
      table: 'project.dataset.orders',
      metric_column: 'revenue',
      filter: 'status = "completed"',
      aggregation: 'sum',
      denominator_query: null,
    },
  },
};

describe('generateBigQuerySQL', () => {
  it('generates SUM query', () => {
    const sql = generateBigQuerySQL(baseBigQueryMetric);
    expect(sql).toContain('SELECT SUM(revenue)');
    expect(sql).toContain('FROM `project.dataset.orders`');
    expect(sql).toContain('WHERE (status = "completed")');
    expect(sql).toContain("BETWEEN '2024-03-01' AND '2024-03-31'");
  });

  it('generates COUNT(DISTINCT ...) for count_distinct aggregation', () => {
    const metric = {
      ...baseBigQueryMetric,
      source: {
        type: 'bigquery' as const,
        definition: {
          table: 'project.dataset.users',
          metric_column: 'user_id',
          filter: 'is_active = true',
          aggregation: 'count_distinct',
          denominator_query: null,
        },
      },
    };
    const sql = generateBigQuerySQL(metric);
    expect(sql).toContain('SELECT COUNT(DISTINCT user_id)');
  });

  it('generates rate query with denominator', () => {
    const metric = {
      ...baseBigQueryMetric,
      source: {
        type: 'bigquery' as const,
        definition: {
          table: 'project.dataset.orders',
          metric_column: 'revenue',
          filter: 'status = "completed"',
          aggregation: 'sum',
          denominator_query: 'SELECT COUNT(*) FROM `project.dataset.orders`',
        },
      },
    };
    const sql = generateBigQuerySQL(metric);
    expect(sql).toContain('SELECT (');
    expect(sql).toContain(') / (');
    expect(sql).toContain('SELECT COUNT(*) FROM `project.dataset.orders`');
  });

  it('includes header comment with baseline and target', () => {
    const sql = generateBigQuerySQL(baseBigQueryMetric);
    expect(sql).toContain('-- Metric: Total Revenue');
    expect(sql).toContain('-- Baseline: 10000 | Target: 15000');
  });

  it('includes window comment when launch_date is null', () => {
    const metric = { ...baseBigQueryMetric, launch_date: null };
    const sql = generateBigQuerySQL(metric);
    expect(sql).toContain('launch_date required to compute window');
  });
});

// ─── 8.4 Status classification ───────────────────────────────────────────────

describe('classifyStatus', () => {
  it('returns hit when actual equals target', () => {
    expect(classifyStatus(5, 5)).toBe('hit');
  });

  it('returns hit when actual exceeds target', () => {
    expect(classifyStatus(6, 5)).toBe('hit');
  });

  it('returns missed when actual is below target', () => {
    expect(classifyStatus(4.9, 5)).toBe('missed');
  });

  it('returns missed when actual is 0 and target is positive', () => {
    expect(classifyStatus(0, 1)).toBe('missed');
  });

  it('returns pending when actual is null', () => {
    expect(classifyStatus(null, 5)).toBe('pending');
  });
});

// ─── BET-086: metrics live in the bet's outcomes: frontmatter block ──────────

/** Turns a `metrics:` YAML list into a bet.md whose frontmatter carries it as `outcomes:`. */
function writeOutcomesBet(dir: string, metricsYaml: string | null, status: 'decided' | 'done' = 'decided'): void {
  const metrics = metricsYaml ? (yaml.load(metricsYaml) as { metrics: unknown[] }).metrics : null;
  const fm = [
    `status: ${status}`,
    ...(status === 'decided' ? ['lane: now', 'rank: 10'] : []),
    'blocked_by: []',
    ...(metrics ? [yaml.dump({ outcomes: metrics }).trimEnd()] : []),
  ].join('\n');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'bet.md'),
    `---\n${fm}\n---\n# Decision: ${path.basename(dir).slice(0, 7)} T\n\n## Kill criteria / rollback trigger\n- revert\n`
  );
}

const amplitudeCriteria = `
metrics:
  - id: activation_rate
    name: Activation Rate
    baseline: 0.20
    target: 0.30
    timeframe: "30 days post-launch"
    launch_date: null
    source:
      type: amplitude
      definition:
        event: user_activated
        aggregation: unique_users
        denominator_event: null
    segment: null
`.trim();

describe('scanOutcomesForSourceType', () => {
  it('returns true when an open bet has a matching source type', () => {
    writeOutcomesBet(path.join(tmpDir, 'oprim', 'bets', 'BET-007'), amplitudeCriteria);
    expect(scanOutcomesForSourceType(tmpDir, 'amplitude')).toBe(true);
  });

  it('returns false when no open bet has a matching source type', () => {
    writeOutcomesBet(path.join(tmpDir, 'oprim', 'bets', 'BET-007'), amplitudeCriteria);
    expect(scanOutcomesForSourceType(tmpDir, 'bigquery')).toBe(false);
  });

  it('returns false when the only matching outcomes block is on a closed bet', () => {
    writeOutcomesBet(path.join(tmpDir, 'oprim', 'bets', '_closed', 'BET-002'), amplitudeCriteria, 'done');
    expect(scanOutcomesForSourceType(tmpDir, 'amplitude')).toBe(false);
  });

  it('ignores a criteria.yaml sidecar', () => {
    const dir = path.join(tmpDir, 'oprim', 'bets', 'BET-007');
    writeOutcomesBet(dir, null);
    fs.writeFileSync(path.join(dir, 'criteria.yaml'), amplitudeCriteria);
    expect(scanOutcomesForSourceType(tmpDir, 'amplitude')).toBe(false);
  });

  it('returns false when oprim/bets/ does not exist', () => {
    expect(scanOutcomesForSourceType(tmpDir, 'amplitude')).toBe(false);
  });
});

// ─── 8.5 Integration: oprim measure --dry-run ────────────────────────────────

const fixtureCriteria = `
metrics:
  - id: activation_rate
    name: Activation Rate
    baseline: 0.20
    target: 0.30
    timeframe: "30 days post-launch"
    launch_date: "2024-03-01"
    source:
      type: amplitude
      definition:
        event: user_activated
        aggregation: unique_users
        denominator_event: null
    segment: null
  - id: revenue_total
    name: Total Revenue
    baseline: 10000
    target: 15000
    timeframe: "30 days post-launch"
    launch_date: "2024-03-01"
    source:
      type: bigquery
      definition:
        table: "project.dataset.orders"
        metric_column: revenue
        filter: "status = 'completed'"
        aggregation: sum
        denominator_query: null
`.trim();

function expectExit(): ReturnType<typeof vi.spyOn> {
  return vi.spyOn(process, 'exit').mockImplementation((() => {
    throw new Error('process.exit called');
  }) as never);
}

describe('oprim measure --dry-run', () => {
  beforeEach(() => {
    writeOutcomesBet(path.join(tmpDir, 'oprim', 'bets', 'BET-001-activation'), fixtureCriteria);
  });

  it('generates definition files from the outcomes: block without writing a run result', async () => {
    const before = fs.readFileSync(path.join(tmpDir, 'oprim', 'bets', 'BET-001-activation', 'bet.md'), 'utf-8');
    await measureCommand().parseAsync(['BET-001', '--dry-run'], { from: 'user' });

    const measureDir = path.join(tmpDir, 'oprim', 'bets', 'BET-001-activation', 'measurements');
    expect(fs.existsSync(measureDir)).toBe(true);

    // Amplitude definition written
    const ampPath = path.join(measureDir, 'amplitude-activation_rate.json');
    expect(fs.existsSync(ampPath)).toBe(true);
    const ampDef = JSON.parse(fs.readFileSync(ampPath, 'utf-8'));
    expect(ampDef.chart_type).toBe('event_count');
    expect(ampDef.window).toEqual({ start: '2024-03-01', end: '2024-03-31' });

    // BigQuery SQL written
    const sqlPath = path.join(measureDir, 'bigquery-revenue_total.sql');
    expect(fs.existsSync(sqlPath)).toBe(true);
    const sql = fs.readFileSync(sqlPath, 'utf-8');
    expect(sql).toContain('SELECT SUM(revenue)');

    // No run result written, bet.md untouched
    const runFiles = fs.readdirSync(measureDir).filter((f) => f.startsWith('run-'));
    expect(runFiles).toHaveLength(0);
    expect(fs.readFileSync(path.join(tmpDir, 'oprim', 'bets', 'BET-001-activation', 'bet.md'), 'utf-8')).toBe(before);
  });

  it('resolves a closed bet', async () => {
    writeOutcomesBet(path.join(tmpDir, 'oprim', 'bets', '_closed', 'BET-003-old'), fixtureCriteria, 'done');
    await measureCommand().parseAsync(['3', '--dry-run'], { from: 'user' });
    expect(
      fs.existsSync(path.join(tmpDir, 'oprim', 'bets', '_closed', 'BET-003-old', 'measurements', 'amplitude-activation_rate.json'))
    ).toBe(true);
  });

  it('exits non-zero when bet directory does not exist', async () => {
    const exitSpy = expectExit();
    await expect(measureCommand().parseAsync(['BET-999', '--dry-run'], { from: 'user' })).rejects.toThrow(
      'process.exit called'
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('exits non-zero, writing nothing, when the bet has no outcomes: block', async () => {
    const dir = path.join(tmpDir, 'oprim', 'bets', 'BET-002');
    writeOutcomesBet(dir, null);
    // A leftover criteria.yaml is not a fallback.
    fs.writeFileSync(path.join(dir, 'criteria.yaml'), fixtureCriteria);

    const exitSpy = expectExit();
    await expect(measureCommand().parseAsync(['BET-002', '--dry-run'], { from: 'user' })).rejects.toThrow(
      'process.exit called'
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(fs.existsSync(path.join(dir, 'measurements'))).toBe(false);
  });
});

// ─── BET-090: manual source ──────────────────────────────────────────────────

describe('oprim measure with a manual metric', () => {
  it('writes no definition and reports the metric as pending', async () => {
    const dir = path.join(tmpDir, 'oprim', 'bets', 'BET-004-cli');
    writeOutcomesBet(
      dir,
      ['metrics:', '  - id: cli_commands', '    name: Visible CLI commands', '    baseline: 13', '    target: 6', '    timeframe: at release', '    launch_date: null', '    source:', '      type: manual'].join('\n')
    );
    const { runMeasurement } = await import('../lib/measure-run');
    const outcome = await runMeasurement(tmpDir, 'BET-004', { env: {}, today: '2026-12-13' });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.definitions).toEqual([]);
    expect(outcome.results).toEqual([
      expect.objectContaining({ id: 'cli_commands', source: 'manual', actual: null, status: 'pending' }),
    ]);
  });
});
