import * as path from 'path';
import * as fs from 'fs';
import { parseBetFile, extractTitle, resolveBetDir, betFileIn } from './bets';

/** Parses a bet.md for its title (`# Decision: BET-NNN <title>`) and frontmatter `status`. */
export function parseBetDecision(content: string): { title: string; status: string | null } {
  const { frontmatter, body } = parseBetFile(content);
  const status = frontmatter?.status;
  return { title: extractTitle(body), status: typeof status === 'string' ? status : null };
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

// ─── One artifact by ID (BET-090: `oprim status <ID>`, formerly `oprim show`) ─────────

export interface ArtifactView {
  type: 'bet' | 'decision';
  id: string;
  /** Path relative to the project root. */
  path: string;
  fields: Record<string, unknown>;
  content: string;
}

function extractLinksSection(content: string): string | null {
  const match = content.match(/^##\s*Links\s*\n([\s\S]*?)(?=\n##\s|$)/m);
  return match ? match[1]!.trim() : null;
}

function resolveBetArtifact(projectRoot: string, idInput: string): ArtifactView | null {
  const resolved = resolveBetDir(projectRoot, idInput);
  const betPath = resolved ? betFileIn(resolved.dir) : null;
  if (!resolved || !betPath) return null;

  const content = fs.readFileSync(betPath, 'utf-8');
  const { frontmatter } = parseBetFile(content);
  const { title, status } = parseBetDecision(content);
  const fields: Record<string, unknown> = { title, status };
  if (!resolved.closed && frontmatter) {
    if (frontmatter.lane !== undefined) fields.lane = frontmatter.lane;
    if (frontmatter.rank !== undefined) fields.rank = frontmatter.rank;
  }
  if (Array.isArray(frontmatter?.blocked_by) && frontmatter.blocked_by.length > 0) fields.blocked_by = frontmatter.blocked_by;
  fields.links = extractLinksSection(content);
  return { type: 'bet', id: resolved.id, path: path.relative(projectRoot, betPath), fields, content };
}

function resolveDecisionArtifact(projectRoot: string, idInput: string): ArtifactView | null {
  const filePath = resolvePdrPath(projectRoot, idInput);
  if (!filePath) return null;
  const content = fs.readFileSync(filePath, 'utf-8');
  const { id, title, status } = parsePdrFile(content);
  if (!id) return null;
  return { type: 'decision', id, path: path.relative(projectRoot, filePath), fields: { title, status }, content };
}

/** A bet (open or closed) or a PDR, resolved by ID; null when nothing matches. */
export function resolveArtifact(projectRoot: string, idInput: string): ArtifactView | null {
  const normalized = idInput.trim().toUpperCase();
  if (normalized.startsWith('BET')) return resolveBetArtifact(projectRoot, idInput);
  if (normalized.startsWith('PDR')) return resolveDecisionArtifact(projectRoot, idInput);
  return null;
}
