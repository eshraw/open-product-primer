import { describe, it, expect } from 'vitest';
import { configTemplate, noteMinimalFrontmatter, betTemplate } from '../lib/templates';
import { parseBetFile } from '../lib/bets';

describe('configTemplate', () => {
  it('has no okf key (BET-085 dropped OKF) and carries the WIP limit', () => {
    const content = configTemplate('my-project', true, false);
    expect(content).not.toContain('okf');
    expect(content).toContain('sequencing:\n  wip_limits:\n    now: 2');
  });

  it('renders an empty context field', () => {
    const content = configTemplate('my-project', true, false);
    expect(content).toContain('context: ""');
  });

  it('renders an empty rules object', () => {
    const content = configTemplate('my-project', true, false);
    expect(content).toContain('rules: {}');
  });

  it('renders an active remote_context key with empty sources', () => {
    const content = configTemplate('my-project', true, false);
    expect(content).toContain('remote_context:\n  enabled: false\n  sources: []');
  });

  it('renders the given spec_framework value under integrations', () => {
    const content = configTemplate('my-project', true, false, 'native');
    expect(content).toContain('integrations:');
    expect(content).toContain('  spec_framework: native');
  });

  it('defaults spec_framework to openspec when openspec is enabled and no value is given', () => {
    const content = configTemplate('my-project', true, false);
    expect(content).toContain('  spec_framework: openspec');
  });

  it('defaults spec_framework to none when openspec is disabled and no value is given', () => {
    const content = configTemplate('my-project', false, false);
    expect(content).toContain('  spec_framework: none');
  });
});

describe('betTemplate', () => {
  it('starts with the four state keys and has no Decision line', () => {
    const { frontmatter, body } = parseBetFile(betTemplate);
    expect(frontmatter).toEqual({ status: 'decided', lane: 'backlog', rank: 10, blocked_by: [] });
    expect(body.startsWith('# Decision: BET-XXX')).toBe(true);
    expect(body).not.toMatch(/^- Decision:/m);
  });
});

describe('noteMinimalFrontmatter', () => {
  it('renders a 4-field frontmatter block with no description field', () => {
    const block = noteMinimalFrontmatter('<Note title>');
    expect(block.startsWith('---\n')).toBe(true);
    expect(block).toContain('type: note');
    expect(block).toContain('title: "<Note title>"');
    expect(block).toContain('tags:');
    expect(block).toContain('timestamp:');
    expect(block).not.toContain('description:');
    expect(block.trimEnd().endsWith('---')).toBe(true);
  });
});
