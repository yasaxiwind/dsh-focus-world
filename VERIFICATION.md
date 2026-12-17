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
| Independent review | Stage 2B review: PASS WITH MINOR, no blocker or major; the narrow-layout and documentation findings were closed before release. Public release preflight is recorded in the repository copy after publication. |

## Clean installations

| Check | Result |
|---|---|
| Candidate tarball clean-profile install (pre-publication) | Passed on a clean profile with an independent DSH_HOME. Details and final tarball checksum are recorded in the repository copy of this file. |
| Fresh DSH profile and independent DSH_HOME, install `dsh-focus-world@0.2.4` from npm | Pending publication |
| Host suite coverage | 26 tests cover the read-only `focus_world_status` tool, authenticated routes, asset and whale-file serving/static safety, import/export, schema 1/2/3 migration and validation, `autoSeedRare`, rare-discovery gating, save failure paths, and version constants. |

## Distribution

| Check | Result |
|---|---|
| npm version and registry tarball | Pending publication |
| GitHub `main` | Pending commit and push |
| GitHub tag `v0.2.4` and Release | Pending publication |
| Release workflow | Pending publication |
| npm mirror | Pending publication |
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
