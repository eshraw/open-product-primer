import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { writeFile } from './scaffold';
import { detectAvailableAgents, writeClaudeModsToConfig, readClaudeModsFromConfig } from './detect';
import { readSpecFramework, deriveDefaultSpecFramework } from './config-merge';
import { loadWorkflowSchema, workflowIdsFor } from './workflow-schema';
import { readWorkspaceMode, type WorkspaceMode } from './workspace-mode';
import { renderSkillBody } from './workflow-renderer';
import {
  AGENT_INSTRUCTION_FILE,
  AGENT_SKILLS_DIR,
  CORE_SKILLS,
  LEGACY_CLAUDE_COMMANDS,
  LEGACY_CURSOR_COMMANDS,
  LEGACY_SKILL_NAMES,
  SKILL_FILES,
  bundledSkillFiles,
  coreSkillsFor,
  instructionPointer,
  type SkillAgent,
} from './skills';
import { CLAUDE_MODS_REGISTRY, getClaudeMod, isPluginMod, type ClaudeModHookFile } from './claude-mods';

export type Agent = SkillAgent;
export const SUPPORTED_AGENTS: readonly Agent[] = [
  'claude',
  'cursor',
  'codex',
  'gemini',
  'poolside',
  'vibe',
  'qwen',
  'kimi',
  'dsh',
];

// oprim/config.yaml (via integrations.spec_framework) is the source of truth for the
// selected speccing framework; .claude/hooks/config.json is checked only as a fallback for
// projects that installed before that key existed.
function readPersistedFramework(projectRoot: string): string | null {
  const configYamlPath = path.join(projectRoot, 'oprim', 'config.yaml');
  if (fs.existsSync(configYamlPath)) {
    const persisted = readSpecFramework(fs.readFileSync(configYamlPath, 'utf-8'));
    if (persisted) return persisted;
  }
  const hooksConfigPath = path.join(projectRoot, '.claude', 'hooks', 'config.json');
  if (fs.existsSync(hooksConfigPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(hooksConfigPath, 'utf-8')) as Record<string, unknown>;
      if (typeof existing.framework === 'string') return existing.framework;
    } catch {
      // fallthrough
    }
  }
  return null;
}

export async function promptFrameworkSelection(projectRoot: string): Promise<string> {
  const persisted = readPersistedFramework(projectRoot);
  if (persisted) {
    console.log(chalk.dim(`  Speccing framework: ${persisted} (from config)`));
    return persisted;
  }
  const { select } = await import('@inquirer/prompts');
  return select({
    message: 'Which speccing framework does this project use?',
    choices: [
      { name: 'Native (oprim-authored specs, recommended)', value: 'native' },
      { name: 'OpenSpec', value: 'openspec' },
      { name: 'None', value: 'none' },
    ],
  });
}

// BET-091 — the framework a default (non --advanced) `oprim init` uses: the persisted value, else native.
export function resolveInitSpecFramework(projectRoot: string): string {
  return readPersistedFramework(projectRoot) ?? 'native';
}

// No-prompt resolution used where an interactive choice isn't appropriate (e.g. non-Claude
// agent branches): the persisted value if one exists, else a default derived from the
// project's existing openspec state.
export function resolveSpecFramework(projectRoot: string): string {
  const persisted = readPersistedFramework(projectRoot);
  if (persisted) return persisted;
  const configYamlPath = path.join(projectRoot, 'oprim', 'config.yaml');
  if (fs.existsSync(configYamlPath)) {
    return deriveDefaultSpecFramework(fs.readFileSync(configYamlPath, 'utf-8'));
  }
  return 'none';
}

