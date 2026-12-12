import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { validateCommand } from '../commands/validate';

let tmpDir: string;
let logLines: string[];
let errorLines: string[];

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-validate-command-test-'));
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

function writeSequence(content: string): void {
  const dir = path.join(tmpDir, 'oprim');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'sequence.yaml'), content, 'utf-8');
}

// ── exit codes ────────────────────────────────────────────────────────────────

describe('oprim validate — exit codes', () => {
  it('4.5 exits 0 when there are no required check failures', async () => {
    await validateCommand().parseAsync([], { from: 'user' });
    expect(process.exitCode).toBeUndefined();
  });

  it('4.5 exits non-zero when a required check fails', async () => {
    // A spec-delta drift failure (required: true) exercises the required-failure path.
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    fs.mkdirSync(path.join(betsDir, 'BET-040-foo', 'specs', 'checkout'), { recursive: true });
    fs.writeFileSync(
      path.join(betsDir, 'BET-040-foo', 'specs', 'checkout', 'spec.md'),
      '## MODIFIED Requirements\n\n### Requirement: The system SHALL do X\n\nBody.\n',
      'utf-8'
    );

    await validateCommand().parseAsync([], { from: 'user' });
    expect(process.exitCode).toBe(1);
  });

  it('exits non-zero on a local v3 layout, pointing at oprim migrate', async () => {
    writeSequence('now: []\n');
    await validateCommand().parseAsync(['--json'], { from: 'user' });
    const parsed = JSON.parse(logLines[0]!);
    expect(parsed.checks).toContainEqual(expect.objectContaining({ pass: false, required: true, note: expect.stringContaining('oprim migrate') }));
    expect(process.exitCode).toBe(1);
  });

  it('4.4 --strict exits non-zero on a non-required failure alone', async () => {
    // checkSkillVersionDrift only fires when .claude/skills/ exists with a known skill name
    const skillDir = path.join(tmpDir, '.claude', 'skills', 'oprim-bet');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '# stale content\n', 'utf-8');

    await validateCommand().parseAsync(['--strict'], { from: 'user' });
    expect(process.exitCode).toBe(1);
  });

  it('4.5 non-strict mode tolerates a non-required failure', async () => {
    const skillDir = path.join(tmpDir, '.claude', 'skills', 'oprim-bet');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '# stale content\n', 'utf-8');

    await validateCommand().parseAsync([], { from: 'user' });
    expect(process.exitCode).toBeUndefined();

    const allOutput = logLines.join('\n');
    expect(allOutput).toContain('oprim-bet is out of date');
  });
});

// ── --json ──────────────────────────────────────────────────────────────────

describe('oprim validate — --json', () => {
  it('4.3 prints a single JSON document with a checks array and no human-readable text', async () => {
    await validateCommand().parseAsync(['--json'], { from: 'user' });

    expect(logLines).toHaveLength(1);
    const parsed = JSON.parse(logLines[0]!);
    expect(Array.isArray(parsed.checks)).toBe(true);
  });
});

describe('oprim validate — invariants (BET-087)', () => {
  it('a missing enforced-by fails only --strict, and a run never writes to the workspace (INV-VALIDATE-01)', async () => {
    const specDir = path.join(tmpDir, 'oprim', 'specs', 'foo');
    fs.mkdirSync(specDir, { recursive: true });
    fs.writeFileSync(path.join(specDir, 'spec.md'), '## Invariants\n\n### Rule: INV-FOO-01 x\n\n## Requirements\n', 'utf-8');
    const snapshot = (): string =>
      (fs.readdirSync(tmpDir, { recursive: true }) as string[])
        .sort()
        .map((f) => {
          const p = path.join(tmpDir, f);
          return fs.statSync(p).isFile() ? `${f}:${fs.readFileSync(p, 'utf-8')}` : f;
        })
        .join('\n');
    const before = snapshot();

    await validateCommand().parseAsync(['--json'], { from: 'user' });
    expect(process.exitCode).toBeUndefined();
    const { checks } = JSON.parse(logLines.join('\n')) as { checks: { name: string }[] };
    expect(checks.map((c) => c.name)).toContain('invariant: INV-FOO-01 in foo has no enforced-by');

    await validateCommand().parseAsync(['--strict'], { from: 'user' });
    expect(process.exitCode).toBe(1);
    expect(snapshot()).toBe(before);
  });
});

// ── --diff ──────────────────────────────────────────────────────────────────

describe('oprim validate — --diff', () => {
  it('4.6 previews a delta against existing current truth without writing files', async () => {
    const specsDir = path.join(tmpDir, 'oprim', 'specs', 'checkout');
    fs.mkdirSync(specsDir, { recursive: true });
    const currentTruthPath = path.join(specsDir, 'spec.md');
    fs.writeFileSync(currentTruthPath, '## Requirements\n\n### Requirement: A\n\nBody A.\n', 'utf-8');
    const before = fs.readFileSync(currentTruthPath, 'utf-8');

    const betDeltaDir = path.join(tmpDir, 'oprim', 'bets', 'BET-030-foo', 'specs', 'checkout');
    fs.mkdirSync(betDeltaDir, { recursive: true });
    fs.writeFileSync(
      path.join(betDeltaDir, 'spec.md'),
      '## ADDED Requirements\n\n### Requirement: B\n\nBody B.\n',
      'utf-8'
    );

    await validateCommand().parseAsync(['--diff', 'BET-030'], { from: 'user' });

    const allOutput = logLines.join('\n');
    expect(allOutput).toContain('### Requirement: A');
    expect(allOutput).toContain('### Requirement: B');
    expect(fs.readFileSync(currentTruthPath, 'utf-8')).toBe(before);
  });

  it('4.6 reports no spec deltas when the bet has no specs/ directory', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'bets', 'BET-031-bar'), { recursive: true });

    await validateCommand().parseAsync(['--diff', 'BET-031'], { from: 'user' });

    const allOutput = logLines.join('\n');
    expect(allOutput).toContain('no spec deltas to preview');
    expect(process.exitCode).toBeUndefined();
  });

  it('4.6 reports an error and exits non-zero for an unresolvable bet ID', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'bets'), { recursive: true });

    await validateCommand().parseAsync(['--diff', 'BET-999'], { from: 'user' });

    const allOutput = errorLines.join('\n');
    expect(allOutput).toContain('not found');
    expect(process.exitCode).toBe(1);
  });
});
