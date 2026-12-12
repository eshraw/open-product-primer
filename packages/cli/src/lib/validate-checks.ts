import * as path from 'path';
import * as fs from 'fs';
import { type Check } from './integrity';
import { loadBets, CLOSED_DIR } from './bets';
import { parseRequirementHeaders, parseCurrentTruthHeaders, findCrossBetConflicts, readCurrentTruth } from './spec-delta';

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
 * `Spec (delta):` (native framework).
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
      note: `Add an outcomes: block to oprim/bets/${bet.dirName}/bet.md frontmatter, or run the oprim-criteria skill`,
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
      const currentHeaders = fs.existsSync(currentTruthPath)
        ? parseCurrentTruthHeaders(fs.readFileSync(currentTruthPath, 'utf-8'))
        : [];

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
      name: `spec: ${capability} uses legacy delta headings — run 'oprim migrate --specs'`,
      pass: false,
      required: false,
    });
  }
}
