import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { initCommand } from '../commands/init';
import { updateCommand } from '../commands/update';
import { readAgentsFromConfig } from '../lib/detect';
import { checkbox, confirm, select } from '@inquirer/prompts';
import { readClaudeModsFromConfig } from '../lib/detect';

vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn().mockResolvedValue([]),
  confirm: vi.fn().mockResolvedValue(false),
  select: vi.fn().mockResolvedValue('openspec'),
}));

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-test-'));
  vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
  vi.mocked(confirm).mockReset().mockResolvedValue(false);
  vi.mocked(checkbox).mockReset().mockResolvedValue([]);
});

// 7.4 ─────────────────────────────────────────────────────────────────────────

describe('oprim init --agent claude', () => {
  it('scaffolds oprim/ and installs Claude skills without a prompt', async () => {
    const cmd = initCommand();
    await cmd.parseAsync(['--agent', 'claude'], { from: 'user' });

    // oprim/ structure created
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'config.yaml'))).toBe(true);
    // BET-085 — no board file and no generated views: the board is computed from bet.md frontmatter
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'bets', '_closed'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'bets', 'pending'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'sequence.yaml'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'scripts'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'templates', 'bet.md'))).toBe(true);

    // agents persisted to config
    expect(readAgentsFromConfig(tmpDir)).toEqual(['claude']);

    // Claude skills installed
    expect(fs.existsSync(path.join(tmpDir, '.claude', 'commands', 'oprim', 'promote.md'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, '.claude', 'skills', 'oprim-pdr', 'SKILL.md'))).toBe(true);

    // Cursor NOT installed
    expect(fs.existsSync(path.join(tmpDir, '.cursor'))).toBe(false);
  });
});

// bet-051 — claude-mods selection prompt during init ──────────────────────────

describe('oprim init --agent claude — claude-mods selection', () => {
  it('installs a selected mod and offers to enable function hooks', async () => {
    vi.mocked(checkbox).mockResolvedValueOnce(['spec-delta-drift-interceptor']);
    // confirm() call order: PDR surfacing, then the function-hooks enable prompt
    vi.mocked(confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    const cmd = initCommand();
    await cmd.parseAsync(['--agent', 'claude'], { from: 'user' });

    expect(readClaudeModsFromConfig(tmpDir)).toEqual(['spec-delta-drift-interceptor']);
    expect(
      fs.existsSync(
        path.join(tmpDir, '.claude', 'skills', 'spec-delta-drift-interceptor', 'hooks', 'register.js')
      )
    ).toBe(true);

    const settings = JSON.parse(fs.readFileSync(path.join(tmpDir, '.claude', 'settings.json'), 'utf-8'));
    expect(settings.env.CLAUDE_CODE_ENABLE_FUNCTION_HOOKS).toBe('1');
  });

  it('skips the mods prompt for a non-Claude agent', async () => {
    const cmd = initCommand();
    await cmd.parseAsync(['--agent', 'cursor'], { from: 'user' });

    expect(checkbox).not.toHaveBeenCalled();
  });
});

// 7.5 ─────────────────────────────────────────────────────────────────────────

describe('oprim init --agent unknown', () => {
  it('exits non-zero with an error message listing supported agents', async () => {
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('process.exit called');
    }) as never);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(
      initCommand().parseAsync(['--agent', 'unknown-tool'], { from: 'user' })
    ).rejects.toThrow('process.exit called');

    expect(exitSpy).toHaveBeenCalledWith(1);

    const errorOutput = errorSpy.mock.calls.map((c: unknown[]) => String(c[0])).join('\n');
    expect(errorOutput).toContain('unknown-tool');
    expect(errorOutput).toContain('claude');
    expect(errorOutput).toContain('cursor');
  });
});

// 7.6 ─────────────────────────────────────────────────────────────────────────

describe('oprim update with agents: [claude] in config', () => {
  it('installs only Claude skills even when .cursor/ exists', async () => {
    // Bootstrap: oprim with agents: [claude] and a pre-existing .cursor/
    fs.mkdirSync(path.join(tmpDir, 'oprim'));
    fs.writeFileSync(
      path.join(tmpDir, 'oprim', 'config.yaml'),
      'version: 1\nagents:\n  - claude\n'
    );
    fs.mkdirSync(path.join(tmpDir, '.cursor'), { recursive: true });

    const cmd = updateCommand();
    await cmd.parseAsync([], { from: 'user' });

    // Claude skills installed
    expect(fs.existsSync(path.join(tmpDir, '.claude', 'commands', 'oprim', 'promote.md'))).toBe(true);

    // Cursor commands NOT installed (even though .cursor/ exists)
    expect(fs.existsSync(path.join(tmpDir, '.cursor', 'commands', 'oprim-pdr.md'))).toBe(false);
  });

  it('does not write view scripts, and points a v3 workspace at oprim migrate', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim'));
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'version: 1\nagents:\n  - claude\n');
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'sequence.yaml'), 'now: []\n');
    const logSpy = vi.spyOn(console, 'log');

    await updateCommand().parseAsync([], { from: 'user' });

    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'scripts'))).toBe(false);
    expect(logSpy.mock.calls.map((c) => String(c[0])).some((l) => l.includes("Run 'oprim migrate'"))).toBe(true);
    // never migrates implicitly
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'sequence.yaml'))).toBe(true);
  });
});

