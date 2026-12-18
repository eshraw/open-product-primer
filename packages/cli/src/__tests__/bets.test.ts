// BET-085 — lib/bets.ts: bet state in bet.md frontmatter; the board is computed, never stored.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  computeBoard,
  deriveUnlocks,
  detectLayout,
  extractTitle,
  findBlockedByCycles,
  loadBets,
  nextBetId,
  openBlockers,
  parseBetFile,
  renderFrontmatter,
  resolveBetDir,
} from '../lib/bets';
import { writeBet } from './helpers/bets';

let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-bets-'));
  fs.mkdirSync(path.join(root, 'oprim', 'bets'), { recursive: true });
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

const ids = (bets: Array<{ id: string }>): string[] => bets.map((b) => b.id);

describe('parseBetFile / renderFrontmatter', () => {
  it('parses frontmatter and body, and never throws on malformed YAML', () => {
    const ok = parseBetFile('---\nstatus: decided\nlane: now\nrank: 10\nblocked_by: [BET-002]\n---\n# Decision: BET-001 T\n');
    expect(ok.frontmatter).toMatchObject({ status: 'decided', lane: 'now', rank: 10, blocked_by: ['BET-002'] });
    expect(ok.body).toBe('# Decision: BET-001 T\n');

    expect(() => parseBetFile('---\nstatus: [unclosed\n---\n')).not.toThrow();
    expect(parseBetFile('# no frontmatter\n').frontmatter).toBeNull();
  });

  it('renders lane/rank only for decided bets, blocked_by as a flow list', () => {
    expect(renderFrontmatter({ status: 'decided', lane: 'next', rank: 20, blocked_by: ['BET-001', 'checkout:BET-012'] })).toBe(
      '---\nstatus: decided\nlane: next\nrank: 20\nblocked_by: [BET-001, checkout:BET-012]\n---\n'
    );
    expect(renderFrontmatter({ status: 'done', lane: 'now', rank: 10, blocked_by: [] })).toBe(
      '---\nstatus: done\nblocked_by: []\n---\n'
    );
  });

  it('round-trips through parseBetFile', () => {
    const fm = renderFrontmatter({ status: 'decided', lane: 'later', rank: 15, blocked_by: ['acme:BET-004'] });
    expect(parseBetFile(`${fm}# Decision: BET-001 X\n`).frontmatter).toEqual({
      status: 'decided',
      lane: 'later',
      rank: 15,
      blocked_by: ['acme:BET-004'],
    });
  });

  it('extractTitle reads the heading text and never the next line', () => {
    expect(extractTitle('# Decision: BET-007 Ship the thing\n')).toBe('Ship the thing');
    expect(extractTitle('# Decision: BET-007\n\n## Status\n')).toBe('');
  });
});

describe('detectLayout', () => {
  it('is v4 for an empty or v4 workspace and v3 when sequence.yaml or bets/pending exists', () => {
    expect(detectLayout(root)).toBe('v4');
    fs.mkdirSync(path.join(root, 'oprim', 'bets', 'pending'));
    expect(detectLayout(root)).toBe('v3');
    fs.rmSync(path.join(root, 'oprim', 'bets', 'pending'), { recursive: true });
    fs.writeFileSync(path.join(root, 'oprim', 'sequence.yaml'), 'now: []\n');
    expect(detectLayout(root)).toBe('v3');
  });
});

