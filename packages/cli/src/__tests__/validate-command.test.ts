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
  // BET-090 — validate now also runs doctor's scaffold checks; a missing oprim/ is required.
  fs.mkdirSync(path.join(tmpDir, 'oprim', 'bets'), { recursive: true });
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

  it('exits non-zero on a local v3 layout, pointing at oprim init', async () => {
    writeSequence('now: []\n');
    await validateCommand().parseAsync(['--json'], { from: 'user' });
    const parsed = JSON.parse(logLines[0]!);
    expect(parsed.checks).toContainEqual(expect.objectContaining({ pass: false, required: true, note: expect.stringContaining('oprim init') }));
    expect(process.exitCode).toBe(1);
  });

  it('4.4 --strict exits non-zero on a non-required failure alone', async () => {
    // checkSkillVersionDrift reports a retired oprim skill left in .claude/skills/
    const skillDir = path.join(tmpDir, '.claude', 'skills', 'oprim-bet');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '# stale content\n', 'utf-8');

    await validateCommand().parseAsync(['--strict'], { from: 'user' });
    expect(process.exitCode).toBe(1);
  });

  it('--ci exits non-zero on a non-required failure alone (BET-090)', async () => {
    const skillDir = path.join(tmpDir, '.claude', 'skills', 'oprim-bet');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '# stale content\n', 'utf-8');

    await validateCommand().parseAsync(['--ci'], { from: 'user' });
    expect(process.exitCode).toBe(1);
  });

  it('--help lists --ci and hides --strict (BET-090)', () => {
    const help = validateCommand().helpInformation();
    expect(help).toContain('--ci');
    expect(help).not.toContain('--strict');
  });

  it('4.5 non-strict mode tolerates a non-required failure', async () => {
    const skillDir = path.join(tmpDir, '.claude', 'skills', 'oprim-bet');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '# stale content\n', 'utf-8');

    await validateCommand().parseAsync([], { from: 'user' });
    expect(process.exitCode).toBeUndefined();

    const allOutput = logLines.join('\n');
    expect(allOutput).toContain('oprim-bet is retired');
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

// ── doctor's checks (BET-090) ───────────────────────────────────────────────

describe('oprim validate — workspace health (formerly oprim doctor)', () => {
  const run = async (args: string[]): Promise<Array<{ name: string; pass: boolean; required: boolean; info?: boolean; note?: string }>> => {
    await validateCommand().parseAsync(['--json', ...args], { from: 'user' });
    return JSON.parse(logLines[logLines.length - 1]!).checks;
  };

  it('a missing oprim/ is a required failure pointing at oprim init', async () => {
    fs.rmSync(path.join(tmpDir, 'oprim'), { recursive: true, force: true });
    const checks = await run([]);
    expect(checks).toContainEqual(expect.objectContaining({ name: 'scaffold: oprim/', pass: false, required: true, note: expect.stringContaining('oprim init') }));
    expect(process.exitCode).toBe(1);
  });

  it('a missing config.yaml or templates/ is non-required: fails --ci only', async () => {
    const checks = await run([]);
    expect(checks).toContainEqual(expect.objectContaining({ name: 'config: oprim/config.yaml', pass: false, required: false }));
    expect(checks).toContainEqual(expect.objectContaining({ name: 'scaffold: oprim/templates/', pass: false, required: false }));
    expect(process.exitCode).toBeUndefined();

    await run(['--ci']);
    expect(process.exitCode).toBe(1);
  });

  it('a primer/ leftover is a required failure', async () => {
    fs.rmSync(path.join(tmpDir, 'oprim'), { recursive: true, force: true });
    fs.mkdirSync(path.join(tmpDir, 'primer'));
    const checks = await run([]);
    expect(checks).toContainEqual(expect.objectContaining({ name: 'migration: primer/ detected', required: true, note: expect.stringContaining('oprim init') }));
  });

  it('machine-local checks are information only and never fail --ci', async () => {
    for (const d of ['decisions', 'templates']) fs.mkdirSync(path.join(tmpDir, 'oprim', d), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'version: 1\n');
    const dir = path.join(tmpDir, 'oprim', 'bets', 'BET-001');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'bet.md'),
      [
        '---', 'status: exploring', 'blocked_by: []', 'outcomes:', '  - id: activation', '    name: Activation', '    baseline: 0.1',
        '    target: 0.2', '    timeframe: 30 days', '    source:', '      type: amplitude', '---', '# Decision: BET-001 Try it', '',
      ].join('\n')
    );
    const saved = process.env.AMPLITUDE_API_KEY;
    delete process.env.AMPLITUDE_API_KEY;
    try {
      const checks = await run(['--ci']);
      for (const name of ['measurement: AMPLITUDE_API_KEY', 'integration: OpenSpec', 'integration: Graphify']) {
        expect(checks.find((c) => c.name === name)).toMatchObject({ info: true });
      }
      expect(checks.find((c) => c.name === 'measurement: AMPLITUDE_API_KEY')).toMatchObject({ pass: false });
      expect(checks.filter((c) => !c.pass && !c.info)).toEqual([]);
      expect(process.exitCode).toBeUndefined();
    } finally {
      if (saved !== undefined) process.env.AMPLITUDE_API_KEY = saved;
    }
  });

  it('reports a declared agent whose directory is missing, and Claude hooks not registered', async () => {
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'version: 1\nagents:\n  - claude\n  - cursor\n');
    fs.mkdirSync(path.join(tmpDir, '.claude'));
    const checks = await run([]);
    expect(checks).toContainEqual(expect.objectContaining({ name: 'agent: cursor environment (.cursor/)', pass: false, required: false }));
    expect(checks).toContainEqual(expect.objectContaining({ name: 'agent: Claude settings.json (Stop hook)', pass: false, required: false }));
  });

  it('flags a legacy current-truth spec and points at oprim init', async () => {
    const spec = path.join(tmpDir, 'oprim', 'specs', 'foo');
    fs.mkdirSync(spec, { recursive: true });
    fs.writeFileSync(path.join(spec, 'spec.md'), '## ADDED Requirements\n\n### Requirement: Foo SHALL bar\nBody.\n');
    const checks = await run([]);
    expect(checks.find((c) => c.name.startsWith('spec: foo uses legacy delta headings'))?.name).toContain('oprim init');
  });
});

