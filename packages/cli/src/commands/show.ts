import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { resolveBetDir, betFileIn, parseBetFile } from '../lib/bets';
import { parseBetDecision, parsePdrFile, resolvePdrPath } from '../lib/artifacts';

interface ShowResult {
  type: 'bet' | 'decision';
  id: string;
  path: string;
  fields: Record<string, unknown>;
  content: string;
}

function extractLinks(content: string): string | null {
  const match = content.match(/^##\s*Links\s*\n([\s\S]*?)(?=\n##\s|$)/m);
  return match ? match[1]!.trim() : null;
}

function resolveBet(projectRoot: string, idInput: string): ShowResult | null {
  const resolved = resolveBetDir(projectRoot, idInput);
  const decisionPath = resolved ? betFileIn(resolved.dir) : null;
  if (!resolved || !decisionPath) return null;

  const content = fs.readFileSync(decisionPath, 'utf-8');
  const { frontmatter } = parseBetFile(content);
  const { title, status } = parseBetDecision(content);
  const fields: Record<string, unknown> = { title, status };
  if (!resolved.closed && frontmatter) {
    if (frontmatter.lane !== undefined) fields.lane = frontmatter.lane;
    if (frontmatter.rank !== undefined) fields.rank = frontmatter.rank;
  }
  if (Array.isArray(frontmatter?.blocked_by) && frontmatter.blocked_by.length > 0) fields.blocked_by = frontmatter.blocked_by;
  fields.links = extractLinks(content);
  return {
    type: 'bet',
    id: resolved.id,
    path: path.relative(projectRoot, decisionPath),
    fields,
    content,
  };
}

function resolveDecision(projectRoot: string, idInput: string): ShowResult | null {
  const filePath = resolvePdrPath(projectRoot, idInput);
  if (!filePath) return null;

  const content = fs.readFileSync(filePath, 'utf-8');
  const { id, title, status } = parsePdrFile(content);
  if (!id) return null;

  return {
    type: 'decision',
    id,
    path: path.relative(projectRoot, filePath),
    fields: { title, status },
    content,
  };
}

function resolveArtifact(projectRoot: string, idInput: string): ShowResult | null {
  const normalized = idInput.trim().toUpperCase();
  if (normalized.startsWith('BET')) return resolveBet(projectRoot, idInput);
  if (normalized.startsWith('PDR')) return resolveDecision(projectRoot, idInput);
  return null;
}

export function showCommand(): Command {
  return new Command('show')
    .description('Show a single oprim artifact (bet or decision) resolved by ID')
    .argument('<id>', 'artifact ID, e.g. BET-030 or PDR-005')
    .option('--json', 'print machine-readable JSON instead of the human-readable view')
    .action((idInput: string, opts) => {
      const projectRoot = process.cwd();
      // BET-086 — notes were folded into bets.
      if (/^NOTE/i.test(idInput.trim())) {
        console.error(`${idInput}: notes are now exploring bets — run 'oprim migrate' to convert oprim/notes/.`);
        process.exitCode = 1;
        return;
      }
      const result = resolveArtifact(projectRoot, idInput);

      if (!result) {
        console.error(`${idInput} was not found — checked bets and decisions.`);
        process.exitCode = 1;
        return;
      }

      if (opts.json) {
        console.log(JSON.stringify({ type: result.type, id: result.id, path: result.path, ...result.fields, content: result.content }));
        return;
      }

      console.log(chalk.bold(`${result.id}`) + chalk.dim(`  (${result.type})  ${result.path}`));
      for (const [key, value] of Object.entries(result.fields)) {
        if (value === null || value === undefined || value === '') continue;
        console.log(chalk.dim(`${key}:`) + ` ${Array.isArray(value) ? value.join(', ') : value}`);
      }
      console.log('');
      console.log(result.content);
    });
}
