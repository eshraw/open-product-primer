import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { detectOpenSpec, detectGraphify, detectAvailableAgents, readAgentsFromConfig, writeAgentsToConfig, readClaudeModsFromConfig } from '../lib/detect';
import { ensureDir, writeFileIfAbsent, writeFile } from '../lib/scaffold';
import {
  installAgentSkills,
  resolveInitSpecFramework,
  promptAgentSelection,
  promptFrameworkSelection,
  promptClaudeModsSelection,
  promptEnableFunctionHooks,
  isFunctionHooksActive,
  enableFunctionHooks,
  printManualFunctionHooksActivation,
  applyClaudeModsSelection,
  SUPPORTED_AGENTS,
  Agent,
} from '../lib/install-agent';
import {
  configTemplate,
  pdrTemplate,
  betTemplate,
  discoveryTemplate,
} from '../lib/templates';
import { readWorkspaceMode, isWorkspaceMode, WORKSPACE_MODES, type WorkspaceMode } from '../lib/workspace-mode';
import { portfolioConfigTemplate } from '../lib/portfolio/templates';
import { scaffoldPortfolio } from '../lib/portfolio/scaffold';
import { setupMcpConfig } from './mcp-setup';
import { runUpgrade } from './upgrade';
import { hasSpecLayout } from '../lib/spec-layout';
import { MODULES_OPTION, refuseModules, applyModulesLayout } from './modules-option';

