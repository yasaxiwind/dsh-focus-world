# Verification — dsh-focus-world 0.2.4

Release verification for the early test build. This is a public record; it
contains no local paths, credentials, or personal data.

## Environment

- DSH: 0.3.0-rc.2
- Node.js: local v24.21.0; GitHub Actions uses Node.js 22
- npm: local 11.19.0; GitHub Actions uses the npm bundled with setup-node
- Browser: Chromium in the DSH web client; headless checks at 1280×800 and
  narrow 320/380/404/430 widths
- Release date: 2026-12-17

## Pre-publication checks

| Check | Result |
|---|---|
| `npm test` | **90 tests passed**: 48 engine, 26 host, 16 client helper; includes `node --check index.js` and `node --check client.js` |
| `npm run verify:package` | Passed (136 checks), including version constants, public README policy/install links/engine range across docs, market metadata, screenshots, whale assets, and package file list |
| `npm pack --dry-run` | Passed; 69 files, 1.7 MB packed, including the four new whale SVGs; no tests, scripts, workflows, internal planning/review documents, browser screenshots, tarballs, or `.npmrc` |
| `npm run release:check` | Passed |
| Stability | 3 repeated full-suite runs and 5 repeated host-suite runs passed |
| JSON parsing | Package, both locale files, and market index parse successfully |
| Runtime sync | Public runtime, library, assets, tests, and package version/engines match the development source (`sync:release:check` passed before the release commit) |
| Feature QA | Browser QA in an isolated development copy and independent DSH_HOME passed. It covered the welcome hero, idle/focus (fixed and Flowtime)/paused/break whale poses, capsule world lines and badge, side-tab whale icon, fields hints for idle/focus/paused, start sheet/report/journal/notification copy, preserved old discovery wording, English and dark themes, 320–430 px widths, reduced motion, asset requests, settings version, and core 2A/1A regressions. The English narrow-layout issue (whale overlapping the season chip or close button) was found, fixed with a whale-only placement rule, and retested clear at 320/380/404/430 in English and Chinese; on very narrow screens the whale sits above the roof illustration and overlaps only the scene art. A pre-existing narrow title/season-chip collision remains and is not caused by this release. Some optional combinations (all decoration/weather combinations, rare-seed toggles, board purchases, statistics, reset, UI import, OS notifications, and some theme/locale/narrow combinations) were not re-exercised in this pass. |
| Independent review | Stage 2B review: PASS WITH MINOR, no blocker or major; the narrow-layout and documentation findings were closed before release. Public release preflight: READY WITH MINOR, no blockers or majors; its public-record wording finding was fixed, the artifact re-packed and re-smoked. |

## Clean installations

| Check | Result |
|---|---|
| Candidate tarball clean-profile install (pre-publication) | Passed. Final candidate: 1,702,132 bytes, 69 files, SHA-256 `6e39345d3245e48790d9f05731e3129e2e90f00455bb51f06637ed6e87c28716`, SHA-1 `580fae91e99e6d105d8e3c4426582ee8654ad7bb`, SHA-512 `sha512-xgRSDbLI6CDa5u8WqKDXAOA7THc+yd2720PwjfV8Va4UHV3Lk7vPsID7FEnyBkMserbyNU78aJHPGG4ODqLtRg==`; it matches the registry tarball and GitHub Release asset. A broad clean-profile smoke (22/22 executed checks) was run on a pre-final candidate; after a final VERIFICATION-wording-only edit, the final artifact passed a 10/10 focused clean-profile smoke: install, v0.2.4 Settings/plugin page, welcome and panel whales, capsule badge/world line, start sheet copy, and a fixed session start/pause/resume/early-end report. |
| Fresh DSH profile and independent DSH_HOME, install `dsh-focus-world@0.2.4` from npm | Passed (12/12 checks). `dsh plugin --profile npm024 add dsh-focus-world@0.2.4` installed from `registry.npmjs.org` (dependency spec `0.2.4`, lockfile integrity matching `dist.integrity`, 69 files); the plugin page showed `dsh-focus-world@0.2.4`. Settings showed v0.2.4; the welcome and panel whales loaded, the panel showed the 4×4 field with 12 boards and the six-row growth list, and the capsule badge and world line named Yunzhou. A fixed session started, ended early, and produced a report using Yunzhou's new copy; no unintended "旅者" appeared in new UI. Real profile and save were untouched. |
| Host suite coverage | 26 tests cover the read-only `focus_world_status` tool, authenticated routes, asset and whale-file serving/static safety, import/export, schema 1/2/3 migration and validation, `autoSeedRare`, rare-discovery gating, save failure paths, and version constants. |

