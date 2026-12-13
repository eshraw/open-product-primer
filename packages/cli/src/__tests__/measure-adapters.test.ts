// BET-093 — measurement sources are pluggable adapters over optional peer dependencies.
//   INV-MEASURE-01  the core package's `dependencies` hold no cloud or warehouse SDK; an adapter
//                   loads its SDK lazily, only when a metric with its source.type executes
//   INV-MEASURE-02  a missing SDK or credential never fails measure/validate: the metric is pending
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { runMeasurement } from '../lib/measure-run';
import { generateDatabricksSQL, generateBigQuerySQL, type CriteriaMetric } from '../lib/measure';
import { MEASURE_ADAPTERS } from '../lib/measure-adapters';
import { OUTCOME_SOURCE_TYPES, validateOutcomes } from '../lib/bets';
import { runValidateChecks, validateShouldFail } from '../lib/validate-run';

const PKG_ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(PKG_ROOT, 'src');
const WAREHOUSE_SDKS = ['@google-cloud/bigquery', '@databricks/sql'];

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-measure-adapters-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const warehouse = (type: 'bigquery' | 'databricks', id: string) => ({
  id,
  name: `${type} metric`,
  baseline: 10,
  target: 15,
  timeframe: '30 days post-launch',
  launch_date: '2024-03-01',
  source: {
    type,
    definition: { table: 'main.sales.orders', metric_column: 'revenue', filter: "status = 'completed'", aggregation: 'sum', denominator_query: null },
  },
  segment: null,
});
const manual = { id: 'by_hand', name: 'By hand', baseline: 1, target: 0, timeframe: 'at release', launch_date: null, source: { type: 'manual' } };

function writeBet(outcomes: unknown[]): void {
  const dir = path.join(tmpDir, 'oprim', 'bets', 'BET-001-measure');
  fs.mkdirSync(dir, { recursive: true });
  const fm = ['status: decided', 'lane: now', 'rank: 10', 'blocked_by: []', yaml.dump({ outcomes }).trimEnd()].join('\n');
  fs.writeFileSync(path.join(dir, 'bet.md'), `---\n${fm}\n---\n# Decision: BET-001 Measure\n\n## Kill criteria / rollback trigger\n- revert\n`);
  fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'version: 1\nagents: []\n');
}

const DATABRICKS_ENV = { DATABRICKS_HOST: 'https://x.cloud.databricks.com/', DATABRICKS_HTTP_PATH: '/sql/2.0/warehouses/abc', DATABRICKS_TOKEN: 't' };

describe('INV-MEASURE-01 — no warehouse SDK in core dependencies', () => {
  it('package.json lists warehouse SDKs only as optional peer dependencies', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf-8'));
    for (const sdk of WAREHOUSE_SDKS) {
      expect(Object.keys(pkg.dependencies ?? {})).not.toContain(sdk);
      expect(Object.keys(pkg.peerDependencies ?? {})).toContain(sdk);
      expect(pkg.peerDependenciesMeta?.[sdk]?.optional).toBe(true);
    }
    expect(Object.keys(pkg.dependencies ?? {}).filter((d) => /^@google-cloud\/|^@databricks\/|^@aws-sdk\/|snowflake/.test(d))).toEqual([]);
  });

  it('no source file imports a warehouse SDK statically', () => {
    const files: string[] = [];
    const walk = (d: string): void => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) {
          if (e.name !== '__tests__') walk(path.join(d, e.name));
        } else if (e.name.endsWith('.ts')) files.push(path.join(d, e.name));
      }
    };
    walk(SRC);
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf-8');
      for (const sdk of WAREHOUSE_SDKS) {
        expect(text, file).not.toMatch(new RegExp(`(from|import\\(|require\\()\\s*['"]${sdk}`));
      }
    }
  });

  it('loads an SDK only when a metric of its type executes', async () => {
    writeBet([manual]);
    const loaded: string[] = [];
    await runMeasurement(tmpDir, 'BET-001', { env: DATABRICKS_ENV, today: '2026-12-13', loadPackage: (p) => (loaded.push(p), null) });
    expect(loaded).toEqual([]);
  });

  it('every accepted source type has exactly one adapter', () => {
    expect(Object.keys(MEASURE_ADAPTERS).sort()).toEqual([...OUTCOME_SOURCE_TYPES].sort());
    for (const [type, adapter] of Object.entries(MEASURE_ADAPTERS)) expect(adapter.type).toBe(type);
  });
});