export function initCommand(): Command {
  return new Command('init')
    .description('Set up oprim in this repository, or upgrade an existing workspace')
    .option('--name <name>', 'project name (defaults to directory name)')
    .option(
      '--agent <name>',
      'AI agent to install skills for (repeatable; supported: claude, cursor, codex, gemini, poolside, vibe, qwen, kimi, dsh)',
      (val: string, prev: string[]) => [...prev, val],
      [] as string[]
    )
    .option('--mode <mode>', 'workspace mode: product (default) or portfolio')
    .option('--no-mcp', 'do not write project MCP config for the oprim MCP server')
    .option(...MODULES_OPTION)
    .option('--advanced', 'ask about the spec framework, spec modules, agents and Claude mods instead of using the defaults')
    .action(async (opts) => {
      const projectRoot = process.cwd();
      const projectName = opts.name ?? path.basename(projectRoot);
      // BET-091 — INV-CLI-04: without --advanced, init never prompts. Every choice comes from
      // flags, the existing config, detection or a default.
      const advanced = opts.advanced === true;

      // BET-075 — an explicit --mode must agree with an existing config; without --mode, a
      // re-run keeps whatever mode the workspace already has (absent config/key → product).
      if (opts.mode !== undefined && !isWorkspaceMode(opts.mode)) {
        console.error(chalk.red(`\nUnknown mode: ${opts.mode}`));
        console.error(`Supported modes: ${WORKSPACE_MODES.join(', ')}`);
        process.exit(1);
      }

      // BET-103 — refused before the upgrade below can write anything.
      const requestedMode = (opts.mode as WorkspaceMode | undefined) ?? readWorkspaceMode(projectRoot);
      if (opts.modules && refuseModules(projectRoot, requestedMode, resolveInitSpecFramework(projectRoot))) return;

      // BET-090 — an existing workspace is upgraded first (formerly `oprim migrate`). A step with
      // problems writes nothing and stops init before anything is scaffolded (INV-CLI-03).
      if (!runUpgrade(projectRoot)) {
        console.error(chalk.red('\nThe workspace upgrade stopped — fix the problems above, then run oprim init again.'));
        process.exitCode = 1;
        return;
      }

      const existingConfig = fs.existsSync(path.join(projectRoot, 'oprim', 'config.yaml'));
      const existingMode = readWorkspaceMode(projectRoot);
      if (opts.mode !== undefined && existingConfig && opts.mode !== existingMode) {
        console.error(
          chalk.red(`\noprim/config.yaml already exists in ${existingMode} mode; refusing to re-init as ${opts.mode}.`)
        );
        console.error('Converting an existing workspace between modes is not supported.');
        process.exit(1);
      }
      const mode: WorkspaceMode = (opts.mode as WorkspaceMode | undefined) ?? existingMode;
      const portfolio = mode === 'portfolio';

      console.log(chalk.bold('oprim') + ' — initializing project workspace...\n');

      const openspec = detectOpenSpec(projectRoot);
      const graphify = detectGraphify(projectRoot);

      if (openspec.detected) console.log(chalk.green('✓') + ' OpenSpec detected');
      if (graphify.detected) console.log(chalk.green('✓') + ' Graphify detected');

      if (advanced) console.log('');
      // PDR-001 §5 — a portfolio never holds specs, so it never asks for a framework.
      const specFramework = portfolio
        ? 'none'
        : advanced
          ? await promptFrameworkSelection(projectRoot)
          : resolveInitSpecFramework(projectRoot);

      // Checked again: the upgrade or the framework prompt may have changed the answer.
      if (opts.modules && refuseModules(projectRoot, mode, specFramework)) return;
      let modules: boolean = opts.modules === true;
      if (advanced && !modules && specFramework === 'native' && !hasSpecLayout(projectRoot)) {
        const { confirm } = await import('@inquirer/prompts');
        modules = await confirm({
          message: 'Does this repository hold several modules that each need their own specs?',
          default: false,
        });
      }

      const primerDir = path.join(projectRoot, 'oprim');
      ensureDir(path.join(primerDir, 'decisions'));
      ensureDir(path.join(primerDir, 'bets', '_closed'));
      ensureDir(path.join(primerDir, 'templates'));

      const configWritten = writeFileIfAbsent(
        path.join(primerDir, 'config.yaml'),
        portfolio
          ? portfolioConfigTemplate(projectName, openspec.detected, graphify.detected)
          : configTemplate(projectName, openspec.detected, graphify.detected, specFramework)
      );

      // BET-085 — no sequence.yaml, no generated views: each bet's state is its bet.md frontmatter.
      // BET-086 — no notes/, reviews/ or criteria.yaml: those are exploring bets, ## Outcome
      // entries and the outcomes: frontmatter block. oprim/inbox.md is optional and never written.
      writeFile(path.join(primerDir, 'templates', 'pdr.md'), pdrTemplate);
      writeFile(path.join(primerDir, 'templates', 'bet.md'), betTemplate);
      writeFile(path.join(primerDir, 'templates', 'discovery.md'), discoveryTemplate);

      writeFileIfAbsent(path.join(primerDir, 'decisions', '.gitkeep'), '');
      writeFileIfAbsent(path.join(primerDir, 'bets', '_closed', '.gitkeep'), '');

      console.log('\n' + chalk.green('✓') + ' oprim/ workspace created');
      const configStatus = configWritten ? 'written' : 'preserved (already exists)';
      console.log('  ' + chalk.gray('oprim/config.yaml') + ' — ' + configStatus);
      console.log('  ' + chalk.gray('oprim/templates/') + ' — refreshed');
      if (modules) applyModulesLayout(projectRoot);

      if (portfolio) {
        const written = scaffoldPortfolio(projectRoot);
        console.log(chalk.green('✓') + ' portfolio workspace scaffolded (mode: portfolio, spec_framework: none)');
        console.log('  ' + chalk.gray('oprim/handbook/, oprim/objectives/') + ' — citable by products via remote context');
        console.log('  ' + chalk.gray('outputs/handoffs/') + ' — delegation handoffs, never exported');
        console.log('  ' + chalk.dim('PM daily loop and comms: npm install -g oprim-pm && oprim-pm init'));
        if (written.length === 0) console.log('  ' + chalk.dim('all portfolio files already existed — preserved'));
      }

      // ── Agent selection ───────────────────────────────────────────────────────

      let selectedAgents: string[];
      const flaggedAgents: string[] = opts.agent;

      if (flaggedAgents.length > 0) {
        const invalid = flaggedAgents.filter((a) => !(SUPPORTED_AGENTS as readonly string[]).includes(a));
        if (invalid.length > 0) {
          console.error(chalk.red(`\nUnknown agent(s): ${invalid.join(', ')}`));
          console.error(`Supported agents: ${SUPPORTED_AGENTS.join(', ')}`);
          process.exit(1);
        }
        selectedAgents = flaggedAgents;
      } else {
        const existingAgents = readAgentsFromConfig(projectRoot);
        if (existingAgents !== null && existingAgents.length > 0) {
          selectedAgents = existingAgents;
          console.log('\n' + chalk.dim(`Re-installing for configured agents: ${selectedAgents.join(', ')}`));
        } else if (advanced) {
          console.log('');
          selectedAgents = await promptAgentSelection(projectRoot);
        } else {
          selectedAgents = detectAvailableAgents(projectRoot);
          if (selectedAgents.length > 0) {
            console.log('\n' + chalk.dim(`Auto-detected AI tool environments: ${selectedAgents.join(', ')}`));
          }
        }
      }

      writeAgentsToConfig(selectedAgents, projectRoot);

      if (selectedAgents.length === 0) {
        console.log(
          '\n' +
            chalk.yellow('No AI agent detected.') +
            ' Re-run with ' +
            chalk.cyan('oprim init --agent <name>') +
            ` (${SUPPORTED_AGENTS.join(', ')}) to install the oprim skills.`
        );
        return;
      } else {
        console.log('\n' + chalk.bold('Installing agent skills...'));
        for (const agent of selectedAgents) {
          installAgentSkills(agent as Agent, projectRoot, specFramework);
        }
        console.log('\n' + chalk.green('✓') + ` Agent skills installed: ${selectedAgents.join(', ')}`);
        setupMcpConfig(projectRoot, selectedAgents, opts.mcp !== false);

        // Without --advanced, the configured claude_mods: stay as they are (none on a first run);
        // mods are added later by editing claude_mods: and running oprim update.
        if (advanced && selectedAgents.includes('claude')) {
          const previousMods = readClaudeModsFromConfig(projectRoot);
          console.log('');
          const selectedMods = await promptClaudeModsSelection(previousMods);
          if (selectedMods.length > 0 && !isFunctionHooksActive(projectRoot)) {
            const enable = await promptEnableFunctionHooks();
            if (enable) {
              enableFunctionHooks(projectRoot);
              console.log(chalk.green('✓') + ' .claude/settings.json (function hooks enabled)');
            } else {
              printManualFunctionHooksActivation();
            }
          }
          applyClaudeModsSelection(projectRoot, selectedMods, previousMods);
        }
      }

      console.log(
        '\n' +
          chalk.bold('Next:') +
          ' ask your AI agent to create your first bet with the ' +
          chalk.cyan('oprim-why') +
          ' skill — a bet is what you\'re building, why now, and what would make you stop.'
      );
    });
}
