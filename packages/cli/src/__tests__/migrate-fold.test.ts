// BET-086 — `oprim init` (formerly `oprim migrate`) folds notes, criteria.yaml and KPI reviews into bet.md.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { planFoldMigration, applyFoldMigration, needsFoldMigration, slugify } from '../lib/migrate-fold';
import { loadBets, parseBetFile, sectionBody } from '../lib/bets';
import { checkBetIntegrity, type Check } from '../lib/integrity';
import { upgrade } from './helpers/upgrade';
import { writeBet } from './helpers/bets';

let root: string;
const p = (...parts: string[]): string => path.join(root, ...parts);
const write = (rel: string, content: string): void => {
  fs.mkdirSync(path.dirname(p(rel)), { recursive: true });
  fs.writeFileSync(p(rel), content);
};
const read = (rel: string): string => fs.readFileSync(p(rel), 'utf-8');

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-fold-'));
  fs.mkdirSync(p('oprim', 'bets'), { recursive: true });
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const METRICS = `metrics:
  - id: activation_rate
    name: Activation Rate
    baseline: 0.2
    target: 0.3
    timeframe: "30 days post-launch"
    launch_date: "2026-03-01"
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
    launch_date: "2026-03-01"
    source:
      type: bigquery
      definition:
        table: "project.dataset.orders"
        metric_column: revenue
        filter: "status = 'completed'"
        aggregation: sum
        denominator_query: null
`;

function note(id: string, title: string, body: string, bets = 'None', tags = '[usability]'): string {
  return `---\ntype: note\ntitle: "${title}"\ntags: ${tags}\ntimestamp: 2026-08-11T00:00:00Z\n---\n\n# Note: ${title}\n\n${body}\n\n## Bets\n- ${bets}\n`;
}

function review(betId: string, marker: string): string {
  return `# KPI Review: ${betId}\n\n**Review date:** x\n**Reviewed by:** Sam\n\n| Metric | Baseline | Target | Actual | Status |\n|---|---|---|---|---|\n| A | 1 | 2 | ${marker} | hit |\n\n## Decision quality\nWorked (${marker}).\n\n## Actions\n- [ ] Update affected PDRs\n`;
}

/** A workspace with notes, a criteria contract and reviews, cross-referenced. */
function roundTripFixture(): void {
  writeBet(root, {
    id: 'BET-001',
    slug: 'checkout',
    lane: 'now',
    body: '\n## Why now\n- See NOTE-002 for context.\n\n## Links\n- PDRs: None\n',
  });
  write('oprim/bets/BET-001-checkout/criteria.yaml', METRICS);
  writeBet(root, { id: 'BET-002', slug: 'old', status: 'done' });
  write('oprim/notes/NOTE-001-first.md', note('NOTE-001', 'Make the board clickable in the IDE', 'Emit OSC 8 links.\n\n## Context\nTerminals support it.', 'BET-001', '[usability, ide]'));
  write('oprim/notes/NOTE-002-second.md', note('NOTE-002', 'Invert id and title', 'Builds on NOTE-001.'));
  write('oprim/notes/.gitkeep', '');
  write('oprim/reviews/2026-04-01-BET-002-kpi.md', review('BET-002', 'second'));
  write('oprim/reviews/2026-03-01-BET-002-kpi.md', review('BET-002', 'first'));
  write('oprim/reviews/.gitkeep', '');
  write('oprim/templates/note.md', 'old');
  write('oprim/templates/criteria.yaml', 'old');
}

