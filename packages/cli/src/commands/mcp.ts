import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import pkg from '../../package.json';
import { applyPlan, planCloseBet, planCreateBet, planUpdateBet, type Plan } from '../lib/bet-ops';
import { statusJson } from '../lib/status-model';
import { runValidateChecks } from '../lib/validate-run';
import { runMeasurement } from '../lib/measure-run';

// BET-088 — a local stdio MCP server over the same core library as the CLI. MCP is an accelerator
// (PDR-002): every tool reads and writes only oprim/ files and keeps no state of its own
// (INV-MCP-01); a mutating tool plans, verifies, and writes only a problem-free plan (INV-MCP-02).
//
// Nothing in this process may write to stdout except the MCP transport.

type ToolResult = { content: Array<{ type: 'text'; text: string }>; isError?: boolean };

const text = (value: unknown, isError = false): ToolResult => ({
  content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }],
  ...(isError ? { isError: true } : {}),
});

function noWorkspace(root: string): ToolResult | null {
  return fs.existsSync(path.join(root, 'oprim')) ? null : text("No oprim/ workspace found — run 'oprim init' first", true);
}

/** Applies a plan only when it has no problems; the reply always lists problems and warnings. */
function runPlan<R>(plan: Plan<R>): ToolResult {
  if (plan.problems.length > 0) {
    return text({ ok: false, problems: plan.problems, warnings: plan.warnings, written: [] }, true);
  }
  applyPlan(plan);
  return text({ ok: true, ...plan.result, warnings: plan.warnings });
}

export async function createMcpServer(root: string) {
  const { McpServer } = await import('@modelcontextprotocol/server');
  const { z } = await import('zod');

  return () => {
    const server = new McpServer(
      { name: 'oprim', version: pkg.version },
      {
        capabilities: { tools: {} },
        instructions:
          'oprim bets live in oprim/bets/<BET-ID>-<slug>/bet.md; their state is the frontmatter. Use these tools to create, ' +
          'update and close bets instead of editing IDs, lanes, ranks or folders by hand. Everything still works with plain file edits.',
      }
    );

    server.registerTool(
      'create_bet',
      {
        description:
          'Create a bet with the next free BET ID. A decided bet goes to the end of the backlog lane and needs a kill criterion; an exploring bet stays off the board.',
        inputSchema: z.object({
          title: z.string().describe('Verb + object, e.g. "Improve bet naming for scannability"'),
          status: z.enum(['decided', 'exploring']),
          why_now: z.string().optional(),
          alternatives: z.string().optional(),
          expected_outcomes: z.string().optional(),
          kill_criteria: z.string().optional().describe('Required for a decided bet'),
          owner: z.string().optional(),
          review_date: z.string().optional().describe('YYYY-MM-DD'),
          door: z.enum(['2-way', '1-way']).optional(),
          blocked_by: z.array(z.string()).optional(),
          pdrs: z.array(z.string()).optional(),
        }),
      },
      async (args) => noWorkspace(root) ?? runPlan(planCreateBet(root, args))
    );

    server.registerTool(
      'update_bet',
      {
        description:
          "Change an open bet's state — status (decided ↔ exploring), lane, rank or blocked_by — by editing only its bet.md frontmatter. Moving lanes without a rank puts the bet at the end of that lane. Use close_bet to close.",
        inputSchema: z.object({
          id: z.string().describe('e.g. BET-042'),
          status: z.string().optional(),
          lane: z.string().optional(),
          rank: z.number().int().optional(),
          blocked_by: z.array(z.string()).optional(),
        }),
      },
      async (args) => noWorkspace(root) ?? runPlan(planUpdateBet(root, args))
    );

    server.registerTool(
      'close_bet',
      {
        description:
          "Close a bet: for done, fold its specs/<capability>/spec.md deltas into oprim/specs/; set status, drop lane/rank, and move it to oprim/bets/_closed/. Writes nothing if a delta can't fold. Unchecked tasks are a warning.",
        inputSchema: z.object({
          id: z.string(),
          status: z.enum(['done', 'killed']),
        }),
      },
      async (args) => noWorkspace(root) ?? runPlan(planCloseBet(root, args))
    );

    server.registerTool(
      'status',
      {
        description: 'The sequencing board: lanes with ranked bets and blockers, WIP limits, and exploring bets. Same as `oprim status --json`.',
        inputSchema: z.object({}),
      },
      async () => noWorkspace(root) ?? text(statusJson(root))
    );

    server.registerTool(
      'validate',
      {
        description: 'Run every oprim validate check. Same as `oprim validate --json`. Failing checks are data, not a tool error.',
        inputSchema: z.object({}),
      },
      async () => noWorkspace(root) ?? text({ checks: runValidateChecks(root) })
    );

    server.registerTool(
      'measure',
      {
        description:
          "Generate a bet's metric definitions from its outcomes: block and run them (Amplitude / BigQuery, when credentials are set). Writes measurements/ under the bet.",
        inputSchema: z.object({
          id: z.string(),
          dry_run: z.boolean().optional().describe('Generate definition files only'),
        }),
      },
      async (args) => {
        const missing = noWorkspace(root);
        if (missing) return missing;
        const outcome = await runMeasurement(root, args.id, { dryRun: args.dry_run });
        return outcome.ok ? text(outcome) : text(outcome, true);
      }
    );

    return server;
  };
}

export function mcpCommand(): Command {
  return new Command('mcp')
    .description('Run the oprim MCP server over stdio (for agents; configured by oprim init/update)')
    .action(async () => {
      const root = process.cwd();
      const factory = await createMcpServer(root);
      const { serveStdio } = await import('@modelcontextprotocol/server/stdio');
      serveStdio(factory);
    });
}
