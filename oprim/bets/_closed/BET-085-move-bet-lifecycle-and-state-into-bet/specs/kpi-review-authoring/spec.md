## MODIFIED Requirements

### Requirement: Post-review workflow SHALL update the bet decision with an Outcomes section
After a KPI review is written, the workflow SHALL add or update an `## Outcomes` section on `primer/bets/BET-NNN/bet.md` summarizing each metric as baseline → actual (target) with status, and linking to the review artifact path.

#### Scenario: Bet decision gains Outcomes after review
- **WHEN** a KPI review is completed for BET-NNN
- **THEN** `bet.md` contains an `## Outcomes` section with per-metric summaries and a link to `primer/reviews/YYYY-MM-DD-BET-NNN-kpi.md`

## REMOVED Requirements

### Requirement: oprim-review SHALL fill in OKF frontmatter when the workspace has opted in