// BET-085 — OKF is gone: no prompt, no okf: key, no index.md; bet template carries state frontmatter

describe('oprim init — templates', () => {
  it('asks no OKF question and writes the v4 bet template', async () => {
    const cmd = initCommand();
    await cmd.parseAsync(['--agent', 'claude'], { from: 'user' });

    expect(vi.mocked(confirm).mock.calls.some((call) => String(call[0]?.message).includes('OKF'))).toBe(false);
    const configContent = fs.readFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'utf-8');
    expect(configContent).not.toContain('okf');

    const bet = fs.readFileSync(path.join(tmpDir, 'oprim', 'templates', 'bet.md'), 'utf-8');
    expect(bet.startsWith('---\nstatus: decided\nlane: backlog\nrank: 10\nblocked_by: []\n---\n')).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'templates', 'bet-decision.md'))).toBe(false);

    const pdr = fs.readFileSync(path.join(tmpDir, 'oprim', 'templates', 'pdr.md'), 'utf-8');
    expect(pdr.startsWith('---')).toBe(false);

    // BET-086 — notes, criteria contracts and reviews live in bet.md: no templates for them.
    for (const file of ['note.md', 'criteria.yaml', 'kpi-review.md']) {
      expect(fs.existsSync(path.join(tmpDir, 'oprim', 'templates', file))).toBe(false);
    }

    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'index.md'))).toBe(false);
  });
});

describe('oprim init — no notes/ or reviews/ (BET-086)', () => {
  it('does not scaffold oprim/notes/, oprim/reviews/ or oprim/inbox.md', async () => {
    const cmd = initCommand();
    await cmd.parseAsync(['--agent', 'claude'], { from: 'user' });

    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'notes'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'reviews'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'inbox.md'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'bets', '_closed'))).toBe(true);
  });
});

// bet-020 — PDR surfacing opt-in defaults to true ─────────────────────────────

describe('oprim init — PDR surfacing accepted (default)', () => {
  it('installs the oprim:context skill and prepends a Step 0 context invocation to other skills', async () => {
    // the only confirm() before agent install is the PDR-surfacing prompt
    vi.mocked(confirm).mockResolvedValueOnce(true);

    const cmd = initCommand();
    await cmd.parseAsync(['--agent', 'claude'], { from: 'user' });

    expect(fs.existsSync(path.join(tmpDir, '.claude', 'skills', 'oprim:context', 'SKILL.md'))).toBe(true);

    const pdrSkill = fs.readFileSync(path.join(tmpDir, '.claude', 'skills', 'oprim-pdr', 'SKILL.md'), 'utf-8');
    expect(pdrSkill).toContain('oprim:context');
  });
});

describe('oprim init — PDR surfacing opted out', () => {
  it('does not install the oprim:context skill and installs other skills unchanged', async () => {
    // the only confirm() before agent install is the PDR-surfacing prompt
    vi.mocked(confirm).mockResolvedValueOnce(false);

    const cmd = initCommand();
    await cmd.parseAsync(['--agent', 'claude'], { from: 'user' });

    expect(fs.existsSync(path.join(tmpDir, '.claude', 'skills', 'oprim:context', 'SKILL.md'))).toBe(false);

    const pdrSkill = fs.readFileSync(path.join(tmpDir, '.claude', 'skills', 'oprim-pdr', 'SKILL.md'), 'utf-8');
    expect(pdrSkill).not.toContain('oprim:context');
  });
});

describe('oprim update — PDR surfacing re-prompts with default true', () => {
  it('passes default: true to the PDR-surfacing confirm prompt', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'oprim', 'config.yaml'),
      'version: 1\nagents:\n  - claude\n'
    );
    fs.mkdirSync(path.join(tmpDir, '.claude'), { recursive: true });

    const cmd = updateCommand();
    await cmd.parseAsync([], { from: 'user' });

    const pdrPromptCall = vi
      .mocked(confirm)
      .mock.calls.map((call) => call[0] as { message: string; default: boolean })
      .find((call) => call.message.includes('PDR surfacing'));
    expect(pdrPromptCall?.default).toBe(true);
  });
});

