# Contributing to oprim

Thanks for helping. oprim is built with oprim, so a change starts the way it would in your own repo: with a why.

## Report a bug or suggest an idea

- **Bug:** open a [bug report](https://github.com/eshraw/open-product-primer/issues/new?template=bug_report.yml) with your oprim version, your agent and the output of `npx oprim validate`.
- **Idea:** open an [idea](https://github.com/eshraw/open-product-primer/issues/new?template=idea.yml). Say who has the problem, why now, and what would tell us it worked. Accepted ideas become exploring bets in [`oprim/bets/`](oprim/bets/).

## Change the code

Every change in this repo is tracked as a bet in `oprim/bets/`. For anything bigger than a fix, open an issue first so we can agree on the why before you write code.

```bash
cd packages/cli
npm install
npm run build
npm test
```

- Test the CLI locally with `node dist/cli.js status` or `node dist/cli.js validate`. `dist/` is never committed; CI fails if it is.
- The PM copilot in `packages/pm/` builds and tests the same way (run `npm install` in `packages/cli` first).
- The agent skills live in `packages/cli/src/skills/`. Installed copies in `.claude/`, `.cursor/` and others are generated, so edit the source.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`); releases are cut from them automatically.

## Voice

Docs and CLI output are short, concrete and kind. No hype words, no exclamation marks. The [brand guide](docs/brand/README.md) has the rest.

oprim is MIT licensed; by contributing you agree your work is released under the same license.