describe('loadBets', () => {
  it('reads open and closed bets with their state', () => {
    writeBet(root, { id: 'BET-001', slug: 'a', lane: 'now', rank: 10 });
    writeBet(root, { id: 'BET-002', slug: 'b', status: 'done' });
    writeBet(root, { id: 'BET-003', status: 'killed' });
    const { bets, problems, layout } = loadBets(root);
    expect(layout).toBe('v4');
    expect(problems).toEqual([]);
    expect(bets.map((b) => [b.id, b.status, b.closed, b.lane ?? null])).toEqual([
      ['BET-001', 'decided', false, 'now'],
      ['BET-002', 'done', true, null],
      ['BET-003', 'killed', true, null],
    ]);
  });

  it('reports invalid state as required problems and keeps going', () => {
    writeBet(root, { id: 'BET-001', frontmatter: 'status: shipped\nblocked_by: []' });
    writeBet(root, { id: 'BET-002', frontmatter: 'status: decided\nlane: someday\nrank: 10\nblocked_by: []' });
    writeBet(root, { id: 'BET-003', frontmatter: 'status: decided\nlane: now\nrank: high\nblocked_by: []' });
    writeBet(root, { id: 'BET-004', lane: 'now' });
    const { bets, problems } = loadBets(root);
    expect(problems.filter((p) => p.required).map((p) => p.id)).toEqual(['BET-001', 'BET-002', 'BET-003']);
    expect(bets.some((b) => b.id === 'BET-004')).toBe(true);
  });

  it('flags a decided bet under _closed/, a closed bet outside it, and a missing bet.md', () => {
    writeBet(root, { id: 'BET-001', status: 'done', frontmatter: 'status: decided\nlane: now\nrank: 10\nblocked_by: []' });
    writeBet(root, { id: 'BET-002', frontmatter: 'status: done\nblocked_by: []' });
    fs.mkdirSync(path.join(root, 'oprim', 'bets', 'BET-003-empty'));
    const messages = loadBets(root).problems.map((p) => `${p.id} ${p.message}`);
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^BET-001 .*decided but sits in bets\/_closed\//),
        expect.stringMatching(/^BET-002 .*not under bets\/_closed\//),
        expect.stringMatching(/^BET-003 .*has no bet\.md/),
      ])
    );
  });

  it('a closed bet still carrying lane/rank is a non-required problem', () => {
    writeBet(root, { id: 'BET-001', status: 'done', frontmatter: 'status: done\nlane: now\nrank: 10\nblocked_by: []' });
    expect(loadBets(root).problems).toEqual([expect.objectContaining({ id: 'BET-001', required: false })]);
  });

  it('a duplicate ID across open and closed is a required problem', () => {
    writeBet(root, { id: 'BET-001', slug: 'a' });
    writeBet(root, { id: 'BET-001', slug: 'b', status: 'done' });
    expect(loadBets(root).problems).toEqual([expect.objectContaining({ id: 'BET-001', required: true })]);
  });

  it('reads a v3 workspace read-only, synthesizing state from sequence.yaml', () => {
    const pending = path.join(root, 'oprim', 'bets', 'pending');
    for (const [dir, decision] of [
      ['BET-001-a', 'Build now'],
      ['BET-002-b', 'Kill'],
      ['BET-003-c', 'Defer'],
    ]) {
      fs.mkdirSync(path.join(pending, dir), { recursive: true });
      fs.writeFileSync(path.join(pending, dir, 'bet-decision.md'), `# Decision: ${dir.slice(0, 7)} T\n\n## Status\n- Decision: ${decision}\n`);
    }
    fs.mkdirSync(path.join(root, 'oprim', 'bets', 'archived', 'BET-000-z'), { recursive: true });
    fs.writeFileSync(path.join(root, 'oprim', 'bets', 'archived', 'BET-000-z', 'bet-decision.md'), '# Decision: BET-000 Z\n');
    fs.writeFileSync(
      path.join(root, 'oprim', 'sequence.yaml'),
      'wip_limits:\n  now: 1\nnow:\n  - id: BET-001\n    unlocks: [BET-003]\nnext:\n  - id: BET-002\n'
    );
    const before = fs.readFileSync(path.join(root, 'oprim', 'sequence.yaml'), 'utf-8');

    const loaded = loadBets(root);
    expect(loaded.layout).toBe('v3');
    expect(loaded.wipLimits).toEqual({ now: 1 });
    const byId = new Map(loaded.bets.map((b) => [b.id, b]));
    expect(byId.get('BET-000')).toMatchObject({ status: 'done', closed: true });
    expect(byId.get('BET-001')).toMatchObject({ status: 'decided', lane: 'now', rank: 10 });
    expect(byId.get('BET-002')).toMatchObject({ status: 'killed' });
    // unboarded → backlog; unlocks becomes the dependent's blocked_by
    expect(byId.get('BET-003')).toMatchObject({ status: 'decided', lane: 'backlog', blocked_by: ['BET-001'] });
    expect(fs.readFileSync(path.join(root, 'oprim', 'sequence.yaml'), 'utf-8')).toBe(before);
  });
});