describe('planFoldMigration / applyFoldMigration', () => {
  it('folds notes, criteria and reviews losslessly (round trip)', () => {
    roundTripFixture();
    const before001 = read('oprim/bets/BET-001-checkout/bet.md');
    const plan = planFoldMigration(root, '2026-12-12');
    expect(plan.problems).toEqual([]);
    expect(plan.notes.map((n) => [n.noteId, n.betId])).toEqual([
      ['NOTE-001', 'BET-003'],
      ['NOTE-002', 'BET-004'],
    ]);
    applyFoldMigration(plan);

    // Notes → exploring bets
    const n1 = read('oprim/bets/BET-003-make-the-board-clickable-in-the-ide/bet.md');
    const n1p = parseBetFile(n1);
    expect(n1p.frontmatter).toEqual({ status: 'exploring', blocked_by: [] });
    expect(n1).toContain('# Decision: BET-003 Make the board clickable in the IDE');
    expect(sectionBody(n1p.body, 'Why now')).toContain('Emit OSC 8 links.');
    expect(sectionBody(n1p.body, 'Why now')).toContain('### Context'); // nested, not a new section
    expect(n1).toContain('- Related bets: BET-001');
    expect(n1).toContain('- Tags: usability, ide');
    expect(n1).toContain('- Date: 2026-08-11');
    const n2 = read('oprim/bets/BET-004-invert-id-and-title/bet.md');
    expect(n2).toContain('Builds on BET-003.');

    // criteria.yaml → outcomes:, NOTE ref rewritten, nothing else changed
    const b1 = read('oprim/bets/BET-001-checkout/bet.md');
    const b1p = parseBetFile(b1);
    expect(b1p.frontmatter?.outcomes).toEqual((yaml.load(METRICS) as { metrics: unknown[] }).metrics);
    expect(b1p.frontmatter).toMatchObject({ status: 'decided', lane: 'now', rank: 10, blocked_by: [] });
    expect(b1p.body).toBe(parseBetFile(before001).body.replace('NOTE-002', 'BET-004'));
    expect(fs.existsSync(p('oprim/bets/BET-001-checkout/criteria.yaml'))).toBe(false);

    // reviews → ## Outcome entries in date order, on a closed bet
    const b2 = read('oprim/bets/_closed/BET-002-old/bet.md');
    const outcome = sectionBody(parseBetFile(b2).body, 'Outcome')!;
    expect(outcome.indexOf('### 2026-03-01 KPI review')).toBeGreaterThanOrEqual(0);
    expect(outcome.indexOf('### 2026-04-01 KPI review')).toBeGreaterThan(outcome.indexOf('### 2026-03-01 KPI review'));
    expect(outcome).toContain('#### Decision quality');
    expect(outcome).toContain('Worked (first).');
    expect(outcome).not.toContain('# KPI Review');

    // legacy locations gone; the workspace validates
    for (const gone of ['oprim/notes', 'oprim/reviews', 'oprim/templates/note.md', 'oprim/templates/criteria.yaml']) {
      expect(fs.existsSync(p(gone))).toBe(false);
    }
    expect(loadBets(root).problems.filter((x) => x.required)).toEqual([]);
    const checks: Check[] = [];
    checkBetIntegrity(root, checks);
    expect(checks.filter((c) => c.required && !c.pass)).toEqual([]);
    expect(needsFoldMigration(root)).toBe(false);
  });

  it('appends to an existing ## Outcome section and keeps earlier entries', () => {
    writeBet(root, { id: 'BET-001', body: '\n## Outcome\n\n### 2026-01-01 KPI review\nEarlier.\n\n## Notes\n- tail\n' });
    write('oprim/reviews/2026-03-01-BET-001-kpi.md', review('BET-001', 'later'));
    const plan = planFoldMigration(root);
    expect(plan.problems).toEqual([]);
    applyFoldMigration(plan);
    const body = parseBetFile(read('oprim/bets/BET-001/bet.md')).body;
    const outcome = sectionBody(body, 'Outcome')!;
    expect(outcome.indexOf('Earlier.')).toBeLessThan(outcome.indexOf('### 2026-03-01 KPI review'));
    expect(sectionBody(body, 'Notes')).toContain('- tail');
  });

  it.each([
    ['an orphan review', () => write('oprim/reviews/2026-03-01-BET-404-kpi.md', '# KPI Review: BET-404\n'), /orphan review — BET-404/],
    ['an unparseable criteria.yaml', () => write('oprim/bets/BET-001/criteria.yaml', 'metrics: [unclosed\n'), /unparseable criteria\.yaml/],
    ['criteria.yaml whose metrics do not validate', () => write('oprim/bets/BET-001/criteria.yaml', 'metrics:\n  - id: x\n'), /unparseable criteria\.yaml/],
    ['an unresolved NOTE reference', () => writeBet(root, { id: 'BET-002', body: '\n## Links\n- See NOTE-099\n' }), /NOTE-099 is referenced/],
    ['a stray file in oprim/notes/', () => write('oprim/notes/idea.txt', 'x'), /not a NOTE-NNN-\*\.md file/],
  ])('reports %s and writes nothing', (_label, arrange, problem) => {
    writeBet(root, { id: 'BET-001' });
    write('oprim/notes/NOTE-001-a.md', note('NOTE-001', 'An idea worth keeping', 'Body.'));
    arrange();
    const snapshot = (): string[] => fs.readdirSync(root, { recursive: true }).map(String).sort();
    const before = snapshot();
    const plan = planFoldMigration(root);
    expect(plan.problems.join('\n')).toMatch(problem);
    expect(() => applyFoldMigration(plan)).toThrow();
    expect(snapshot()).toEqual(before);
  });

  it('reports a bet that has both criteria.yaml and an outcomes: block', () => {
    writeBet(root, {
      id: 'BET-001',
      extraFrontmatter: 'outcomes:\n  - { id: a, name: A, baseline: 1, target: 2, timeframe: 7 days, source: { type: amplitude } }',
    });
    write('oprim/bets/BET-001/criteria.yaml', METRICS);
    expect(planFoldMigration(root).problems.join('\n')).toMatch(/both criteria\.yaml and an outcomes: block/);
  });

  it('leaves qualified <source>:NOTE-NNN references alone', () => {
    writeBet(root, { id: 'BET-001', body: '\n## Links\n- PDRs: checkout:NOTE-004\n' });
    write('oprim/reviews/.gitkeep', '');
    const plan = planFoldMigration(root);
    expect(plan.problems).toEqual([]);
    applyFoldMigration(plan);
    expect(read('oprim/bets/BET-001/bet.md')).toContain('checkout:NOTE-004');
  });

  it('slugifies like the oprim-bet skill', () => {
    expect(slugify('Add title slugs to bet directories for scannability')).toBe('add-title-slugs-to-bet-directories-for');
  });
});

