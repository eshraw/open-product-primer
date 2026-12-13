// BET-090 — `oprim update` makes the installed Claude mods match `claude_mods:` in
// oprim/config.yaml (formerly the interactive `oprim claude-mods`). The config is never rewritten.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { updateCommand } from '../commands/update';
import { installedClaudeMods, syncClaudeModsFromConfig } from '../lib/install-agent';
import { CLAUDE_MODS_REGISTRY } from '../lib/claude-mods';

vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn().mockResolvedValue([]),
  confirm: vi.fn().mockResolvedValue(false),
  select: vi.fn().mockResolvedValue('native'),
}));

let tmpDir: string;
let logLines: string[];

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-update-mods-test-'));
  vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
  logLines = [];
  vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void logLines.push(a.map(String).join(' ')));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const [MOD_A, MOD_B] = CLAUDE_MODS_REGISTRY.map((m) => m.id) as [string, string];
const configPath = (): string => path.join(tmpDir, 'oprim', 'config.yaml');

function writeConfig(agents: string[], mods: string[]): void {
  fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
  const list = (key: string, xs: string[]): string => (xs.length ? `${key}:\n${xs.map((x) => `  - ${x}`).join('\n')}\n` : `${key}: []\n`);
  fs.writeFileSync(configPath(), `version: 1\nintegrations:\n  spec_framework: native\n${list('agents', agents)}${list('claude_mods', mods)}`);
}

const update = (): Promise<unknown> => updateCommand().parseAsync(['--no-mcp'], { from: 'user' });

describe('oprim update — claude_mods: in oprim/config.yaml', () => {
  it('installs every listed mod', async () => {
    writeConfig(['claude'], [MOD_A, MOD_B]);
    await update();
    expect(installedClaudeMods(tmpDir).sort()).toEqual([MOD_A, MOD_B].sort());
  });

  it('removes an installed mod that is no longer listed, keeping the rest', async () => {
    writeConfig(['claude'], [MOD_A, MOD_B]);
    await update();
    writeConfig(['claude'], [MOD_A]);
    await update();
    expect(installedClaudeMods(tmpDir)).toEqual([MOD_A]);
  });

  it('reports and skips an unknown mod ID', async () => {
    writeConfig(['claude'], ['no-such-mod', MOD_A]);
    await update();
    expect(logLines.join('\n')).toContain("unknown mod 'no-such-mod'");
    expect(installedClaudeMods(tmpDir)).toEqual([MOD_A]);
  });

  it('never rewrites oprim/config.yaml for the mods', () => {
    writeConfig(['claude'], ['no-such-mod', MOD_A]);
    const before = fs.readFileSync(configPath(), 'utf-8');
    syncClaudeModsFromConfig(tmpDir);
    expect(fs.readFileSync(configPath(), 'utf-8')).toBe(before);
  });

  it('leaves unrelated .claude/settings.json hooks alone', async () => {
    writeConfig(['claude'], [MOD_A]);
    fs.mkdirSync(path.join(tmpDir, '.claude'), { recursive: true });
    const mine = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo mine' }] };
    fs.writeFileSync(path.join(tmpDir, '.claude', 'settings.json'), JSON.stringify({ hooks: { PreToolUse: [mine] } }));
    await update();
    writeConfig(['claude'], []);
    await update();
    const settings = JSON.parse(fs.readFileSync(path.join(tmpDir, '.claude', 'settings.json'), 'utf-8'));
    expect(settings.hooks.PreToolUse).toContainEqual(mine);
  });

  it('does not touch mods when Claude is not a configured agent', async () => {
    writeConfig(['cursor'], [MOD_A]);
    await update();
    expect(installedClaudeMods(tmpDir)).toEqual([]);
  });
});
