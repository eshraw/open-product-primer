// BET-090 — `oprim status <ID>` (formerly `oprim show`).
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { statusCommand } from '../commands/status';

let tmpDir: string;
let logLines: string[];
let errorLines: string[];

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-status-id-command-test-'));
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

function writeBet(dirName: string, title: string, status: string): void {
  const closed = status !== 'decided';
  const dir = path.join(tmpDir, 'oprim', 'bets', ...(closed ? ['_closed'] : []), dirName);
  fs.mkdirSync(dir, { recursive: true });
  const state = closed ? `status: ${status}` : `status: ${status}\nlane: next\nrank: 20`;
  fs.writeFileSync(
    path.join(dir, 'bet.md'),
    `---\n${state}\nblocked_by: [BET-001]\n---\n# Decision: ${dirName.match(/^BET-\d+/)![0]} ${title}\n\n## Status\n- Date: 2026-01-01\n\n## Links\n- PDRs: None\n`,
    'utf-8'
  );
}

function writeDecision(fileName: string, title: string, status: string): void {
  const dir = path.join(tmpDir, 'oprim', 'decisions');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, fileName), `# ${fileName.match(/^PDR-\d+/)![0]}: ${title}\n\n## Status\n${status}\n`, 'utf-8');
}

function writeNote(fileName: string, title: string, tags: string[]): void {
  const dir = path.join(tmpDir, 'oprim', 'notes');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, fileName),
    `---\ntype: note\ntitle: "${title}"\ntags: [${tags.join(', ')}]\ntimestamp: 2026-01-01T00:00:00Z\n---\n\n# Note: ${title}\n`,
    'utf-8'
  );
}

async function runShow(args: string[]): Promise<void> {
  await statusCommand().parseAsync(args, { from: 'user' });
}

describe('oprim status <ID> — resolves each artifact type', () => {
  it('4.2 shows a bet by ID', async () => {
    writeBet('BET-030-foo', 'Some bet', 'decided');
    await runShow(['BET-030']);
    const output = logLines.join('\n');
    expect(output).toContain('BET-030');
    expect(output).toContain('Some bet');
    expect(output).toContain('decided');
    expect(output).toContain('lane: next');
  });

  it('4.2 shows a decision by ID', async () => {
    writeDecision('PDR-005-foo.md', 'Some decision', 'Accepted');
    await runShow(['PDR-005']);
    const output = logLines.join('\n');
    expect(output).toContain('PDR-005');
    expect(output).toContain('Some decision');
  });

  it('reports a NOTE ID as retired and exits non-zero (BET-086)', async () => {
    writeNote('NOTE-012-foo.md', 'Some note', ['tagA']);
    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((m: string) => void errors.push(m));
    process.exitCode = undefined;
    await runShow(['NOTE-012']);
    expect(errors.join('\n')).toContain('notes are now exploring bets');
    expect(errors.join('\n')).toContain('oprim init');
    expect(process.exitCode).toBe(1);
    process.exitCode = undefined;
    spy.mockRestore();
  });

  it('4.2 resolves loosely formatted IDs (bet-30, 30)', async () => {
    writeBet('BET-030-foo', 'Some bet', 'decided');
    await runShow(['bet-30']);
    expect(logLines.join('\n')).toContain('Some bet');
  });
});

describe('oprim status <ID> — JSON output', () => {
  it('4.2 JSON shape includes type, id, path, fields, and content', async () => {
    writeBet('BET-030-foo', 'Some bet', 'decided');
    await runShow(['BET-030', '--json']);
    expect(logLines).toHaveLength(1);
    const parsed = JSON.parse(logLines[0]!);
    expect(parsed).toMatchObject({ type: 'bet', id: 'BET-030', title: 'Some bet', status: 'decided', lane: 'next', rank: 20, blocked_by: ['BET-001'] });
    expect(parsed.path).toBe(path.join('oprim', 'bets', 'BET-030-foo', 'bet.md'));
    expect(typeof parsed.path).toBe('string');
    expect(typeof parsed.content).toBe('string');
  });
});

describe('oprim status <ID> — closed bets', () => {
  it('resolves a bet under oprim/bets/_closed/', async () => {
    writeBet('BET-012-old', 'Old bet', 'done');
    await runShow(['BET-012', '--json']);
    const parsed = JSON.parse(logLines[0]!);
    expect(parsed).toMatchObject({ id: 'BET-012', status: 'done' });
    expect(parsed.lane).toBeUndefined();
  });
});

describe('oprim status <ID> — unresolvable ID', () => {
  beforeEach(() => {
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'bets'), { recursive: true });
  });

  it('4.2 reports an error and exits non-zero', async () => {
    await runShow(['BET-999']);
    expect(errorLines.join('\n')).toContain('not found');
    expect(process.exitCode).toBe(1);
  });

  it('4.2 reports an error for an unmatched PDR ID', async () => {
    await runShow(['PDR-999']);
    expect(errorLines.join('\n')).toContain('not found');
    expect(process.exitCode).toBe(1);
  });
});
