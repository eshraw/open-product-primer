## MODIFIED Requirements

### Requirement: /oprim:start-day and /oprim:plan-week SHALL work from STATE.md, the portfolio view and the inbox, with calendar and chat optional
Both workflows SHALL read `STATE.md`, the open items in `inbox.md` and `oprim ovw --portfolio --json` (falling back to `oprim status --json` for the portfolio's own board if the view is unavailable), and SHALL update `STATE.md` sections `Focus`, `In progress`, `Blockers` and `Last commands`. They SHALL use calendar or Slack MCP tools only if such tools are available in the session and SHALL complete normally when none are.

#### Scenario: No MCP servers
- **GIVEN** a session with no calendar or Slack tools
- **WHEN** the user runs `/oprim:start-day`
- **THEN** it produces a day plan from STATE.md, inbox and boards, and updates `STATE.md`
- **AND** it does not report an error about missing integrations

#### Scenario: Calendar available
- **GIVEN** a calendar MCP tool is available
- **WHEN** the user runs `/oprim:plan-week`
- **THEN** the plan includes the week's meetings alongside board items
