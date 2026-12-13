// BET-086 — exploring bets, the outcomes: frontmatter block and the kill-criterion guard.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  computeBoard,
  exploringBets,
  hasKillCriterion,
  loadBets,
  nextBetId,
  openBlockers,
  renderFrontmatter,
  resolveBetDir,
  parseBetFile,
} from '../lib/bets';
import { checkBetIntegrity, type Check } from '../lib/integrity';
import { betTemplate } from '../lib/templates';
import { statusCommand } from '../commands/status';
import { writeBet } from './helpers/bets';

let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-bet086-'));
  fs.mkdirSync(path.join(root, 'oprim', 'bets'), { recursive: true });
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const OUTCOMES = [
  'outcomes:',
  '  - id: activation_rate',
  '    name: Activation Rate',
  '    baseline: 0.2',
  '    target: 0.3',
  '    timeframe: 30 days post-launch',
  '    launch_date: null',
  '    source:',
  '      type: amplitude',
  '      definition: { event: user_activated, aggregation: unique_users }',
].join('\n');

const required = (problems: Array<{ required: boolean; message: string }>): string[] =>
  problems.filter((p) => p.required).map((p) => p.message);

// ─── 1.1 / 1.3 exploring status ─────────────────────────────────────────────

describe('exploring bets (lib/bets.ts)', () => {
  it('are open, off the board and outside WIP, but count for IDs, resolution and blockers', () => {
    writeBet(root, { id: 'BET-001', lane: 'now', blocked_by: ['BET-002'] });
    writeBet(root, { id: 'BET-002', status: 'exploring', noKillCriteria: true });

    const { bets, problems } = loadBets(root);
    expect(required(problems)).toEqual([]);
    const idea = bets.find((b) => b.id === 'BET-002')!;
    expect(idea).toMatchObject({ status: 'exploring', closed: false });
    expect(idea.lane).toBeUndefined();

    const board = computeBoard(bets);
    expect(Object.values(board).flat().map((b) => b.id)).toEqual(['BET-001']);
    expect(exploringBets(bets).map((b) => b.id)).toEqual(['BET-002']);
    expect(openBlockers(bets.find((b) => b.id === 'BET-001')!, bets)).toEqual(['BET-002']);
    expect(nextBetId(root)).toBe('BET-003');
    expect(resolveBetDir(root, 'BET-002')?.closed).toBe(false);
  });

  it('reports lane/rank on an exploring bet as a non-required stale warning and ignores them', () => {
    writeBet(root, { id: 'BET-001', status: 'exploring', frontmatter: 'status: exploring\nlane: now\nrank: 10\nblocked_by: []' });
    const { bets, problems } = loadBets(root);
    expect(required(problems)).toEqual([]);
    expect(problems.some((p) => !p.required && /exploring but carries lane\/rank/.test(p.message))).toBe(true);
    expect(computeBoard(bets).now).toEqual([]);
  });

  it('flags an exploring bet sitting in _closed/ as required', () => {
    const dir = path.join(root, 'oprim', 'bets', '_closed', 'BET-001');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'bet.md'), '---\nstatus: exploring\nblocked_by: []\n---\n# Decision: BET-001 Idea\n');
    expect(required(loadBets(root).problems).join('\n')).toMatch(/exploring but sits in bets\/_closed\//);
  });

  it('renders exploring frontmatter without lane/rank', () => {
    expect(renderFrontmatter({ status: 'exploring', lane: 'now', rank: 10, blocked_by: [] })).toBe(
      '---\nstatus: exploring\nblocked_by: []\n---\n'
    );
  });
});

// ─── 1.2 outcomes: ──────────────────────────────────────────────────────────

describe('outcomes: frontmatter block', () => {
  it('is allowed and loaded when valid', () => {
    writeBet(root, { id: 'BET-001', extraFrontmatter: OUTCOMES });
    const { bets, problems } = loadBets(root);
    expect(required(problems)).toEqual([]);
    expect(bets[0].outcomes).toHaveLength(1);
    expect(bets[0].outcomes[0]).toMatchObject({ id: 'activation_rate', target: 0.3, source: { type: 'amplitude' } });
  });

  it('names the bet file, metric id and missing field when an entry is malformed', () => {
    writeBet(root, { id: 'BET-001', extraFrontmatter: OUTCOMES.replace('    target: 0.3\n', '') });
    const problem = loadBets(root).problems.find((p) => p.required && p.message.includes('activation_rate'));
    expect(problem).toBeDefined();
    expect(problem!.file).toBe(path.join('oprim', 'bets', 'BET-001', 'bet.md'));
    expect(problem!.message).toContain('target');
  });

  it('accepts a manual source with no definition (BET-090)', () => {
    writeBet(root, {
      id: 'BET-001',
      extraFrontmatter: ['outcomes:', '  - id: cli_commands', '    name: Visible CLI commands', '    baseline: 13', '    target: 6', '    timeframe: at release', '    launch_date: null', '    source:', '      type: manual'].join('\n'),
    });
    const { bets, problems } = loadBets(root);
    expect(required(problems)).toEqual([]);
    expect(bets[0].outcomes[0]).toMatchObject({ id: 'cli_commands', source: { type: 'manual' } });
  });

  it('rejects an unknown source.type and a non-list block', () => {
    writeBet(root, { id: 'BET-001', extraFrontmatter: OUTCOMES.replace('type: amplitude', 'type: mixpanel') });
    writeBet(root, { id: 'BET-002', extraFrontmatter: 'outcomes: { id: x }' });
    const messages = required(loadBets(root).problems).join('\n');
    expect(messages).toMatch(/BET-001: metric activation_rate: source\.type must be one of amplitude \| bigquery \| databricks \| manual/);
    expect(messages).toMatch(/BET-002: outcomes must be a list/);
  });

  it('any other frontmatter key is a required failure', () => {
    writeBet(root, { id: 'BET-001', extraFrontmatter: 'owner: someone' });
    expect(required(loadBets(root).problems).join('\n')).toMatch(/unknown frontmatter key owner/);
  });

  it('renderFrontmatter writes a non-empty outcomes block that round-trips', () => {
    const outcomes = [{ id: 'a', name: 'A', baseline: 1, target: 2, timeframe: '7 days post-launch', source: { type: 'bigquery' } }];
    const fm = renderFrontmatter({ status: 'decided', lane: 'now', rank: 10, blocked_by: [], outcomes });
    expect(parseBetFile(fm).frontmatter).toEqual({ status: 'decided', lane: 'now', rank: 10, blocked_by: [], outcomes });
  });
});

