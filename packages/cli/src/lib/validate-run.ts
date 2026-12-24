// BET-088 — the full `oprim validate` check list, shared by the CLI command and the MCP `validate`
// tool (INV-MCP-03). Nothing here prints: stdout is the MCP channel when the server runs.
// BET-090 — also every check `oprim doctor` used to run (lib/health-checks.ts).
import { type Check, checkBetIntegrity, checkSkillVersionDrift } from './integrity';
import { checkBetDefinitionOfDone, checkSpecDeltaDrift, checkSpecBlocks, checkCrossBetConflicts, checkInvariants, checkLegacySpecFormat, checkSpecPlacement } from './validate-checks';
import { checkScaffold, checkEnvironment, checkRemoteContexts, checkAgentEnvironments } from './health-checks';
import { runWorkspaceModeChecks } from './portfolio/checks';
import { checkCrossProductRefs, RefResolver } from './portfolio/refs';
import { checkObjectiveLinks } from './portfolio/objectives';
import { checkPortfolioWip } from './portfolio/wip';
import { checkDelegationLinks } from './portfolio/delegation';
import { readWorkspaceMode } from './workspace-mode';
import { checkMcpConfig } from './mcp-config';

export function runValidateChecks(projectRoot: string): Check[] {
  const checks: Check[] = [];
  checkScaffold(projectRoot, checks);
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
  checkSpecPlacement(projectRoot, checks);
  checkSpecDeltaDrift(projectRoot, checks);
  checkSpecBlocks(projectRoot, checks);
  checkCrossBetConflicts(projectRoot, checks);
  checkInvariants(projectRoot, checks);
  checkLegacySpecFormat(projectRoot, checks);
  checkRemoteContexts(projectRoot, checks);
  checkAgentEnvironments(projectRoot, checks);
  checkEnvironment(projectRoot, checks);
  checkMcpConfig(projectRoot, checks);
  return checks;
}

/** Info checks never fail a run; otherwise required failures fail it, and with --ci (or --strict) any failure. */
export function validateShouldFail(checks: Check[], strict: boolean): boolean {
  const counted = checks.filter((c) => !c.info);
  return strict ? counted.some((c) => !c.pass) : counted.some((c) => c.required && !c.pass);
}
