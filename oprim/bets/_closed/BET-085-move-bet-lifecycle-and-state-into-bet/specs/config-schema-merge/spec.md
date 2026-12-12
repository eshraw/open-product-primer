## MODIFIED Requirements

### Requirement: oprim/config.yaml SHALL support a context block and per-artifact rules
The system SHALL support a `context:` free-text field and a `rules:` object with optional per-artifact keys (`bet`, `pdr`, `spec`, `review`) in `oprim/config.yaml`. Both SHALL default to empty when not set by the user.

#### Scenario: Context and rules present in a fresh init
- **WHEN** a user runs `oprim init`
- **THEN** the generated `oprim/config.yaml` includes an empty `context:` field and an empty `rules:` object

#### Scenario: Generated bet content honors rules.bet
- **WHEN** `oprim/config.yaml` has a non-empty `rules.bet` value and a user creates a new bet
- **THEN** the bet-authoring skill includes that rule's guidance in the generated `bet.md` content

#### Scenario: Empty rules produce unchanged behavior
- **WHEN** `rules:` is empty or absent
- **THEN** bet/PDR/spec/review generation behaves exactly as it did before this capability existed