describe('computeBoard', () => {
  it('groups open decided bets by lane, sorted by rank then ID', () => {
    writeBet(root, { id: 'BET-003', lane: 'now', rank: 10 });
    writeBet(root, { id: 'BET-001', lane: 'now', rank: 10 }); // tie → ID order
    writeBet(root, { id: 'BET-002', lane: 'now', rank: 5 });
    writeBet(root, { id: 'BET-004', lane: 'later', rank: 30 });
    writeBet(root, { id: 'BET-005', status: 'done' });
    const board = computeBoard(loadBets(root).bets);
    expect(ids(board.now)).toEqual(['BET-002', 'BET-001', 'BET-003']);
    expect(ids(board.later)).toEqual(['BET-004']);
    expect(board.next).toEqual([]);
    expect(Object.values(board).flat().some((b) => b.id === 'BET-005')).toBe(false);
  });
});

describe('dependencies', () => {
  it('derives unlocks as the inverse of blocked_by', () => {
    writeBet(root, { id: 'BET-001', lane: 'now' });
    writeBet(root, { id: 'BET-002', lane: 'next', blocked_by: ['BET-001'] });
    writeBet(root, { id: 'BET-003', lane: 'next', blocked_by: ['BET-001', 'checkout:BET-009'] });
    expect(deriveUnlocks(loadBets(root).bets).get('BET-001')).toEqual(['BET-002', 'BET-003']);
  });

  it('a closed blocker is satisfied', () => {
    writeBet(root, { id: 'BET-001', status: 'done' });
    writeBet(root, { id: 'BET-002', lane: 'now' });
    writeBet(root, { id: 'BET-003', lane: 'next', blocked_by: ['BET-001', 'BET-002'] });
    const bets = loadBets(root).bets;
    expect(openBlockers(bets.find((b) => b.id === 'BET-003')!, bets)).toEqual(['BET-002']);
  });

  it('finds blocked_by cycles', () => {
    writeBet(root, { id: 'BET-001', lane: 'now', blocked_by: ['BET-002'] });
    writeBet(root, { id: 'BET-002', lane: 'now', blocked_by: ['BET-001'] });
    writeBet(root, { id: 'BET-003', lane: 'now', blocked_by: ['BET-001'] });
    const cycles = findBlockedByCycles(loadBets(root).bets);
    expect(cycles).toHaveLength(1);
    expect([...cycles[0]!].sort()).toEqual(expect.arrayContaining(['BET-001', 'BET-002']));
  });
});

describe('nextBetId / resolveBetDir', () => {
  it('nextBetId is max over open and closed bets, plus one', () => {
    expect(nextBetId(root)).toBe('BET-001');
    writeBet(root, { id: 'BET-004', lane: 'now' });
    writeBet(root, { id: 'BET-011', status: 'killed' });
    expect(nextBetId(root)).toBe('BET-012');
  });

  it('resolves open and closed bets, never matching BET-01 against BET-012', () => {
    writeBet(root, { id: 'BET-012', slug: 'x' });
    writeBet(root, { id: 'BET-020', slug: 'y', status: 'done' });
    expect(resolveBetDir(root, 'BET-01')).toBeNull();
    expect(resolveBetDir(root, '12')).toMatchObject({ id: 'BET-012', dirName: 'BET-012-x', closed: false });
    expect(resolveBetDir(root, 'bet-20')).toMatchObject({ id: 'BET-020', closed: true });
    expect(resolveBetDir(root, 'BET-020', { openOnly: true })).toBeNull();
  });
});
