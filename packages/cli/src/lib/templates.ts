export function configTemplate(
  projectName: string,
  openspecEnabled: boolean,
  graphifyEnabled: boolean,
  specFramework: string = openspecEnabled ? 'openspec' : 'none'
): string {
  return `version: 1
project:
  name: "${projectName}"
agents: []
claude_mods: []
integrations:
  openspec:
    enabled: ${openspecEnabled}
    changes_dir: openspec/changes
  graphify:
    enabled: ${graphifyEnabled}
    graph_dir: graphify-out
  spec_framework: ${specFramework}
measurement:
  amplitude:
    enabled: false
  bigquery:
    enabled: false
    metabase_url: null
sequencing:
  wip_limits:
    now: 2
context: ""
rules: {}
remote_context:
  enabled: false
  sources: []
`;
}

// Minimal frontmatter for notes (until BET-086 folds notes into bet.md).
export function noteMinimalFrontmatter(titleHint: string): string {
  return `---
type: note
title: "${titleHint}"
tags: []
timestamp: YYYY-MM-DDTHH:MM:SSZ
---

`;
}

export const pdrTemplate = `# PDR-XXX: <Decision title>

## Status
Proposed | Accepted | Deprecated | Superseded by PDR-YYY

## Context
<What forced this decision?>

## Decision
<Clear statement of what is decided>

## Alternatives considered
- <Alternative A and why rejected>
- <Alternative B and why rejected>

## Consequences
- Positive: <...>
- Trade-offs: <...>
- Follow-ups: <...>

## Evidence
- <Research link>
- <Data link>

## Related
- Bets: <BET-IDs>
- OpenSpec: <change paths>
- Supersedes: <PDR-ID or none>
`;

// BET-085 — the frontmatter is the bet's whole state: status (decided | done | killed), lane
// (now | next | later | backlog), rank (lower first, sparse: 10, 20, 30 …) and blocked_by.
export const betTemplate = `---
status: decided
lane: backlog
rank: 10
blocked_by: []
---
# Decision: BET-XXX <Bet title>
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: YYYY-MM-DD
- Owner: <name>
- Review date: YYYY-MM-DD

## Why now
- <prioritization rationale>

## Alternatives considered
- <alternative + reason>

## Expected outcomes
- <metric: baseline -> target in timeframe>

## Kill criteria / rollback trigger
- <condition and action>

## Links
- PDRs: <PDR-IDs>
- OpenSpec change: <path once promoted>
`;

export const noteTemplate = `# Note: <Note title>

<Capture the observation, idea, or connection while it's fresh.>

## Bets
- <BET-IDs this note relates to, or "None">
`;

export const criteriaTemplate = `metrics:
  - id: metric_id
    name: "Metric name"
    baseline: 0.00
    target: 0.00
    timeframe: "30 days post-launch"
    launch_date: "YYYY-MM-DD"
    source:
      type: amplitude
      definition:
        event: event_name
        aggregation: unique_users
        denominator_event: null
    segment: null
`;

export const discoveryTemplate = `# Discovery: BET-XXX <Bet title>

## Problem Framing
- **Problem statement**: <What problem are we solving and for whom?>
- **Evidence this is real**: <Data, support tickets, user quotes, etc.>
- **Why it matters**: <Business or user impact if left unsolved>

## User Research Signals
- **Research conducted**: <Interviews, surveys, usability tests, etc.>
- **Key findings**: <What did we learn?>
- **Assumptions to validate**: <What are we still unsure about?>

## Competitive Context
- **How others solve this**: <Competitor or adjacent solutions>
- **Our differentiation**: <Why our approach is better or different>
- **Gaps / opportunities**: <What's underserved in the market?>

## Open Questions
- [ ] <Question 1 — what needs to be answered before committing?>
- [ ] <Question 2>
- [ ] <Question 3>
`;

export const kpiReviewTemplate = `# KPI Review: BET-XXX

**Review date:** YYYY-MM-DD
**Reviewed by:** <name>

| Metric | Baseline | Target | Actual | Status |
|--------|----------|--------|--------|--------|
| <metric name> | - | - | - | pending |

## Decision quality
<Did outcomes validate the decision? What would you do differently?>

## Actions
- [ ] Update bet-decision outcome section
- [ ] Update affected PDRs
- [ ] Re-sequence impacted bets
`;
