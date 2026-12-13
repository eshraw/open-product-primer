## Requirements

### Requirement: The system SHALL provide the oprim:archive skill to archive a completed bet
The system SHALL provide an `oprim:archive` skill that accepts a bare bet ID (e.g., `BET-005`), resolves it to its directory under `oprim/bets/` (which may include a slug), sets `status: done` (or `status: killed` when the user is closing a bet that was not built), removes `lane` and `rank` from its frontmatter, and moves the directory to `oprim/bets/_closed/`. If the bet directory contains a `specs/` subdirectory with delta spec files, the skill SHALL fold those deltas into the corresponding `oprim/specs/<capability>/spec.md` current-truth files (matching requirements by `### Requirement:` header text, whitespace-insensitive) before completing the move. If the bet directory contains a `tasks.md` with any unchecked `- [ ]` items, the skill SHALL warn that implementation appears incomplete and prompt the user to confirm before proceeding. Closing a bet SHALL edit only its own `bet.md` (plus the move and any spec folds). The skill has no knowledge of OpenSpec changes.

#### Scenario: Archive a bet with a slug directory
- **WHEN** a user invokes `oprim:archive BET-012` and the directory is `oprim/bets/BET-012-add-title-slugs-to-bet-dirs/`
- **THEN** its `bet.md` frontmatter becomes `status: done` with no `lane`/`rank`, the directory moves to `oprim/bets/_closed/BET-012-add-title-slugs-to-bet-dirs/`, and the skill reports the new path
- **AND** no other bet's file is modified

#### Scenario: Close a bet as killed
- **WHEN** a user invokes `oprim:archive BET-040` and says the bet was killed rather than built
- **THEN** its frontmatter becomes `status: killed`, no spec deltas are folded, and the directory moves to `oprim/bets/_closed/`

#### Scenario: Archive a bet with a legacy non-slug directory
- **WHEN** a user invokes `oprim:archive BET-005` and the directory is `oprim/bets/BET-005/`
- **THEN** the skill moves it to `oprim/bets/_closed/BET-005/` and proceeds normally

#### Scenario: Archive with non-existent bet ID
- **WHEN** the user provides a bet ID that matches no open directory under `oprim/bets/`
- **THEN** the skill reports that the bet was not found (or is already closed) and takes no action

#### Scenario: Archive a bet with spec deltas — deltas merge into current truth
- **WHEN** a user invokes `oprim:archive BET-NNN` and `oprim/bets/BET-NNN…/specs/<capability>/spec.md` exists with delta sections
- **THEN** the skill folds each delta requirement into `oprim/specs/<capability>/spec.md` before moving the bet directory to `oprim/bets/_closed/`

#### Scenario: Archive a bet with no spec deltas — unchanged behavior
- **WHEN** a user invokes `oprim:archive BET-NNN` and no `specs/` directory exists in the bet directory
- **THEN** the skill closes the bet with no merge step attempted

#### Scenario: Two active bets hold deltas against the same capability — later archive wins on overlap
- **WHEN** `BET-010` and `BET-011` both carry a delta for the same requirement in capability `foo`, and `BET-010` is archived first, then `BET-011`
- **THEN** `oprim/specs/foo/spec.md` reflects `BET-010`'s delta after the first archive, and `BET-011`'s delta after the second

#### Scenario: Archive with an incomplete tasks.md warns before proceeding
- **WHEN** `oprim/bets/BET-NNN…/tasks.md` exists with at least one `- [ ]` unchecked item
- **THEN** the skill displays a warning with the count of unchecked tasks and prompts the user to confirm before archiving

#### Scenario: Archive with a fully-checked or absent tasks.md proceeds without warning
- **WHEN** `tasks.md` is absent or every item is checked
- **THEN** the skill archives the bet without an incomplete-implementation warning

