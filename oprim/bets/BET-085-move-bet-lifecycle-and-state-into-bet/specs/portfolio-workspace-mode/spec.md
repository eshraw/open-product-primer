## MODIFIED Requirements

### Requirement: Portfolio workspaces SHALL force spec_framework to none
`oprim init --mode portfolio` SHALL write `integrations.spec_framework: none` without prompting for a framework. `oprim doctor` and `oprim validate` SHALL report a required failure when `mode: portfolio` is combined with any other `spec_framework` value, or when any `oprim/bets/*/specs/` directory exists in a portfolio workspace.

#### Scenario: No framework prompt in portfolio init
- **WHEN** the user runs `oprim init --mode portfolio`
- **THEN** no spec framework prompt is shown
- **AND** `oprim/config.yaml` contains `spec_framework: none`

#### Scenario: Spec framework edited back on
- **GIVEN** a portfolio workspace whose config was edited to `spec_framework: native`
- **WHEN** `oprim validate` runs
- **THEN** it reports a required failure `portfolio: spec_framework must be none (portfolio workspaces never hold specs — see PDR-001)`

## REMOVED Requirements

### Requirement: Portfolio scaffold files SHALL honour the OKF frontmatter setting
