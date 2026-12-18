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

// BET-085 / BET-086 — the frontmatter is the bet's whole state: status (exploring | decided | done |
// killed), lane (now | next | later | backlog) and rank (lower first, sparse: 10, 20, 30 …) for a
// decided bet, blocked_by, and optionally the measurement contract as outcomes:. A decided bet
// needs a filled-in kill criterion; KPI reviews are appended under ## Outcome.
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

## Outcome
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
