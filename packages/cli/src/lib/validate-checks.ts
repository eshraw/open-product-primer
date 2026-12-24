import * as path from 'path';
import * as fs from 'fs';
import { type Check } from './integrity';
import { loadBets, CLOSED_DIR } from './bets';
import {
  blockIdentity,
  blockKey,
  deltaDuplicates,
  parseDeltaBlocks,
  findCrossBetConflicts,
  readCurrentTruth,
  readDelta,
  repeatedBlocks,
  type RequirementBlock,
} from './spec-delta';

function extractBetId(dirName: string): string {
  const match = dirName.match(/^(BET-\d+)/);
  return match ? match[1]! : dirName;
}

/** Open bet directories: `oprim/bets/BET-*` (closed bets live in `oprim/bets/_closed/`). */
function activeBetDirs(betsDir: string): fs.Dirent[] {
  if (!fs.existsSync(betsDir)) return [];
  return fs
    .readdirSync(betsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^BET-\d+/.test(e.name))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * A bet is promoted once its `## Links` names a non-placeholder `OpenSpec change:` or any
 * `Spec (delta):` (native framework). `N/A` or `None` (e.g. "N/A (native oprim spec)") is not a link.
 */
export function isPromoted(betDecisionContent: string): boolean {
  const linksMatch = betDecisionContent.match(/## Links\n([\s\S]*?)(?=\n## |$)/);
  const linksSection = linksMatch ? linksMatch[1]! : betDecisionContent;
  if (/^- *Spec \(delta\):\s*\S/m.test(linksSection)) return true;
  const lineMatch = linksSection.match(/^- *OpenSpec change:\s*(.*)$/m);
  if (!lineMatch) return false;

  const value = lineMatch[1]!.trim().replace(/^<|>$/g, '').trim();
  if (value === '') return false;
  if (/to be filled when promoted/i.test(value)) return false;
  if (/^path once promoted$/i.test(value)) return false;
  if (/^(n\/?a|none)\b/i.test(value)) return false;
  return true;
}

/**
 * BET-086 — flags a promoted open bet whose frontmatter has no (or an empty) `outcomes:` block.
 * A `criteria.yaml` sidecar does not count. Un-promoted bets are not checked.
 */
export function checkBetDefinitionOfDone(projectRoot: string, checks: Check[]): void {
  for (const bet of loadBets(projectRoot).bets) {
    // Open bets only — also by folder, so a mis-filed bet in _closed/ is left to the integrity check.
    if (bet.closed || path.basename(path.dirname(bet.dir)) === CLOSED_DIR) continue;
    if (!bet.file || !isPromoted(bet.body)) continue;
    if (bet.outcomes.length > 0) continue;
    checks.push({
      name: `bet: ${bet.id} promoted without outcomes`,
      pass: false,
      note: `Add an outcomes: block to oprim/bets/${bet.dirName}/bet.md frontmatter, or use the oprim-why skill (Outcomes)`,
      required: false,
    });
  }
}

/**
 * Flags delta blocks that disagree with current truth, compared by `blockKey()`: a MODIFIED/REMOVED
 * block that current truth doesn't hold, and an ADDED one it already does (unless also REMOVED).
 */
export function checkSpecDeltaDrift(projectRoot: string, checks: Check[]): void {
  const betsDir = path.join(projectRoot, 'oprim', 'bets');

  for (const entry of activeBetDirs(betsDir)) {
    const betId = extractBetId(entry.name);
    const specsDir = path.join(betsDir, entry.name, 'specs');
    if (!fs.existsSync(specsDir)) continue;

    const capEntries = fs.readdirSync(specsDir, { withFileTypes: true }).filter((e) => e.isDirectory());
    for (const capEntry of capEntries) {
      const deltaPath = path.join(specsDir, capEntry.name, 'spec.md');
      if (!fs.existsSync(deltaPath)) continue;
      const { blocks } = readDelta(fs.readFileSync(deltaPath, 'utf-8'));

      const currentTruthPath = path.join(projectRoot, 'oprim', 'specs', capEntry.name, 'spec.md');
      const truth = fs.existsSync(currentTruthPath) ? readCurrentTruth(fs.readFileSync(currentTruthPath, 'utf-8')) : null;
      const current = new Set(truth ? [...truth.blocks, ...truth.rules].map(blockKey) : []);
      const removed = new Set(blocks.REMOVED.map(blockKey));

      for (const section of ['MODIFIED', 'REMOVED'] as const) {
        for (const block of blocks[section]) {
          // A rule without a valid ID is checkInvariants()'s to report.
          if (current.has(blockKey(block)) || (block.kind === 'rule' && !block.id)) continue;
          const [kind, label, missing] =
            block.kind === 'rule'
              ? ['invariant', block.id, `invariant ${block.id}`]
              : ['requirement', block.header, 'matching requirement header'];
          checks.push({
            name: `spec-delta: ${betId}'s ${section} ${kind} "${label}" in ${capEntry.name} no longer matches current truth`,
            pass: false,
            note: `No ${missing} found in oprim/specs/${capEntry.name}/spec.md`,
            required: true,
          });
        }
      }
      for (const block of blocks.ADDED) {
        if (!current.has(blockKey(block)) || removed.has(blockKey(block))) continue;
        checks.push({
          name: `spec-delta: ${betId}'s ADDED ${block.kind === 'rule' ? 'invariant' : 'requirement'} "${block.header}" in ${capEntry.name} already exists in current truth`,
          pass: false,
          note: `Use MODIFIED to change ${blockIdentity(block)}, or give the new one another ID or header`,
          required: true,
        });
      }
    }
  }
}

function duplicateNote(block: RequirementBlock): string {
  return block.id
    ? `Give one of them a new ID. If "${block.id}" is not meant as an ID, reword the header so it doesn't start with it`
    : 'Reword or remove one of them';
}

/**
 * BET-102 — what makes a fold refuse: a requirement that appears twice in current truth or in an
 * open bet's delta, and delta headers outside its ADDED/MODIFIED/REMOVED sections. Invariants
 * repeated within current truth or within ADDED/MODIFIED are checkInvariants()'s to report.
 */
export function checkSpecBlocks(projectRoot: string, checks: Check[]): void {
  const specFiles = (dir: string): { capability: string; content: string }[] =>
    !fs.existsSync(dir)
      ? []
      : fs
          .readdirSync(dir, { withFileTypes: true })
          .filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'spec.md')))
          .map((e) => e.name)
          .sort()
          .map((capability) => ({ capability, content: fs.readFileSync(path.join(dir, capability, 'spec.md'), 'utf-8') }));

  for (const { capability, content } of specFiles(path.join(projectRoot, 'oprim', 'specs'))) {
    for (const block of repeatedBlocks(readCurrentTruth(content).blocks)) {
      checks.push({
        name: `spec: ${capability} holds requirement ${blockIdentity(block)} more than once`,
        pass: false,
        note: duplicateNote(block),
        required: true,
      });
    }
  }

  const betsDir = path.join(projectRoot, 'oprim', 'bets');
  for (const entry of activeBetDirs(betsDir)) {
    const betId = extractBetId(entry.name);
    for (const { capability, content } of specFiles(path.join(betsDir, entry.name, 'specs'))) {
      const delta = readDelta(content);
      const { written, removed } = deltaDuplicates(delta);
      for (const block of [...written.filter((b) => b.kind === 'requirement'), ...removed]) {
        checks.push({
          name: `spec-delta: ${betId}'s delta in ${capability} names ${blockIdentity(block)} more than once`,
          pass: false,
          note: duplicateNote(block),
          required: true,
        });
      }
      for (const header of delta.unplaced) {
        checks.push({
          name: `spec-delta: ${betId}'s "${header}" in ${capability} is outside the delta sections`,
          pass: false,
          note: 'Move it under ## ADDED Requirements, ## MODIFIED Requirements or ## REMOVED Requirements',
          required: true,
        });
      }
    }
  }
}

