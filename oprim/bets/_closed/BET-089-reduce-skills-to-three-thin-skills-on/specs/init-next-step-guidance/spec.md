## MODIFIED Requirements

### Requirement: Next-step prompt SHALL specify the agent skill to run
The next-step output SHALL name `oprim-why` as the skill to use in the user's coding agent to create a bet. oprim is agent-native; the CLI does not provide a `bet` command.

#### Scenario: Agent skill referenced in next-step output
- **WHEN** the next-step prompt is rendered after init
- **THEN** it contains `oprim-why`, so the user knows what to use in their agent without consulting docs
