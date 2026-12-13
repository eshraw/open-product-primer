import * as path from 'path';
import * as fs from 'fs';

export type DeltaSection = 'ADDED' | 'MODIFIED' | 'REMOVED';

export type BlockKind = 'requirement' | 'rule';

/**
 * A `### Requirement:` or `### Rule:` block (BET-087). For a rule, `header` is the text after
 * `Rule:` and `id` its leading `INV-<TAG>-<NN>` (null when malformed).
 */
export interface RequirementBlock {
  header: string;
  content: string;
  kind: BlockKind;
  id?: string | null;
}

export interface FoldResult {
  content: string;
  notes: string[];
}

export type ConflictCriticality = 'low' | 'medium' | 'high';

export interface CrossBetConflict {
  betA: string;
  betB: string;
  capability: string;
  header: string;
  criticality: ConflictCriticality;
}

interface HeaderInfo {
  header: string;
  key: string;
  section: DeltaSection;
  content: string;
}

function normalizeHeader(header: string): string {
  return header.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** `INV-<TAG>-<NN>`: TAG is uppercase letters, digits and hyphens; NN is two or more digits. */
const INVARIANT_ID = /^(INV-[A-Z0-9]+(?:-[A-Z0-9]+)*?-\d{2,})(?=\s|$)/;

/** The leading INV ID of a `### Rule:` header, or null if it has none. */
export function parseInvariantId(header: string): string | null {
  const match = header.trim().match(INVARIANT_ID);
  return match ? match[1]! : null;
}

/** Match key: rules by INV ID (falling back to header text when malformed), requirements by header. */
export function blockKey(block: Pick<RequirementBlock, 'kind' | 'header' | 'id'>): string {
  if (block.kind === 'rule') return `rule:${block.id ?? normalizeHeader(block.header)}`;
  return `req:${normalizeHeader(block.header)}`;
}

/** What a conflict or drift message calls a block: a rule's INV ID, a requirement's header. */
export function blockLabel(block: Pick<RequirementBlock, 'kind' | 'header' | 'id'>): string {
  return block.kind === 'rule' && block.id ? block.id : block.header;
}

/** Word-overlap ratio (0–1) between two requirement bodies, used to gauge how much two edits diverge. */
function contentSimilarity(a: string, b: string): number {
  const tokenize = (s: string): Set<string> => new Set(s.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 && setB.size === 0) return 1;
  let intersection = 0;
  for (const token of setA) if (setB.has(token)) intersection++;
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 1 : intersection / union;
}

/**
 * Estimates how urgently two bets touching the same requirement header need to coordinate:
 * one side removing what the other adds/modifies is a direct contradiction (high); both sides
 * removing the same requirement is agreement, not conflict (low); otherwise it comes down to how
 * much the two requirement bodies actually diverge.
 */
function estimateCriticality(a: HeaderInfo, b: HeaderInfo): ConflictCriticality {
  const sections = [a.section, b.section];
  if (sections.includes('REMOVED') && sections.includes('ADDED')) return 'high';
  if (sections.includes('REMOVED') && sections.includes('MODIFIED')) return 'high';
  if (a.section === 'REMOVED' && b.section === 'REMOVED') return 'low';

  const similarity = contentSimilarity(a.content, b.content);
  if (similarity >= 0.8) return 'low';
  if (similarity >= 0.5) return 'medium';
  return 'high';
}

function extractSection(markdown: string, sectionTitle: string): string | null {
  const lines = markdown.split('\n');
  const startIdx = lines.findIndex((l) => l.trim() === `## ${sectionTitle}`);
  if (startIdx === -1) return null;

  let endIdx = lines.length;
  for (let i = startIdx + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i]!)) {
      endIdx = i;
      break;
    }
  }
  return lines.slice(startIdx + 1, endIdx).join('\n');
}

const BLOCK_HEADER = /^### (Requirement|Rule):\s*(.*)$/;

