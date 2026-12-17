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
| Candidate tarball clean-profile install (pre-publication) | Passed. A pre-publication candidate built from the release tree passed 17/17 checks in a clean profile with an independent DSH_HOME. After final documentation/screenshot corrections the artifact was re-packed and re-smoked (6/6 focused checks). Final candidate: 1,696,911 bytes, 65 files, SHA-256 `b79143e36715dc063fa6f7f5c607ff020a727514c537204f5df180b24ae3507e`, SHA-1 `d89eedb255bfeed39e7cda558cd1856e93a20610`, SHA-512 `sha512-hdWrA33E87qblb7lAEI4uQ0dWBywJcezBMYyK6Du6V60HpBQWmIMBVImxOM6ZIG+1yKcR4VtcelZPWWGhqAQ8Q==`; it matches the registry tarball. Clean-profile install showed v0.2.3 in Settings and the plugin page, the 4×4 field with 12 notice boards, the six-row growth list with no plot rows, and the `autoSeedRare` switch; a fixed session started/ended early with report, Journal, and Statistics. The Web UI exposes no live agent-tool registry, so `focus_world_status` registration/response is covered by the host tests rather than this smoke test. |
| Fresh DSH profile and independent DSH_HOME, install `dsh-focus-world@0.2.3` from npm | Passed (5/5 checks). `dsh plugin --profile finalnpm023 add dsh-focus-world@0.2.3` resolved from `registry.npmjs.org` (`0.2.3`, integrity matching `dist.integrity`, 65 files SHA-256-identical to the final tarball); the plugin page showed `dsh-focus-world@0.2.3`. Settings showed v0.2.3; the panel loaded the 4×4 field with 12 notice boards and the six-row growth list with no plot rows; a fixed 25-minute session started, ended early, was shown in the report, and appeared in Statistics. Journal, board dialog, and the `autoSeedRare` switch were not re-run in this npm smoke (covered in candidate and 2A QA runs) |
| Host suite coverage | Read-only `focus_world_status` registration/response, authenticated routes, assets, import/export, schema 1/2/3 validation and migration, `autoSeedRare`, rare-discovery gating, and save failure paths are covered by the 88 automated tests; no LLM session was invoked during this verification |

## Distribution

| Check | Result |
|---|---|
| npm version and registry tarball | `0.2.3`; `latest` = `0.2.3`; published `2026-12-17T10:13:03Z`; registry SHA-1 `d89eedb255bfeed39e7cda558cd1856e93a20610`; `dist.integrity` = `sha512-hdWrA33E87qblb7lAEI4uQ0dWBywJcezBMYyK6Du6V60HpBQWmIMBVImxOM6ZIG+1yKcR4VtcelZPWWGhqAQ8Q==`; downloaded tarball is 1,696,911 bytes, 65 files, SHA-256 `b79143e36715dc063fa6f7f5c607ff020a727514c537204f5df180b24ae3507e`; byte-identical to the tested final candidate and checksums match. Registry `gitHead` is `62072eb67ecd7b9e138fcddbacd19e7daf438e98` |
| GitHub `main` | `62072eb` pushed; CI run 50029025957 succeeded. The post-publication verification record is committed to `main` separately |
| GitHub tag `v0.2.3` and Release | Tag `v0.2.3` at `62072eb`; Release 486173338 published `2026-12-17T10:14:00Z` with `dsh-focus-world-0.2.3.tgz` (1,696,911 bytes, GitHub asset digest `sha256:b79143e36715dc063fa6f7f5c607ff020a727514c537204f5df180b24ae3507e`), created by the release workflow from the checksum-verified registry tarball |
| Release workflow | Run 50029037840 succeeded. Because `0.2.3` was already published to npm manually, it skipped only `npm publish`, verified the registry tarball against `dist.integrity` and `dist.shasum`, and created the GitHub Release |
| npm mirror | `0.2.3` available on `registry.npmmirror.com` (`latest` = `0.2.3`) |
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
