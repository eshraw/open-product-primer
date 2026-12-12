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