describe('INV-MEASURE-02 — a missing SDK or credential leaves the metric pending', () => {
  it('missing SDK → pending with an install hint; other metrics still run', async () => {
    writeBet([warehouse('databricks', 'rev'), manual]);
    const outcome = await runMeasurement(tmpDir, 'BET-001', { env: DATABRICKS_ENV, today: '2026-12-13', loadPackage: () => null });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.results).toEqual([
      expect.objectContaining({ id: 'rev', source: 'databricks', status: 'pending', notes: '@databricks/sql not installed — run: npm i -D @databricks/sql' }),
      expect.objectContaining({ id: 'by_hand', source: 'manual', status: 'pending' }),
    ]);
    expect(fs.existsSync(path.join(outcome.measurementsDir, 'run-2026-12-13.yaml'))).toBe(true);
  });

  it('missing credentials → pending naming every missing variable, and the SDK is never loaded', async () => {
    writeBet([warehouse('databricks', 'rev')]);
    let loads = 0;
    const outcome = await runMeasurement(tmpDir, 'BET-001', {
      env: { DATABRICKS_HOST: 'h' },
      today: '2026-12-13',
      loadPackage: () => (loads++, {}),
    });
    if (!outcome.ok) throw new Error(outcome.message);
    expect(outcome.results[0]).toMatchObject({ status: 'pending', notes: 'DATABRICKS_HTTP_PATH, DATABRICKS_TOKEN not set — metric skipped' });
    expect(loads).toBe(0);
  });

  it('an SDK that throws on load → pending, not a crash', async () => {
    writeBet([warehouse('bigquery', 'rev')]);
    const outcome = await runMeasurement(tmpDir, 'BET-001', {
      env: { GOOGLE_APPLICATION_CREDENTIALS: '/k.json' },
      today: '2026-12-13',
      loadPackage: () => {
        throw new Error('boom');
      },
    });
    if (!outcome.ok) throw new Error(outcome.message);
    expect(outcome.results[0]).toMatchObject({ status: 'pending', notes: '@google-cloud/bigquery failed to load: boom' });
  });

  it('validate --ci passes with a warehouse metric, its SDK missing and no credentials', () => {
    writeBet([warehouse('databricks', 'rev')]);
    const saved = { ...process.env };
    for (const k of Object.keys(DATABRICKS_ENV)) delete process.env[k];
    try {
      const checks = runValidateChecks(tmpDir);
      const sdk = checks.find((c) => c.name === 'measurement: @databricks/sql');
      expect(sdk).toMatchObject({ pass: false, info: true });
      expect(sdk?.note).toContain('npm i -D @databricks/sql');
      expect(checks.find((c) => c.name === 'measurement: DATABRICKS_TOKEN')).toMatchObject({ pass: false, info: true });
      // Unused sources add no lines.
      expect(checks.find((c) => c.name === 'measurement: GOOGLE_APPLICATION_CREDENTIALS')).toBeUndefined();
      expect(validateShouldFail(checks.filter((c) => c.name.startsWith('measurement:')), true)).toBe(false);
    } finally {
      process.env = saved;
    }
  });
});

describe('Databricks adapter', () => {
  it('runs the generated SQL through the SDK and closes everything', async () => {
    writeBet([warehouse('databricks', 'rev')]);
    const calls: string[] = [];
    const fakeSdk = {
      DBSQLClient: class {
        async connect(opts: { host: string; path: string; token: string }) {
          calls.push(`connect ${opts.host} ${opts.path}`);
          return this;
        }
        async openSession() {
          return {
            executeStatement: async (sql: string) => {
              calls.push(`execute ${sql.includes('FROM main.sales.orders')}`);
              return { fetchAll: async () => [{ total: '17.5' }], close: async () => calls.push('close op') };
            },
            close: async () => calls.push('close session'),
          };
        }
        async close() {
          calls.push('close client');
        }
      },
    };
    const outcome = await runMeasurement(tmpDir, 'BET-001', { env: DATABRICKS_ENV, today: '2026-12-13', loadPackage: () => fakeSdk });
    if (!outcome.ok) throw new Error(outcome.message);
    expect(outcome.definitions).toEqual(['databricks-rev.sql']);
    expect(outcome.results[0]).toMatchObject({ source: 'databricks', actual: 17.5, status: 'hit' });
    expect(calls).toEqual(['connect x.cloud.databricks.com /sql/2.0/warehouses/abc', 'execute true', 'close op', 'close session', 'close client']);
  });

  it('a query error → pending with the error, connection still closed', async () => {
    writeBet([warehouse('databricks', 'rev')]);
    let closed = false;
    const fakeSdk = {
      DBSQLClient: class {
        async connect() {}
        async openSession(): Promise<never> {
          throw new Error('warehouse stopped');
        }
        async close() {
          closed = true;
        }
      },
    };
    const outcome = await runMeasurement(tmpDir, 'BET-001', { env: DATABRICKS_ENV, today: '2026-12-13', loadPackage: () => fakeSdk });
    if (!outcome.ok) throw new Error(outcome.message);
    expect(outcome.results[0]).toMatchObject({ status: 'pending', notes: 'Databricks error: warehouse stopped' });
    expect(closed).toBe(true);
  });
});

describe('Databricks SQL generation', () => {
  const metric = warehouse('databricks', 'rev') as unknown as CriteriaMetric;

  it('writes SUM over the unquoted catalog.schema.table with the date window', () => {
    const sql = generateDatabricksSQL(metric);
    expect(sql).toContain('SELECT SUM(revenue)');
    expect(sql).toContain('FROM main.sales.orders\n');
    expect(sql).toContain("BETWEEN '2024-03-01' AND '2024-03-31'");
    expect(sql).toContain('-- Baseline: 10 | Target: 15');
  });

  it('uses COUNT(DISTINCT …) for count_distinct', () => {
    const m = { ...metric, source: { ...metric.source, definition: { ...metric.source.definition, aggregation: 'count_distinct' } } } as CriteriaMetric;
    expect(generateDatabricksSQL(m)).toContain('COUNT(DISTINCT revenue)');
  });

  it('BigQuery keeps the backtick-quoted table path', () => {
    const m = { ...metric, source: { ...metric.source, type: 'bigquery' } } as CriteriaMetric;
    expect(generateBigQuerySQL(m)).toContain('FROM `main.sales.orders`');
  });
});

describe('outcomes source types', () => {
  it('accepts databricks and lists the four types for an unknown one', () => {
    expect(validateOutcomes([warehouse('databricks', 'rev')])).toEqual([]);
    expect(validateOutcomes([{ ...manual, source: { type: 'snowflake' } }]).join()).toContain('amplitude | bigquery | databricks | manual');
  });
});