## Distribution

| Check | Result |
|---|---|
| npm version and registry tarball | `0.2.4`; `latest` = `0.2.4`; published `2026-12-17T14:34:58Z`; registry SHA-1 `580fae91e99e6d105d8e3c4426582ee8654ad7bb`; `dist.integrity` = `sha512-xgRSDbLI6CDa5u8WqKDXAOA7THc+yd2720PwjfV8Va4UHV3Lk7vPsID7FEnyBkMserbyNU78aJHPGG4ODqLtRg==`; downloaded tarball is 1,702,132 bytes, 69 files, SHA-256 `6e39345d3245e48790d9f05731e3129e2e90f00455bb51f06637ed6e87c28716`; byte-identical to the tested final candidate and checksums match. Registry `gitHead` is `4ba7ebb528f65655572eae7938bffb46a61c7930` |
| GitHub `main` | `4ba7ebb` pushed; CI run 50077539519 succeeded. The post-publication verification record is committed to `main` separately |
| GitHub tag `v0.2.4` and Release | Tag `v0.2.4` at `4ba7ebb`; Release 486514882 published `2026-12-17T14:36:23Z` with `dsh-focus-world-0.2.4.tgz` (1,702,132 bytes, GitHub asset digest `sha256:6e39345d3245e48790d9f05731e3129e2e90f00455bb51f06637ed6e87c28716`), created by the release workflow from the checksum-verified registry tarball |
| Release workflow | Run 50077550015 succeeded. Because `0.2.4` was already published to npm manually, it skipped only `npm publish`, verified the registry tarball against `dist.integrity` and `dist.shasum`, and created the GitHub Release |
| npm mirror | `0.2.4` available on `registry.npmmirror.com` (`latest` = `0.2.4`) |
| Community catalog | Not submitted in this release; handled separately by the maintainer |

## Notes

- 0.2.4 adds the whale companion **Yunzhou (云舟)** and related presentation and
  copy changes: three 160×96 scene poses plus a 64×64 capsule icon, visible in
  the panel scene, welcome hero, capsule badge, and side-tab icon; a capsule
  world line naming Yunzhou during focus, pause, and break; clearer Xiaotai
  field-role hints; and updated UI/upgrade wording.
- This release is presentation and copy only: no new gameplay, settings, save
  fields, economy, or discovery-count changes. **Save schema remains version
  3**; 0.2.3 saves and exports load without migration, and the v1/v2→v3
  migration, `autoSeedRare`, 16-plot field, 24 discoveries, and three
  destinations are unchanged. Older builds still cannot read schema 3.
- The **24 earlier discovery entries keep their original wording**, including
  "traveler/旅者", unchanged in Chinese and English. The journal introduction
  bridges the old word with the name ("旅者云舟 / traveler Yunzhou"); new UI
  copy uses Yunzhou.
- The whale art is original, self-contained SVG; it does not use the DeepSeek
  or DSH logo or any third-party asset.
- No runtime dependencies were added. The DSH compatibility range remains
  `^0.3.0-rc.2`, verified with `0.3.0-rc.2`.
- The copy of this file inside the npm tarball is the pre-publication snapshot;
  this repository copy records the post-publication checks.
- Update and release verification follows `RELEASE.md`; DSH upgrade checks are
  listed in `UPGRADING.md`.
