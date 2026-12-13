import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { planV4Migration, applyV4Migration, detectLayout } from '../lib/migrate-v4';
import { planFoldMigration, applyFoldMigration, needsFoldMigration } from '../lib/migrate-fold';
import { migrateLegacySpecs } from '../lib/migrate-specs';

// BET-090 — the upgrade `oprim init` runs on an existing workspace before it scaffolds anything
// (formerly `oprim migrate`): primer/ → oprim/, v3 → v4, notes/criteria/reviews → bet.md, legacy
// specs → canonical. Each step plans, verifies and only then writes (INV-CLI-03). A step with
// problems stops the chain and returns false: nothing later runs, and init does not scaffold.

const rel = (root: string, p: string): string => path.relative(root, p).split(path.sep).join('/');

function renamePrimer(projectRoot: string): boolean {
  const legacyDir = path.join(projectRoot, 'primer');
  const targetDir = path.join(projectRoot, 'oprim');
  if (!fs.existsSync(legacyDir)) return false;
  if (fs.existsSync(targetDir)) {
    console.log(chalk.yellow('!') + ' primer/ and oprim/ both exist — left primer/ alone; merge or delete it by hand.');
    return false;
  }
  fs.renameSync(legacyDir, targetDir);
  console.log(chalk.green('✓') + ' Renamed ' + chalk.gray('primer/') + ' → ' + chalk.gray('oprim/'));
  return true;
}

function upgradeLayout(projectRoot: string): { ok: boolean; changed: boolean } {
  if (detectLayout(projectRoot) === 'v4') return { ok: true, changed: false };

  const plan = planV4Migration(projectRoot);
  if (plan.problems.length > 0) {
    console.error(chalk.red('✗') + ' Upgrading to the v4 layout stopped — no files were changed:');
    for (const p of plan.problems) console.error('  ' + chalk.red('•') + ' ' + p);
    return { ok: false, changed: false };
  }

  applyV4Migration(projectRoot, plan);
  for (const m of plan.moves) {
    const where = m.status === 'decided' ? `${m.lane} #${m.rank}` : m.status;
    console.log(chalk.green('✓') + ` ${m.id} → ${rel(projectRoot, m.toDir)}/bet.md (${where})`);
    for (const n of m.notes) console.log(chalk.dim(`    ${n}`));
  }
  for (const n of plan.notes) console.log(chalk.yellow('!') + ' ' + n);
  for (const d of plan.deletions) console.log(chalk.gray('  removed ') + d);
  for (const w of plan.writes) console.log(chalk.gray('  wrote ') + w.path);
  console.log(`${plan.moves.length} bets moved to the v4 layout.`);
  return { ok: true, changed: true };
}

function upgradeFold(projectRoot: string): { ok: boolean; changed: boolean } {
  if (!needsFoldMigration(projectRoot)) return { ok: true, changed: false };

  const plan = planFoldMigration(projectRoot);
  if (plan.problems.length > 0) {
    console.error(chalk.red('✗') + ' Folding notes, criteria and reviews into bet.md stopped — no files were changed:');
    for (const p of plan.problems) console.error('  ' + chalk.red('•') + ' ' + p);
    return { ok: false, changed: false };
  }

  applyFoldMigration(plan);
  for (const n of plan.notes) console.log(chalk.green('✓') + ` ${n.noteId} → ${rel(projectRoot, n.toDir)}/bet.md (exploring)`);
  for (const o of plan.outcomes) console.log(chalk.green('✓') + ` ${o.betId} criteria.yaml → outcomes: (${o.metrics} metric${o.metrics === 1 ? '' : 's'})`);
  for (const r of plan.reviews) console.log(chalk.green('✓') + ` ${r.from} → ${r.betId} ## Outcome (${r.date} KPI review)`);
  for (const id of plan.rewrites) console.log(chalk.green('✓') + ` ${id}: NOTE references rewritten`);
  for (const d of plan.deletions) console.log(chalk.gray('  removed ') + rel(projectRoot, d));
  console.log(`${plan.notes.length} notes, ${plan.outcomes.length} criteria contracts and ${plan.reviews.length} reviews folded into bet.md.`);
  return { ok: true, changed: true };
}

function upgradeSpecs(projectRoot: string): { ok: boolean; changed: boolean } {
  const report = migrateLegacySpecs(projectRoot);
  for (const m of report.migrated) {
    console.log(chalk.green('✓') + ` spec ${m.capability} rewritten to the canonical format (${m.requirements} requirements)`);
    for (const header of m.duplicates) console.log(chalk.yellow(`    kept MODIFIED version of duplicated requirement "${header}"`));
  }
  for (const f of report.failed) {
    console.error(chalk.red('✗') + ` spec ${f.capability} left unchanged: ${f.reason} — rewrite it by hand`);
  }
  return { ok: report.failed.length === 0, changed: report.migrated.length > 0 };
}

/**
 * Upgrades an existing workspace in place. Returns false (after reporting every problem) when a
 * step stopped; the caller must then exit non-zero without scaffolding.
 */
export function runUpgrade(projectRoot: string): boolean {
  const renamed = renamePrimer(projectRoot);
  if (!fs.existsSync(path.join(projectRoot, 'oprim'))) return true; // a fresh init: nothing to upgrade

  const layout = upgradeLayout(projectRoot);
  if (!layout.ok) return false;
  const fold = upgradeFold(projectRoot);
  if (!fold.ok) return false;
  const specs = upgradeSpecs(projectRoot);

  if (renamed || layout.changed || fold.changed || specs.changed) {
    console.log(chalk.green('✓') + ' workspace upgraded\n');
  }
  return specs.ok;
}
