## Requirements

### Requirement: A bet SHALL support an optional discovery.md artifact
Each bet directory MAY contain a `discovery.md` file co-located with `bet.md`. When present, it SHALL follow the structured template covering problem framing, user research signals, competitive context, and open questions.

#### Scenario: Discovery file present in a bet directory
- **WHEN** `oprim/bets/BET-NNN/discovery.md` exists
- **THEN** the file is treated as the discovery record for that bet and is accessible alongside the decision record

#### Scenario: Discovery file absent from a bet directory
- **WHEN** `oprim/bets/BET-NNN/discovery.md` does not exist
- **THEN** no error or failure occurs — discovery is optional

### Requirement: oprim init SHALL write a discovery.md template to oprim/templates/
The system SHALL write a `discovery.md` starter template to `oprim/templates/discovery.md` during `oprim init`, enabling teams to customize the structure.

#### Scenario: Init writes discovery template
- **WHEN** a user runs `oprim init`
- **THEN** `oprim/templates/discovery.md` is written (or refreshed) with the default discovery template structure
