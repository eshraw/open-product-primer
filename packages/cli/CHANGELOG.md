# Changelog

All notable changes to `@open-product-primer/cli` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Development arc (0.x)

oprim started in May 2026 as a minimal CLI to give product decisions a home in a repo. The 0.1.x releases established the core commands (`init`, `update`, `doctor`, `measure`), agent skill installation for Claude Code and Cursor, and settled on `oprim` as the canonical alias. The workspace directory was initially named `primer/`; 0.2.0 renamed it to `oprim/` in a deliberate breaking change to unify the branding, and shipped `oprim migrate` for existing repos alongside a `discovery.md` template for problem-framing before a bet is written.

The 0.3.x–0.4.x cycle added the sequencing lifecycle. `oprim sequence` produced a Markdown board view from `sequence.yaml`. The bet archival workflow arrived in 0.4.0 — the `oprim:archive` skill, coordinated `UserPromptSubmit` and `Stop` hooks that bridge oprim archival with OpenSpec change archival, and doctor checks to verify the hooks are installed correctly.

Multi-agent support expanded through 0.5.x–0.6.x. Codex (via `AGENTS.md`) and Gemini CLI (via `GEMINI.md`) joined Claude Code and Cursor as supported agents, with oprim workflow instructions written inline between delimiters so `oprim update` can refresh them without touching surrounding content. Poolside AI support followed in 0.13.0. The KPI measurement pipeline (`oprim measure`) reached a stable form, integrating Amplitude and BigQuery for criteria-contract evaluation.

The 0.7.x–0.14.x releases focused on reliability and first-run experience. The `on-prompt-submit.sh` and `on-stop.sh` hooks were rewritten in pure bash, eliminating a python3 subprocess dependency. `oprim ovw` was added to give a live board summary without opening the YAML. Doctor gained integrity checks: sequence validity, archived-bet exclusion, and skill version verification. The onboarding flow was tightened so a developer running `oprim init` for the first time reaches their first bet in fewer steps.

1.0.0 marks the point where the core loop — bet → sequence → promote → ship → archive — is stable enough for external use without active guidance from the project authors.

## [4.1.0](https://github.com/eshraw/open-product-primer/compare/cli-v4.0.1...cli-v4.1.0) (2026-12-24)


### Features

