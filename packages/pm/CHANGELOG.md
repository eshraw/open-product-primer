# Changelog

## [1.0.1](https://github.com/eshraw/open-product-primer/compare/pm-v1.0.0...pm-v1.0.1) (2026-12-18)


### Bug Fixes

* update CLI README to the current command surface and point oprim-pm's homepage at its own README ([ddf161c](https://github.com/eshraw/open-product-primer/commit/ddf161c0d9fd11b8ef640d8613dc385bee460cf6))

## [1.0.0](https://github.com/eshraw/open-product-primer/compare/pm-v0.1.0...pm-v1.0.0) (2026-12-18)


### ⚠ BREAKING CHANGES

* the CLI is published as `oprim` and the PM copilot as `oprim-pm`. Install with `npm i -g oprim`. The old @open-product-primer/* packages will be deprecated, not unpublished.
* move CLI and pm to nodenext module resolution (BET-098)
* oprim no longer installs the PM daily-loop, comms or reviewer-persona skills, and `oprim init --mode portfolio` no longer creates STATE.md, inbox.md or wiki/. Existing files are left in place. Install @open-product-primer/pm and run `oprim-pm init --adopt-root-files`.

### Features

* rename npm packages to oprim and oprim-pm (BET-101) ([dcb0ead](https://github.com/eshraw/open-product-primer/commit/dcb0ead122b3525346b68c854bd83456734d92e2))
* split the PM copilot out of portfolio mode (BET-092) ([57fd944](https://github.com/eshraw/open-product-primer/commit/57fd944ed86592aeb671e7ebc9519b7913e3122e))


### Bug Fixes

* move CLI and pm to nodenext module resolution (BET-098) ([6b2281e](https://github.com/eshraw/open-product-primer/commit/6b2281e3149c165f2f5d1a9c2427ebb45adb3b01))