export async function promptAgentSelection(projectRoot: string): Promise<string[]> {
  const detected = detectAvailableAgents(projectRoot);
  if (detected.length > 0) {
    console.log(chalk.dim(`Auto-detected AI tool environments: ${detected.join(', ')}`));
  }
  console.log('');
  const { checkbox } = await import('@inquirer/prompts');
  return checkbox({
    message: 'Which AI tools should the oprim skills be installed for?',
    choices: [
      { name: 'Claude Code', value: 'claude', checked: detected.includes('claude') },
      { name: 'Cursor', value: 'cursor', checked: detected.includes('cursor') },
      { name: 'Codex', value: 'codex', checked: detected.includes('codex') },
      { name: 'Gemini CLI', value: 'gemini', checked: detected.includes('gemini') },
      { name: 'Poolside', value: 'poolside', checked: detected.includes('poolside') },
      { name: 'Mistral Vibe', value: 'vibe', checked: detected.includes('vibe') },
      { name: 'Qwen Code', value: 'qwen', checked: detected.includes('qwen') },
      { name: 'Kimi CLI', value: 'kimi', checked: detected.includes('kimi') },
      { name: 'DeepSeek Harness', value: 'dsh', checked: detected.includes('dsh') },
    ],
  });
}

// ─── claude-mods ───────────────────────────────────────────────────────────

export async function promptClaudeModsSelection(preChecked: string[]): Promise<string[]> {
  const { checkbox } = await import('@inquirer/prompts');
  return checkbox({
    message: 'Which Claude Code mods should be installed?',
    choices: CLAUDE_MODS_REGISTRY.map((mod) => ({
      name: `${mod.title} — ${mod.description}`,
      value: mod.id,
      checked: preChecked.includes(mod.id),
    })),
  });
}

export function isFunctionHooksActive(projectRoot: string): boolean {
  if (process.env.CLAUDE_CODE_ENABLE_FUNCTION_HOOKS) return true;
  const settingsPath = path.join(projectRoot, '.claude', 'settings.json');
  if (!fs.existsSync(settingsPath)) return false;
  try {
    const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8')) as Record<string, unknown>;
    const env = settings.env as Record<string, unknown> | undefined;
    return Boolean(env?.CLAUDE_CODE_ENABLE_FUNCTION_HOOKS);
  } catch {
    return false;
  }
}

export async function promptEnableFunctionHooks(): Promise<boolean> {
  const { confirm } = await import('@inquirer/prompts');
  return confirm({ message: 'Enable Claude Code function hooks now? (y/n)', default: true });
}

export function enableFunctionHooks(projectRoot: string): void {
  const settingsPath = path.join(projectRoot, '.claude', 'settings.json');
  const settings = readSettings(settingsPath);
  if (!settings.env) settings.env = {};
  (settings.env as Record<string, unknown>).CLAUDE_CODE_ENABLE_FUNCTION_HOOKS = '1';
  writeSettings(settingsPath, settings);
}

export function printManualFunctionHooksActivation(): void {
  console.log(
    chalk.yellow('  Function hooks are not active.') +
      ' Selected mod(s) will no-op until you either:\n' +
      '    - set CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1 in your shell environment, or\n' +
      '    - add an "env": { "CLAUDE_CODE_ENABLE_FUNCTION_HOOKS": "1" } block to .claude/settings.json'
  );
}