/** Splits a section into `### Requirement:` and `### Rule:` blocks; lines before the first are dropped. */
function parseRequirementBlocks(sectionContent: string): RequirementBlock[] {
  const lines = sectionContent.split('\n');
  const blocks: RequirementBlock[] = [];
  let current: { header: string; kind: BlockKind; lines: string[] } | null = null;

  const flush = (): void => {
    if (!current) return;
    const block: RequirementBlock = { header: current.header, content: current.lines.join('\n').trim(), kind: current.kind };
    if (current.kind === 'rule') block.id = parseInvariantId(current.header);
    blocks.push(block);
  };

  for (const line of lines) {
    const match = line.match(BLOCK_HEADER);
    if (match) {
      flush();
      current = { header: match[2]!.trim(), kind: match[1] === 'Rule' ? 'rule' : 'requirement', lines: [line] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  flush();
  return blocks;
}

/** Every block (requirements and rules) in a delta's `## <section> Requirements` section. */
export function parseDeltaBlocks(deltaContent: string, section: DeltaSection): RequirementBlock[] {
  const sectionContent = extractSection(deltaContent, `${section} Requirements`);
  return sectionContent === null ? [] : parseRequirementBlocks(sectionContent);
}

/** Extracts `### Requirement:` header text from a `## ADDED/MODIFIED/REMOVED Requirements` section of a delta file. */
export function parseRequirementHeaders(deltaContent: string, section: DeltaSection): string[] {
  return parseDeltaBlocks(deltaContent, section)
    .filter((b) => b.kind === 'requirement')
    .map((b) => b.header);
}

const BLOCK_HEADER_LINE = /^### (Requirement|Rule):/;
const REQUIREMENTS_HEADING = /^## (Invariants|Requirements|ADDED Requirements|MODIFIED Requirements|REMOVED Requirements)\s*$/;

export interface CurrentTruth {
  /** Every line above the first requirements heading, byte-for-byte (empty if none). */
  preamble: string;
  /** Current requirements in file order (canonical `## Requirements`, plus legacy ADDED/MODIFIED). */
  blocks: RequirementBlock[];
  /** Current invariants (`### Rule:` blocks) in file order, wherever they sat (BET-087). */
  rules: RequirementBlock[];
  /** Any non-requirements `##` sections found after the requirements began, kept verbatim. */
  trailer: string;
  /** True if the file uses delta headings (`## ADDED/MODIFIED/REMOVED Requirements`). */
  legacy: boolean;
  /** Raw count of `### Requirement:` and `### Rule:` lines anywhere in the file. */
  headerLineCount: number;
  /** Blocks under a legacy `## REMOVED Requirements` section (not current requirements). */
  removedCount: number;
  /** Headers (or INV IDs) that appeared more than once; the later block wins, at the first one's position. */
  duplicates: string[];
}

/** How many header lines the reader placed; fewer than `headerLineCount` means some were not understood. */
export function parsedHeaderCount(truth: CurrentTruth): number {
  return truth.blocks.length + truth.rules.length + truth.removedCount + truth.duplicates.length;
}

/**
 * Reads a current-truth spec in either the canonical format (preamble + one `## Requirements`
 * section) or the legacy format (delta headings). See BET-083.
 */
export function readCurrentTruth(content: string): CurrentTruth {
  const lines = content.split('\n');
  const headerLineCount = lines.filter((l) => BLOCK_HEADER_LINE.test(l)).length;
  const firstIdx = lines.findIndex((l) => REQUIREMENTS_HEADING.test(l));

  if (firstIdx === -1) {
    return { preamble: content, blocks: [], rules: [], trailer: '', legacy: false, headerLineCount, removedCount: 0, duplicates: [] };
  }

  const preamble = firstIdx === 0 ? '' : lines.slice(0, firstIdx).join('\n') + '\n';
  const blocks: RequirementBlock[] = [];
  const rules: RequirementBlock[] = [];
  const duplicates: string[] = [];
  const trailerLines: string[] = [];
  let legacy = false;
  let removedCount = 0;

  // Split the rest into `## ` sections.
  const sections: { heading: string; body: string[] }[] = [];
  for (let i = firstIdx; i < lines.length; i++) {
    const line = lines[i]!;
    if (/^##\s/.test(line)) sections.push({ heading: line, body: [] });
    else sections[sections.length - 1]!.body.push(line);
  }

  for (const section of sections) {
    const match = section.heading.match(REQUIREMENTS_HEADING);
    const kind = match ? match[1]! : null;
    if (kind !== null && kind !== 'Requirements' && kind !== 'Invariants') legacy = true;

    if (kind === 'REMOVED Requirements') {
      removedCount += parseRequirementBlocks(section.body.join('\n')).length;
      continue;
    }
    if (kind === null) {
      // Unknown section: keep it verbatim. Requirement headers inside it are left unparsed,
      // which trips foldDelta's guard.
      trailerLines.push(section.heading, ...section.body);
      continue;
    }
    for (const block of parseRequirementBlocks(section.body.join('\n'))) {
      const list = block.kind === 'rule' ? rules : blocks;
      const idx = list.findIndex((b) => blockKey(b) === blockKey(block));
      if (idx === -1) {
        list.push(block);
      } else {
        list[idx] = block;
        duplicates.push(blockLabel(block));
      }
    }
  }

  const trailer = trailerLines.join('\n').trim();
  return { preamble, blocks, rules, trailer: trailer ? trailer + '\n' : '', legacy, headerLineCount, removedCount, duplicates };
}

/**
 * Writes a current truth back out in the canonical format: preamble, `## Invariants` (only when
 * there is at least one rule), then `## Requirements`.
 */
export function writeCurrentTruth(
  truth: Pick<CurrentTruth, 'preamble' | 'blocks' | 'trailer'> & { rules?: RequirementBlock[] }
): string {
  const rules = truth.rules ?? [];
  const invariants = rules.length > 0 ? `## Invariants\n\n${rules.map((b) => b.content).join('\n\n')}\n\n` : '';
  const body = truth.blocks.map((b) => b.content).join('\n\n');
  const trailer = truth.trailer ? `\n${truth.trailer}` : '';
  return `${truth.preamble}${invariants}## Requirements\n\n${body}\n${trailer}`;
}

/** Extracts `### Requirement:` header text from current truth (canonical or legacy format). */
export function parseCurrentTruthHeaders(currentTruthContent: string): string[] {
  return readCurrentTruth(currentTruthContent).blocks.map((b) => b.header);
}

/** INV IDs of the invariants in current truth (malformed rules are skipped). */
export function parseCurrentTruthInvariantIds(currentTruthContent: string): string[] {
  return readCurrentTruth(currentTruthContent)
    .rules.map((b) => b.id)
    .filter((id): id is string => !!id);
}

/**
 * Folds a bet's spec delta into current truth, mirroring the ADDED-append /
 * MODIFIED-replace-or-note / REMOVED-delete-or-note algorithm the oprim-why skill uses to close a bet.
 * Keeps the preamble and every untouched requirement, and always writes canonical format.
 * Throws if `currentTruth` is null and the delta contains MODIFIED/REMOVED requirements
 * (nothing to modify/remove against yet), or if current truth has requirement headers
 * the reader could not place (unknown format — refusing beats silently dropping them).
 */
export function foldDelta(currentTruth: string | null, delta: string, label = 'current truth'): FoldResult {
  const notes: string[] = [];

  const added = parseDeltaBlocks(delta, 'ADDED');
  const modified = parseDeltaBlocks(delta, 'MODIFIED');
  const removed = parseDeltaBlocks(delta, 'REMOVED');
  const kindName = (b: RequirementBlock): string => (b.kind === 'rule' ? 'invariant' : 'requirement');

  if (currentTruth === null) {
    if (modified.length > 0 || removed.length > 0) {
      throw new Error(
        'cannot modify/remove a requirement — no current-truth spec exists yet for this capability.'
      );
    }
    const content = writeCurrentTruth({
      preamble: '',
      blocks: added.filter((b) => b.kind === 'requirement'),
      rules: added.filter((b) => b.kind === 'rule'),
      trailer: '',
    });
    return { content, notes };
  }

  const truth = readCurrentTruth(currentTruth);
  const accounted = parsedHeaderCount(truth);
  if (accounted < truth.headerLineCount) {
    throw new Error(
      `cannot fold into ${label}: found ${truth.headerLineCount} requirement headers but parsed ${accounted}`
    );
  }
  const blocks = [...truth.blocks];
  const rules = [...truth.rules];
  const listFor = (b: RequirementBlock): RequirementBlock[] => (b.kind === 'rule' ? rules : blocks);

  for (const block of modified) {
    const list = listFor(block);
    const idx = list.findIndex((b) => blockKey(b) === blockKey(block));
    if (idx === -1) {
      list.push(block);
      notes.push(`MODIFIED ${kindName(block)} "${blockLabel(block)}" had no match in current truth — treated as ADDED`);
    } else {
      list[idx] = block;
    }
  }

  for (const block of removed) {
    const list = listFor(block);
    const idx = list.findIndex((b) => blockKey(b) === blockKey(block));
    if (idx === -1) {
      notes.push(`REMOVED ${kindName(block)} "${blockLabel(block)}" had no match in current truth — nothing removed`);
    } else {
      list.splice(idx, 1);
    }
  }

  for (const block of added) {
    listFor(block).push(block);
  }

  return { content: writeCurrentTruth({ ...truth, blocks, rules }), notes };
}

/**
 * Scans all open bet directories (`oprim/bets/BET-*`, never `_closed/`) pairwise for overlapping
 * `### Requirement:` headers, or `### Rule:` INV IDs, within the same capability's spec delta.
 */
export function findCrossBetConflicts(betsDir: string): CrossBetConflict[] {
  if (!fs.existsSync(betsDir)) return [];

  const betNames = fs
    .readdirSync(betsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^BET-\d+/.test(e.name))
    .map((e) => e.name)
    .sort();

  const betCapHeaders = new Map<string, Map<string, HeaderInfo[]>>();

  for (const betName of betNames) {
    const specsDir = path.join(betsDir, betName, 'specs');
    if (!fs.existsSync(specsDir)) continue;

    const capMap = new Map<string, HeaderInfo[]>();
    const capEntries = fs.readdirSync(specsDir, { withFileTypes: true }).filter((e) => e.isDirectory());
    for (const capEntry of capEntries) {
      const specPath = path.join(specsDir, capEntry.name, 'spec.md');
      if (!fs.existsSync(specPath)) continue;
      const content = fs.readFileSync(specPath, 'utf-8');
      const infos: HeaderInfo[] = [];
      for (const section of ['ADDED', 'MODIFIED', 'REMOVED'] as const) {
        for (const block of parseDeltaBlocks(content, section)) {
          infos.push({ header: blockLabel(block), key: blockKey(block), section, content: block.content });
        }
      }
      capMap.set(capEntry.name, infos);
    }
    betCapHeaders.set(betName, capMap);
  }

  const conflicts: CrossBetConflict[] = [];
  const names = [...betCapHeaders.keys()];

  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const capMapA = betCapHeaders.get(names[i]!)!;
      const capMapB = betCapHeaders.get(names[j]!)!;
      for (const [capability, headersA] of capMapA) {
        const headersB = capMapB.get(capability);
        if (!headersB) continue;
        for (const infoA of headersA) {
          const infoB = headersB.find((h) => h.key === infoA.key);
          if (infoB) {
            conflicts.push({
              betA: names[i]!,
              betB: names[j]!,
              capability,
              header: infoA.header,
              criticality: estimateCriticality(infoA, infoB),
            });
          }
        }
      }
    }
  }

  return conflicts;
}

// Bet-ID normalisation and directory resolution live in lib/bets.ts (BET-085).
export { normalizeBetId } from './bets';
