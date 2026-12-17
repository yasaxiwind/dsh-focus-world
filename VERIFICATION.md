# Verification — dsh-focus-world 0.2.3

Release verification for the early test build. This is a public record; it
contains no local paths, credentials, or personal data.

## Environment

- DSH: 0.3.0-rc.2
- Node.js: local v24.21.0; GitHub Actions uses Node.js 22
- npm: local 11.19.0; GitHub Actions uses the npm bundled with setup-node
- Browser: Chromium in the DSH web client
- Release date: 2026-12-17

## Pre-publication checks

| Check | Result |
|---|---|
| `npm test` | **88 tests passed**: 47 engine, 26 host, 15 client helper; includes `node --check index.js` and `node --check client.js` |
| `npm run verify:package` | Passed (132 checks), including version constants, public README policy/install links/engine range across docs, market metadata, screenshots, and package file list |
| `npm pack --dry-run` | Passed; 65 files, 1.7 MB packed, no tests, scripts, workflows, internal planning/review documents, browser screenshots, tarballs, or `.npmrc` |
| `npm run release:check` | Passed |
| Stability | 5 repeated full-suite runs and 20 repeated host-suite runs passed |
| JSON parsing | Package, both locale files, and market index parse successfully |
| Runtime sync | Public runtime, library, assets, tests, and package version/engines match the development source (`sync:release:check` passed before the release commit) |
| Feature QA | Browser QA in an isolated DSH profile and independent DSH_HOME passed with no functional defects. It covered the 4×4 field and 16-plot cap, all 12 meadow notice boards and the confirmation dialog, the six-row growth list with no plot rows, all three new crops through seed/young/ripe art and harvest, packed rare-seed preview/fallback/recovery, the rare-discovery unlock, v2 import migration, v3 roundtrip, refresh persistence, and 1B board/dialog focus regressions. Optional English/dark/narrow browser passes and an actual start with rare auto-seeding enabled were not run in the browser; the latter is covered by the engine suite. |
| Independent review | Code review and public release preflight found no blocker or major issue. Documentation and comment drift (discovery wording, screenshot artifact, specification status, migration comment) was corrected before release; optional coverage gaps are listed under Notes. |

## Clean installations

| Check | Result |
|---|---|
| Candidate tarball clean-profile install (pre-publication) | Passed (17/17 checks) on a pre-publication candidate built from the release tree. It installed into a clean profile with an independent DSH_HOME; Settings and the plugin page showed v0.2.3; the panel loaded the 4×4 field with 12 notice boards and the six-row growth list with no plot rows; locked-board dialog, `autoSeedRare` switch, a fixed 25-minute session started and ended early with report, Journal, and Statistics all worked. The final artifact was re-packed after final documentation/screenshot corrections; its hashes are recorded in the repository copy of this file. The Web UI exposes no live agent-tool registry, so `focus_world_status` registration/response is covered by the host tests rather than this smoke test. |
| Fresh DSH profile and independent DSH_HOME, install `dsh-focus-world@0.2.3` from npm | Pending |
| Host suite coverage | Read-only `focus_world_status` registration/response, authenticated routes, assets, import/export, schema 1/2/3 validation and migration, `autoSeedRare`, rare-discovery gating, and save failure paths are covered by the 88 automated tests; no LLM session was invoked during this verification |

## Distribution

| Check | Result |
|---|---|
| npm version and registry tarball | Pending publication |
| GitHub `main` | Pending commit and push |
| GitHub tag `v0.2.3` and Release | Pending publication |
| Release workflow | Pending publication |
| npm mirror | Pending publication |
| Community catalog | Not submitted in this release; handled separately by the maintainer |

## Notes

- No runtime dependencies were added.
- The DSH compatibility range remains `^0.3.0-rc.2`, verified with `0.3.0-rc.2`.
- Save schema version is now **3** (16 plot slots and `settings.autoSeedRare`). Version 1 and 2 saves and exports, including those from 0.2.2, are validated and migrated on load or import; v1 passes through v2 first and the original version is reported for the safety copy. Coins, unlocked plots, purchased upgrades, crops, discoveries, statistics, sessions, history, and reports are preserved; empty plot slots are appended, `autoSeedRare` is set to `false`, and missing `capsuleDock` is filled. Migration writes `state.v<1|2>-<timestamp>.json` before overwriting and refuses if that copy cannot be written; normal saves keep their `.bak`. Older builds cannot read schema version 3 saves.
- This release includes the previously unreleased field-notice-board and idle-growth changes (0.2.3) and the 4×4 field, new crops, rare-seed handling, and save-schema migration. The three destinations, 24 discoveries, and discovery rules are unchanged.
- The copy of this file inside the npm tarball is the pre-publication snapshot;
  this repository copy records the post-publication checks.
- Update and release verification follows `RELEASE.md`; DSH upgrade checks are
  listed in `UPGRADING.md`.
