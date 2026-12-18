// BET-079 — bet.md parsing shared by `oprim status` (single board) and the portfolio view.
// Pure string parsing plus one directory lookup; no behaviour of its own.
import * as fs from 'fs';
import { resolveBetDir, betFileIn } from './bets';

export type RiskLevel = 'Low' | 'Medium' | 'High' | null;

export interface RiskProfile {
  value: RiskLevel;
  usability: RiskLevel;
  feasibility: RiskLevel;
  viability: RiskLevel;
}

export interface BetMeta {
  doorType: '2-way' | '1-way' | null;
  risks: RiskProfile | null;
}

/** The `bet.md` of `betId` (open or closed), or null. `BET-01` never matches `BET-012`. */
export function resolveBetFile(projectRoot: string, betId: string): string | null {
  const resolved = resolveBetDir(projectRoot, betId);
  return resolved ? betFileIn(resolved.dir) : null;
}

export function extractDoorType(content: string): '2-way' | '1-way' | null {
  if (/\[x\]\s*2-way door/i.test(content)) return '2-way';
  if (/\[x\]\s*1-way door/i.test(content)) return '1-way';
  return null;
}

function extractRiskLevel(content: string, label: string): RiskLevel {
  const match = content.match(new RegExp(`\\*\\*${label}\\*\\*:\\s*(Low|Medium|High)`, 'i'));
  if (!match) return null;
  const raw = match[1].toLowerCase();
  if (raw === 'low') return 'Low';
  if (raw === 'medium') return 'Medium';
  if (raw === 'high') return 'High';
  return null;
}

export function extractRiskProfile(content: string): RiskProfile {
  return {
    value: extractRiskLevel(content, 'Value risk'),
    usability: extractRiskLevel(content, 'Usability risk'),
    feasibility: extractRiskLevel(content, 'Feasibility risk'),
    viability: extractRiskLevel(content, 'Business viability risk'),
  };
}

export function loadBetMeta(projectRoot: string, betId: string): BetMeta {
  const decisionPath = resolveBetFile(projectRoot, betId);
  if (!decisionPath) return { doorType: null, risks: null };
  try {
    const content = fs.readFileSync(decisionPath, 'utf-8');
    const risks = extractRiskProfile(content);
    // A bet.md with no risk profile at all reads the same as one with no file: unknown.
    const anyRisk = Object.values(risks).some((r) => r !== null);
    return { doorType: extractDoorType(content), risks: anyRisk ? risks : null };
  } catch {
    return { doorType: null, risks: null };
  }
}

/** `- Review date: YYYY-MM-DD` (the bet template's line), or null when absent or a placeholder. */
export function extractReviewDate(content: string): string | null {
  const m = content.match(/^\s*[-*]?\s*\**Review date:?\**:?\s*(\d{4}-\d{2}-\d{2})\b/im);
  return m ? m[1] : null;
}

/**
 * The `## Links` section as `label → comma-separated tokens` (labels lower-cased, tokens stripped
 * of backticks/brackets). Prose such as "None" stays a token; callers filter with `parseRef`.
 */
export function extractLinks(content: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  let inLinks = false;
  for (const line of content.split('\n')) {
    if (/^##\s/.test(line)) {
      inLinks = /^##\s+Links\s*$/.test(line);
      continue;
    }
    if (!inLinks) continue;
    const m = line.match(/^\s*[-*]\s*([^:]+?)\s*:\s*(.*)$/);
    if (!m) continue;
    const tokens = m[2]
      .split(',')
      .map((t) => t.replace(/[`[\]]/g, '').trim())
      .filter((t) => t !== '');
    const key = m[1].toLowerCase();
    out.set(key, [...(out.get(key) ?? []), ...tokens]);
  }
  return out;
}
