import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CLAUDE_MODS_REGISTRY, getClaudeMod, isPluginMod } from '../lib/claude-mods';
import {
  isFunctionHooksActive,
  enableFunctionHooks,
  applyClaudeModsSelection,
} from '../lib/install-agent';
import { readClaudeModsFromConfig, writeClaudeModsToConfig } from '../lib/detect';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-claude-mods-test-'));
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
  delete process.env.CLAUDE_CODE_ENABLE_FUNCTION_HOOKS;
});

describe('CLAUDE_MODS_REGISTRY', () => {
  it('contains the spec-delta-drift interceptor as a plugin-shaped mod', () => {
    const mod = getClaudeMod('spec-delta-drift-interceptor');
    expect(mod).toBeDefined();
    expect(mod!.shape).toBe('plugin');
    if (mod!.shape === 'plugin') {
      expect(mod!.pluginFiles.length).toBeGreaterThan(0);
      expect(mod!.pluginFiles.some((f) => f.path === '.claude-plugin/plugin.json')).toBe(true);
      expect(mod!.pluginFiles.some((f) => f.path === 'hooks/hooks.json')).toBe(true);
    }
    expect(CLAUDE_MODS_REGISTRY.some((m) => m.id === 'spec-delta-drift-interceptor')).toBe(true);
  });

  it('contains the cross-bet conflict live check as a plugin-shaped mod', () => {
    const mod = getClaudeMod('cross-bet-conflict-live-check');
    expect(mod).toBeDefined();
    expect(mod!.shape).toBe('plugin');
    if (mod!.shape === 'plugin') {
      expect(mod!.pluginFiles.length).toBeGreaterThan(0);
      expect(mod!.pluginFiles.some((f) => f.path === '.claude-plugin/plugin.json')).toBe(true);
      expect(mod!.pluginFiles.some((f) => f.path === 'hooks/hooks.json')).toBe(true);
      const registerFile = mod!.pluginFiles.find((f) => f.path === 'hooks/register.js');
      expect(registerFile).toBeDefined();
      expect(() => new Function(registerFile!.content.replace('export function register', 'return function register'))).not.toThrow();
    }
    expect(CLAUDE_MODS_REGISTRY.some((m) => m.id === 'cross-bet-conflict-live-check')).toBe(true);
  });
});

describe('isFunctionHooksActive', () => {
  it('is false when neither env var nor settings.json env key is set', () => {
    expect(isFunctionHooksActive(tmpDir)).toBe(false);
  });

  it('is true when the process env var is set', () => {
    process.env.CLAUDE_CODE_ENABLE_FUNCTION_HOOKS = '1';
    expect(isFunctionHooksActive(tmpDir)).toBe(true);
  });

  it('is true when settings.json has the env key set', () => {
    const claudeDir = path.join(tmpDir, '.claude');
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.writeFileSync(
      path.join(claudeDir, 'settings.json'),
      JSON.stringify({ env: { CLAUDE_CODE_ENABLE_FUNCTION_HOOKS: '1' } })
    );
    expect(isFunctionHooksActive(tmpDir)).toBe(true);
  });
});

describe('enableFunctionHooks', () => {
  it('merges the env key into settings.json without disturbing existing hooks', () => {
    const claudeDir = path.join(tmpDir, '.claude');
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.writeFileSync(
      path.join(claudeDir, 'settings.json'),
      JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'bash ".claude/hooks/on-stop.sh"' }] }] } })
    );

    enableFunctionHooks(tmpDir);

    const settings = JSON.parse(fs.readFileSync(path.join(claudeDir, 'settings.json'), 'utf-8'));
    expect(settings.env.CLAUDE_CODE_ENABLE_FUNCTION_HOOKS).toBe('1');
    expect(settings.hooks.Stop[0].hooks[0].command).toBe('bash ".claude/hooks/on-stop.sh"');
  });
});

describe('readClaudeModsFromConfig / writeClaudeModsToConfig', () => {
  it('returns an empty array when the key is absent', () => {
    const primerDir = path.join(tmpDir, 'oprim');
    fs.mkdirSync(primerDir, { recursive: true });
    fs.writeFileSync(path.join(primerDir, 'config.yaml'), 'version: 1\nagents:\n  - claude\n');
    expect(readClaudeModsFromConfig(tmpDir)).toEqual([]);
  });

  it('round-trips a written selection', () => {
    const primerDir = path.join(tmpDir, 'oprim');
    fs.mkdirSync(primerDir, { recursive: true });
    fs.writeFileSync(path.join(primerDir, 'config.yaml'), 'version: 1\nagents:\n  - claude\nclaude_mods: []\n');

    writeClaudeModsToConfig(['spec-delta-drift-interceptor'], tmpDir);

    expect(readClaudeModsFromConfig(tmpDir)).toEqual(['spec-delta-drift-interceptor']);
  });
});

