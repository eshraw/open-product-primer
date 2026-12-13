// BET-075 / PDR-001 — portfolio-only scaffold templates. Kept out of lib/templates.ts so the
// product templates' diff stays zero.
import { configTemplate } from '../templates';

/**
 * Product config + `mode: portfolio` (right after `version:`) + `products: []`. The portfolio
 * never holds specs, so spec_framework is always `none`.
 */
export function portfolioConfigTemplate(
  projectName: string,
  openspecEnabled: boolean,
  graphifyEnabled: boolean
): string {
  const base = configTemplate(projectName, openspecEnabled, graphifyEnabled, 'none');
  return base.replace(/^version: 1\n/, 'version: 1\nmode: portfolio\n') + 'products: []\n';
}

const handbookOverviewBody = `# Overview

<!-- Human-written. Every PM workflow loads oprim/handbook/ as context, and products can cite it
     through remote context — keep it to what is true company-wide. -->

## What we do
<one paragraph: the company, its customers, the problem it solves>

## Products
<one line per product; the registry of linked product repos lives in oprim/config.yaml under products:>

## How we work
<planning cadence, who decides what, where decisions are recorded>
`;

const handbookPrinciplesBody = `# Principles

<!-- Product principles every bet in every product is weighed against. Short, opinionated,
     each with the trade-off it settles. -->

1. **<principle>** — <the trade-off it settles, e.g. "we prefer X over Y because...">
`;

const handbookGlossaryBody = `# Glossary

<!-- Shared vocabulary. One term per row; link to the PDR that fixed a definition when there is one. -->

| Term | Meaning |
|---|---|
| <term> | <definition> |
`;

// BET-077 — `oprim/templates/objective.md`. The oprim-portfolio skill checks whether it begins with
// frontmatter to decide whether new objectives carry OKF frontmatter (incl. period and status).
const objectiveBody = `# OBJ-XXX: <Objective title>

## Status
Active

## Period
<e.g. 2027-Q1>

## Key results
- <metric: baseline → target by end of period>

## Rationale
<why this objective, why this period; link the PDR or handbook principle it serves>
`;

export function objectiveTemplate(): string {
  return objectiveBody;
}

export interface PortfolioScaffoldFile {
  /** Path relative to the project root, POSIX separators. */
  path: string;
  content: string;
}

/** Every file the portfolio scaffold writes (never overwriting) on top of the product scaffold. */
export function portfolioScaffoldFiles(): PortfolioScaffoldFile[] {
  return [
    { path: 'oprim/handbook/overview.md', content: handbookOverviewBody },
    { path: 'oprim/handbook/principles.md', content: handbookPrinciplesBody },
    { path: 'oprim/handbook/glossary.md', content: handbookGlossaryBody },
    { path: 'oprim/objectives/.gitkeep', content: '' },
    { path: 'oprim/templates/objective.md', content: objectiveTemplate() },
    // Written by oprim-portfolio's delegate step; outside oprim/, so never exported. STATE.md,
    // inbox.md and wiki/ belong to the PM copilot's pm/ (@open-product-primer/pm, BET-092).
    { path: 'outputs/handoffs/.gitkeep', content: '' },
  ];
}
