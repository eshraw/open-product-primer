// BET-088 — committed, project-level MCP config for each agent that can use the oprim MCP server.
//
// INV-MCP-04: only the `oprim` server entry is ever added or refreshed. Every other server, key
// and table is left as it was; a file that cannot be parsed is reported and never rewritten.
import * as fs from 'fs';
import * as path from 'path';
import type { Check } from './integrity';
import { readAgentsFromConfig } from './detect';

export const MCP_SERVER_NAME = 'oprim';
export const MCP_COMMAND = 'npx';
export const MCP_ARGS = ['-y', '@open-product-primer/cli', 'mcp'];

type JsonTarget = { kind: 'json'; file: string };
type TomlTarget = { kind: 'toml'; file: string };
type McpTarget = JsonTarget | TomlTarget;

/** Where each agent reads project-level MCP servers. Agents not listed have no MCP config here. */
export const MCP_TARGETS: Record<string, McpTarget> = {
  claude: { kind: 'json', file: '.mcp.json' },
  cursor: { kind: 'json', file: '.cursor/mcp.json' },
  gemini: { kind: 'json', file: '.gemini/settings.json' },
  // Codex reads project `.codex/config.toml` only once the project is trusted.
  codex: { kind: 'toml', file: '.codex/config.toml' },
};

export type McpConfigAction = 'created' | 'updated' | 'unchanged' | 'error';

export interface McpConfigResult {
  agent: string;
  file: string;
  action: McpConfigAction;
  message?: string;
}

const isMap = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

// ─── JSON (.mcp.json, .cursor/mcp.json, .gemini/settings.json) ──────────────

function mergeJson(existing: string | null): { content: string } | { error: string } {
  let doc: Record<string, unknown> = {};
  let indent: string | number = 2;
  if (existing !== null && existing.trim() !== '') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(existing);
    } catch (e) {
      return { error: `not valid JSON (${(e as Error).message}) — left unchanged` };
    }
    if (!isMap(parsed)) return { error: 'not a JSON object — left unchanged' };
    if (parsed.mcpServers !== undefined && !isMap(parsed.mcpServers)) {
      return { error: 'mcpServers is not an object — left unchanged' };
    }
    doc = parsed;
    indent = existing.match(/^([ \t]+)"/m)?.[1] ?? 2;
  }
  const servers = isMap(doc.mcpServers) ? doc.mcpServers : {};
  const current = isMap(servers[MCP_SERVER_NAME]) ? (servers[MCP_SERVER_NAME] as Record<string, unknown>) : {};
  // Refresh command/args; keep any other key the user set on the oprim entry (env, timeout, …).
  servers[MCP_SERVER_NAME] = { ...current, command: MCP_COMMAND, args: [...MCP_ARGS] };
  doc.mcpServers = servers;
  return { content: JSON.stringify(doc, null, indent) + '\n' };
}

function jsonHasEntry(content: string): boolean {
  try {
    const doc = JSON.parse(content);
    const entry = isMap(doc) && isMap(doc.mcpServers) ? doc.mcpServers[MCP_SERVER_NAME] : undefined;
    return isMap(entry) && entry.command === MCP_COMMAND && JSON.stringify(entry.args) === JSON.stringify(MCP_ARGS);
  } catch {
    return false;
  }
}

// ─── TOML (.codex/config.toml) ──────────────────────────────────────────────
//
// A text-level edit of one table, in the spirit of config-merge.ts: no TOML dependency, and no
// line outside `[mcp_servers.oprim]` is ever reformatted.

