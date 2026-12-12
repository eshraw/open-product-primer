import * as path from 'path';
import * as fs from 'fs';
import { loadBets, parseBetFile, extractTitle } from './bets';

export interface BetSummary {
  id: string;
  title: string;
  /** `exploring`, `decided`, `done` or `killed` from the bet's frontmatter (null when missing or invalid). */
  status: string | null;
  lane?: string;
  rank?: number;
  path: string;
}

export interface DecisionSummary {
  id: string;
  title: string;
  status: string | null;
  path: string;
}

/** Parses a bet.md for its title (`# Decision: BET-NNN <title>`) and frontmatter `status`. */
export function parseBetDecision(content: string): { title: string; status: string | null } {
  const { frontmatter, body } = parseBetFile(content);
  const status = frontmatter?.status;
  return { title: extractTitle(body), status: typeof status === 'string' ? status : null };
}

/** Enumerates bets under oprim/bets/ and oprim/bets/_closed/, in ID order. */
export function listBets(projectRoot: string): BetSummary[] {
  return loadBets(projectRoot)
    .bets.filter((b) => b.file !== '')
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((b) => ({
      id: b.id,
      title: b.title,
      status: b.status,
      ...(b.lane !== undefined && !b.closed ? { lane: b.lane } : {}),
      ...(b.rank !== undefined && !b.closed ? { rank: b.rank } : {}),
      path: path.relative(projectRoot, b.file),
    }));
}

/** Parses a PDR file for its id, title, and status (ported from decisionsViewScriptTemplate). */
export function parsePdrFile(content: string): { id: string | null; title: string; status: string | null } {
  const idMatch = content.match(/^#\s*(PDR-\d+)[:\s]*(.*)$/m);
  const id = idMatch ? idMatch[1]! : null;
  const title = idMatch ? idMatch[2]!.trim() : '';

  const statusMatch = content.match(/^##\s*Status\s*\n(.+)$/m) ?? content.match(/^Status:\s*(.+)$/m);
  const status = statusMatch ? statusMatch[1]!.trim() : null;

  return { id, title, status };
}

/** Enumerates decisions (PDRs) under oprim/decisions/. */
export function listDecisions(projectRoot: string): DecisionSummary[] {
  const dir = path.join(projectRoot, 'oprim', 'decisions');
  if (!fs.existsSync(dir)) return [];

  const results: DecisionSummary[] = [];
  const files = fs.readdirSync(dir).filter((f) => /^PDR-\d+.*\.md$/.test(f));
  for (const file of files) {
    const filePath = path.join(dir, file);
    const content = fs.readFileSync(filePath, 'utf-8');
    const { id, title, status } = parsePdrFile(content);
    if (!id) continue;
    results.push({ id, title, status, path: path.relative(projectRoot, filePath) });
  }
  return results;
}

function normalizeArtifactId(prefix: string, input: string): string {
  const digits = input.replace(/[^0-9]/g, '');
  return `${prefix}-${digits.padStart(3, '0')}`;
}

function resolveByPrefix(dir: string, id: string): string | null {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));

  const exact = files.find((f) => f === `${id}.md`);
  if (exact) return path.join(dir, exact);

  const slugMatches = files.filter((f) => f.startsWith(`${id}-`));
  if (slugMatches.length === 1) return path.join(dir, slugMatches[0]!);

  return null;
}

/** Resolves a PDR ID (accepting `pdr-005`, `005`, `5`, or `PDR-005`) to its file path under oprim/decisions/. */
export function resolvePdrPath(projectRoot: string, idInput: string): string | null {
  return resolveByPrefix(path.join(projectRoot, 'oprim', 'decisions'), normalizeArtifactId('PDR', idInput));
}