/** Surfaces overlapping requirement headers across active bets' spec deltas. */
export function checkCrossBetConflicts(projectRoot: string, checks: Check[]): void {
  const betsDir = path.join(projectRoot, 'oprim', 'bets');
  for (const conflict of findCrossBetConflicts(betsDir)) {
    checks.push({
      name: `spec-delta: ${extractBetId(conflict.betA)} and ${extractBetId(conflict.betB)} both touch "${conflict.header}" in ${conflict.capability} [criticality: ${conflict.criticality}]`,
      pass: false,
      note: 'Overlapping requirement header between active bets — archiving one first applies last-write-wins to the other (no 3-way merge)',
      required: true,
    });
  }
}

/**
 * Doctor-only hint: flags current-truth specs still using legacy delta headings
 * (`## ADDED Requirements` etc.). Non-required — reading is tolerant, so a legacy file is
 * untidy rather than dangerous.
 */
export function checkLegacySpecFormat(projectRoot: string, checks: Check[]): void {
  const specsDir = path.join(projectRoot, 'oprim', 'specs');
  if (!fs.existsSync(specsDir)) return;

  const capabilities = fs
    .readdirSync(specsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();

  for (const capability of capabilities) {
    const specPath = path.join(specsDir, capability, 'spec.md');
    if (!fs.existsSync(specPath)) continue;
    if (!readCurrentTruth(fs.readFileSync(specPath, 'utf-8')).legacy) continue;
    checks.push({
      name: `spec: ${capability} uses legacy delta headings — run 'oprim init'`,
      pass: false,
      required: false,
    });
  }
}

/** True when a rule's `- enforced-by:` line is missing, empty or a `<placeholder>`. */
export function lacksEnforcedBy(rule: RequirementBlock): boolean {
  const match = rule.content.match(/^\s*-\s*enforced-by:[ \t]*(.*)$/im);
  if (!match) return true;
  const value = match[1]!.trim();
  return value === '' || /^<[^>]*>$/.test(value);
}

/** Required failures for malformed or duplicate INV IDs; non-required for a missing enforced-by. */
function checkRuleBlocks(rules: RequirementBlock[], where: string, prefix: string, checks: Check[]): void {
  const seen = new Set<string>();
  for (const rule of rules) {
    if (!rule.id) {
      checks.push({
        name: `invariant: ${prefix}"### Rule: ${rule.header}" in ${where} has no INV-<TAG>-<NN> id`,
        pass: false,
        note: 'Start the header with an ID, e.g. "### Rule: INV-FOO-01 <statement>"',
        required: true,
      });
      continue;
    }
    if (seen.has(rule.id)) {
      checks.push({
        name: `invariant: ${prefix}${rule.id} appears more than once in ${where}`,
        pass: false,
        required: true,
      });
    }
    seen.add(rule.id);
    if (lacksEnforcedBy(rule)) {
      checks.push({
        name: `invariant: ${prefix}${rule.id} in ${where} has no enforced-by`,
        pass: false,
        note: 'Add "- enforced-by: <test, check or manual owner>" under the rule',
        required: false,
      });
    }
  }
}

/** Every `PDR-NNN` the bet names, resolved to the files in `oprim/decisions/`. */
function linkedPdrTexts(projectRoot: string, betBody: string): string[] {
  const decisionsDir = path.join(projectRoot, 'oprim', 'decisions');
  if (!fs.existsSync(decisionsDir)) return [];
  const ids = new Set(betBody.match(/\bPDR-\d+\b/g) ?? []);
  return fs
    .readdirSync(decisionsDir)
    .filter((f) => [...ids].some((id) => f === `${id}.md` || f.startsWith(`${id}-`)))
    .map((f) => fs.readFileSync(path.join(decisionsDir, f), 'utf-8'));
}

/**
 * BET-087 — invariant (`### Rule:`) hygiene across current truth and open bets' deltas:
 * malformed/duplicate INV IDs (required), missing enforced-by (non-required), and a REMOVED
 * invariant whose ID is not mentioned in the bet's bet.md or a PDR it names (required, PDR-004).
 */
export function checkInvariants(projectRoot: string, checks: Check[]): void {
  const specsDir = path.join(projectRoot, 'oprim', 'specs');
  if (fs.existsSync(specsDir)) {
    const capabilities = fs
      .readdirSync(specsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();
    for (const capability of capabilities) {
      const specPath = path.join(specsDir, capability, 'spec.md');
      if (!fs.existsSync(specPath)) continue;
      const truth = readCurrentTruth(fs.readFileSync(specPath, 'utf-8'));
      for (const id of truth.duplicates.filter((d) => /^INV-/.test(d))) {
        checks.push({ name: `invariant: ${id} appears more than once in ${capability}`, pass: false, required: true });
      }
      checkRuleBlocks(truth.rules, capability, '', checks);
    }
  }

  for (const bet of loadBets(projectRoot).bets) {
    if (bet.closed || path.basename(path.dirname(bet.dir)) === CLOSED_DIR) continue;
    const betSpecs = path.join(bet.dir, 'specs');
    if (!fs.existsSync(betSpecs)) continue;
    const capEntries = fs
      .readdirSync(betSpecs, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));
    let reasonTexts: string[] | null = null;

    for (const capEntry of capEntries) {
      const deltaPath = path.join(betSpecs, capEntry.name, 'spec.md');
      if (!fs.existsSync(deltaPath)) continue;
      const delta = fs.readFileSync(deltaPath, 'utf-8');
      const rulesOf = (section: 'ADDED' | 'MODIFIED' | 'REMOVED'): RequirementBlock[] =>
        parseDeltaBlocks(delta, section).filter((b) => b.kind === 'rule');

      checkRuleBlocks([...rulesOf('ADDED'), ...rulesOf('MODIFIED')], capEntry.name, `${bet.id}'s `, checks);

      for (const rule of rulesOf('REMOVED')) {
        if (!rule.id) {
          checks.push({
            name: `invariant: ${bet.id}'s REMOVED "### Rule: ${rule.header}" in ${capEntry.name} has no INV-<TAG>-<NN> id`,
            pass: false,
            note: 'A removal must name the invariant by its ID',
            required: true,
          });
          continue;
        }
        reasonTexts ??= [bet.body, ...linkedPdrTexts(projectRoot, bet.body)];
        if (reasonTexts.some((text) => text.includes(rule.id!))) continue;
        checks.push({
          name: `invariant: ${bet.id} removes ${rule.id} in ${capEntry.name} without a stated reason (PDR-004)`,
          pass: false,
          note: `Say why ${rule.id} goes in oprim/bets/${bet.dirName}/bet.md, or in a PDR it links`,
          required: true,
        });
      }
    }
  }
}