describe('validate points leftovers at oprim init', () => {
  it('a leftover criteria.yaml, oprim/notes/ or oprim/reviews/ is a required failure', () => {
    writeBet(root, { id: 'BET-030', slug: 'foo' });
    write('oprim/bets/BET-030-foo/criteria.yaml', METRICS);
    write('oprim/notes/.gitkeep', '');
    const checks: Check[] = [];
    checkBetIntegrity(root, checks);
    const legacy = checks.find((c) => c.name.includes('now live in bet.md'));
    expect(legacy).toMatchObject({ pass: false, required: true });
    expect(legacy!.name).toContain('oprim/bets/BET-030-foo/criteria.yaml');
    expect(legacy!.name).toContain('oprim/notes/');
    expect(legacy!.note).toContain('oprim init');
  });
});

describe('oprim init upgrade (formerly oprim migrate)', () => {
  let out: string[];
  beforeEach(() => {
    out = [];
    vi.spyOn(process, 'cwd').mockReturnValue(root);
    vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void out.push(a.join(' ')));
    vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void out.push(a.join(' ')));
    process.exitCode = undefined;
  });
  afterEach(() => {
    process.exitCode = undefined;
  });

  it('takes a v3 workspace with notes and criteria all the way in one run, then is a no-op', async () => {
    write('oprim/sequence.yaml', 'now:\n  - id: BET-001\n    title: One\n');
    write(
      'oprim/bets/pending/BET-001-one/bet-decision.md',
      '# Decision: BET-001 One\n\n## Status\n- Decision: Build now\n\n## Kill criteria / rollback trigger\n- revert\n\n## Links\n- PDRs: None\n'
    );
    write('oprim/bets/pending/BET-001-one/criteria.yaml', METRICS);
    write('oprim/notes/NOTE-001-a.md', note('NOTE-001', 'An idea worth keeping', 'Body.'));

    await upgrade();
    expect(process.exitCode).toBeUndefined();
    expect(parseBetFile(read('oprim/bets/BET-001-one/bet.md')).frontmatter?.outcomes).toHaveLength(2);
    expect(parseBetFile(read('oprim/bets/BET-002-an-idea-worth-keeping/bet.md')).frontmatter?.status).toBe('exploring');
    expect(fs.existsSync(p('oprim/notes'))).toBe(false);

    out = [];
    await upgrade();
    // A no-op upgrade is silent: init prints its own output after it.
    expect(out.join('\n')).not.toContain('folded into bet.md');
    expect(process.exitCode).toBeUndefined();
  });

  it('exits non-zero and writes nothing when the plan has a problem', async () => {
    writeBet(root, { id: 'BET-001' });
    write('oprim/reviews/2026-03-01-BET-404-kpi.md', '# KPI Review: BET-404\n');
    await upgrade();
    expect(process.exitCode).toBe(1);
    expect(out.join('\n')).toContain('orphan review');
    expect(fs.existsSync(p('oprim/reviews/2026-03-01-BET-404-kpi.md'))).toBe(true);
  });
});
