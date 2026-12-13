import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { statusCommand } from '../commands/status';
import { writeBet } from './helpers/bets';

let tmpDir: string;
let logLines: string[];
let errorLines: string[];

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-status-command-test-'));
  vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
  logLines = [];
  errorLines = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logLines.push(args.map(String).join(' '));
  });
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    errorLines.push(args.map(String).join(' '));
  });
  process.exitCode = undefined;
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

function writeConfig(): void {
  fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'version: 1\nsequencing:\n  wip_limits:\n    now: 2\n');
}

async function runStatus(args: string[]): Promise<void> {
  await statusCommand().parseAsync(args, { from: 'user' });
}

describe('oprim status — human-readable', () => {
  it('prints each lane and its bets, computed from bet frontmatter', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-001', title: 'Alpha', lane: 'now' });
    writeBet(tmpDir, { id: 'BET-002', title: 'Beta', lane: 'next' });
    writeBet(tmpDir, { id: 'BET-003', title: 'Gamma', lane: 'backlog' });
    writeBet(tmpDir, { id: 'BET-004', title: 'Shipped', status: 'done' });
    await runStatus([]);
    const output = logLines.join('\n');
    expect(output).toContain('NOW');
    expect(output).toContain('BET-001  Alpha');
    expect(output).toContain('NEXT');
    expect(output).toContain('BET-002');
    expect(output).toContain('BACKLOG');
    expect(output).toContain('BET-003');
    expect(output).not.toContain('BET-004');
  });

  it('orders a lane by rank, then by ID on ties', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-090', lane: 'later', rank: 30 });
    writeBet(tmpDir, { id: 'BET-089', lane: 'later', rank: 30 });
    writeBet(tmpDir, { id: 'BET-093', lane: 'later', rank: 15 });
    await runStatus([]);
    const out = logLines.join('\n');
    expect(out.indexOf('BET-093')).toBeLessThan(out.indexOf('BET-089'));
    expect(out.indexOf('BET-089')).toBeLessThan(out.indexOf('BET-090'));
  });

  it('marks a bet blocked only while its blocker is open', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-084', status: 'done' });
    writeBet(tmpDir, { id: 'BET-085', lane: 'now' });
    writeBet(tmpDir, { id: 'BET-086', lane: 'next', blocked_by: ['BET-085'] });
    writeBet(tmpDir, { id: 'BET-087', lane: 'next', rank: 20, blocked_by: ['BET-084'] });
    await runStatus([]);
    const lines = logLines.join('\n').split('\n');
    expect(lines.find((l) => l.includes('BET-086'))).toContain('[blocked by: BET-085]');
    expect(lines.find((l) => l.includes('BET-087'))).not.toContain('blocked');
  });

  it('reports WIP limit usage from config.yaml', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    await runStatus([]);
    expect(logLines.join('\n')).toContain('1/2');
  });

  it('errors when there is no oprim/ workspace', async () => {
    await runStatus([]);
    expect(errorLines.join('\n')).toContain("run 'oprim init' first");
    expect(process.exitCode).toBe(1);
  });
});

describe('oprim status — JSON output', () => {
  it('keeps the lane keys and adds rank / blocked_by', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-001', title: 'Alpha', lane: 'now', blocked_by: ['BET-000'] });
    await runStatus(['--json']);
    expect(logLines).toHaveLength(1);
    const parsed = JSON.parse(logLines[0]!);
    expect(parsed.wip_limits).toEqual({ now: 2 });
    expect(parsed.now).toEqual([{ id: 'BET-001', title: 'Alpha', rank: 10, blocked_by: ['BET-000'], blocked: false }]);
    expect(parsed.next).toEqual([]);
    expect(parsed.later).toEqual([]);
    expect(parsed.backlog).toEqual([]);
  });
});

// ─── BET-090: formerly oprim ovw ────────────────────────────────────────────

function riskBody(door: '2-way' | '1-way' | null, risks: { value?: string; usability?: string; feasibility?: string; viability?: string } = {}): string {
  const d2 = door === '2-way' ? 'x' : ' ';
  const d1 = door === '1-way' ? 'x' : ' ';
  return `\n## Door type\n- [${d2}] 2-way door\n- [${d1}] 1-way door\n\n## Risk profile\n- **Value risk**: ${risks.value ?? 'Low'} — r\n- **Usability risk**: ${risks.usability ?? 'Low'} — r\n- **Feasibility risk**: ${risks.feasibility ?? 'Low'} — r\n- **Business viability risk**: ${risks.viability ?? 'Low'} — r\n`;
}

/** The output with OSC 8 hyperlink escapes removed. */
const plain = (): string => logLines.join('\n').replace(/\x1b\]8;;[^\x1b]*\x1b\\/g, '');