### Requirement: oprim:archive SHALL warn if the target bet is referenced by other active bets
Before archiving, the skill SHALL scan the `blocked_by` frontmatter of every other open bet for the target bet ID. If found, the skill SHALL list the dependent bets and prompt the user to confirm. Confirming SHALL NOT edit the dependent bets: a `blocked_by` entry naming a closed bet counts as satisfied.

#### Scenario: Bet referenced in another bet's blocked_by
- **WHEN** the user invokes `oprim:archive BET-005` and open BET-007 has `blocked_by: [BET-005]`
- **THEN** the skill shows a warning listing BET-007 and prompts for confirmation before archiving
- **AND** BET-007's file is left unchanged

#### Scenario: No references found — archive proceeds without warning
- **WHEN** no open bet lists the target in `blocked_by`
- **THEN** the skill archives the bet without showing a dependency warning

### Requirement: oprim:archive SHALL preserve all bet artifacts in the archive location
The move SHALL preserve the complete contents of the bet directory. Nothing SHALL be deleted; only `bet.md` frontmatter and folded current-truth specs are edited.

#### Scenario: Closed bet directory is fully intact
- **WHEN** a bet is archived
- **THEN** `oprim/bets/_closed/BET-NNN…/` contains every file that was in `oprim/bets/BET-NNN…/` before archiving

### Requirement: oprim init and oprim update SHALL install the archive skill, command, hook script, and settings.json entry
Closing a bet is part of the `oprim-why` skill. When `oprim init` or `oprim update` installs for the Claude agent, the installer SHALL write `.claude/skills/oprim-why/`, write the executable `.claude/hooks/on-prompt-submit.sh` and `.claude/hooks/on-stop.sh`, and merge their UserPromptSubmit and Stop entries into `.claude/settings.json` without clobbering existing entries. No archive command file is written.

#### Scenario: Fresh install via oprim init
- **WHEN** a user runs `oprim init` and selects Claude as the agent
- **THEN** `oprim-why` and both hook scripts are present, both hooks are registered in settings.json, and `.claude/commands/` is not created

#### Scenario: Idempotent re-run via oprim update
- **WHEN** a user runs `oprim update` on a project where the hooks are already registered
- **THEN** no duplicate hook entry is added to settings.json

### Requirement: oprim validate SHALL surface the hook and settings.json status
`oprim validate` SHALL include two non-required checks for the Claude agent:
1. `.claude/hooks/on-skill-archive.sh` exists — fix hint: "Run 'oprim update' to install"
2. `.claude/settings.json` PostToolUse hook is registered — fix hint: "Run 'oprim update' to register the hook"

#### Scenario: Validate reports hook missing after manual deletion
- **WHEN** `.claude/hooks/on-skill-archive.sh` has been deleted
- **THEN** `oprim validate` shows a yellow `○` warning for that check

### Requirement: A PostToolUse hook SHALL prompt co-archival of the linked bet when an openspec archive skill runs
The system SHALL register a `PostToolUse` hook on the `Skill` tool in `.claude/settings.json`. When the hook detects that the skill name matches `opsx:archive` or `openspec-archive-change`, it SHALL inject a message into Claude's context instructing it to check the archived change's `proposal.md` `## Context` section for a Bet ID and invoke `oprim:archive` for that bet if one is found.

#### Scenario: opsx:archive runs on a change linked to a bet — hook triggers co-archival
- **WHEN** the `opsx:archive` or `openspec-archive-change` skill completes
- **THEN** the PostToolUse hook fires and Claude is prompted to check the archived change for a linked bet ID and invoke `oprim:archive` if one is present

#### Scenario: opsx:archive runs on a change with no linked bet — hook fires but no bet action taken
- **WHEN** the `opsx:archive` or `openspec-archive-change` skill completes and the archived proposal has no Bet ID in `## Context`
- **THEN** Claude sees the hook prompt, finds no bet ID, and takes no bet-related action

#### Scenario: Hook does not fire for non-archive skills
- **WHEN** the `Skill` tool runs any skill other than `opsx:archive` or `openspec-archive-change`
- **THEN** the hook exits without output and no bet-related prompt is injected
