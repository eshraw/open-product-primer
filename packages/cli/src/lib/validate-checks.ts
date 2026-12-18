import * as path from 'path';
import * as fs from 'fs';
import { type Check } from './integrity';
import { loadBets, CLOSED_DIR } from './bets';
import {
  parseRequirementHeaders,
  parseCurrentTruthHeaders,
  parseCurrentTruthInvariantIds,
  parseDeltaBlocks,
  findCrossBetConflicts,
  readCurrentTruth,
  type RequirementBlock,
} from './spec-delta';

function normalizeHeader(header: string): string {
  return header.trim().replace(/\s+/g, ' ').toLowerCase();
}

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
 * Flags a MODIFIED/REMOVED requirement in an active bet's spec delta whose header no
 * longer text-matches (whitespace-insensitive) current truth.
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
      const deltaContent = fs.readFileSync(deltaPath, 'utf-8');

      const currentTruthPath = path.join(projectRoot, 'oprim', 'specs', capEntry.name, 'spec.md');
      const currentContent = fs.existsSync(currentTruthPath) ? fs.readFileSync(currentTruthPath, 'utf-8') : null;
      const currentHeaders = currentContent !== null ? parseCurrentTruthHeaders(currentContent) : [];
      const currentInvariants = new Set(currentContent !== null ? parseCurrentTruthInvariantIds(currentContent) : []);

      for (const section of ['MODIFIED', 'REMOVED'] as const) {
        for (const header of parseRequirementHeaders(deltaContent, section)) {
          const matches = currentHeaders.some((h) => normalizeHeader(h) === normalizeHeader(header));
          if (!matches) {
            checks.push({
              name: `spec-delta: ${betId}'s ${section} requirement "${header}" in ${capEntry.name} no longer matches current truth`,
              pass: false,
              note: `No matching requirement header found in oprim/specs/${capEntry.name}/spec.md`,
              required: true,
            });
          }
        }
        // BET-087: invariants are matched by INV ID. A rule without a valid ID is checkInvariants()'s to report.
        for (const rule of parseDeltaBlocks(deltaContent, section)) {
          if (rule.kind !== 'rule' || !rule.id || currentInvariants.has(rule.id)) continue;
          checks.push({
            name: `spec-delta: ${betId}'s ${section} invariant "${rule.id}" in ${capEntry.name} no longer matches current truth`,
            pass: false,
            note: `No invariant ${rule.id} found in oprim/specs/${capEntry.name}/spec.md`,
            required: true,
          });
        }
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
