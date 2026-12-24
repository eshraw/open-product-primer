// BET-083 — losslessly rewrite legacy current-truth specs (delta headings) to the canonical format.
// BET-090 — run by `oprim init` as the last upgrade step (formerly `oprim migrate --specs`).
import * as path from 'path';
import * as fs from 'fs';
import { readCurrentTruth, writeCurrentTruth, parsedHeaderCount, type RequirementBlock } from './spec-delta';

export interface SpecMigrationReport {
  migrated: { capability: string; requirements: number; duplicates: string[] }[];
  failed: { capability: string; reason: string }[];
  canonical: string[];
}

const normalizeBlock = (b: RequirementBlock): string => b.content.trim().replace(/\s+/g, ' ');

/**
 * Rewrites every legacy current-truth spec under `oprim/specs/` (delta headings) to the
 * canonical format (preamble + one `## Requirements` section). A file is written only after
 * re-reading the output and confirming the preamble, the requirement count and every block's
 * normalized content are unchanged; otherwise it is left untouched and reported as failed.
 */
export function migrateLegacySpecs(projectRoot: string): SpecMigrationReport {
  const report: SpecMigrationReport = { migrated: [], failed: [], canonical: [] };
  const specsDir = path.join(projectRoot, 'oprim', 'specs');
  if (!fs.existsSync(specsDir)) return report;

  const capabilities = fs
    .readdirSync(specsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(specsDir, e.name, 'spec.md')))
    .map((e) => e.name)
    .sort();

  for (const capability of capabilities) {
    const specPath = path.join(specsDir, capability, 'spec.md');
    const original = fs.readFileSync(specPath, 'utf-8');
    const before = readCurrentTruth(original);

    if (!before.legacy) {
      report.canonical.push(capability);
      continue;
    }

    const accounted = parsedHeaderCount(before);
    if (accounted < before.headerLineCount) {
      report.failed.push({
        capability,
        reason: `found ${before.headerLineCount} requirement headers but parsed ${accounted}`,
      });
      continue;
    }

    const output = writeCurrentTruth(before);
    const after = readCurrentTruth(output);
    const sameBlocks =
      after.blocks.length === before.blocks.length &&
      after.rules.length === before.rules.length &&
      after.headerLineCount === before.blocks.length + before.rules.length &&
      after.blocks.every((b, i) => normalizeBlock(b) === normalizeBlock(before.blocks[i]!)) &&
      after.rules.every((b, i) => normalizeBlock(b) === normalizeBlock(before.rules[i]!));

    const sameIntros = after.blocksIntro === before.blocksIntro && after.rulesIntro === before.rulesIntro;

    if (after.legacy || after.preamble !== before.preamble || !sameIntros || !sameBlocks) {
      report.failed.push({ capability, reason: 'rewritten file did not match the original requirements' });
      continue;
    }

    fs.writeFileSync(specPath, output);
    report.migrated.push({ capability, requirements: before.blocks.length, duplicates: before.duplicates });
  }

  return report;
}
