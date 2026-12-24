import * as path from 'path';
import * as fs from 'fs';

export type DeltaSection = 'ADDED' | 'MODIFIED' | 'REMOVED';

export type BlockKind = 'requirement' | 'rule';

/**
 * A `### Requirement:` or `### Rule:` block (BET-087). `header` is the text after the keyword.
 * `id` is a rule's leading `INV-<TAG>-<NN>` (null when malformed), or a requirement's optional
 * leading `<TAG>-<NN>` (null when it has none, BET-102).
 */
export interface RequirementBlock {
  header: string;
  content: string;
  kind: BlockKind;
  id?: string | null;
}

export interface FoldResult {
  content: string;
  /** What the fold left out or could not match, one line each (INV-SPECFMT-04). */
  notes: string[];
  /** MODIFIED/REMOVED blocks with no match in current truth. Closing a bet refuses on any. */
  unmatched: string[];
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

/** `<TAG>-<NN>`, e.g. `SEA-01`. Two or more digits, so `UTF-8` is not an ID. */
const REQUIREMENT_ID = /^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d{2,})(?=[\s:]|$)/;

/** The leading ID of a `### Requirement:` header, or null if it has none (BET-102). */
export function parseRequirementId(header: string): string | null {
  const match = header.trim().match(REQUIREMENT_ID);
  return match ? match[1]! : null;
}

/**
 * A block's identity, used by every fold, drift, conflict and duplicate check: its ID when it has
 * one, otherwise its header text.
 */
export function blockKey(block: Pick<RequirementBlock, 'kind' | 'header' | 'id'>): string {
  if (block.kind === 'rule') return `rule:${block.id ?? normalizeHeader(block.header)}`;
  return `req:${parseRequirementId(block.header) ?? normalizeHeader(block.header)}`;
}

/** Blocks whose identity an earlier block in the list already has. */
export function repeatedBlocks(blocks: RequirementBlock[]): RequirementBlock[] {
  const seen = new Set<string>();
  return blocks.filter((b) => {
    const key = blockKey(b);
    if (seen.has(key)) return true;
    seen.add(key);
    return false;
  });
}