describe('oprim status — door type and risk inline (formerly ovw)', () => {
  it('prints (empty) for every lane of an empty board', async () => {
    writeConfig();
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'bets'), { recursive: true });
    await runStatus([]);
    expect(logLines.filter((l) => l.includes('(empty)'))).toHaveLength(4);
  });

  it('shows [risk: unknown] for a now bet with no door type or risks', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-001', title: 'Alpha', lane: 'now' });
    await runStatus([]);
    expect(plain()).toContain('BET-001  Alpha  [risk: unknown]');
  });

  it('renders door type and risk for now and next bets, then open blockers', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-001', title: 'Alpha', lane: 'now', body: riskBody('2-way', { feasibility: 'High' }) });
    writeBet(tmpDir, { id: 'BET-002', title: 'Beta', lane: 'next', blocked_by: ['BET-001'], body: riskBody('1-way') });
    await runStatus([]);
    const out = plain();
    expect(out).toContain('BET-001  Alpha  [2-way | value:L usability:L feasibility:H viability:L]');
    expect(out).toContain('BET-002  Beta  [1-way | value:L usability:L feasibility:L viability:L]  [blocked by: BET-001]');
  });

  it('does not show risk metadata for later or backlog bets', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-003', lane: 'later', body: riskBody('1-way') });
    writeBet(tmpDir, { id: 'BET-004', lane: 'backlog', body: riskBody('2-way') });
    await runStatus([]);
    expect(plain()).not.toMatch(/\[(1|2)-way/);
  });

  it('prints no advisory section', async () => {
    writeConfig();
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'bets'), { recursive: true });
    await runStatus([]);
    expect(plain()).not.toContain('ADVISORY');
  });

  it('lists exploring bets after the lanes, in ID order, and omits the section when there are none', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-009', title: 'Later idea', status: 'exploring' });
    writeBet(tmpDir, { id: 'BET-002', title: 'Idea', status: 'exploring' });
    writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    await runStatus([]);
    const out = plain();
    expect(out.indexOf('EXPLORING')).toBeGreaterThan(out.indexOf('BACKLOG'));
    expect(out.indexOf('BET-002  Idea')).toBeLessThan(out.indexOf('BET-009  Later idea'));

    logLines.length = 0;
    fs.rmSync(path.join(tmpDir, 'oprim', 'bets'), { recursive: true });
    writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    await runStatus([]);
    expect(plain()).not.toContain('EXPLORING');
  });
});

describe('oprim status — hygiene (BET-090)', () => {
  const OUTCOMES = 'outcomes:\n  - id: x\n    name: X\n    baseline: 1\n    target: 2\n    timeframe: at release\n    source:\n      type: manual';

  it('lists overdue review dates and now/next bets with no outcomes, not later or backlog ones', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-010', lane: 'now', body: '\n## Status\n- Review date: 2000-01-01\n' });
    writeBet(tmpDir, { id: 'BET-011', lane: 'next', body: '\n## Status\n- Review date: 2999-01-01\n', extraFrontmatter: OUTCOMES });
    writeBet(tmpDir, { id: 'BET-012', title: 'Idea', status: 'exploring' });
    writeBet(tmpDir, { id: 'BET-013', lane: 'later' });
    writeBet(tmpDir, { id: 'BET-014', lane: 'backlog' });
    await runStatus([]);
    const out = plain();
    expect(out).toContain('HYGIENE');
    expect(out).toContain('BET-010  review overdue (2000-01-01)');
    expect(out).toContain('BET-010  no outcomes');
    expect(out).not.toContain('BET-011  no outcomes');
    expect(out).not.toContain('BET-011  review overdue');
    expect(out).not.toContain('BET-012  no outcomes');
    expect(out).not.toContain('BET-013  no outcomes');
    expect(out).not.toContain('BET-014  no outcomes');
  });

  it('omits the section when there is nothing to report', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-011', lane: 'now', extraFrontmatter: OUTCOMES });
    await runStatus([]);
    expect(plain()).not.toContain('HYGIENE');
  });

  it('is part of the JSON model, computed against an injected today', async () => {
    const { statusJson } = await import('../lib/status-model');
    writeConfig();
    writeBet(tmpDir, { id: 'BET-010', lane: 'now', body: '\n## Status\n- Review date: 2026-06-01\n' });
    expect(statusJson(tmpDir, '2026-05-31').hygiene).toEqual({ overdue_reviews: [], missing_outcomes: ['BET-010'] });
    expect(statusJson(tmpDir, '2026-06-02').hygiene.overdue_reviews).toEqual([{ id: 'BET-010', review_date: '2026-06-01' }]);
  });
});

describe('oprim status — never writes (INV-CLI-02)', () => {
  function snapshot(dir: string): Record<string, string> {
    const out: Record<string, string> = {};
    const walk = (d: string): void => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else out[path.relative(dir, p)] = fs.readFileSync(p, 'utf-8');
      }
    };
    walk(dir);
    return out;
  }

  it('leaves the workspace byte-identical for the board, --json, an ID and a missing ID', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    writeBet(tmpDir, { id: 'BET-002', status: 'exploring' });
    const before = snapshot(tmpDir);
    for (const args of [[], ['--json'], ['BET-001'], ['BET-001', '--json'], ['BET-999']]) await runStatus(args);
    expect(snapshot(tmpDir)).toEqual(before);
  });

  it('rejects --write without --portfolio, writing nothing', async () => {
    writeConfig();
    const before = snapshot(tmpDir);
    await runStatus(['--write']);
    expect(process.exitCode).toBe(1);
    expect(snapshot(tmpDir)).toEqual(before);
  });
});

describe('oprim status — hyperlinks only on a terminal', () => {
  const ttyWas = process.stdout.isTTY;
  afterEach(() => {
    Object.defineProperty(process.stdout, 'isTTY', { value: ttyWas, configurable: true });
  });

  it('wraps bet rows in an OSC 8 link on a terminal and prints plain text when piped', async () => {
    writeConfig();
    writeBet(tmpDir, { id: 'BET-001', title: 'Alpha', lane: 'now' });

    Object.defineProperty(process.stdout, 'isTTY', { value: true, configurable: true });
    await runStatus([]);
    expect(logLines.join('\n')).toContain('\x1b]8;;file://');

    logLines.length = 0;
    Object.defineProperty(process.stdout, 'isTTY', { value: false, configurable: true });
    await runStatus([]);
    expect(logLines.join('\n')).not.toContain('\x1b');
    expect(logLines.join('\n')).toContain('BET-001  Alpha');
  });
});
