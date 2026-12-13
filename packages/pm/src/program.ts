import { Command } from 'commander';
import {
  applyAdoptPlan,
  hasRootPersonalFiles,
  installCopilot,
  planAdoptRootFiles,
  scaffoldPm,
} from './lib/install';
import { hasWorkspace, resolveAgents } from './lib/workspace';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { version } = require('../package.json') as { version: string };

interface Options {
  agent: string[];
  adoptRootFiles?: boolean;
}

const collect = (value: string, previous: string[]): string[] => [...previous, value];

/** Shared by init and update: refuse without a workspace, resolve agents, install. Returns false on refusal. */
function install(projectRoot: string, opts: Options): boolean {
  if (!hasWorkspace(projectRoot)) {
    console.error("No oprim workspace here (oprim/config.yaml is missing). Run 'oprim init' first.");
    return false;
  }
  const { agents, unknown } = resolveAgents(projectRoot, opts.agent);
  for (const a of unknown) console.error(`Unknown agent '${a}' skipped.`);
  if (agents.length === 0) {
    console.log("No agent environment detected. Re-run with --agent <name> (e.g. --agent claude).");
    return true;
  }
  for (const rel of installCopilot(projectRoot, agents)) console.log(`✓ ${rel}`);
  return true;
}

export function buildProgram(projectRoot: () => string = () => process.cwd()): Command {
  const program = new Command();
  program
    .name('oprim-pm')
    .description('PM copilot for oprim workspaces: daily loop, comms and reviewer personas')
    .version(version);

  program
    .command('init')
    .description('Install the copilot skills for your agents and scaffold pm/')
    .option('--agent <name>', 'agent to install for (repeatable); default: oprim config, then detection', collect, [])
    .option('--adopt-root-files', 'move STATE.md, inbox.md, wiki/ and outputs/ from the project root into pm/')
    .action((opts: Options) => {
      const root = projectRoot();
      if (!hasWorkspace(root)) {
        install(root, opts);
        process.exitCode = 1;
        return;
      }
      if (opts.adoptRootFiles) {
        const plan = planAdoptRootFiles(root);
        if (plan.problems.length > 0) {
          for (const problem of plan.problems) console.error(`✗ ${problem}`);
          console.error('Nothing was moved. Resolve the conflicts and re-run.');
          process.exitCode = 1;
          return;
        }
        applyAdoptPlan(root, plan);
        for (const move of plan.moves) console.log(`✓ ${move.from} → ${move.to}`);
      } else if (hasRootPersonalFiles(root)) {
        console.log('Found STATE.md, inbox.md, wiki/ or outputs/ at the project root: run `oprim-pm init --adopt-root-files` to move them into pm/.');
      }
      for (const rel of scaffoldPm(root)) console.log(`✓ ${rel}`);
      install(root, opts);
    });

  program
    .command('update')
    .description('Refresh the copilot skills and reviewer personas')
    .option('--agent <name>', 'agent to install for (repeatable); default: oprim config, then detection', collect, [])
    .action((opts: Options) => {
      if (!install(projectRoot(), opts)) process.exitCode = 1;
    });

  return program;
}
