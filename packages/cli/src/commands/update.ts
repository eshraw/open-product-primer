import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import {
  installAgentSkills,
  promptAgentSelection,
  resolveSpecFramework,
  syncClaudeModsFromConfig,
  isFunctionHooksActive,
  printManualFunctionHooksActivation,
  Agent,
} from '../lib/install-agent';
import { readAgentsFromConfig, writeAgentsToConfig } from '../lib/detect';
import { detectLayout } from '../lib/bets';
import { mergeConfigSchema, mergePortfolioConfigSchema, mergeSpecFramework } from '../lib/config-merge';
import { readWorkspaceMode } from '../lib/workspace-mode';
import { setupMcpConfig } from './mcp-setup';
import { MODULES_OPTION, refuseModules, applyModulesLayout } from './modules-option';

// bet-023 — persist the resolved spec_framework into oprim/config.yaml, inserting it only
// when the key is missing (never overwrites an already-persisted choice).
function persistSpecFramework(configPath: string, framework: string): void {
  if (!fs.existsSync(configPath)) return;
  const existing = fs.readFileSync(configPath, 'utf-8');
  const { content, changed } = mergeSpecFramework(existing, framework);
  if (changed) {
    fs.writeFileSync(configPath, content, 'utf-8');
    console.log(chalk.green('✓') + ` oprim/config.yaml — integrations.spec_framework set to ${framework}`);
  }
}

export function updateCommand(): Command {
  return new Command('update')
    .description('Refresh agent skills, hooks, Claude mods (claude_mods: in oprim/config.yaml) and MCP config')
    .option('--no-mcp', 'do not write project MCP config for the oprim MCP server')
    .option(...MODULES_OPTION)
    .action(async (opts: { mcp?: boolean; modules?: boolean }) => {
      const mcpEnabled = opts.mcp !== false;
      const projectRoot = process.cwd();

      if (opts.modules) {
        if (!fs.existsSync(path.join(projectRoot, 'oprim', 'config.yaml'))) {
          console.error(chalk.red("--modules needs oprim/config.yaml. Run 'oprim init --modules' instead."));
          process.exitCode = 1;
          return;
        }
        if (refuseModules(projectRoot, readWorkspaceMode(projectRoot), resolveSpecFramework(projectRoot))) return;
      }

      const configAgents = readAgentsFromConfig(projectRoot);

      const primerDir = path.join(projectRoot, 'oprim');
      // BET-085 — never migrate implicitly; point at the command that does.
      if (fs.existsSync(primerDir) && detectLayout(projectRoot) === 'v3') {
        console.log(
          chalk.yellow('!') +
            " This workspace is on the v3 layout (sequence.yaml / bets/pending). Run 'oprim init' to move bet state into bet.md frontmatter."
        );
      }

      const configPath = path.join(primerDir, 'config.yaml');
      const portfolio = readWorkspaceMode(projectRoot) === 'portfolio';
      if (fs.existsSync(configPath)) {
        const existingConfig = fs.readFileSync(configPath, 'utf-8');
        const base = mergeConfigSchema(existingConfig);
        // BET-075 — portfolio-only keys (products:) are merged only in portfolio workspaces.
        const extra = portfolio ? mergePortfolioConfigSchema(base.content) : { content: base.content, changed: false };
        if (base.changed || extra.changed) {
          fs.writeFileSync(configPath, extra.content, 'utf-8');
          console.log(chalk.green('✓') + ' oprim/config.yaml — schema updated with new keys (existing values preserved)');
        }
      }

      if (opts.modules) applyModulesLayout(projectRoot);

      // PDR-001 §5 — a portfolio never holds specs: always `none`. PDR-005 — otherwise no prompt:
      // the persisted framework, else native (OpenSpec only when the config already enables it).
      const selectFramework = (): Promise<string> =>
        Promise.resolve(portfolio ? 'none' : resolveSpecFramework(projectRoot));

      if (configAgents !== null && configAgents.length > 0) {
        let specFramework = resolveSpecFramework(projectRoot);
        if (configAgents.includes('claude')) {
          specFramework = await selectFramework();
        }
        persistSpecFramework(configPath, specFramework);
        for (const agent of configAgents) {
          installAgentSkills(agent as Agent, projectRoot, specFramework);
        }
        console.log(`\nAgent skills updated: ${configAgents.join(', ')}`);
        setupMcpConfig(projectRoot, configAgents, mcpEnabled);
      } else {
        // Legacy: fall back to directory detection
        const legacyAgents: string[] = [];

        if (fs.existsSync(path.join(projectRoot, '.claude'))) {
          const specFramework = await selectFramework();
          persistSpecFramework(configPath, specFramework);
          installAgentSkills('claude', projectRoot, specFramework);
          legacyAgents.push('claude');
        }

        if (fs.existsSync(path.join(projectRoot, '.cursor'))) {
          installAgentSkills('cursor', projectRoot, resolveSpecFramework(projectRoot));
          legacyAgents.push('cursor');
        }

        if (legacyAgents.length > 0) {
          console.log(`\nAgent skills updated for ${legacyAgents.length} environment(s).`);
          setupMcpConfig(projectRoot, legacyAgents, mcpEnabled);
        } else {
          console.log(chalk.yellow('No agents configured or detected.'));
        }
      }

      // BET-090 — Claude mods follow `claude_mods:` in oprim/config.yaml (formerly `oprim claude-mods`).
      const claudeInstalled = configAgents !== null ? configAgents.includes('claude') : fs.existsSync(path.join(projectRoot, '.claude'));
      if (claudeInstalled) {
        const { applied, unknown } = syncClaudeModsFromConfig(projectRoot);
        for (const id of unknown) console.log(chalk.yellow('!') + ` claude_mods: unknown mod '${id}' — skipped`);
        if (applied.length > 0) {
          console.log(chalk.green('✓') + ` Claude mods: ${applied.join(', ')}`);
          if (!isFunctionHooksActive(projectRoot)) printManualFunctionHooksActivation();
        }
      }

      // ── Post-update: offer to add more agents ────────────────────────────────

      const currentAgents = configAgents ?? [];
      console.log('');
      const { confirm } = await import('@inquirer/prompts');
      const addMore = await confirm({
        message: 'Would you like to install skills for additional agents?',
        default: false,
      });

      if (!addMore) {
        persistSpecFramework(configPath, resolveSpecFramework(projectRoot));
        console.log('\nRun ' + chalk.cyan('oprim validate') + ' to verify your setup.');
        return;
      }

      console.log('');
      const selected = await promptAgentSelection(projectRoot);

      if (selected.length === 0) {
        persistSpecFramework(configPath, resolveSpecFramework(projectRoot));
        console.log('\n' + chalk.yellow('No agents selected.'));
        console.log('\nRun ' + chalk.cyan('oprim validate') + ' to verify your setup.');
        return;
      }

      let addSpecFramework = resolveSpecFramework(projectRoot);
      if (selected.includes('claude')) {
        addSpecFramework = await selectFramework();
      }
      persistSpecFramework(configPath, addSpecFramework);
      console.log('\n' + chalk.bold('Installing agent skills...'));
      for (const agent of selected) {
        installAgentSkills(agent as Agent, projectRoot, addSpecFramework);
      }

      const merged = Array.from(new Set([...currentAgents, ...selected]));
      writeAgentsToConfig(merged, projectRoot);
      console.log('\n' + chalk.green('✓') + ` Agent skills installed: ${selected.join(', ')}`);
      setupMcpConfig(projectRoot, selected, mcpEnabled);
      console.log('\nRun ' + chalk.cyan('oprim validate') + ' to verify your setup.');
    });
}
