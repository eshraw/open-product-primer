// BET-090 — the workspace health checks `oprim doctor` used to own, now part of `oprim validate`
// (and so of the MCP `validate` tool, INV-MCP-03). Nothing here prints: stdout is the MCP channel.
//
// Checks that depend on the machine rather than on the checkout (measurement credentials,
// OpenSpec/Graphify presence) are `info: true`: shown, never counted, so one checkout validates
// the same on a laptop and in CI.
import * as path from 'path';
import * as fs from 'fs';
import { type Check } from './integrity';
import { readAgentsFromConfig } from './detect';
import { scanOutcomesForSourceType } from './measure';
import { MEASURE_ADAPTERS } from './measure-adapters';
import { installHint, isOptionalPackageInstalled } from './optional-package';
import { readRemoteContextConfig, resolveIdentityOnly, hasEverFullyResolved, isGitSource } from './remote-context';

/**
 * `primer/` leftover and the `oprim/` scaffold. Only a missing `oprim/` (or a primer/ leftover) is
 * required: the format is the contract (PDR-002), and an empty `decisions/` or `templates/`
 * folder, or a missing `config.yaml` (defaults apply), holds no state. `oprim init` restores them.
 */
export function checkScaffold(projectRoot: string, checks: Check[]): void {
  const legacyPrimerExists = fs.existsSync(path.join(projectRoot, 'primer'));
  const oprimExists = fs.existsSync(path.join(projectRoot, 'oprim'));
  if (legacyPrimerExists && !oprimExists) {
    checks.push({
      name: 'migration: primer/ detected',
      pass: false,
      note: "Run 'oprim init' to rename primer/ to oprim/",
      required: true,
    });
  }

  for (const dir of ['oprim', 'oprim/decisions', 'oprim/bets', 'oprim/templates']) {
    const exists = fs.existsSync(path.join(projectRoot, dir));
    checks.push({
      name: `scaffold: ${dir}/`,
      pass: exists,
      note: exists ? undefined : "Run 'oprim init' to create",
      required: dir === 'oprim',
    });
  }

  const configExists = fs.existsSync(path.join(projectRoot, 'oprim', 'config.yaml'));
  checks.push({
    name: 'config: oprim/config.yaml',
    pass: configExists,
    note: configExists ? undefined : "Run 'oprim init' to create",
    required: false,
  });
}

/** Optional integrations and measurement credentials — machine-local, so information only. */
export function checkEnvironment(projectRoot: string, checks: Check[]): void {
  const openspecPresent = fs.existsSync(path.join(projectRoot, 'openspec'));
  checks.push({
    name: 'integration: OpenSpec',
    pass: openspecPresent,
    note: openspecPresent ? undefined : 'Optional — install OpenSpec to enable change linking',
    required: false,
    info: true,
  });

  const graphifyPresent = fs.existsSync(path.join(projectRoot, 'graphify-out'));
  checks.push({
    name: 'integration: Graphify',
    pass: graphifyPresent,
    note: graphifyPresent ? undefined : 'Optional — install Graphify for traceability',
    required: false,
    info: true,
  });

  // BET-093 — derived from the adapter table, only for source types an open bet uses. Machine-local,
  // so `info: true`: a laptop without a warehouse SDK validates the same as CI (INV-MEASURE-02).
  for (const adapter of Object.values(MEASURE_ADAPTERS)) {
    if (!adapter.run || !scanOutcomesForSourceType(projectRoot, adapter.type)) continue;
    for (const envVar of adapter.env) {
      const set = !!process.env[envVar];
      checks.push({
        name: `measurement: ${envVar}`,
        pass: set,
        note: set ? undefined : `Required for ${adapter.type} metrics — set ${envVar} to enable oprim measure`,
        required: false,
        info: true,
      });
    }
    if (adapter.pkg) {
      const installed = isOptionalPackageInstalled(adapter.pkg, projectRoot);
      checks.push({
        name: `measurement: ${adapter.pkg}`,
        pass: installed,
        note: installed ? undefined : `Not installed — needed for ${adapter.type} metrics: ${installHint(adapter.pkg)}`,
        required: false,
        info: true,
      });
    }
  }
}

