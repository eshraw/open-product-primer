// BET-103 — `--modules` on `oprim init` and `oprim update`. The only code that turns the modules
// layout on (INV-SPECDIR-02).
import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';
import { setModulesLayout } from '../lib/config-merge';
import type { WorkspaceMode } from '../lib/workspace-mode';

export const MODULES_OPTION = ['--modules', 'group native specs by module: oprim/specs/<module>/<capability>/'] as const;

const configPathOf = (projectRoot: string): string => path.join(projectRoot, 'oprim', 'config.yaml');

/** Why the existing config can't be edited, or null when it can (or doesn't exist yet). */
function configProblem(projectRoot: string): string | null {
  const configPath = configPathOf(projectRoot);
  if (!fs.existsSync(configPath)) return null;
  try {
    setModulesLayout(fs.readFileSync(configPath, 'utf-8'));
    return null;
  } catch (err) {
    return (err as Error).message;
  }
}

/** Prints why `--modules` can't apply and sets a failing exit code. Call before writing anything. */
export function refuseModules(projectRoot: string, mode: WorkspaceMode, specFramework: string): boolean {
  const reason =
    mode === 'portfolio'
      ? 'a portfolio workspace holds no specs (PDR-001)'
      : specFramework !== 'native'
        ? `it applies to native specs only, and spec_framework is ${specFramework}`
        : configProblem(projectRoot);
  if (reason === null) return false;
  console.error(chalk.red(`\n--modules can't be used here: ${reason}. Nothing was changed.`));
  process.exitCode = 1;
  return true;
}

/** Sets `specs.layout: modules` in an existing oprim/config.yaml. Moves no spec. */
export function applyModulesLayout(projectRoot: string): void {
  const configPath = configPathOf(projectRoot);
  const { content, changed } = setModulesLayout(fs.readFileSync(configPath, 'utf-8'));
  if (changed) fs.writeFileSync(configPath, content, 'utf-8');
  console.log(
    chalk.green('✓') +
      (changed
        ? ' oprim/config.yaml — specs.layout set to modules; existing specs stay where they are'
        : ' oprim/config.yaml — specs.layout is already modules')
  );
}
