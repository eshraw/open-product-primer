## Requirements

### Requirement: Criteria scanner uses oprim/bets/ and excludes archived
`scanCriteriaForSourceType` SHALL read from `oprim/bets/` (not `primer/bets/`) and SHALL skip the `_closed/` entry, so closed bets do not affect credential requirement detection.

#### Scenario: Active bet with amplitude criteria triggers credential check
- **WHEN** `oprim/bets/BET-007/criteria.yaml` contains a metric with `source.type: amplitude`
- **THEN** `scanCriteriaForSourceType(root, 'amplitude')` returns `true` and validate warns if `AMPLITUDE_API_KEY` is unset

#### Scenario: Closed bet with amplitude criteria does not trigger credential check
- **WHEN** `oprim/bets/_closed/BET-002/criteria.yaml` contains a metric with `source.type: amplitude`
- **THEN** `scanCriteriaForSourceType(root, 'amplitude')` returns `false` (assuming no active bet has amplitude metrics)

#### Scenario: No active bets have bigquery criteria
- **WHEN** no `criteria.yaml` in `oprim/bets/BET-XXX/` contains a bigquery metric
- **THEN** `scanCriteriaForSourceType(root, 'bigquery')` returns `false` and validate notes `GOOGLE_APPLICATION_CREDENTIALS` is not required
