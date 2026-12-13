// BET-085 task 6.6 — `oprim init` (formerly `oprim migrate`): v3 (sequence.yaml + bets/pending + bets/archived) → v4
// (state in bet.md frontmatter). Plan, verify, then write; a failed plan writes nothing.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as crypto from 'crypto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { upgrade } from './helpers/upgrade';
import { planV4Migration } from '../lib/migrate-v4';
import { computeBoard, loadBets, parseBetFile } from '../lib/bets';
import { checkBetIntegrity, type Check } from '../lib/integrity';

let root: string;
let out: string[];
let err: string[];

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-migrate-v4-'));
  out = [];
  err = [];
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void out.push(a.map(String).join(' ')));
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void err.push(a.map(String).join(' ')));
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

// ─── fixtures ────────────────────────────────────────────────────────────────

const p = (...parts: string[]): string => path.join(root, ...parts);

function write(rel: string, content: string): void {
  fs.mkdirSync(path.dirname(p(rel)), { recursive: true });
  fs.writeFileSync(p(rel), content);
}

function v3Bet(folder: 'pending' | 'archived', dir: string, opts: { decision?: string; links?: string; extra?: string } = {}): void {
  write(
    `oprim/bets/${folder}/${dir}/bet-decision.md`,
    [
      `# Decision: ${dir.slice(0, 7)} Title ${dir.slice(0, 7)}`,
      '',
      '## Status',
      `- Decision: ${opts.decision ?? 'Build now'}`,
      '- Date: 2026-01-01',
      '',
      '## Rationale',
      opts.extra ?? 'Because.',
      '',
      '## Kill criteria / rollback trigger',
      '- No uptake in 30 days → revert.',
      '',
      '## Links',
      opts.links ?? '- PDRs: None',
      '',
    ].join('\n')
  );
}

function v3Workspace(sequence: string, config = 'version: 1\nokf:\n  enabled: false\n'): void {
  write('oprim/config.yaml', config);
  write('oprim/sequence.yaml', sequence);
}

function tree(): Record<string, string> {
  const outTree: Record<string, string> = {};
  const walk = (d: string): void => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else outTree[path.relative(root, full)] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    }
  };
  walk(root);
  return outTree;
}

const run = (): Promise<unknown> => upgrade();
const frontmatter = (rel: string): Record<string, unknown> => parseBetFile(fs.readFileSync(p(rel), 'utf-8')).frontmatter ?? {};

// ─── tests ───────────────────────────────────────────────────────────────────