describe('applyClaudeModsSelection', () => {
  function setupClaudeProject(): void {
    fs.mkdirSync(path.join(tmpDir, '.claude'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'version: 1\nagents:\n  - claude\nclaude_mods: []\n');
  }

  it('installs a newly-selected plugin-shaped mod: writes its plugin files under .claude/skills/', () => {
    setupClaudeProject();

    applyClaudeModsSelection(tmpDir, ['spec-delta-drift-interceptor'], []);

    const pluginDir = path.join(tmpDir, '.claude', 'skills', 'spec-delta-drift-interceptor');
    expect(fs.existsSync(path.join(pluginDir, '.claude-plugin', 'plugin.json'))).toBe(true);
    expect(fs.existsSync(path.join(pluginDir, 'hooks', 'hooks.json'))).toBe(true);
    expect(fs.existsSync(path.join(pluginDir, 'hooks', 'register.js'))).toBe(true);

    const settingsPath = path.join(tmpDir, '.claude', 'settings.json');
    expect(fs.existsSync(settingsPath)).toBe(false);
    expect(readClaudeModsFromConfig(tmpDir)).toEqual(['spec-delta-drift-interceptor']);
  });

  it('leaves existing settings.json untouched when installing a plugin-shaped mod', () => {
    setupClaudeProject();
    fs.writeFileSync(
      path.join(tmpDir, '.claude', 'settings.json'),
      JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'bash ".claude/hooks/on-stop.sh"' }] }] } })
    );

    applyClaudeModsSelection(tmpDir, ['spec-delta-drift-interceptor'], []);

    const settings = JSON.parse(fs.readFileSync(path.join(tmpDir, '.claude', 'settings.json'), 'utf-8'));
    expect(settings.hooks.Stop[0].hooks[0].command).toBe('bash ".claude/hooks/on-stop.sh"');
    expect(settings.hooks.PostToolUse).toBeUndefined();
  });

  it('removes a deselected plugin-shaped mod: deletes its plugin directory only', () => {
    setupClaudeProject();
    applyClaudeModsSelection(tmpDir, ['spec-delta-drift-interceptor'], []);

    applyClaudeModsSelection(tmpDir, [], ['spec-delta-drift-interceptor']);

    const pluginDir = path.join(tmpDir, '.claude', 'skills', 'spec-delta-drift-interceptor');
    expect(fs.existsSync(pluginDir)).toBe(false);
    expect(readClaudeModsFromConfig(tmpDir)).toEqual([]);
  });

  it('is idempotent when re-applying the same selection', () => {
    setupClaudeProject();
    applyClaudeModsSelection(tmpDir, ['spec-delta-drift-interceptor'], []);
    applyClaudeModsSelection(tmpDir, ['spec-delta-drift-interceptor'], ['spec-delta-drift-interceptor']);

    const pluginDir = path.join(tmpDir, '.claude', 'skills', 'spec-delta-drift-interceptor');
    expect(fs.existsSync(path.join(pluginDir, 'hooks', 'register.js'))).toBe(true);
  });

  it('does not remove other mods’ or oprim’s own hooks when removing a plugin-shaped mod', () => {
    setupClaudeProject();
    fs.writeFileSync(
      path.join(tmpDir, '.claude', 'settings.json'),
      JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'bash ".claude/hooks/on-stop.sh"' }] }] } })
    );
    applyClaudeModsSelection(tmpDir, ['spec-delta-drift-interceptor'], []);

    applyClaudeModsSelection(tmpDir, [], ['spec-delta-drift-interceptor']);

    const settings = JSON.parse(fs.readFileSync(path.join(tmpDir, '.claude', 'settings.json'), 'utf-8'));
    expect(settings.hooks.Stop[0].hooks[0].command).toBe('bash ".claude/hooks/on-stop.sh"');
  });
});

describe('BET-103 spec-delta mods and the modules layout', () => {
  type Handler = ($: unknown, e: { file_path: string }, next: (e: unknown) => Promise<unknown>) => Promise<unknown>;

  /** Runs a mod's real hooks module on one write, with `oprim validate --json` returning `names`. */
  async function notices(modId: string, filePath: string, names: string[]): Promise<string[]> {
    const mod = CLAUDE_MODS_REGISTRY.find((m) => m.id === modId)!;
    if (!isPluginMod(mod)) throw new Error('expected a plugin mod');
    const source = mod.pluginFiles.find((f) => f.content.includes('export function register'))!.content;
    const { register } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
    let handler: Handler | undefined;
    register((_event: string, _filter: unknown, h: Handler) => void (handler = h));
    const lines: string[] = [];
    const stdout = JSON.stringify({ checks: names.map((name) => ({ name, pass: false })) });
    const $ = { process: { run: async () => ({ stdout }) }, ui: { log: (l: string) => void lines.push(l) } };
    await handler!($, { file_path: filePath }, async () => undefined);
    return lines;
  }

  const drift = (cap: string): string => `spec-delta: BET-010's MODIFIED requirement "A" in ${cap} no longer matches current truth`;
  const conflict = (cap: string): string => `spec-delta: BET-010 and BET-011 both touch "A" in ${cap} [criticality: high]`;
  const file = (cap: string): string => `/repo/oprim/bets/BET-010-x/specs/${cap}/spec.md`;

  it.each([
    ['spec-delta-drift-interceptor', drift],
    ['cross-bet-conflict-live-check', conflict],
  ] as const)('4.1 %s reports a module capability, and only that one', async (id, check) => {
    const all = ['ranking', 'search/ranking', 'export/ranking'].map(check);
    for (const cap of ['ranking', 'search/ranking']) {
      const lines = await notices(id, file(cap), all);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain(`in ${cap}`);
    }
    expect(await notices(id, file('search/ranking'), [check('export/ranking')])).toEqual([]);
    expect(await notices(id, file('a/b/c'), all)).toEqual([]);
  });
});