const TOML_HEADER = /^\s*\[\s*mcp_servers\s*\.\s*(?:oprim|"oprim"|'oprim')\s*\]\s*(?:#.*)?$/;
const TOML_ANY_HEADER = /^\s*\[/;
const tomlCommand = `command = ${JSON.stringify(MCP_COMMAND)}`;
const tomlArgs = `args = [${MCP_ARGS.map((a) => JSON.stringify(a)).join(', ')}]`;

function mergeToml(existing: string | null): { content: string } {
  const text = existing ?? '';
  const lines = text === '' ? [] : text.replace(/\r?\n$/, '').split(/\r?\n/);
  const start = lines.findIndex((l) => TOML_HEADER.test(l));

  if (start === -1) {
    const block = [`[mcp_servers.${MCP_SERVER_NAME}]`, tomlCommand, tomlArgs];
    const sep = lines.length > 0 && lines[lines.length - 1].trim() !== '' ? [''] : [];
    return { content: [...lines, ...sep, ...block].join('\n') + '\n' };
  }

  let end = lines.findIndex((l, i) => i > start && TOML_ANY_HEADER.test(l));
  if (end === -1) end = lines.length;
  const body = lines.slice(start + 1, end);

  // Replace `command`/`args` (a multi-line array ends at the line holding its closing `]`).
  const out: string[] = [];
  let sawCommand = false;
  let sawArgs = false;
  for (let i = 0; i < body.length; i++) {
    const line = body[i];
    if (/^\s*command\s*=/.test(line)) {
      out.push(tomlCommand);
      sawCommand = true;
    } else if (/^\s*args\s*=/.test(line)) {
      out.push(tomlArgs);
      sawArgs = true;
      if (line.includes('[') && !line.includes(']')) {
        while (i + 1 < body.length && !body[i].includes(']')) i++;
      }
    } else {
      out.push(line);
    }
  }
  const insertAt = 0;
  const additions = [...(sawCommand ? [] : [tomlCommand]), ...(sawArgs ? [] : [tomlArgs])];
  out.splice(insertAt, 0, ...additions);

  const merged = [...lines.slice(0, start + 1), ...out, ...lines.slice(end)];
  return { content: merged.join('\n') + '\n' };
}

function tomlHasEntry(content: string): boolean {
  const lines = content.split(/\r?\n/);
  const start = lines.findIndex((l) => TOML_HEADER.test(l));
  if (start === -1) return false;
  let end = lines.findIndex((l, i) => i > start && TOML_ANY_HEADER.test(l));
  if (end === -1) end = lines.length;
  const body = lines.slice(start + 1, end).map((l) => l.trim());
  return body.includes(tomlCommand) && body.includes(tomlArgs);
}

// ─── Public API ─────────────────────────────────────────────────────────────

/** Agents (of those given) that have a project-level MCP config target. */
export function mcpAgents(agents: readonly string[]): string[] {
  return agents.filter((a) => a in MCP_TARGETS);
}

/** Adds or refreshes the `oprim` server in each agent's project MCP config. Never throws. */
export function writeMcpConfigs(projectRoot: string, agents: readonly string[]): McpConfigResult[] {
  const results: McpConfigResult[] = [];
  const seen = new Set<string>();
  for (const agent of mcpAgents(agents)) {
    const target = MCP_TARGETS[agent];
    if (seen.has(target.file)) continue;
    seen.add(target.file);
    const abs = path.join(projectRoot, target.file);
    const existing = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf-8') : null;
    const merged = target.kind === 'json' ? mergeJson(existing) : mergeToml(existing);
    if ('error' in merged) {
      results.push({ agent, file: target.file, action: 'error', message: merged.error });
      continue;
    }
    if (existing === merged.content) {
      results.push({ agent, file: target.file, action: 'unchanged' });
      continue;
    }
    try {
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, merged.content, 'utf-8');
      results.push({ agent, file: target.file, action: existing === null ? 'created' : 'updated' });
    } catch (e) {
      results.push({ agent, file: target.file, action: 'error', message: (e as Error).message });
    }
  }
  return results;
}

/** Whether an agent's project MCP config has the current `oprim` entry. */
export function hasMcpEntry(projectRoot: string, agent: string): boolean {
  const target = MCP_TARGETS[agent];
  if (!target) return false;
  const abs = path.join(projectRoot, target.file);
  if (!fs.existsSync(abs)) return false;
  const content = fs.readFileSync(abs, 'utf-8');
  return target.kind === 'json' ? jsonHasEntry(content) : tomlHasEntry(content);
}

/**
 * `oprim validate` — one info check per configured agent with an MCP target. A missing entry is
 * reported but never fails the run, even with --strict: the file format works without MCP (PDR-002).
 */
export function checkMcpConfig(projectRoot: string, checks: Check[]): void {
  let agents: string[] | null = null;
  try {
    agents = readAgentsFromConfig(projectRoot);
  } catch {
    return;
  }
  for (const agent of mcpAgents(agents ?? [])) {
    const file = MCP_TARGETS[agent].file;
    const present = hasMcpEntry(projectRoot, agent);
    checks.push({
      name: `mcp: ${agent} (${file})`,
      pass: present,
      required: false,
      info: true,
      ...(present ? {} : { note: "no oprim MCP server entry — run 'oprim update' to add it (optional)" }),
    });
  }
}