describe('BET-102 oprim validate --diff', () => {
  const setup = (delta: string): void => {
    const bet = path.join(tmpDir, 'oprim', 'bets', 'BET-030-foo');
    fs.mkdirSync(path.join(bet, 'specs', 'checkout'), { recursive: true });
    fs.writeFileSync(path.join(bet, 'bet.md'), '---\nstatus: decided\nlane: now\nrank: 10\nblocked_by: []\n---\n# x\n\n## Kill criteria / rollback trigger\n- y\n');
    fs.writeFileSync(path.join(bet, 'specs', 'checkout', 'spec.md'), delta);
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'specs', 'checkout'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'specs', 'checkout', 'spec.md'), '## Requirements\n\n### Requirement: A\nBody.\n');
  };

  it('3.3 names a dropped section and exits 0', async () => {
    setup('## ADDED Requirements\n\n### Requirement: B\nBody.\n\n## Open questions\n- One?\n');
    await validateCommand().parseAsync(['--diff', 'BET-030'], { from: 'user' });
    expect(logLines.join('\n')).toContain('section "Open questions"');
    expect(process.exitCode).toBeUndefined();
  });

  it('3.3 names an unmatched requirement and exits non-zero', async () => {
    setup('## MODIFIED Requirements\n\n### Requirement: Z\nBody.\n');
    await validateCommand().parseAsync(['--diff', 'BET-030'], { from: 'user' });
    expect(logLines.join('\n')).toContain('MODIFIED requirement "Z"');
    expect(process.exitCode).toBe(1);
  });
});
