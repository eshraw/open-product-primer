// BET-088 — the full `oprim validate` check list, shared by the CLI command and the MCP `validate`
// tool (INV-MCP-03). Nothing here prints: stdout is the MCP channel when the server runs.
import { type Check, checkBetIntegrity, checkSkillVersionDrift } from './integrity';
import { checkBetDefinitionOfDone, checkSpecDeltaDrift, checkCrossBetConflicts, checkInvariants } from './validate-checks';
import { runWorkspaceModeChecks } from './portfolio/checks';
import { checkCrossProductRefs, RefResolver } from './portfolio/refs';
import { checkObjectiveLinks } from './portfolio/objectives';
import { checkPortfolioWip } from './portfolio/wip';
import { checkDelegationLinks } from './portfolio/delegation';
import { readWorkspaceMode } from './workspace-mode';
import { checkMcpConfig } from './mcp-config';

export function runValidateChecks(projectRoot: string): Check[] {
  const checks: Check[] = [];
  runWorkspaceModeChecks(projectRoot, checks);
  checkBetIntegrity(projectRoot, checks);
  const resolver = new RefResolver(projectRoot);
  checkCrossProductRefs(projectRoot, checks, resolver);
  checkObjectiveLinks(projectRoot, checks, resolver);
  if (readWorkspaceMode(projectRoot) === 'portfolio') {
    checkPortfolioWip(projectRoot, checks, resolver);
    checkDelegationLinks(projectRoot, checks, resolver);
  }
  checkSkillVersionDrift(projectRoot, checks);
  checkBetDefinitionOfDone(projectRoot, checks);
  checkSpecDeltaDrift(projectRoot, checks);
  checkCrossBetConflicts(projectRoot, checks);
  checkInvariants(projectRoot, checks);
  checkMcpConfig(projectRoot, checks);
  return checks;
}

/** Info checks never fail a run; otherwise required failures fail it, and with --strict any failure. */
export function validateShouldFail(checks: Check[], strict: boolean): boolean {
  const counted = checks.filter((c) => !c.info);
  return strict ? counted.some((c) => !c.pass) : counted.some((c) => c.required && !c.pass);
}