function readSettings(settingsPath: string): Record<string, unknown> {
  if (!fs.existsSync(settingsPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(settingsPath, 'utf-8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function writeSettings(settingsPath: string, settings: Record<string, unknown>): void {
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n', 'utf-8');
}

function addModHookToSettings(settings: Record<string, unknown>, hookFile: ClaudeModHookFile): void {
  if (!settings.hooks) settings.hooks = {};
  const hooks = settings.hooks as Record<string, unknown>;
  if (!hooks[hookFile.event]) hooks[hookFile.event] = [];
  const entries = hooks[hookFile.event] as Array<Record<string, unknown>>;
  const present = entries.some((entry) => {
    const entryHooks = entry.hooks as Array<Record<string, unknown>> | undefined;
    return entryHooks?.some((h) => h.command === hookFile.command);
  });
  if (!present) {
    const entry: Record<string, unknown> = { hooks: [{ type: 'command', command: hookFile.command }] };
    if (hookFile.matcher) entry.matcher = hookFile.matcher;
    entries.push(entry);
  }
}

function removeModHookFromSettings(settings: Record<string, unknown>, hookFile: ClaudeModHookFile): void {
  const hooks = settings.hooks as Record<string, unknown> | undefined;
  if (!hooks || !hooks[hookFile.event]) return;
  const entries = hooks[hookFile.event] as Array<Record<string, unknown>>;
  const filtered = entries.filter((entry) => {
    const entryHooks = entry.hooks as Array<Record<string, unknown>> | undefined;
    return !entryHooks?.some((h) => h.command === hookFile.command);
  });
  if (filtered.length === 0) {
    delete hooks[hookFile.event];
  } else {
    hooks[hookFile.event] = filtered;
  }
}

/**
 * Merges newly-selected mods into the project and removes deselected mods' entries, writing/
 * deleting each mod's files to match. A classic mod's hookFiles merge into .claude/settings.json
 * (additive, non-clobbering — same convention as mergeClaudeSettingsHooks); a plugin mod's
 * pluginFiles are written under .claude/skills/<mod.id>/ instead, where the skills-directory
 * auto-load convention picks it up as a function-hooks plugin — settings.json is untouched for
 * these. Persists the resulting selection to oprim/config.yaml's claude_mods key.
 */
export function applyClaudeModsSelection(
  projectRoot: string,
  selectedIds: string[],
  previousIds: string[],
  opts: { persist?: boolean } = {}
): void {
  const claudeDir = path.join(projectRoot, '.claude');
  const hooksDir = path.join(claudeDir, 'hooks');
  const skillsDir = path.join(claudeDir, 'skills');
  const settingsPath = path.join(claudeDir, 'settings.json');
  const settings = readSettings(settingsPath);
  let settingsChanged = false;

  const added = selectedIds.filter((id) => !previousIds.includes(id));
  const removed = previousIds.filter((id) => !selectedIds.includes(id));

  for (const id of added) {
    const mod = getClaudeMod(id);
    if (!mod) continue;
    if (isPluginMod(mod)) {
      const pluginDir = path.join(skillsDir, mod.id);
      for (const file of mod.pluginFiles) {
        writeFile(path.join(pluginDir, file.path), file.content);
      }
      console.log(chalk.green('✓') + ` .claude/skills/${mod.id}/ (${mod.title})`);
      continue;
    }
    for (const hookFile of mod.hookFiles) {
      const scriptPath = path.join(hooksDir, hookFile.filename);
      writeFile(scriptPath, hookFile.content);
      fs.chmodSync(scriptPath, 0o755);
      addModHookToSettings(settings, hookFile);
      settingsChanged = true;
      console.log(chalk.green('✓') + ` .claude/hooks/${hookFile.filename} (${mod.title})`);
    }
  }

  for (const id of removed) {
    const mod = getClaudeMod(id);
    if (!mod) continue;
    if (isPluginMod(mod)) {
      const pluginDir = path.join(skillsDir, mod.id);
      if (fs.existsSync(pluginDir)) fs.rmSync(pluginDir, { recursive: true, force: true });
      console.log(chalk.dim(`  removed .claude/skills/${mod.id}/ (${mod.title})`));
      continue;
    }
    for (const hookFile of mod.hookFiles) {
      const scriptPath = path.join(hooksDir, hookFile.filename);
      if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath);
      removeModHookFromSettings(settings, hookFile);
      settingsChanged = true;
      console.log(chalk.dim(`  removed .claude/hooks/${hookFile.filename} (${mod.title})`));
    }
  }

  if (settingsChanged) {
    writeSettings(settingsPath, settings);
  }

  if (opts.persist !== false) writeClaudeModsToConfig(selectedIds, projectRoot);
}

/** Mods whose files are on disk: a plugin mod's directory, or any of a classic mod's hook scripts. */
export function installedClaudeMods(projectRoot: string): string[] {
  const claudeDir = path.join(projectRoot, '.claude');
  return CLAUDE_MODS_REGISTRY.filter((mod) =>
    isPluginMod(mod)
      ? fs.existsSync(path.join(claudeDir, 'skills', mod.id))
      : mod.hookFiles.some((h) => fs.existsSync(path.join(claudeDir, 'hooks', h.filename)))
  ).map((mod) => mod.id);
}

/**
 * BET-090 — `oprim update` makes the installed mods match `claude_mods:` in oprim/config.yaml
 * (formerly `oprim claude-mods`): every listed mod is (re)written, every installed mod no longer
 * listed is removed, unknown IDs are returned and skipped. The config file itself is never
 * rewritten — it is the source.
 */
export function syncClaudeModsFromConfig(projectRoot: string): { applied: string[]; unknown: string[] } {
  const listed = readClaudeModsFromConfig(projectRoot);
  const known = listed.filter((id) => getClaudeMod(id) !== undefined);
  const unknown = listed.filter((id) => getClaudeMod(id) === undefined);
  const stale = installedClaudeMods(projectRoot).filter((id) => !known.includes(id));
  applyClaudeModsSelection(projectRoot, known, stale, { persist: false });
  return { applied: known, unknown };
}

// ─── Skills (BET-089) ────────────────────────────────────────────────────────

function removeSkillDir(dir: string, label: string): void {
  let removed = false;
  for (const file of SKILL_FILES) {
    const p = path.join(dir, file);
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
      removed = true;
    }
  }
  if (!removed) return;
  try { fs.rmdirSync(dir); } catch { /* holds a user's own files, or already gone */ }
  console.log(chalk.dim(`  removed ${label}`));
}

function removeLegacyFile(file: string, label: string): void {
  if (!fs.existsSync(file)) return;
  fs.unlinkSync(file);
  console.log(chalk.dim(`  removed ${label}`));
}

// Everything oprim installed before BET-089 that the three skills replace — matched by fixed
// name only, so a user's own skills and commands are never touched (INV-SKILLS-04).
function removeLegacyInstall(agent: Agent, projectRoot: string): void {
  const skillsRel = AGENT_SKILLS_DIR[agent];
  for (const name of LEGACY_SKILL_NAMES) {
    removeSkillDir(path.join(projectRoot, skillsRel, name), `retired skill ${skillsRel}/${name}/`);
  }
  if (agent === 'claude') {
    const cmdsDir = path.join(projectRoot, '.claude', 'commands', 'oprim');
    for (const file of LEGACY_CLAUDE_COMMANDS) {
      removeLegacyFile(path.join(cmdsDir, file), `retired command .claude/commands/oprim/${file}`);
    }
    try { fs.rmdirSync(cmdsDir); } catch { /* not empty or already gone */ }
    // Step 0 PDR-surfacing blocks oprim once injected into OpenSpec's skills.
    for (const name of OPENSPEC_SKILL_NAMES) {
      const file = path.join(projectRoot, '.claude', 'skills', name, 'SKILL.md');
      if (!fs.existsSync(file)) continue;
      const current = fs.readFileSync(file, 'utf-8');
      const cleaned = removeContextStepFromFile(current);
      if (cleaned !== current) {
        fs.writeFileSync(file, cleaned, 'utf-8');
        console.log(chalk.dim(`  removed oprim PDR step from .claude/skills/${name}/SKILL.md`));
      }
    }
  }
  if (agent === 'cursor') {
    for (const file of LEGACY_CURSOR_COMMANDS) {
      removeLegacyFile(path.join(projectRoot, '.cursor', 'commands', file), `retired command .cursor/commands/${file}`);
    }
  }
}

/** The skill names an install writes for this workspace: the core skills plus the portfolio PM loop (until BET-092). */
export function installedSkillNames(mode: WorkspaceMode, framework: string): string[] {
  const pmLoop = workflowIdsFor('skill', mode).map((id) => loadWorkflowSchema(id).skillName as string);
  return [...coreSkillsFor(mode, framework), ...pmLoop];
}

export function installAgentSkills(agent: Agent, projectRoot: string, framework = 'openspec'): void {
  const mode = readWorkspaceMode(projectRoot);
  const skillsRel = AGENT_SKILLS_DIR[agent];
  const skillsBase = path.join(projectRoot, skillsRel);
  const dirCreated = !fs.existsSync(skillsBase);

  removeLegacyInstall(agent, projectRoot);
  // Kimi is detected by .kimi/ but reads skills from .skills/ — keep the detection signal.
  if (agent === 'kimi') fs.mkdirSync(path.join(projectRoot, '.kimi'), { recursive: true });

  // The three skills: identical bytes for every agent (INV-SKILLS-02).
  const wanted = coreSkillsFor(mode, framework);
  for (const skill of CORE_SKILLS) {
    const dir = path.join(skillsBase, skill);
    if (!wanted.includes(skill)) {
      removeSkillDir(dir, `${skillsRel}/${skill}/`);
      continue;
    }
    for (const [file, content] of Object.entries(bundledSkillFiles(skill))) {
      writeFile(path.join(dir, file), content);
    }
    console.log(chalk.green('✓') + ` ${skillsRel}/${skill}/`);
  }

  // Portfolio PM loop (schema + template, rendered with ask-first rules) — moves out in BET-092.
  for (const id of workflowIdsFor('skill', mode)) {
    const name = loadWorkflowSchema(id).skillName as string;
    writeFile(path.join(skillsBase, name, 'SKILL.md'), renderSkillBody(id, projectRoot));
    console.log(chalk.green('✓') + ` ${skillsRel}/${name}/SKILL.md`);
  }

  const instructionFile = AGENT_INSTRUCTION_FILE[agent];
  if (instructionFile) {
    writeAgentInstructionFile(path.join(projectRoot, instructionFile), instructionPointer(installedSkillNames(mode, framework)));
    console.log(chalk.green('✓') + ` ${instructionFile} (oprim section written)`);
  }

  if (agent === 'claude') {
    const claudeDir = path.join(projectRoot, '.claude');
    // BET-081 — reviewer personas as Claude subagents (.claude/agents/<name>.md), portfolio only.
    for (const id of workflowIdsFor('claude-agent', mode)) {
      const name = loadWorkflowSchema(id).agent as string;
      writeFile(path.join(claudeDir, 'agents', `${name}.md`), renderSkillBody(id, projectRoot));
      console.log(chalk.green('✓') + ` .claude/agents/${name}.md`);
    }
    installClaudeHooks(claudeDir, framework);
  }

  if (dirCreated) {
    console.log(chalk.dim(`  ${skillsRel}/ created — the agent discovers these skills automatically.`));
  }
}

function installClaudeHooks(claudeDir: string, framework: string): void {
  // Tombstone: remove legacy on-skill-archive.sh (replaced by on-prompt-submit + on-stop in v0.x)
  const legacyHookPath = path.join(claudeDir, 'hooks', 'on-skill-archive.sh');
  if (fs.existsSync(legacyHookPath)) {
    fs.unlinkSync(legacyHookPath);
    console.log(chalk.dim('  removed legacy hook .claude/hooks/on-skill-archive.sh'));
  }

  // Hooks: UserPromptSubmit + Stop for co-archival coordination
  const hooksDir = path.join(claudeDir, 'hooks');
  writeFile(path.join(hooksDir, 'config.json'), hooksConfig(framework));
  console.log(chalk.green('✓') + ' .claude/hooks/config.json');

  const promptSubmitPath = path.join(hooksDir, 'on-prompt-submit.sh');
  writeFile(promptSubmitPath, ON_PROMPT_SUBMIT_HOOK);
  fs.chmodSync(promptSubmitPath, 0o755);
  console.log(chalk.green('✓') + ' .claude/hooks/on-prompt-submit.sh');

  const stopHookPath = path.join(hooksDir, 'on-stop.sh');
  writeFile(stopHookPath, ON_STOP_HOOK);
  fs.chmodSync(stopHookPath, 0o755);
  console.log(chalk.green('✓') + ' .claude/hooks/on-stop.sh');

  mergeClaudeSettingsHooks(claudeDir);
}

// ─── Legacy PDR-surfacing cleanup ─────────────────────────────────────────────

const CTX_STEP_START = '<!-- oprim:context:start -->';
const CTX_STEP_END = '<!-- oprim:context:end -->';

// OpenSpec skills oprim used to inject a Step 0 block into (removed on update since BET-089).
const OPENSPEC_SKILL_NAMES = [
  'openspec-propose',
  'openspec-apply-change',
  'openspec-explore',
  'openspec-archive-change',
] as const;

// Remove the Step 0 block from an openspec skill file (read-modify-write)
export function removeContextStepFromFile(content: string): string {
  const s = content.indexOf(CTX_STEP_START);
  if (s === -1) return content;
  const e = content.indexOf(CTX_STEP_END, s);
  if (e === -1) return content;
  const before = content.slice(0, s).trimEnd();
  const after = content.slice(e + CTX_STEP_END.length).replace(/^\n+/, '\n');
  return before + after;
}

/** BET-081 — bundled Claude subagent bodies for a mode, keyed by agent name (portfolio personas). */
export function claudeAgents(mode: WorkspaceMode): Record<string, string> {
  return Object.fromEntries(
    workflowIdsFor('claude-agent', mode).map((id) => [
      loadWorkflowSchema(id).agent as string,
      renderSkillBody(id, undefined, { mode, askFirst: {} }),
    ])
  );
}


// ─── Hook scripts: co-archival coordination ──────────────────────────────────

function hooksConfig(framework: string): string {
  return (
    JSON.stringify(
      {
        framework,
        archive_commands:
          framework === 'openspec' ? ['/opsx:archive', '/openspec-archive-change'] : [],
      },
      null,
      2
    ) + '\n'
  );
}

const ON_PROMPT_SUBMIT_HOOK = `#!/usr/bin/env bash
# UserPromptSubmit hook: detects an OpenSpec archive and sets a pending flag.

archive_flag=".claude/hooks/.archive-pending"

input=$(cat)

if printf '%s' "$input" | grep -qE '"prompt"[[:space:]]*:[[:space:]]*"[^"]*(opsx:archive|openspec-archive-change)'; then
  prompt=$(printf '%s' "$input" | grep -oE '"prompt"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/.*"prompt"[[:space:]]*:[[:space:]]*"//;s/"$//')
  arg=$(printf '%s' "$prompt" | sed 's|^[[:space:]]*/[^[:space:]]* *||' | awk '{print $1}' | sed 's|^@||' | sed 's|.*/changes/||' | sed 's|/$||' | xargs 2>/dev/null || true)
  printf '%s' "$arg" > "$archive_flag"
fi
`;

const ON_STOP_HOOK = `#!/usr/bin/env bash
# Stop hook: archive co-archival coordination.

archive_flag=".claude/hooks/.archive-pending"

if [ -f "$archive_flag" ]; then
  change=$(tr -d '[:space:]' < "$archive_flag")

  if [ -z "$change" ]; then
    latest=$(ls openspec/changes/archive/ 2>/dev/null | sort -r | head -1)
    [ -n "$latest" ] && change=$(echo "$latest" | sed -E 's/^[0-9]{4}-[0-9]{2}-[0-9]{2}-//')
  fi

  if [ -n "$change" ]; then
    archive_dir=$(ls openspec/changes/archive/ 2>/dev/null | grep -F "$change" | sort -r | head -1)
    if [ -n "$archive_dir" ]; then
      rm -f "$archive_flag"
      proposal="openspec/changes/archive/$archive_dir/proposal.md"
      if [ -f "$proposal" ]; then
        bet_id=$(grep -oE 'BET-[0-9]+' "$proposal" | head -1)
        if [ -n "$bet_id" ]; then
          printf '{"decision":"block","reason":"The openspec change '''%s''' was just archived. Its proposal.md references %s. Use the oprim-why skill to close %s as done."}\\n' "$change" "$bet_id" "$bet_id"
          exit 0
        fi
      fi
    fi
  fi
fi
`;

// Merge UserPromptSubmit + Stop hooks into .claude/settings.json without clobbering existing entries.
// Also removes the legacy PostToolUse/Skill hook from on-skill-archive.sh if present.
function mergeClaudeSettingsHooks(claudeDir: string): void {
  const settingsPath = path.join(claudeDir, 'settings.json');
  let settings: Record<string, unknown> = {};

  if (fs.existsSync(settingsPath)) {
    try {
      settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8')) as Record<string, unknown>;
    } catch {
      // Unreadable settings — start from scratch
    }
  }

  if (!settings.hooks) settings.hooks = {};
  const hooks = settings.hooks as Record<string, unknown>;

  // Tombstone: remove legacy PostToolUse/Skill entry from on-skill-archive.sh
  const legacyCommand = 'bash ".claude/hooks/on-skill-archive.sh"';
  if (hooks.PostToolUse) {
    const postToolUse = hooks.PostToolUse as Array<Record<string, unknown>>;
    const filtered = postToolUse.filter((entry) => {
      const entryHooks = entry.hooks as Array<Record<string, unknown>> | undefined;
      return !entryHooks?.some((h) => h.command === legacyCommand);
    });
    if (filtered.length === 0) {
      delete hooks.PostToolUse;
    } else {
      hooks.PostToolUse = filtered;
    }
  }

  // Register UserPromptSubmit hook
  const promptSubmitCommand = 'bash ".claude/hooks/on-prompt-submit.sh"';
  if (!hooks.UserPromptSubmit) hooks.UserPromptSubmit = [];
  const userPromptSubmit = hooks.UserPromptSubmit as Array<Record<string, unknown>>;
  const promptSubmitPresent = userPromptSubmit.some((entry) => {
    const entryHooks = entry.hooks as Array<Record<string, unknown>> | undefined;
    return entryHooks?.some((h) => h.command === promptSubmitCommand);
  });
  if (!promptSubmitPresent) {
    userPromptSubmit.push({ hooks: [{ type: 'command', command: promptSubmitCommand }] });
  }

  // Register Stop hook
  const stopCommand = 'bash ".claude/hooks/on-stop.sh"';
  if (!hooks.Stop) hooks.Stop = [];
  const stopHooks = hooks.Stop as Array<Record<string, unknown>>;
  const stopPresent = stopHooks.some((entry) => {
    const entryHooks = entry.hooks as Array<Record<string, unknown>> | undefined;
    return entryHooks?.some((h) => h.command === stopCommand);
  });
  if (!stopPresent) {
    stopHooks.push({ hooks: [{ type: 'command', command: stopCommand }] });
  }

  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n', 'utf-8');
  console.log(chalk.green('✓') + ' .claude/settings.json (UserPromptSubmit + Stop hooks registered)');
}

// ─── Instruction-file helpers (AGENTS.md / GEMINI.md) ─────────────────────────

const OPRIM_START = '<!-- oprim:start -->';
const OPRIM_END = '<!-- oprim:end -->';

export function writeAgentInstructionFile(filePath: string, section: string): void {
  const delimited = `${OPRIM_START}\n${section}\n${OPRIM_END}`;
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, delimited + '\n', 'utf-8');
    return;
  }
  const existing = fs.readFileSync(filePath, 'utf-8');
  const startIdx = existing.indexOf(OPRIM_START);
  const endIdx = existing.indexOf(OPRIM_END);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const before = existing.slice(0, startIdx);
    const after = existing.slice(endIdx + OPRIM_END.length);
    fs.writeFileSync(filePath, before + delimited + after, 'utf-8');
  } else {
    const separator = existing.endsWith('\n') ? '\n' : '\n\n';
    fs.writeFileSync(filePath, existing + separator + delimited + '\n', 'utf-8');
  }
}