describe('oprim init — v3 → v4 upgrade (formerly oprim migrate)', () => {
  it('moves every bet into frontmatter, keeping the board and removing the v3 files', async () => {
    v3Workspace(
      [
        'wip_limits:',
        '  now: 2',
        'now:',
        '  - id: BET-002',
        '    title: Two',
        '  - id: BET-001',
        '    title: One',
        'next:',
        '  - id: BET-003',
        '    title: Three',
        '    blocked_by: [BET-002]',
        '',
      ].join('\n')
    );
    v3Bet('pending', 'BET-001-one');
    v3Bet('pending', 'BET-002-two');
    v3Bet('pending', 'BET-003-three');
    v3Bet('archived', 'BET-000-zero', { links: '- PDRs: None\n- See oprim/bets/archived/BET-000-zero/bet-decision.md' });
    write('oprim/sequence-view.md', '# view\n');
    write('oprim/decisions-view.md', '# view\n');
    write('oprim/index.md', '---\ntype: index\n---\n');
    write('oprim/scripts/generate-sequence-view.js', '//');
    write('oprim/scripts/generate-decisions-view.js', '//');
    write('oprim/templates/bet-decision.md', '# Decision: BET-XXX\n');

    await run();
    expect(err).toEqual([]);
    expect(process.exitCode).toBeUndefined();

    expect(frontmatter('oprim/bets/BET-002-two/bet.md')).toEqual({ status: 'decided', lane: 'now', rank: 10, blocked_by: [] });
    expect(frontmatter('oprim/bets/BET-001-one/bet.md')).toMatchObject({ lane: 'now', rank: 20 });
    expect(frontmatter('oprim/bets/BET-003-three/bet.md')).toMatchObject({ lane: 'next', rank: 10, blocked_by: ['BET-002'] });
    expect(frontmatter('oprim/bets/_closed/BET-000-zero/bet.md')).toEqual({ status: 'done', blocked_by: [] });

    const one = fs.readFileSync(p('oprim/bets/BET-001-one/bet.md'), 'utf-8');
    expect(one).not.toMatch(/^- Decision:/m);
    expect(one).toContain('- Date: 2026-01-01');
    expect(fs.readFileSync(p('oprim/bets/_closed/BET-000-zero/bet.md'), 'utf-8')).toContain(
      'oprim/bets/_closed/BET-000-zero/bet.md'
    );

    for (const gone of [
      'oprim/sequence.yaml',
      'oprim/sequence-view.md',
      'oprim/decisions-view.md',
      'oprim/index.md',
      'oprim/scripts',
      'oprim/bets/pending',
      'oprim/bets/archived',
      'oprim/templates/bet-decision.md',
      'oprim/bets/BET-001-one/bet-decision.md',
    ]) {
      expect(fs.existsSync(p(gone)), gone).toBe(false);
    }
    expect(fs.readFileSync(p('oprim/templates/bet.md'), 'utf-8')).toMatch(/^---\nstatus: decided\n/);

    const config = fs.readFileSync(p('oprim/config.yaml'), 'utf-8');
    expect(config).not.toContain('okf');
    expect(config).toMatch(/sequencing:\n\s+wip_limits:\n\s+now: 2/);

    const loaded = loadBets(root);
    expect(loaded.layout).toBe('v4');
    expect(loaded.problems).toEqual([]);
    expect(computeBoard(loaded.bets).now.map((b) => b.id)).toEqual(['BET-002', 'BET-001']);
    const checks: Check[] = [];
    checkBetIntegrity(root, checks);
    expect(checks.filter((c) => !c.pass && c.required)).toEqual([]);
  });

  it('a Kill decision in pending/ becomes status: killed under _closed/', async () => {
    v3Workspace('now:\n  - id: BET-001\n');
    v3Bet('pending', 'BET-001-a');
    v3Bet('pending', 'BET-002-b', { decision: 'Kill' });
    await run();
    expect(frontmatter('oprim/bets/_closed/BET-002-b/bet.md')).toEqual({ status: 'killed', blocked_by: [] });
    expect(out.join('\n')).toContain('Decision: Kill in pending/');
  });

  it('a Defer decision stays decided, in its sequence.yaml lane', async () => {
    v3Workspace('later:\n  - id: BET-001\n');
    v3Bet('pending', 'BET-001-a', { decision: 'Defer' });
    await run();
    expect(frontmatter('oprim/bets/BET-001-a/bet.md')).toMatchObject({ status: 'decided', lane: 'later', rank: 10 });
  });

  it('an unboarded pending bet goes to the end of backlog, in ID order', async () => {
    v3Workspace('backlog:\n  - id: BET-001\n');
    v3Bet('pending', 'BET-001-a');
    v3Bet('pending', 'BET-005-e');
    v3Bet('pending', 'BET-003-c');
    await run();
    expect(computeBoard(loadBets(root).bets).backlog.map((b) => b.id)).toEqual(['BET-001', 'BET-003', 'BET-005']);
    expect(out.join('\n')).toContain('not in sequence.yaml → lane: backlog');
  });

  it('unlocks without a matching blocked_by becomes the dependent bet\'s blocked_by', async () => {
    v3Workspace('now:\n  - id: BET-001\n    unlocks: [BET-002]\nnext:\n  - id: BET-002\n');
    v3Bet('pending', 'BET-001-a');
    v3Bet('pending', 'BET-002-b');
    await run();
    expect(frontmatter('oprim/bets/BET-002-b/bet.md').blocked_by).toEqual(['BET-001']);
    expect(frontmatter('oprim/bets/BET-001-a/bet.md').blocked_by).toEqual([]);
  });

  it('keeps qualified blocked_by entries and folds requires_pdrs into the Links PDRs line', async () => {
    v3Workspace('now:\n  - id: BET-001\n    blocked_by: [checkout:BET-012]\n    requires_pdrs: [PDR-002, acme:PDR-004]\n');
    v3Bet('pending', 'BET-001-a', { links: '- PDRs: PDR-002' });
    await run();
    expect(frontmatter('oprim/bets/BET-001-a/bet.md').blocked_by).toEqual(['checkout:BET-012']);
    expect(fs.readFileSync(p('oprim/bets/BET-001-a/bet.md'), 'utf-8')).toContain('- PDRs: PDR-002, acme:PDR-004');
  });

  it('aborts on an orphan sequence entry and writes nothing', async () => {
    v3Workspace('now:\n  - id: BET-001\n  - id: BET-999\n');
    v3Bet('pending', 'BET-001-a');
    const before = tree();
    await run();
    expect(process.exitCode).toBe(1);
    expect(err.join('\n')).toContain('no files were changed');
    expect(err.join('\n')).toContain('sequence.yaml lists BET-999 but no bet directory exists');
    expect(tree()).toEqual(before);
  });

  it('aborts on a stray file in bets/pending/ and writes nothing', async () => {
    v3Workspace('now:\n  - id: BET-001\n');
    v3Bet('pending', 'BET-001-a');
    write('oprim/bets/pending/notes.txt', 'x');
    const before = tree();
    await run();
    expect(process.exitCode).toBe(1);
    expect(tree()).toEqual(before);
  });

  it('the plan is verified: a clean workspace plans no problems', () => {
    v3Workspace('now:\n  - id: BET-001\n');
    v3Bet('pending', 'BET-001-a', { extra: 'Line one.\nLine two with oprim/bets/pending/BET-001-a/design.md.' });
    const plan = planV4Migration(root);
    expect(plan.problems).toEqual([]);
    expect(plan.moves[0]!.content).toContain('oprim/bets/BET-001-a/design.md');
  });

  it('is idempotent: a second run is a no-op', async () => {
    v3Workspace('now:\n  - id: BET-001\n');
    v3Bet('pending', 'BET-001-a');
    await run();
    const after = tree();
    out = [];
    await run();
    expect(out.join('\n')).not.toContain('moved to the v4 layout');
    expect(tree()).toEqual(after);
  });

  it('renames primer/ and migrates its v3 layout in one run', async () => {
    write('primer/config.yaml', 'version: 1\n');
    write('primer/sequence.yaml', 'now:\n  - id: BET-001\n');
    write('primer/bets/pending/BET-001-a/bet-decision.md', '# Decision: BET-001 A\n\n## Status\n- Decision: Build now\n');
    await run();
    expect(fs.existsSync(p('primer'))).toBe(false);
    expect(frontmatter('oprim/bets/BET-001-a/bet.md')).toMatchObject({ status: 'decided', lane: 'now', rank: 10 });
    expect(fs.existsSync(p('oprim/sequence.yaml'))).toBe(false);
  });
});