// update never rewrites templates ────────────────────────────────────────────

describe('oprim update — templates', () => {
  it('does not rewrite templates and asks no OKF question', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'templates'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'version: 1\nagents:\n  - claude\n');
    const untouchedPdr = '# PDR-XXX: hand-edited\n';
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'templates', 'pdr.md'), untouchedPdr);

    await updateCommand().parseAsync([], { from: 'user' });

    expect(fs.readFileSync(path.join(tmpDir, 'oprim', 'templates', 'pdr.md'), 'utf-8')).toBe(untouchedPdr);
    expect(vi.mocked(confirm).mock.calls.some((call) => String(call[0]?.message).includes('OKF'))).toBe(false);
  });
});

// bet-025 — oprim update additively merges new config schema keys ─────────────

describe('oprim update — config schema merge', () => {
  it('adds context, rules, remote_context, and claude_mods to a config predating those keys, preserving existing values', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'oprim', 'config.yaml'),
      'version: 1\nproject:\n  name: "my-project"\nagents:\n  - claude\n'
    );

    const cmd = updateCommand();
    await cmd.parseAsync([], { from: 'user' });

    const content = fs.readFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'utf-8');
    expect(content).toContain('name: "my-project"');
    expect(content).toContain('agents:\n  - claude');
    expect(content).toContain('context: ""');
    expect(content).toContain('rules: {}');
    expect(content).toContain('remote_context:\n  enabled: false\n  sources: []');
    expect(content).toContain('claude_mods: []');
  });

  it('is a no-op on a config that already has the current schema', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
    const current =
      'version: 1\nagents:\n  - claude\nintegrations:\n  spec_framework: openspec\ncontext: ""\nrules: {}\nremote_context:\n  enabled: false\n  sources: []\nclaude_mods: []\n';
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), current);

    const cmd = updateCommand();
    await cmd.parseAsync([], { from: 'user' });

    expect(fs.readFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'utf-8')).toBe(current);
  });

  it('never overwrites a user-set context or rules value', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'oprim', 'config.yaml'),
      'version: 1\nagents:\n  - claude\ncontext: "TypeScript monorepo"\nrules:\n  bet: "cite a Slack thread"\n'
    );

    const cmd = updateCommand();
    await cmd.parseAsync([], { from: 'user' });

    const content = fs.readFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'utf-8');
    expect(content).toContain('context: "TypeScript monorepo"');
    expect(content).toContain('bet: "cite a Slack thread"');
    expect(content).toContain('remote_context:\n  enabled: false\n  sources: []');
  });

  it('running update twice in a row produces no further changes the second time', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'version: 1\nagents:\n  - claude\n');

    await updateCommand().parseAsync([], { from: 'user' });
    const afterFirst = fs.readFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'utf-8');

    await updateCommand().parseAsync([], { from: 'user' });
    const afterSecond = fs.readFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'utf-8');

    expect(afterSecond).toBe(afterFirst);
  });
});

// bet-023 — native spec framework selection and persistence ───────────────────

describe('oprim init — native framework selection', () => {
  it('persists integrations.spec_framework: native to oprim/config.yaml and installs the oprim-spec skill', async () => {
    vi.mocked(select).mockResolvedValueOnce('native' as never);

    const cmd = initCommand();
    await cmd.parseAsync(['--agent', 'claude'], { from: 'user' });

    const configContent = fs.readFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'utf-8');
    expect(configContent).toContain('spec_framework: native');

    expect(fs.existsSync(path.join(tmpDir, '.claude', 'skills', 'oprim-spec', 'SKILL.md'))).toBe(true);
  });
});

describe('oprim update — spec_framework schema key', () => {
  it('adds integrations.spec_framework to a config predating the key, preserving existing values', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'oprim', 'config.yaml'),
      'version: 1\nagents:\n  - claude\nintegrations:\n  openspec:\n    enabled: true\n    changes_dir: openspec/changes\ncontext: "custom"\n'
    );

    const cmd = updateCommand();
    await cmd.parseAsync([], { from: 'user' });

    const content = fs.readFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'utf-8');
    expect(content).toContain('spec_framework: openspec');
    expect(content).toContain('context: "custom"');
    expect(content).toContain('changes_dir: openspec/changes');
  });

  it('does not re-prompt or change the value once persisted', async () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'oprim', 'config.yaml'),
      'version: 1\nagents:\n  - claude\nintegrations:\n  spec_framework: native\n'
    );
    const selectMock = vi.mocked(select).mockClear();

    await updateCommand().parseAsync([], { from: 'user' });

    const content = fs.readFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'utf-8');
    expect(content).toContain('spec_framework: native');
    expect(selectMock).not.toHaveBeenCalled();
  });
});