// ─── 1.4 kill-criterion guard ───────────────────────────────────────────────

describe('kill-criterion guard', () => {
  it('fails a decided bet whose kill criterion is missing or a template placeholder', () => {
    writeBet(root, { id: 'BET-001', noKillCriteria: true });
    writeBet(root, { id: 'BET-002', body: '\n## Kill criteria / rollback trigger\n- <condition and action>\n' });
    writeBet(root, { id: 'BET-003', body: '\n## Kill criteria / rollback trigger\n<kill criteria as bullet list>\n' });
    const messages = required(loadBets(root).problems);
    for (const id of ['BET-001', 'BET-002', 'BET-003']) {
      expect(messages.some((m) => m.startsWith(`${id} is status: decided but has no kill criterion`))).toBe(true);
    }
  });

  it('passes a decided bet with a real kill criterion, and an exploring bet with a placeholder', () => {
    writeBet(root, { id: 'BET-001' });
    writeBet(root, { id: 'BET-002', status: 'exploring', body: '\n## Kill criteria / rollback trigger\n- <condition and action>\n' });
    expect(required(loadBets(root).problems)).toEqual([]);
  });

  it('the bet template itself is a placeholder until filled in', () => {
    expect(hasKillCriterion(parseBetFile(betTemplate).body)).toBe(false);
    expect(hasKillCriterion('## Kill criteria / rollback trigger\n<!-- comment -->\n- revert if churn rises\n')).toBe(true);
  });

  it('is reported by checkBetIntegrity as a required check', () => {
    writeBet(root, { id: 'BET-001', noKillCriteria: true });
    const checks: Check[] = [];
    checkBetIntegrity(root, checks);
    expect(checks.some((c) => c.required && !c.pass && c.name.includes('no kill criterion'))).toBe(true);
  });
});

// ─── 2.x ovw / list ─────────────────────────────────────────────────────────

describe('oprim status with exploring bets', () => {
  let out: string[];
  beforeEach(() => {
    out = [];
    vi.spyOn(process, 'cwd').mockReturnValue(root);
    vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void out.push(a.join(' ')));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('prints an EXPLORING section after the lanes, in ID order', async () => {
    writeBet(root, { id: 'BET-001', lane: 'now', title: 'On the board' });
    writeBet(root, { id: 'BET-005', status: 'exploring', title: 'Second idea' });
    writeBet(root, { id: 'BET-003', status: 'exploring', title: 'First idea' });
    await statusCommand().parseAsync([], { from: 'user' });
    const text = out.join('\n');
    const backlog = text.indexOf('── BACKLOG ──');
    const exploring = text.indexOf('── EXPLORING ──');
    expect(exploring).toBeGreaterThan(backlog);
    expect(text.indexOf('BET-003')).toBeGreaterThan(exploring);
    expect(text.indexOf('BET-005')).toBeGreaterThan(text.indexOf('BET-003'));
    // never in a lane
    expect(text.slice(0, exploring)).not.toContain('BET-003');
  });

  it('omits the EXPLORING section when there are none', async () => {
    writeBet(root, { id: 'BET-001', lane: 'now' });
    await statusCommand().parseAsync([], { from: 'user' });
    expect(out.join('\n')).not.toContain('EXPLORING');
  });

  it('--json lists exploring bets, and status <ID> shows status exploring', async () => {
    writeBet(root, { id: 'BET-002', status: 'exploring', title: 'Idea' });
    await statusCommand().parseAsync(['--json'], { from: 'user' });
    expect(JSON.parse(out[0]!).exploring).toEqual([{ id: 'BET-002', title: 'Idea' }]);
    out.length = 0;
    await statusCommand().parseAsync(['BET-002', '--json'], { from: 'user' });
    expect(JSON.parse(out[0]!)).toMatchObject({ id: 'BET-002', status: 'exploring' });
  });
});
