// BET-091 — INV-CLI-04: `oprim init` without --advanced never prompts. Every choice comes from
// flags, the existing config, detection or a default; --advanced keeps the prompts.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as prompts from '@inquirer/prompts';
import { initCommand } from '../commands/init';

vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn().mockResolvedValue([]),
  confirm: vi.fn().mockResolvedValue(false),
  select: vi.fn().mockResolvedValue('openspec'),
}));

let root: string;
let out: string[];

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-init-defaults-'));
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  out = [];
  vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void out.push(a.map(String).join(' ')));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(prompts.checkbox).mockClear();
  vi.mocked(prompts.confirm).mockClear();
  vi.mocked(prompts.select).mockClear();
  process.exitCode = undefined;
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

const run = (...args: string[]): Promise<unknown> => initCommand().parseAsync([...args, '--no-mcp'], { from: 'user' });
const config = (): string => fs.readFileSync(path.join(root, 'oprim', 'config.yaml'), 'utf-8');
const promptCalls = (): number =>
  vi.mocked(prompts.checkbox).mock.calls.length +
  vi.mocked(prompts.confirm).mock.calls.length +
  vi.mocked(prompts.select).mock.calls.length;

describe('oprim init defaults (INV-CLI-04)', () => {
  it('asks nothing and installs the detected agents with native specs and no mods', async () => {
    fs.mkdirSync(path.join(root, '.claude'));
    fs.writeFileSync(path.join(root, 'AGENTS.md'), '# Agents\n');
    await run();
    expect(promptCalls()).toBe(0);
    expect(config()).toMatch(/spec_framework: native/);
    expect(config()).toMatch(/agents:\n\s+- claude\n\s+- codex/);
    expect(fs.existsSync(path.join(root, '.claude', 'skills', 'oprim-why', 'SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(root, '.agents', 'skills', 'oprim-why', 'SKILL.md'))).toBe(true);
    expect(config()).not.toMatch(/claude_mods:\n\s+- /);
    expect(fs.existsSync(path.join(root, '.claude', 'skills', 'cross-bet-conflict-live-check'))).toBe(false);
    expect(out[out.length - 1]).toContain('oprim-why');
  });

  it('asks nothing when no agent is detected and says how to add one', async () => {
    await run();
    expect(promptCalls()).toBe(0);
    expect(fs.existsSync(path.join(root, 'oprim', 'config.yaml'))).toBe(true);
    expect(fs.existsSync(path.join(root, '.claude'))).toBe(false);
    expect(out[out.length - 1]).toContain('--agent <name>');
  });

  it('keeps a persisted spec framework', async () => {
    fs.mkdirSync(path.join(root, '.claude'));
    await run('--advanced', '--agent', 'claude');
    expect(config()).toMatch(/spec_framework: openspec/);
    for (const p of [prompts.checkbox, prompts.confirm, prompts.select]) vi.mocked(p).mockClear();
    await run();
    expect(promptCalls()).toBe(0);
    expect(config()).toMatch(/spec_framework: openspec/);
  });

  it('--advanced keeps the framework, agent and mods prompts', async () => {
    vi.mocked(prompts.checkbox).mockResolvedValueOnce(['claude']).mockResolvedValueOnce([]);
    await run('--advanced');
    expect(prompts.select).toHaveBeenCalledTimes(1);
    expect(prompts.checkbox).toHaveBeenCalledTimes(2);
    expect(config()).toMatch(/spec_framework: openspec/);
  });
});