* add an opt-in modules layout for specs (BET-103) ([dde4dcf](https://github.com/eshraw/open-product-primer/commit/dde4dcff8c9c141d397efc7e7f894f06c1f02c52))
* match requirements by ID and stop spec folds from losing content (BET-102) ([01c03f3](https://github.com/eshraw/open-product-primer/commit/01c03f326d182d3b3a42aefd0ed1224f204e63be))

## [4.0.1](https://github.com/eshraw/open-product-primer/compare/cli-v4.0.0...cli-v4.0.1) (2026-12-18)


### Bug Fixes

* update CLI README to the current command surface and point oprim-pm's homepage at its own README ([ddf161c](https://github.com/eshraw/open-product-primer/commit/ddf161c0d9fd11b8ef640d8613dc385bee460cf6))

## [4.0.0](https://github.com/eshraw/open-product-primer/compare/cli-v3.0.0...cli-v4.0.0) (2026-12-18)


### ⚠ BREAKING CHANGES

* the CLI is published as `oprim` and the PM copilot as `oprim-pm`. Install with `npm i -g oprim`. The old @open-product-primer/* packages will be deprecated, not unpublished.
* move CLI and pm to nodenext module resolution (BET-098)
* `oprim update` on a workspace without `spec_framework` now writes `native` instead of `none` and installs the oprim-how skill.
* projects with bigquery metrics must install the SDK
* oprim no longer installs the PM daily-loop, comms or reviewer-persona skills, and `oprim init --mode portfolio` no longer creates STATE.md, inbox.md or wiki/. Existing files are left in place. Install @open-product-primer/pm and run `oprim-pm init --adopt-root-files`.
* `oprim init` no longer prompts. Use --advanced to choose the spec framework, agents or Claude mods interactively.
* oprim doctor, ovw, list, show, migrate and claude-mods are removed. Use oprim validate (with --ci in CI), oprim status [ID] [--portfolio], oprim init to upgrade a workspace, and
* /oprim:* commands and the per-workflow oprim-* skills are gone; use oprim-why, oprim-how or oprim-portfolio. Project workflow overrides in oprim/workflows/ are no longer read; move custom guidance to rules.why / rules.how / rules.portfolio.
* ship an MCP server for deterministic operations (BET-088)
* oprim/notes/, oprim/reviews/ and bet criteria.yaml are no longer read; run `oprim migrate` then `oprim update`.
* bet state moves into mandatory bet.md frontmatter (status, lane, rank, blocked_by). sequence.yaml, sequence-view.md, decisions-view.md, the view scripts, index.md and OKF frontmatter are removed. Run `oprim migrate`, then `oprim update`. Remote v3 sources stay readable (read-only) until they migrate; that support will be removed later.

### Features

* add invariants to the spec workflow (BET-087) ([45302ce](https://github.com/eshraw/open-product-primer/commit/45302cee2b485957e011fac5755d4ededab34d47))
* fold notes, criteria and reviews into bet.md (BET-086) ([a5e4259](https://github.com/eshraw/open-product-primer/commit/a5e4259b5011da832378a1d8ff1eeed3d8665573))
* make measurement sources pluggable (BET-093) ([4b39082](https://github.com/eshraw/open-product-primer/commit/4b39082ac25f31806d771473ce05803b47fbbb48))
* make native specs the default spec framework (BET-096) ([a41d3c2](https://github.com/eshraw/open-product-primer/commit/a41d3c2db32c241c01d8036d57a6d00a7a4e6cdf))
* make oprim init ask zero questions by default (BET-091) ([d9c482d](https://github.com/eshraw/open-product-primer/commit/d9c482dec8043cdfd0071cb6ecb42502cc353ce8))
* move bet lifecycle and state into bet.md frontmatter (BET-085) ([dbd98d9](https://github.com/eshraw/open-product-primer/commit/dbd98d9391f25fb644bd0ad312f92e4b43d475c8))
* reduce skills to three thin skills on one format (BET-089) ([90cf3ca](https://github.com/eshraw/open-product-primer/commit/90cf3cad8372ca556428f79967a345c63e366898))
* reduce the CLI to setup, status and CI (BET-090) ([346b670](https://github.com/eshraw/open-product-primer/commit/346b670e27a6cae2b84ea39f3c1cc05a59b26507))
* rename npm packages to oprim and oprim-pm (BET-101) ([dcb0ead](https://github.com/eshraw/open-product-primer/commit/dcb0ead122b3525346b68c854bd83456734d92e2))
* ship an MCP server for deterministic operations (BET-088) ([661256a](https://github.com/eshraw/open-product-primer/commit/661256a5bf95cac8c04217ae98bd27cc07a4d4c7))
* split the PM copilot out of portfolio mode (BET-092) ([57fd944](https://github.com/eshraw/open-product-primer/commit/57fd944ed86592aeb671e7ebc9519b7913e3122e))


### Bug Fixes

* move CLI and pm to nodenext module resolution (BET-098) ([6b2281e](https://github.com/eshraw/open-product-primer/commit/6b2281e3149c165f2f5d1a9c2427ebb45adb3b01))

## [3.0.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.14.0...cli-v3.0.0) (2026-11-22)


### ⚠ BREAKING CHANGES

* portfolio mode

### Features

* add objectives and links to bet ([4c943f9](https://github.com/eshraw/open-product-primer/commit/4c943f9c4e47ae8e1aa2c5d5ad4e1e7909dbfbf4))
* add pm workflows ([bee390e](https://github.com/eshraw/open-product-primer/commit/bee390e51327239ff112337026965790b6987b80))
* cross product portfolio view ([d5b1ad2](https://github.com/eshraw/open-product-primer/commit/d5b1ad2e3fc396e67d921b750673e7059e940a7f))
* delegate bets to product workspace ([bff84d0](https://github.com/eshraw/open-product-primer/commit/bff84d0ca8f20b748b6cccfe7d01f683cfd87047))
* link products ([ba5dc26](https://github.com/eshraw/open-product-primer/commit/ba5dc263bdc86240cb90abf2fbf2c4c108a61438))
* portfolio mode ([72f0142](https://github.com/eshraw/open-product-primer/commit/72f014287c9444c9161eca6c783ac7442651a10e))
* reviewr personas ([39f4938](https://github.com/eshraw/open-product-primer/commit/39f4938c74ad8e572481a4f2b5bbdc010ea0b019))


### Bug Fixes

* fold data loss and legacy specs ([99a69a6](https://github.com/eshraw/open-product-primer/commit/99a69a6e8869821ac20003caf12805568deb74b4))

## [2.14.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.13.0...cli-v2.14.0) (2026-09-21)


### Features

* improve current mods ux ([6fca180](https://github.com/eshraw/open-product-primer/commit/6fca18038ae846b8c0000428030403da36b73555))
* improve current mods ux ([4c10662](https://github.com/eshraw/open-product-primer/commit/4c106624dc4c19e4b8b8a707bbcbc2681e231cec))

## [2.13.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.12.1...cli-v2.13.0) (2026-09-21)


### Features

* cross-bet conflict mod ([a71e98b](https://github.com/eshraw/open-product-primer/commit/a71e98b62b9330fe6cedbcaee10b7734de4eea4a))

## [2.12.1](https://github.com/eshraw/open-product-primer/compare/cli-v2.12.0...cli-v2.12.1) (2026-09-18)


### Bug Fixes

* mods mechanisms ([28392ae](https://github.com/eshraw/open-product-primer/commit/28392ae293744546fb0d287ee92c1023a156bac9))
* mods mechanisms ([e5ca849](https://github.com/eshraw/open-product-primer/commit/e5ca849e83428d068c4e1099561e2bfb627e578f))

## [2.12.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.11.0...cli-v2.12.0) (2026-09-18)


### Features

* function hook migration ([78bd4c5](https://github.com/eshraw/open-product-primer/commit/78bd4c5cad75cd3116e515bac6f76b0572631b1e))

## [2.11.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.10.0...cli-v2.11.0) (2026-09-17)


### Features

* first mod + install ([3f25c22](https://github.com/eshraw/open-product-primer/commit/3f25c22565c43507d4ace770342e36763410f32d))

## [2.10.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.9.0...cli-v2.10.0) (2026-08-24)


### Features

* add deepseek harness skill creation ([8d8806c](https://github.com/eshraw/open-product-primer/commit/8d8806c34e89ae3592eea4fd5d6c106c85d73f6f))

## [2.9.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.8.0...cli-v2.9.0) (2026-08-20)


### Features

* add commands ([f8d915b](https://github.com/eshraw/open-product-primer/commit/f8d915b5bad6e067fe588d455a71d3fee3b30e87))
* add commands ([25a96ba](https://github.com/eshraw/open-product-primer/commit/25a96ba83fb8dfdec8f35f719817b8a478d2177b))

## [2.8.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.7.0...cli-v2.8.0) (2026-08-18)


### Features

* add explore and reconcile commands ([bab9058](https://github.com/eshraw/open-product-primer/commit/bab9058ec63e23f4ba433f6b29abf1df84cc9f2c))

## [2.7.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.6.0...cli-v2.7.0) (2026-08-18)


### Features

* add kimi support ([27ae417](https://github.com/eshraw/open-product-primer/commit/27ae4173eca8220d888358e97ef9a41050d2d0b1))
* add kimi support and qol improvement for the sequencing ([2e51e23](https://github.com/eshraw/open-product-primer/commit/2e51e239e2ce3ca9cfc19efcab78fcc0839cc0e1))
* add qwen support ([a59d428](https://github.com/eshraw/open-product-primer/commit/a59d42867b63f78dae9329c9bc13f99fdf9af519))

## [2.6.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.5.1...cli-v2.6.0) (2026-08-17)


### Features

* add mistral vibe support ([8291981](https://github.com/eshraw/open-product-primer/commit/8291981468ebd5ce67afb663b7f1fd0a5905535f))

## [2.5.1](https://github.com/eshraw/open-product-primer/compare/cli-v2.5.0...cli-v2.5.1) (2026-08-04)


### Bug Fixes

* install agent test ([83bc4bd](https://github.com/eshraw/open-product-primer/commit/83bc4bdb4125bf170ad1eafb055efc70850a43be))
* install agent test ([4747eca](https://github.com/eshraw/open-product-primer/commit/4747ecaca2d7069870c697419bf1cc64de2e927e))
* remove build block ([6caec9a](https://github.com/eshraw/open-product-primer/commit/6caec9af1f7e91a96655c9f18906e73127c8d855))

## [2.5.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.4.0...cli-v2.5.0) (2026-08-03)


### Features

* add decision view ([7c2a823](https://github.com/eshraw/open-product-primer/commit/7c2a823115ed20ce40c09b464db7000be87c7515))
* set pdr surfacing toggle as yes ([b82badb](https://github.com/eshraw/open-product-primer/commit/b82badb545ab6d86bd789ea7eebbeada3d9b43f6))

## [2.4.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.3.0...cli-v2.4.0) (2026-07-29)


### Features

* example workspace ([f73d807](https://github.com/eshraw/open-product-primer/commit/f73d8076d1ece84c798468630d8fce3d5f1a8e00))

## [2.3.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.2.0...cli-v2.3.0) (2026-07-28)


### Features

* add pending dir ([8e43188](https://github.com/eshraw/open-product-primer/commit/8e431888e8cc777daa0e2a458a818225f6225f9f))
* spec artefacts ([c8b24f9](https://github.com/eshraw/open-product-primer/commit/c8b24f921479eb68fa21e67c6e11d9224916bc04))

## [2.2.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.1.0...cli-v2.2.0) (2026-07-27)


### Features

* declarative schemas for workflows ([c322f11](https://github.com/eshraw/open-product-primer/commit/c322f11af414f1807935c8eaced8806b748a28bf))
* oprim validate ([a3722d0](https://github.com/eshraw/open-product-primer/commit/a3722d0e543b30f872fba2b0adf264975bf0ff78))

## [2.1.0](https://github.com/eshraw/open-product-primer/compare/cli-v2.0.0...cli-v2.1.0) (2026-07-27)


### Features

* remote context management ([693fde8](https://github.com/eshraw/open-product-primer/commit/693fde8112d9a381a3f55563a869511f7dc91725))

## [2.0.0](https://github.com/eshraw/open-product-primer/compare/cli-v1.2.0...cli-v2.0.0) (2026-07-24)


### ⚠ BREAKING CHANGES

* spec workflow

### Features

* 023 & 025 - spec & dir ([43f7057](https://github.com/eshraw/open-product-primer/commit/43f70578eac1bd1c9a5e1bbba05f368b6c3523a3))
* spec workflow ([5e03a9f](https://github.com/eshraw/open-product-primer/commit/5e03a9f68ab3289f87a282f4ade864928194a1c1))

## [1.2.0](https://github.com/eshraw/open-product-primer/compare/cli-v1.1.0...cli-v1.2.0) (2026-07-24)


### Features

* atomic notes ([768a279](https://github.com/eshraw/open-product-primer/commit/768a279ac88c1f2c9fd793e36b1b604f16c9164a))

## [1.1.0](https://github.com/eshraw/open-product-primer/compare/cli-v1.0.0...cli-v1.1.0) (2026-07-23)


### Features

* ofk set up ([5930819](https://github.com/eshraw/open-product-primer/commit/5930819249270b59301bd25df5a11db0ae77823c))

## [1.0.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.14.0...cli-v1.0.0) (2026-07-01)


### ⚠ BREAKING CHANGES

* external readiness for v1

### Features

* external readiness for v1 ([f903507](https://github.com/eshraw/open-product-primer/commit/f903507346ba1b7b39cd83018614e4994b139659))

## [0.14.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.13.0...cli-v0.14.0) (2026-06-30)


### Features

* extend oprim doctor ([89e4895](https://github.com/eshraw/open-product-primer/commit/89e48955b070f441bb9f6e3f528bd055fa678d65))

## [0.13.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.12.0...cli-v0.13.0) (2026-06-29)


### Features

* add poolside agent support ([1c29eba](https://github.com/eshraw/open-product-primer/commit/1c29eba2a48bf4ddff74bbb48881cc59eacd24d1))

## [0.12.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.11.0...cli-v0.12.0) (2026-06-29)


### Features

* add oprim ovw and more contexts to bets ([51c5888](https://github.com/eshraw/open-product-primer/commit/51c58884f587d5dcd569b8fbed82ee09dee2afb5))

## [0.11.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.10.0...cli-v0.11.0) (2026-06-27)


### Features

* improve user first xp ([6f784d8](https://github.com/eshraw/open-product-primer/commit/6f784d8b286ab369e4f70db2efc0fd020d8e8b7a))

## [0.10.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.9.0...cli-v0.10.0) (2026-06-26)


### Features

* improve naming dir ([ae9b28a](https://github.com/eshraw/open-product-primer/commit/ae9b28af915aec9b9c3661ff72a39724c2d0a1d8))

## [0.9.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.8.0...cli-v0.9.0) (2026-06-24)


### Features

* improve sequencing ([c7a4d84](https://github.com/eshraw/open-product-primer/commit/c7a4d84cbdcc63abc6245777c4cd59b55f94d6ed))

## [0.8.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.7.2...cli-v0.8.0) (2026-06-22)


### Features

* replace python3 subprocess calls in on-prompt-submit hook with … ([6514253](https://github.com/eshraw/open-product-primer/commit/6514253e2b9ac2cc2d069f8ed9ac7b9f6643c026))
* replace python3 subprocess calls in on-prompt-submit hook with pure grep/bash ([fa0564d](https://github.com/eshraw/open-product-primer/commit/fa0564df69de5de2403f466637d93f10af8428be))

## [0.7.2](https://github.com/eshraw/open-product-primer/compare/cli-v0.7.1...cli-v0.7.2) (2026-06-22)


### Bug Fixes

* hook regex to identify archive command ([f0a40e0](https://github.com/eshraw/open-product-primer/commit/f0a40e0aaea6d1833d3439ad02d99a99ee1b434c))
* hook regex to identify archive command ([b9c0ac8](https://github.com/eshraw/open-product-primer/commit/b9c0ac8b32da9ba3167ac843a8161fbbbafeadae))

## [0.7.1](https://github.com/eshraw/open-product-primer/compare/cli-v0.7.0...cli-v0.7.1) (2026-06-09)


### Bug Fixes

* missing sequencing script ([dad3c4e](https://github.com/eshraw/open-product-primer/commit/dad3c4eb89b0af672201d2a718b7e31093ab9f89))

## [0.7.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.6.0...cli-v0.7.0) (2026-06-05)


### Features

* surface product decision proactively ([5bc0f10](https://github.com/eshraw/open-product-primer/commit/5bc0f1096a8fa0e4ed88a979ad5744c75a0fda99))

## [0.6.0](https://github.com/eshraw/open-product-primer/compare/cli-v0.5.0...cli-v0.6.0) (2026-06-05)


### Features

* 010 rename primer dir to oprim dir ([8bdd4c7](https://github.com/eshraw/open-product-primer/commit/8bdd4c7d7b031cf1288d711c2af33a0d0f625e9a))
* add cdex and gemini support ([cd6437c](https://github.com/eshraw/open-product-primer/commit/cd6437c2f79a6312507f4601f05ee406af2e89db))
* add new commands for OPRIM artifact creation, including bet, criteria, PDR, and review workflows with guided prompts and automatic ID assignment ([e1fc987](https://github.com/eshraw/open-product-primer/commit/e1fc9873e0b4311ddbb18bd0ba17eedbc3dda244))
* bet 001 add discovery sdt up in bnet ([641a0a2](https://github.com/eshraw/open-product-primer/commit/641a0a28faa388b8865f179d6c1bfacaca31db40))
* bet 003 reduce surface to limite ui duplication when calling skills and commands ([77faa83](https://github.com/eshraw/open-product-primer/commit/77faa83b31d20faec754b1bc538b89631bd3d422))
* bet 009 archive past bet ([f5a6e9e](https://github.com/eshraw/open-product-primer/commit/f5a6e9e83d079dfaca1d5740d7f167839520b2ce))
* bet-008 better naming ([f9d8509](https://github.com/eshraw/open-product-primer/commit/f9d8509dd6efd7697467e9558f2988b279296ab2))
* consolidate branding to 'oprim' in CLI and documentation ([ebeae28](https://github.com/eshraw/open-product-primer/commit/ebeae28e94e4d7e147700090c9b3d0cbb7da2c1b))
* enhance agent selection and configuration management in OPRIM CLI; implement agent installation logic, config persistence, and validation checks ([46310a9](https://github.com/eshraw/open-product-primer/commit/46310a91b70d11b457dcca092f4ab447c6b1bc27))
* implement `oprim measure` command for automated KPI measurement generation and execution; integrate Amplitude and BigQuery APIs, enhance review process with auto-populated results ([f1869e1](https://github.com/eshraw/open-product-primer/commit/f1869e1122503f5646594245fe16ceccf37e92c4))
* implement Open Product Primer CLI with initialization, update, and health check commands; add documentation and templates for product decisions, sequencing, and KPI tracking ([94e9584](https://github.com/eshraw/open-product-primer/commit/94e958439ea033d0bab9ed46ef62e48d98ab0b52))
* iteration on bet 009 and archiving ([c234118](https://github.com/eshraw/open-product-primer/commit/c234118beda4dad00607c0202a014b26658ae9a0))
* remove archived bet checks from oprim doctor ([0f8dafc](https://github.com/eshraw/open-product-primer/commit/0f8dafcdc0a2dc96f4ae253f41354a7cbf57d451))


### Bug Fixes

* change pattern to identify next bet ([47b3708](https://github.com/eshraw/open-product-primer/commit/47b3708fcaaec0274b8968a5fdec15dd1763cea6))
* init workflow not picking up agent, add detection ([336c63a](https://github.com/eshraw/open-product-primer/commit/336c63a99f80726979e52320e482df0660f27876))
* mock @inquirer/prompts in integration tests to prevent prompt timeout ([a84488d](https://github.com/eshraw/open-product-primer/commit/a84488de438e224f6c2f73280f6687186c70a40b))
* openspec propose invocation ([3039c67](https://github.com/eshraw/open-product-primer/commit/3039c673fa63523881fdf03160d96ab62f3f6425))
* package publishing prerequisites ([2c5f7ae](https://github.com/eshraw/open-product-primer/commit/2c5f7ae05ef6a51db89b9b484d854a900f0fd9f3))
* promote using wrong prefix, moved to bet-xxx prefix ([9aa0cda](https://github.com/eshraw/open-product-primer/commit/9aa0cda32793700abef8cc68454679816caeb98a))
* test fails ([659ccad](https://github.com/eshraw/open-product-primer/commit/659ccad0ab7173f6f1d1f1bd58113bfbbf732179))

## [0.5.0] - 2026-06-05

### Added

- **Codex support** — `oprim init` and `oprim update` now install oprim workflow instructions for OpenAI Codex by appending a delimited `## oprim workflows` section to `AGENTS.md` (created if absent); all five workflows inlined: bet, criteria, pdr, review, archive
- **Gemini CLI support** — same installation mechanism for Gemini CLI, targeting `GEMINI.md`
- `detectAvailableAgents()` now detects Codex (`AGENTS.md` present) and Gemini CLI (`GEMINI.md` present) and auto-checks them in the `oprim init` agent selection prompt
- `writeAgentInstructionFile()` helper — idempotent section writer using `<!-- oprim:start -->`/`<!-- oprim:end -->` delimiters; appends on first install, replaces on re-run without touching surrounding content
- `--agent codex` and `--agent gemini` are now valid values for the `oprim init --agent` flag

### Changed

- Agent selection prompt now lists four options: Claude Code, Cursor, Codex, Gemini CLI
- `SUPPORTED_AGENTS` expanded from `['claude', 'cursor']` to `['claude', 'cursor', 'codex', 'gemini']`

[0.5.0]: https://github.com/eshraw/open-product-primer/releases/tag/v0.5.0

## [0.4.1] - 2026-06-03

### Fixed

- `oprim-bet` next ID detection now works with slug-suffixed bet directories (e.g. `BET-010-improve-bet-naming`) — the regex `BET-(\d+)$` was updated to `BET-(\d+)`, removing the end-anchor that prevented matches when a slug followed the number

[0.4.1]: https://github.com/eshraw/open-product-primer/releases/tag/v0.4.1

## [0.4.0] - 2026-06-03

### Added

- `oprim:archive` skill — archives a completed bet by moving it to `oprim/bets/archived/BET-NNN/` and removing its entry from `sequence.yaml`; warns if other active bets reference it via `blocked_by` or `unlocks`
- `archive.md` command wrapper — exposes `/oprim:archive` as a Claude Code slash command
- `UserPromptSubmit` + `Stop` hooks for co-archival coordination — when `/opsx:archive` is run, the Stop hook detects the linked bet ID from the archived `proposal.md` and prompts Claude to invoke `oprim:archive` automatically
- `oprim init` and `oprim update` now prompt for speccing framework (OpenSpec or None) on first install and write `.claude/hooks/config.json`, `on-prompt-submit.sh`, and `on-stop.sh`
- `oprim doctor` now validates that `on-prompt-submit.sh` and `on-stop.sh` are present and registered in `.claude/settings.json`

### Changed

- `oprim:bet` now displays a naming tip ("verb + object [for context]") before asking for the bet title, and validates the title has at least 4 words or 25 characters — warns and offers a suggested reformulation if the title is too vague
- `bet-decision.md` template includes an inline naming tip comment in the header

### Removed

- Legacy `on-skill-archive.sh` hook and its `PostToolUse/Skill` entry in `settings.json` — replaced by the `on-prompt-submit.sh` + `on-stop.sh` hook pair; `oprim update` tombstones and removes the old file automatically

[0.4.0]: https://github.com/eshraw/open-product-primer/releases/tag/v0.4.0

## [0.3.0] - 2026-05-29

### Added

- `oprim sequence` command — generates `oprim/sequence-view.md`, a Markdown board grouping all bets by status (now / next / later / done) with sequencing metadata

### Changed

- `oprim update` now removes legacy command wrappers (`bet.md`, `criteria.md`, `pdr.md`, `review.md`) from `.claude/commands/oprim/` that were made redundant when those workflows moved to skills-only in v0.2.0

### Removed

- Claude Code command wrappers for `oprim-bet`, `oprim-criteria`, `oprim-pdr`, and `oprim-review` — these are now invoked as skills directly, eliminating redundant UI entries; `promote` and `sequence` commands remain as they carry distinct arguments

[0.3.0]: https://github.com/eshraw/open-product-primer/releases/tag/v0.3.0

## [0.2.0] - 2026-05-29

### Added

- `oprim migrate` command — renames `primer/` to `oprim/` in an existing repo; idempotent and safe to re-run
- `oprim init` now writes `oprim/templates/discovery.md` — a structured template for problem framing, user research signals, competitive context, and open questions
- `oprim:bet` skill now prompts "Do you want to scaffold a discovery.md now? (y/N)" after writing `bet-decision.md`; writes `oprim/bets/BET-NNN/discovery.md` on confirmation
- `oprim doctor` now warns (yellow `○`) for each bet directory that contains `bet-decision.md` but no `discovery.md`

### Changed

- **BREAKING**: workspace directory renamed from `primer/` to `oprim/`; existing repos must run `oprim migrate` before using this version
- `oprim init` now scaffolds `oprim/` instead of `primer/`
- `oprim doctor` now validates `oprim/` scaffold; warns when `primer/` detected without `oprim/`
- All agent skills and command content updated to reference `oprim/` paths

[0.2.0]: https://github.com/eshraw/open-product-primer/releases/tag/v0.2.0

## [0.1.2] - 2026-05-29

### Changed

- CLI program name in `--help` output changed from `open-product-primer` to `oprim` (BET-004 branding consolidation)
- `oprim init` command description and startup banner now read `oprim` instead of "Open Product Primer"
- `oprim doctor` command description and startup banner now read `oprim` instead of "Open Product Primer"
- `oprim:promote` skill now names OpenSpec changes as `bet-NNN-<slug>` instead of a date-prefixed name

[0.1.2]: https://github.com/eshraw/open-product-primer/releases/tag/v0.1.2

## [0.1.0] - 2026-05-26

### Added

- Global CLI with `init`, `update`, `doctor`, and `measure` commands
- Bin aliases `open-product-primer` and `oprim`
- Project-local `primer/` scaffold with templates and integration detection (OpenSpec, Graphify)
- Agent skill and command installation for Claude Code and Cursor
- KPI measurement pipeline (Amplitude and BigQuery) with criteria contracts

[0.1.0]: https://github.com/eshraw/open-product-primer/releases/tag/v0.1.0