// bet-026 — validates each configured remote_context.sources entry using the identity-only
// fetch (cheap: single file, not a full workspace pull), plus a separate "ever fully
// resolved" nudge that only applies to git sources (local paths have no persistent cache).
export function checkRemoteContexts(projectRoot: string, checks: Check[]): void {
  const config = readRemoteContextConfig(projectRoot);
  if (!config.enabled || config.sources.length === 0) return;

  for (const source of config.sources) {
    const kind = isGitSource(source) ? 'git' : 'path';
    const result = resolveIdentityOnly(source);

    if (result.error) {
      checks.push({
        name: `remote_context: ${source.name} (${kind})`,
        pass: false,
        note: `${kind === 'git' ? 'Remote unreachable' : 'Path not found'}: ${result.error} — run 'oprim context list' to retry`,
        required: false,
      });
      continue;
    }

    if (!result.identity) {
      checks.push({
        name: `remote_context: ${source.name} (${kind})`,
        pass: false,
        note: `Missing remote context identity — ask the source project to run 'oprim context init'`,
        required: false,
      });
      continue;
    }

    checks.push({
      name: `remote_context: ${source.name} (${kind})`,
      pass: true,
      note: result.nameMismatch
        ? `Name mismatch: declared "${result.nameMismatch.declared}", resolved "${result.nameMismatch.resolved}"`
        : undefined,
      required: false,
    });

    if (isGitSource(source) && !hasEverFullyResolved(source)) {
      checks.push({
        name: `remote_context: ${source.name} never fully resolved`,
        pass: false,
        note: `Run 'oprim context --source ${source.name}' to pull its content for the first time`,
        required: false,
      });
    }
  }
}

const AGENT_DIRS: Record<string, string> = {
  claude: '.claude',
  cursor: '.cursor',
};

function hookRegistered(entries: unknown, command: string): boolean {
  if (!Array.isArray(entries)) return false;
  return entries.some((entry) => {
    const hooks = (entry as Record<string, unknown>)?.hooks;
    return Array.isArray(hooks) && hooks.some((h) => (h as Record<string, unknown>)?.command === command);
  });
}

function checkClaudeHooks(projectRoot: string, checks: Check[]): void {
  const hooksDir = path.join(projectRoot, '.claude', 'hooks');
  for (const file of ['on-prompt-submit.sh', 'on-stop.sh']) {
    const exists = fs.existsSync(path.join(hooksDir, file));
    checks.push({
      name: `agent: Claude hook (${file})`,
      pass: exists,
      note: exists ? undefined : "Run 'oprim update' to install",
      required: false,
    });
  }

  let promptSubmitRegistered = false;
  let stopRegistered = false;
  const settingsPath = path.join(projectRoot, '.claude', 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8')) as Record<string, unknown>;
      const hooksMap = settings.hooks as Record<string, unknown> | undefined;
      promptSubmitRegistered = hookRegistered(hooksMap?.UserPromptSubmit, 'bash ".claude/hooks/on-prompt-submit.sh"');
      stopRegistered = hookRegistered(hooksMap?.Stop, 'bash ".claude/hooks/on-stop.sh"');
    } catch {
      // Unreadable settings.json — treat as missing
    }
  }
  checks.push({
    name: 'agent: Claude settings.json (UserPromptSubmit hook)',
    pass: promptSubmitRegistered,
    note: promptSubmitRegistered ? undefined : "Run 'oprim update' to register",
    required: false,
  });
  checks.push({
    name: 'agent: Claude settings.json (Stop hook)',
    pass: stopRegistered,
    note: stopRegistered ? undefined : "Run 'oprim update' to register",
    required: false,
  });
}

/** Each agent declared in `oprim/config.yaml` has its directory; Claude has its hooks registered. */
export function checkAgentEnvironments(projectRoot: string, checks: Check[]): void {
  const configAgents = readAgentsFromConfig(projectRoot);

  if (configAgents !== null) {
    for (const agent of configAgents) {
      const dir = AGENT_DIRS[agent];
      if (!dir) continue;
      const exists = fs.existsSync(path.join(projectRoot, dir));
      checks.push({
        name: `agent: ${agent} environment (${dir}/)`,
        pass: exists,
        note: exists ? undefined : `${dir}/ directory not found — declared in config but missing`,
        required: false,
      });
    }
    if (configAgents.includes('claude')) checkClaudeHooks(projectRoot, checks);
    return;
  }

  // No agents: key — fall back to what is installed.
  const claudeInstalled = fs.existsSync(path.join(projectRoot, '.claude', 'skills', 'oprim-why', 'SKILL.md'));
  if (claudeInstalled) checkClaudeHooks(projectRoot, checks);
}
