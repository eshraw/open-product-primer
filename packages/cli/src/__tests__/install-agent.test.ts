import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execSync } from 'child_process';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { installAgentSkills, writeAgentInstructionFile, SUPPORTED_AGENTS, type Agent } from '../lib/install-agent';
import {
  AGENT_SKILLS_DIR,
  AGENT_INSTRUCTION_FILE,
  CORE_SKILLS,
  LEGACY_SKILL_NAMES,
  LEGACY_CLAUDE_COMMANDS,
  LEGACY_CURSOR_COMMANDS,
  bundledSkillFiles,
} from '../lib/skills';

vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn().mockResolvedValue([]),
  confirm: vi.fn().mockResolvedValue(false),
  select: vi.fn().mockResolvedValue('openspec'),
}));

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-test-'));
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

function writeConfig(body: string): void {
  fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), body);
}

function oprimSkillDirs(rel: string): string[] {
  const dir = path.join(tmpDir, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => n.startsWith('oprim')).sort();
}

function read(rel: string): string {
  return fs.readFileSync(path.join(tmpDir, rel), 'utf-8');
}

// writeAgentInstructionFile ───────────────────────────────────────────────────

describe('writeAgentInstructionFile', () => {
  it('creates the file with delimited section when absent', () => {
    const filePath = path.join(tmpDir, 'AGENTS.md');
    writeAgentInstructionFile(filePath, 'hello oprim');
    const content = fs.readFileSync(filePath, 'utf-8');
    expect(content).toContain('<!-- oprim:start -->');
    expect(content).toContain('hello oprim');
    expect(content).toContain('<!-- oprim:end -->');
  });

  it('appends section after existing content when no delimiters present', () => {
    const filePath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(filePath, '# Existing\n\nSome content.\n');
    writeAgentInstructionFile(filePath, 'new section');
    const content = fs.readFileSync(filePath, 'utf-8');
    expect(content).toContain('# Existing');
    expect(content).toContain('<!-- oprim:start -->');
    expect(content).toContain('new section');
  });

  it('replaces content between delimiters on re-run', () => {
    const filePath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(filePath, 'before\n<!-- oprim:start -->\nOLD\n<!-- oprim:end -->\nafter\n');
    writeAgentInstructionFile(filePath, 'NEW');
    const content = fs.readFileSync(filePath, 'utf-8');
    expect(content).toContain('before');
    expect(content).toContain('after');
    expect(content).toContain('NEW');
    expect(content).not.toContain('OLD');
    expect(content.split('<!-- oprim:start -->').length).toBe(2);
  });

  it('does not duplicate the section on multiple re-runs', () => {
    const filePath = path.join(tmpDir, 'AGENTS.md');
    writeAgentInstructionFile(filePath, 'v1');
    writeAgentInstructionFile(filePath, 'v2');
    writeAgentInstructionFile(filePath, 'v3');
    const content = fs.readFileSync(filePath, 'utf-8');
    expect(content.split('<!-- oprim:start -->').length).toBe(2);
    expect(content).toContain('v3');
    expect(content).not.toContain('v1');
    expect(content).not.toContain('v2');
  });
});

// content functions ────────────────────────────────────────────────────────────


// BET-089 — three skills, one format ─────────────────────────────────────────

describe('installAgentSkills — which skills (BET-089)', () => {
  it('product + native installs oprim-why and oprim-how only, each with SKILL.md and reference.md', () => {
    installAgentSkills('claude', tmpDir, 'native');
    expect(oprimSkillDirs('.claude/skills')).toEqual(['oprim-how', 'oprim-why']);
    for (const skill of ['oprim-why', 'oprim-how']) {
      expect(fs.readdirSync(path.join(tmpDir, '.claude/skills', skill)).sort()).toEqual(['SKILL.md', 'reference.md']);
    }
  });

  it('product + openspec installs oprim-how too', () => {
    installAgentSkills('claude', tmpDir, 'openspec');
    expect(oprimSkillDirs('.claude/skills')).toEqual(['oprim-how', 'oprim-why']);
  });

  it('spec_framework none installs no oprim-how, and removes a previously installed one', () => {
    installAgentSkills('cursor', tmpDir, 'native');
    expect(oprimSkillDirs('.cursor/skills')).toContain('oprim-how');
    installAgentSkills('cursor', tmpDir, 'none');
    expect(oprimSkillDirs('.cursor/skills')).toEqual(['oprim-why']);
  });

  it('portfolio mode installs oprim-why and oprim-portfolio, never oprim-how', () => {
    writeConfig('mode: portfolio\n');
    installAgentSkills('claude', tmpDir, 'native');
    const dirs = oprimSkillDirs('.claude/skills');
    expect(dirs).toContain('oprim-why');
    expect(dirs).toContain('oprim-portfolio');
    expect(dirs).not.toContain('oprim-how');
  });

  it('writes no Claude commands and no Cursor commands', () => {
    installAgentSkills('claude', tmpDir, 'native');
    installAgentSkills('cursor', tmpDir, 'native');
    expect(fs.existsSync(path.join(tmpDir, '.claude', 'commands'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, '.cursor', 'commands'))).toBe(false);
  });
});