/** How a message names a block's identity: its ID, or its header in quotes. */
export function blockIdentity(block: RequirementBlock): string {
  return block.id ?? `"${block.header}"`;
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

const BLOCK_HEADER = /^### (Requirement|Rule):\s*(.*)$/;

/** Splits a section into `### Requirement:` and `### Rule:` blocks, plus any text above the first. */
function parseSection(sectionContent: string): { intro: string; blocks: RequirementBlock[] } {
  const lines = sectionContent.split('\n');
  const blocks: RequirementBlock[] = [];
  const introLines: string[] = [];
  let current: { header: string; kind: BlockKind; lines: string[] } | null = null;

  const flush = (): void => {
    if (!current) return;
    const { header, kind } = current;
    const id = kind === 'rule' ? parseInvariantId(header) : parseRequirementId(header);
    blocks.push({ header, content: current.lines.join('\n').trim(), kind, id });
  };

  for (const line of lines) {
    const match = line.match(BLOCK_HEADER);
    if (match) {
      flush();
      current = { header: match[2]!.trim(), kind: match[1] === 'Rule' ? 'rule' : 'requirement', lines: [line] };
    } else if (current) {
      current.lines.push(line);
    } else {
      introLines.push(line);
    }
  }
  flush();
  return { intro: introLines.join('\n').trim(), blocks };
}

interface MarkdownSection {
  /** The `## ` line, or '' for the lines above the first one. */
  heading: string;
  body: string[];
}

/** Splits markdown at its `## ` lines. The first entry holds the lines above the first heading. */
function splitSections(content: string): MarkdownSection[] {
  const sections: MarkdownSection[] = [{ heading: '', body: [] }];
  for (const line of content.split('\n')) {
    if (/^##\s/.test(line)) sections.push({ heading: line, body: [] });
    else sections[sections.length - 1]!.body.push(line);
  }
  return sections;
}

const sectionText = (s: MarkdownSection): string => [...(s.heading ? [s.heading] : []), ...s.body].join('\n').trim();

const DELTA_HEADING = /^##\s+(ADDED|MODIFIED|REMOVED) Requirements\s*$/;

export interface Delta {
  /** Every line above the first ADDED/MODIFIED/REMOVED heading, verbatim (empty if none). */
  preamble: string;
  /** Blocks per section; repeated headings are merged in file order. */
  blocks: Record<DeltaSection, RequirementBlock[]>;
  /** Any other `## ` section after the first ADDED/MODIFIED/REMOVED heading. */
  extras: MarkdownSection[];
  /** Headings with text above their first block. */
  intros: string[];
  /** Headers of `### Requirement:`/`### Rule:` lines outside the ADDED/MODIFIED/REMOVED sections. */
  unplaced: string[];
}

/** Reads a whole spec delta, so that no part of it can go missing unnoticed (BET-102). */
export function readDelta(content: string): Delta {
  const sections = splitSections(content);
  const firstIdx = sections.findIndex((s) => DELTA_HEADING.test(s.heading));
  const preambleSections = firstIdx === -1 ? sections : sections.slice(0, firstIdx);
  const delta: Delta = { preamble: '', blocks: { ADDED: [], MODIFIED: [], REMOVED: [] }, extras: [], intros: [], unplaced: [] };

  const preambleLines = preambleSections.flatMap((s) => (s.heading ? [s.heading, ...s.body] : s.body));
  delta.preamble = preambleLines.length === 0 ? '' : preambleLines.join('\n') + '\n';

  for (const section of sections.slice(preambleSections.length)) {
    const kind = section.heading.match(DELTA_HEADING)?.[1] as DeltaSection | undefined;
    if (!kind) {
      delta.extras.push(section);
      continue;
    }
    const { intro, blocks } = parseSection(section.body.join('\n'));
    delta.blocks[kind].push(...blocks);
    if (intro) delta.intros.push(section.heading.trim());
  }

  for (const section of [...preambleSections, ...delta.extras]) {
    delta.unplaced.push(...parseSection(section.body.join('\n')).blocks.map((b) => b.header));
  }
  return delta;
}

export interface DeltaDuplicates {
  /** Named more than once across ADDED and MODIFIED. */
  written: RequirementBlock[];
  /** REMOVED more than once, or both MODIFIED and REMOVED. */
  removed: RequirementBlock[];
}

/** Blocks a delta names twice. REMOVED once and ADDED once is allowed: it replaces the block. */
export function deltaDuplicates({ blocks }: Pick<Delta, 'blocks'>): DeltaDuplicates {
  const modified = new Set(blocks.MODIFIED.map(blockKey));
  return {
    written: repeatedBlocks([...blocks.MODIFIED, ...blocks.ADDED]),
    removed: [...repeatedBlocks(blocks.REMOVED), ...blocks.REMOVED.filter((b) => modified.has(blockKey(b)))],
  };
}

/** Every block (requirements and rules) in a delta's `## <section> Requirements` sections. */
export function parseDeltaBlocks(deltaContent: string, section: DeltaSection): RequirementBlock[] {
  return readDelta(deltaContent).blocks[section];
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
  /** Text between `## Requirements` and its first block (empty if none). */
  blocksIntro: string;
  /** Text between `## Invariants` and its first block (empty if none). */
  rulesIntro: string;
  /** Any non-requirements `##` sections found after the requirements began, kept verbatim. */
  trailer: string;
  /** True if the file uses delta headings (`## ADDED/MODIFIED/REMOVED Requirements`). */
  legacy: boolean;
  /** Raw count of `### Requirement:` and `### Rule:` lines anywhere in the file. */
  headerLineCount: number;
  /** Blocks under a legacy `## REMOVED Requirements` section (not current requirements). */
  removedCount: number;
  /**
   * Legacy files only: requirement headers (or INV IDs) that appeared more than once. The later block
   * wins, at the first one's position, because ADDED then MODIFIED was one requirement there. In a
   * canonical file every copy stays in `blocks`/`rules`; see `repeatedBlocks()`.
   */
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
    return { preamble: content, blocks: [], rules: [], blocksIntro: '', rulesIntro: '', trailer: '', legacy: false, headerLineCount, removedCount: 0, duplicates: [] };
  }

  const preamble = firstIdx === 0 ? '' : lines.slice(0, firstIdx).join('\n') + '\n';
  const blocks: RequirementBlock[] = [];
  const rules: RequirementBlock[] = [];
  const duplicates: string[] = [];
  const trailerLines: string[] = [];
  const blockIntros: string[] = [];
  const ruleIntros: string[] = [];
  let removedCount = 0;

  const sections = splitSections(lines.slice(firstIdx).join('\n')).slice(1);
  const legacy = sections.some((s) => DELTA_HEADING.test(s.heading));
  // A legacy ADDED + MODIFIED pair is matched by header text, so a merely shared ID never collapses.
  const legacyKey = (b: RequirementBlock): string => (b.kind === 'rule' ? blockKey(b) : normalizeHeader(b.header));

  for (const section of sections) {
    const match = section.heading.match(REQUIREMENTS_HEADING);
    const kind = match ? match[1]! : null;

    if (kind === 'REMOVED Requirements') {
      removedCount += parseSection(section.body.join('\n')).blocks.length;
      continue;
    }
    if (kind === null) {
      // Unknown section: keep it verbatim. Requirement headers inside it are left unparsed,
      // which trips foldDelta's guard.
      trailerLines.push(section.heading, ...section.body);
      continue;
    }
    const parsed = parseSection(section.body.join('\n'));
    if (parsed.intro) (kind === 'Invariants' ? ruleIntros : blockIntros).push(parsed.intro);
    for (const block of parsed.blocks) {
      const list = block.kind === 'rule' ? rules : blocks;
      const idx = legacy ? list.findIndex((b) => legacyKey(b) === legacyKey(block)) : -1;
      if (idx === -1) {
        list.push(block);
      } else {
        list[idx] = block;
        duplicates.push(blockLabel(block));
      }
    }
  }

  const trailer = trailerLines.join('\n').trim();
  return {
    preamble,
    blocks,
    rules,
    blocksIntro: blockIntros.join('\n\n'),
    rulesIntro: ruleIntros.join('\n\n'),
    trailer: trailer ? trailer + '\n' : '',
    legacy,
    headerLineCount,
    removedCount,
    duplicates,
  };
}

/**
 * Writes a current truth back out in the canonical format: preamble, `## Invariants` (only when
 * there is at least one rule), then `## Requirements`.
 */
export function writeCurrentTruth(
  truth: Pick<CurrentTruth, 'preamble' | 'blocks' | 'trailer'> &
    Partial<Pick<CurrentTruth, 'rules' | 'blocksIntro' | 'rulesIntro'>>
): string {
  const rules = truth.rules ?? [];
  const join = (intro: string | undefined, blocks: RequirementBlock[]): string =>
    [...(intro ? [intro] : []), ...blocks.map((b) => b.content)].join('\n\n');
  const invariants = rules.length > 0 ? `## Invariants\n\n${join(truth.rulesIntro, rules)}\n\n` : '';
  const body = join(truth.blocksIntro, truth.blocks);
  const trailer = truth.trailer ? `\n${truth.trailer}` : '';
  return `${truth.preamble}${invariants}## Requirements\n\n${body}\n${trailer}`;
}

/** Extracts `### Requirement:` header text from current truth (canonical or legacy format). */
export function parseCurrentTruthHeaders(currentTruthContent: string): string[] {
  return readCurrentTruth(currentTruthContent).blocks.map((b) => b.header);
}

const kindName = (b: RequirementBlock): string => (b.kind === 'rule' ? 'invariant' : 'requirement');

/** One note per title or `## ` section of the delta that current truth does not already hold. */
function droppedSectionNotes(dropped: MarkdownSection[], truth: CurrentTruth): string[] {
  const kept = new Set([...splitSections(truth.preamble), ...splitSections(truth.trailer)].map(sectionText));
  return dropped
    .filter((s) => sectionText(s) !== '' && !kept.has(sectionText(s)))
    .map((s) => {
      const name = s.heading
        ? `section "${s.heading.replace(/^##\s+/, '').trim()}"`
        : `title "${s.body.find((l) => l.trim())!.replace(/^#\s+/, '').trim()}"`;
      return `the delta's ${name} is left out — this capability already has a spec, which keeps its own`;
    });
}

/**
 * Folds a bet's spec delta into current truth: ADDED appends, MODIFIED replaces, REMOVED deletes,
 * each matched by `blockKey()`. Always writes canonical format. Every part of the delta and of
 * current truth is folded, named in a note, or makes the fold throw (INV-SPECFMT-04). It throws on:
 * - requirement headers it could not place, in current truth or in the delta;
 * - two blocks with one identity in either, or an ADDED block that already exists (INV-SPECFMT-05);
 * - MODIFIED/REMOVED blocks when `currentTruth` is null (nothing to change yet).
 * With a current truth, unmatched MODIFIED/REMOVED blocks are returned in `unmatched`.
 */
export function foldDelta(currentTruth: string | null, delta: string, label = 'current truth'): FoldResult {
  const parsed = readDelta(delta);
  const { ADDED: added, MODIFIED: modified, REMOVED: removed } = parsed.blocks;
  const refuse = (reason: string): never => {
    throw new Error(`cannot fold into ${label}: ${reason}`);
  };

  if (parsed.unplaced.length > 0) {
    refuse(
      `the delta has requirements outside its ADDED/MODIFIED/REMOVED Requirements sections: ${parsed.unplaced.map((h) => `"${h}"`).join(', ')}`
    );
  }
  const { written, removed: removedTwice } = deltaDuplicates(parsed);
  const repeatedInDelta = [...written, ...removedTwice];
  if (repeatedInDelta.length > 0) {
    refuse(`the delta names ${repeatedInDelta.map(blockIdentity).join(', ')} more than once`);
  }

  const notes = parsed.intros.map((heading) => `the delta's text above the first requirement of "${heading}" is left out`);

  if (currentTruth === null) {
    if (modified.length > 0 || removed.length > 0) {
      throw new Error(
        'cannot modify/remove a requirement — no current-truth spec exists yet for this capability.'
      );
    }
    const trailer = parsed.extras.map((s) => [s.heading, ...s.body].join('\n')).join('\n').trim();
    const content = writeCurrentTruth({
      preamble: parsed.preamble.trim() ? parsed.preamble : '',
      blocks: added.filter((b) => b.kind === 'requirement'),
      rules: added.filter((b) => b.kind === 'rule'),
      trailer: trailer ? trailer + '\n' : '',
    });
    return { content, notes, unmatched: [] };
  }

  const truth = readCurrentTruth(currentTruth);
  const accounted = parsedHeaderCount(truth);
  if (accounted < truth.headerLineCount) {
    refuse(`found ${truth.headerLineCount} requirement headers but parsed ${accounted}`);
  }
  const repeated = repeatedBlocks([...truth.rules, ...truth.blocks]);
  if (repeated.length > 0) {
    refuse(`it already holds ${repeated.map(blockIdentity).join(', ')} more than once — fix that by hand first`);
  }

  const blocks = [...truth.blocks];
  const rules = [...truth.rules];
  const listFor = (b: RequirementBlock): RequirementBlock[] => (b.kind === 'rule' ? rules : blocks);
  const indexOf = (b: RequirementBlock): number => listFor(b).findIndex((t) => blockKey(t) === blockKey(b));
  const unmatched: string[] = [];

  for (const block of modified) {
    const idx = indexOf(block);
    if (idx === -1) {
      listFor(block).push(block);
      const what = `MODIFIED ${kindName(block)} "${blockLabel(block)}" had no match in current truth`;
      unmatched.push(what);
      notes.push(`${what} — treated as ADDED`);
    } else {
      listFor(block)[idx] = block;
    }
  }

  for (const block of removed) {
    const idx = indexOf(block);
    if (idx === -1) {
      const what = `REMOVED ${kindName(block)} "${blockLabel(block)}" had no match in current truth`;
      unmatched.push(what);
      notes.push(`${what} — nothing removed`);
    } else {
      listFor(block).splice(idx, 1);
    }
  }

  const existing = added.filter((b) => indexOf(b) !== -1);
  if (existing.length > 0) {
    refuse(`the delta ADDs ${existing.map(blockIdentity).join(', ')}, which already exists — use MODIFIED to change it`);
  }
  for (const block of added) listFor(block).push(block);

  // A capability with no preamble takes the delta's; otherwise it keeps its own (BET-102).
  const takePreamble = truth.preamble.trim() === '' && parsed.preamble.trim() !== '';
  const dropped = [...(takePreamble ? [] : splitSections(parsed.preamble)), ...parsed.extras];
  notes.push(...droppedSectionNotes(dropped, truth));
  if (truth.rulesIntro && rules.length === 0) {
    notes.push('the text under "## Invariants" is left out — the capability has no invariants');
  }

  const preamble = takePreamble ? parsed.preamble : truth.preamble;
  return { content: writeCurrentTruth({ ...truth, preamble, blocks, rules }), notes, unmatched };
}

/**
 * Scans all open bet directories (`oprim/bets/BET-*`, never `_closed/`) pairwise for blocks with
 * the same identity (`blockKey()`: an ID, or a requirement's header text) within the same capability's spec delta.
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
