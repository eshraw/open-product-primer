import chalk from 'chalk';
import { mcpAgents, writeMcpConfigs } from '../lib/mcp-config';

/**
 * BET-088 — writes (or refreshes) the oprim MCP server entry for each agent that supports one and
 * prints what changed. `enabled: false` (`--no-mcp`) writes nothing (INV-MCP-04).
 */
export function setupMcpConfig(projectRoot: string, agents: readonly string[], enabled: boolean): void {
  if (!enabled || mcpAgents(agents).length === 0) return;
  const results = writeMcpConfigs(projectRoot, agents);
  console.log('\n' + chalk.bold('MCP server (optional accelerator; --no-mcp to skip)...'));
  for (const r of results) {
    if (r.action === 'error') console.log(chalk.yellow('!') + ` ${r.file} — ${r.message}`);
    else if (r.action === 'unchanged') console.log(chalk.dim(`  ${r.file} — oprim server already configured`));
    else console.log(chalk.green('✓') + ` ${r.file} — oprim server ${r.action === 'created' ? 'added' : 'refreshed'}`);
  }
  if (results.some((r) => r.agent === 'codex' && r.action !== 'error')) {
    console.log(chalk.dim('  Codex loads .codex/config.toml only for trusted projects — trust this project in Codex to use it.'));
  }
}