describe('installAgentSkills — one format for every agent (BET-089, INV-SKILLS-02)', () => {
  it.each(SUPPORTED_AGENTS.map((a) => [a]))('%s gets the bundled bytes in its own skills directory', (agent) => {
    installAgentSkills(agent as Agent, tmpDir, 'native');
    const rel = AGENT_SKILLS_DIR[agent as Agent];
    for (const skill of ['oprim-why', 'oprim-how'] as const) {
      for (const [file, content] of Object.entries(bundledSkillFiles(skill))) {
        expect(read(path.join(rel, skill, file))).toBe(content);
      }
    }
  });

  it('Kimi skills go to the project-root .skills/, Codex to .agents/skills/', () => {
    installAgentSkills('kimi', tmpDir, 'native');
    installAgentSkills('codex', tmpDir, 'native');
    expect(fs.existsSync(path.join(tmpDir, '.skills', 'oprim-why', 'SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, '.kimi', 'skills'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, '.kimi'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, '.agents', 'skills', 'oprim-why', 'SKILL.md'))).toBe(true);
  });

  it('two projects with different config get byte-identical skill files', () => {
    const other = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-test-'));
    try {
      writeConfig('rules:\n  why: "Always link an objective"\n  bet:\n    ask_first: true\n');
      installAgentSkills('claude', tmpDir, 'native');
      installAgentSkills('claude', other, 'native');
      for (const skill of ['oprim-why', 'oprim-how']) {
        for (const file of ['SKILL.md', 'reference.md']) {
          expect(read(path.join('.claude/skills', skill, file))).toBe(
            fs.readFileSync(path.join(other, '.claude/skills', skill, file), 'utf-8')
          );
        }
      }
    } finally {
      fs.rmSync(other, { recursive: true, force: true });
    }
  });

  it('is idempotent', () => {
    installAgentSkills('claude', tmpDir, 'native');
    const first = read('.claude/skills/oprim-why/reference.md');
    installAgentSkills('claude', tmpDir, 'native');
    expect(read('.claude/skills/oprim-why/reference.md')).toBe(first);
  });
});

describe('installAgentSkills — instruction-file pointer block (BET-089)', () => {
  it.each(Object.entries(AGENT_INSTRUCTION_FILE))('%s writes a pointer block to %s with no workflow steps', (agent, file) => {
    installAgentSkills(agent as Agent, tmpDir, 'native');
    const content = read(file as string);
    expect(content).toContain('<!-- oprim:start -->');
    expect(content).toContain('`oprim-why`');
    expect(content).toContain('`oprim-how`');
    expect(content).not.toContain('### ');
    expect(content).not.toMatch(/\/oprim:/);
  });

  it('keeps everything outside the oprim delimiters byte-identical (INV-SKILLS-04)', () => {
    const before = '# My agents\n\nHand-written rules.\n\n<!-- oprim:start -->\nOLD\n<!-- oprim:end -->\n\n## Footer\nmore\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), before);
    installAgentSkills('codex', tmpDir, 'native');
    const after = read('AGENTS.md');
    expect(after.startsWith('# My agents\n\nHand-written rules.\n\n<!-- oprim:start -->')).toBe(true);
    expect(after.endsWith('<!-- oprim:end -->\n\n## Footer\nmore\n')).toBe(true);
    expect(after).not.toContain('OLD');
  });

  it('lists oprim-portfolio and no oprim-how in portfolio mode', () => {
    writeConfig('mode: portfolio\n');
    installAgentSkills('gemini', tmpDir, 'none');
    const content = read('GEMINI.md');
    expect(content).toContain('`oprim-portfolio`');
    expect(content).not.toContain('`oprim-how`');
  });

  it('claude and cursor write no instruction file', () => {
    installAgentSkills('claude', tmpDir, 'native');
    installAgentSkills('cursor', tmpDir, 'native');
    expect(fs.existsSync(path.join(tmpDir, 'AGENTS.md'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, 'GEMINI.md'))).toBe(false);
  });
});

describe('installAgentSkills — upgrade from the 27-workflow install (BET-089, INV-SKILLS-04)', () => {
  function seedLegacy(): void {
    for (const name of LEGACY_SKILL_NAMES) {
      fs.mkdirSync(path.join(tmpDir, '.claude/skills', name), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, '.claude/skills', name, 'SKILL.md'), 'old');
    }
    fs.mkdirSync(path.join(tmpDir, '.claude/commands/oprim'), { recursive: true });
    for (const file of LEGACY_CLAUDE_COMMANDS) fs.writeFileSync(path.join(tmpDir, '.claude/commands/oprim', file), 'old');
    fs.mkdirSync(path.join(tmpDir, '.cursor/commands'), { recursive: true });
    for (const file of LEGACY_CURSOR_COMMANDS) fs.writeFileSync(path.join(tmpDir, '.cursor/commands', file), 'old');
  }

  it('removes every retired oprim skill and command by name', () => {
    seedLegacy();
    installAgentSkills('claude', tmpDir, 'native');
    installAgentSkills('cursor', tmpDir, 'native');
    expect(oprimSkillDirs('.claude/skills')).toEqual(['oprim-how', 'oprim-why']);
    expect(fs.existsSync(path.join(tmpDir, '.claude/commands/oprim'))).toBe(false);
    expect(fs.readdirSync(path.join(tmpDir, '.cursor/commands'))).toEqual([]);
  });

  it("leaves a user's own skills, commands and extra files untouched", () => {
    seedLegacy();
    fs.mkdirSync(path.join(tmpDir, '.claude/skills/my-skill'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.claude/skills/my-skill/SKILL.md'), 'mine');
    fs.mkdirSync(path.join(tmpDir, '.claude/skills/oprim-custom'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.claude/skills/oprim-custom/SKILL.md'), 'mine');
    fs.writeFileSync(path.join(tmpDir, '.claude/skills/oprim-bet/notes.txt'), 'mine');
    fs.writeFileSync(path.join(tmpDir, '.claude/commands/oprim/mine.md'), 'mine');
    fs.writeFileSync(path.join(tmpDir, '.cursor/commands/deploy.md'), 'mine');

    installAgentSkills('claude', tmpDir, 'native');
    installAgentSkills('cursor', tmpDir, 'native');

    expect(read('.claude/skills/my-skill/SKILL.md')).toBe('mine');
    expect(read('.claude/skills/oprim-custom/SKILL.md')).toBe('mine');
    expect(read('.claude/skills/oprim-bet/notes.txt')).toBe('mine');
    expect(fs.existsSync(path.join(tmpDir, '.claude/skills/oprim-bet/SKILL.md'))).toBe(false);
    expect(read('.claude/commands/oprim/mine.md')).toBe('mine');
    expect(read('.cursor/commands/deploy.md')).toBe('mine');
  });

  it('removes the Step 0 block oprim injected into OpenSpec skills and nothing else', () => {
    const file = path.join(tmpDir, '.claude/skills/openspec-propose/SKILL.md');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      '---\nname: openspec-propose\n---\n\n<!-- oprim:context:start -->\n## Step 0\nx\n<!-- oprim:context:end -->\n\nPropose a change.\n'
    );
    installAgentSkills('claude', tmpDir, 'openspec');
    expect(read('.claude/skills/openspec-propose/SKILL.md')).toBe('---\nname: openspec-propose\n---\nPropose a change.\n');
  });
});

describe('installAgentSkills — portfolio PM loop until BET-092', () => {
  it('installs the PM-loop skills to every agent and the personas only for Claude', () => {
    writeConfig('mode: portfolio\n');
    installAgentSkills('claude', tmpDir, 'none');
    installAgentSkills('qwen', tmpDir, 'none');
    for (const rel of ['.claude/skills', '.qwen/skills']) {
      expect(oprimSkillDirs(rel)).toContain('oprim-start-day');
      expect(oprimSkillDirs(rel)).toContain('oprim-triage');
    }
    expect(fs.readdirSync(path.join(tmpDir, '.claude/agents')).sort()).toEqual(['c-level.md', 'data-eng.md', 'eng-lead.md']);
    expect(fs.existsSync(path.join(tmpDir, '.qwen/agents'))).toBe(false);
  });

  it('installs no PM-loop skill or persona in product mode', () => {
    installAgentSkills('claude', tmpDir, 'native');
    expect(oprimSkillDirs('.claude/skills')).toEqual(['oprim-how', 'oprim-why']);
    expect(fs.existsSync(path.join(tmpDir, '.claude/agents'))).toBe(false);
  });
});

// Claude hooks: OpenSpec co-archival ─────────────────────────────────────────

describe('Claude co-archival hooks', () => {
  function runHook(name: string, input = ''): string {
    const hookPath = path.join(tmpDir, '.claude', 'hooks', name);
    try {
      return execSync(`bash "${hookPath}"`, { input, cwd: tmpDir, stdio: ['pipe', 'pipe', 'pipe'] }).toString();
    } catch (e: unknown) {
      return (e as { stdout: Buffer }).stdout?.toString() ?? '';
    }
  }

  it('on-prompt-submit flags an OpenSpec archive and writes no sequence nudge', () => {
    installAgentSkills('claude', tmpDir, 'openspec');
    runHook('on-prompt-submit.sh', JSON.stringify({ prompt: '/opsx:archive my-change' }));
    expect(read('.claude/hooks/.archive-pending')).toBe('my-change');
    runHook('on-prompt-submit.sh', JSON.stringify({ prompt: 'create a bet' }));
    expect(fs.existsSync(path.join(tmpDir, '.claude/hooks/.sequence-nudge'))).toBe(false);
  });

  it('on-stop asks to close the linked bet through oprim-why', () => {
    installAgentSkills('claude', tmpDir, 'openspec');
    fs.writeFileSync(path.join(tmpDir, '.claude/hooks/.archive-pending'), 'my-change');
    const archived = path.join(tmpDir, 'openspec/changes/archive/2026-12-13-my-change');
    fs.mkdirSync(archived, { recursive: true });
    fs.writeFileSync(path.join(archived, 'proposal.md'), '## Context\nBET-042\n');
    const out = runHook('on-stop.sh');
    expect(out).toContain('"decision":"block"');
    expect(out).toContain('oprim-why');
    expect(out).toContain('BET-042');
    expect(out).not.toContain('/oprim:archive');
  });

  it('registers both hooks in .claude/settings.json without clobbering existing entries', () => {
    fs.mkdirSync(path.join(tmpDir, '.claude'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, '.claude/settings.json'),
      JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] } })
    );
    installAgentSkills('claude', tmpDir, 'openspec');
    const settings = JSON.parse(read('.claude/settings.json'));
    const stop = JSON.stringify(settings.hooks.Stop);
    expect(stop).toContain('echo mine');
    expect(stop).toContain('on-stop.sh');
    expect(JSON.stringify(settings.hooks.UserPromptSubmit)).toContain('on-prompt-submit.sh');
  });
});

describe('core skill set', () => {
  it('bundles exactly three skills', () => {
    expect([...CORE_SKILLS]).toEqual(['oprim-why', 'oprim-how', 'oprim-portfolio']);
  });
});

describe('promptFrameworkSelection', () => {
  it('offers native, openspec, and none as choices when prompting', async () => {
    const { promptFrameworkSelection } = await import('../lib/install-agent');
    const { select } = await import('@inquirer/prompts');
    vi.mocked(select).mockResolvedValueOnce('native' as never);

    const result = await promptFrameworkSelection(tmpDir);

    expect(result).toBe('native');
    const call = vi.mocked(select).mock.calls[0][0] as { choices: Array<{ value: string }> };
    const values = call.choices.map((c) => c.value);
    expect(values).toEqual(['native', 'openspec', 'none']);
  });

  it('returns the persisted oprim/config.yaml value without prompting', async () => {
    const { promptFrameworkSelection } = await import('../lib/install-agent');
    const { select } = await import('@inquirer/prompts');
    const selectMock = vi.mocked(select).mockClear();

    fs.mkdirSync(path.join(tmpDir, 'oprim'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'oprim', 'config.yaml'),
      'integrations:\n  spec_framework: native\n'
    );

    const result = await promptFrameworkSelection(tmpDir);

    expect(result).toBe('native');
    expect(selectMock).not.toHaveBeenCalled();
  });
});
