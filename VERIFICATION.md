# Verification — dsh-focus-world 0.2.5

Release verification for the early test build, covering the **Wickholm Cape**
(3A) and **Post Office / Mail** (3B) updates. This is a public record; it
contains no local paths, credentials, or personal data.

This is the release verification record for 0.2.5. The copy inside the npm
tarball keeps the pre-publication snapshot; this repository copy records the
published distribution details added after release.

## Environment

- DSH: declared compatibility `^0.3.0-rc.2`. The 3A browser QA ran on
  `0.3.0-rc.2`; the final 3B browser QA, with the 3A regression smoke, ran on
  **`0.3.0-rc.4`** (bundled CLI)
- Node.js: local v24.21.0; GitHub Actions uses Node.js 22
- npm: local 11.19.0; GitHub Actions uses the npm bundled with setup-node
- Browser: Chrome 159.0.8154.108 headless in the DSH web client; base window
  1280×900, responsive checks at 320/380/430 × 800, a 1280×802 pass and a 200%
  zoom simulation
- Release date: 2026-12-23
- Save schema: **5**
- Package: `dsh-focus-world@0.2.5`, dependency-free and local-only

## Pre-publication checks

| Check | Result |
|---|---|
| `npm test` | **135 tests passed**: 60 engine, 37 host, 38 client helper; includes `node --check index.js` and `node --check client.js` |
| `npm run verify:package` | Passed (**159 checks**), including version constants, public README policy/install links/engine range across docs, market metadata, the new Wickholm Cape and stationery assets, the required screenshots, and the package file list |
| `npm pack --dry-run` | Passed; **85 files**, **2.1 MB** packed and **3.0 MB** unpacked; includes the new assets and screenshots, with no tests, scripts, workflows, internal documents, browser screenshots, tarballs, or `.npmrc` |
| `npm run release:check` | Passed |
| JSON parsing | `package.json`, `locale/en.json`, `locale/zh.json`, and `market/index.json` parse successfully |
| Runtime sync | Development and public runtime, library, assets, tests, and package version/engines match at 0.2.5 |
| Release identity | `package.json`, Host `APP_VERSION`, Client `VERSION`, the first CHANGELOG entry, market index, README install links, and the release workflow's verified DSH note agree on 0.2.5 / `0.3.0-rc.4` |
| Stability | Full-suite runs ×3 and host-suite runs ×5 passed during 3B delivery; the final review-round fixes were re-run at 135/135 |

### Automated tests

- **135/135** tests pass: engine 60, host 37, client helper 38, 0 failures.
  Checkpoints: 102/102 after 3A, 126/126 as the 3B baseline, 133/133 after the
  first review fixes, then 135/135 with two added stateful regressions.
- `node --check` passed for the source and test files; the full suite was run
  three times and the host suite five times during the 3B test pass.
- Coverage highlights:
  - **Wickholm Cape:** fourth destination, 8 new discoveries (6 common, 2 rare),
    the `axi` companion link only on `wickholm-cape-08`, the unlock gate
    (Firefly Marsh route + 20 unique discoveries + “A Star in the Mud” + 320
    coins), 10 new SVG contracts (dimensions, budget, static safety, asset
    route), frozen old 24 discoveries, frozen 2B whale hashes, and a
    purchase → start focus → asset-route integration test.
  - **Mail:** four letters, eight replies, opener variants and keepsake content
    contract; strict v5 `mail` validation (reply order, `sentAt`,
    `nextReplyAt`, required `wickholm-cape-08`, no extra keys or derived
    fields); `replyMail` error codes and the exact 8-hour boundary; four
    rounds and all 16 mixed reply paths; no rewards or other state changes;
    tool privacy; the conditional Mail tab, session dot, archive/thread,
    stale-selection and auto-return regressions; and the two stationery SVG
    contracts.
  - **Schema:** v4 content set frozen (4 destinations, 23 upgrades, 32
    discoveries, 6 crops, 16 plots); the v1–v3 migration chain to v5 with
    safety copies; v4→v5 identity plus empty mail; imports accepting 1–5 and
    rejecting 6; export/import round trips.

### Browser QA

- **Final build: PASS, 0 open defects (0 blocker / 0 major / 0 minor)**, on an
  isolated profile with DSH 0.3.0-rc.4, Chrome 159, Node 24.21.0; 155
  screenshots, including an 88-image responsive matrix (4 locale/theme
  combinations × 3 widths × 7 views, plus a selected-reply capture at 320 px).
- Coverage: Mail absent (no tab, page, or Axi name) before “The Keeper of the
  Lamp”; v4→v5 and v3→v5 migration with a `state.v4-*` safety copy, first
  letter right after unlocking; reply selection, busy state, send, waiting,
  reload, due transitions and background polling; all four rounds via real UI
  replies; exact 8-hour timestamps (`28,800,000 ms`); no fifth letter;
  archive/thread/back; keepsake; session-only dot; 12-cell 320/380/430 ×
  ZH/EN × light/dark matrix with no horizontal overflow and cream paper in
  both themes; keyboard radio/send/focus-visible; reduced motion; 200% zoom;
  16 invalid imports rejected with state unchanged; schema 6 rejected by the
  client; reset/import withdrawing Mail returns to Island; and the 3A
  regression smoke. No plugin console errors, page errors or failed requests
  occurred in normal flows.
- **D1 (minor, fixed and retested):** at 320 px English the five-tab strip
  clipped “Settings” by 1 px because a higher-specificity font reset overrode
  the tab font rule. It was fixed with a scoped tab font rule and retested at
  320 px (11 px / 600; five 47 px tabs inside 250 px; single row; no overflow)
  in light and dark, with the 12-cell matrix rerun. A transient syntax
  regression from a CSS comment introduced while fixing D1 was caught on
  reload and removed; the final build loads clean with no plugin errors.
- **3A QA:** PASS, 0 defects (0 blocker / 0 major / 0 minor), 6 non-blocking
  observations and a not-tested list, on DSH 0.3.0-rc.2. It covered v3→v4 migration
  and the safety copy, all gate conditions, buying and auto-opening the region
  page once, all close paths and the focus trap, journal illustrations and the
  signed completion page, Axi's two states, EN/ZH × light/dark × 320/380/430,
  reduced motion, imports/reset, and the old-route regression.

### Independent review

- **Stage 3B technical/UX review: PASS WITH MINOR** — no blocker or major.
  Remaining non-blocking items: (A1) keyboard focus falls to the page body when
  a new letter or keepsake auto-returns the reader from archive/thread to the
  current view; (N1) one unused CSS class; (N2) shared dark-mode muted-text
  contrast of 3.85:1 (an existing token); and the optional 3A whale-overlay
  alignment. Earlier findings — the v4 content literal guard, session-dot
  edge, opener assertions, stale selection, and test helpers — were fixed or
  closed and covered by regression tests.
- **Stage 3B art review: PASS WITH MINOR** — no blocking art issues. The two
  stationery SVGs pass safety, size/budget, palette, and use checks; the
  3A/2B asset set is byte-identical; Direction A (cream paper in both themes,
  3+1 lamp ticks, postmark, wax seal) was reviewed at 320/380/430 in ZH/EN and
  both themes. Optional F1: at 320 px English the sheet title “The Second Cup
  on the Sill” can wrap to two lines. The 320 px English tab clipping (F2/D1)
  was fixed and retested closed.
- **Stage 3A review and art review: PASS WITH MINOR each** — no blocker or
  major. The 3A art F1 (Axi's first reading in discovery 08) was redrawn and
  closed; the remaining 3A items are optional art polish and the optional
  whale-overlay alignment.

### Schema v5 and compatibility

- Schema 5 adds top-level `mail = { replies: [{ replyId, sentAt }],
  nextReplyAt }`. Replies are ordered, at most four, and each reply id must
  belong to the next letter in order (`axi-1-a`/`axi-1-b` first, then `axi-2`,
  `axi-3`, `axi-4`); `sentAt` is finite and non-decreasing; `nextReplyAt` is
  finite and at least the last `sentAt`. Any reply requires the
  `wickholm-cape-08` discovery. Derived flags such as `friends`, `seen`, and
  `unread` are rejected. v1–v4 states must not carry `mail`; v5 must.
- The v4 content set is frozen (4 destinations, 23 upgrades, 32 discoveries, 6
  crops, 16 plots). The v1–v3 migration chain reaches v5; v4→v5 is identity
  plus an empty mailbox. Loading an older save writes a versioned safety copy
  named for its original schema (`state.v1-*` through `state.v4-*`) before
  replacing the save; imports keep their timestamped pre-import backup.
  Migration preserves coins, plots, crops, growth, discoveries, upgrades,
  settings, sessions, history, and reports, and grants no new content or
  replies.
- Imports accept schema versions 1–5 and reject 6 or later; exports are
  `focus-world-save` envelopes at schema 5. **0.2.4 (schema 3) and the
  schema-4 Wickholm Cape preview cannot read schema 5; schema 5 reads 1–5.**
- `focus_world_status` is unchanged: 12 fields, no mail or letter text, and no
  writes. Mail does not change the capsule, notifications, or statistics.
- 3B adds no new crops, plots, settings, upgrades, economy, statistics, or
  world content ids. The 0.2.5 counts are **4 destinations / 32 discoveries /
  7 growth rows / 6 crops / 16 plots**.

## What 0.2.5 includes

- **Wickholm Cape (3A):** a fourth destination unlocked with the Firefly Marsh
  route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the
  Mud,” and 320 coins; eight new discoveries (six common, two rare — “Dusk in
  the Lamp” and “The Keeper of the Lamp”); Axi the Lamp Keeper, met through the
  rare eighth discovery; eight 240×160 postcard illustrations, a 560×260
  region scene, and the fifth whale pose “Hail the Lamp” (region page only).
  The region page opens once after buying the route and from the journal
  (“Open this page”), shows the keeper's status, and adds a completion page
  signed “— Yunzhou” once all eight are found. The old 24 discoveries are
  unchanged and remain text-only.
- **Post Office / Mail (3B):** a conditional fifth **Mail** tab that exists
  only after “The Keeper of the Lamp”; four letters from Axi; two fixed,
  equally valid replies per letter, chosen and then explicitly sent with
  “Send it with Yunzhou”; a fixed eight-hour real-time wait after each reply
  with no countdown (delivered on a later open or poll); and a signed
  friendship keepsake after the fourth wait, with no further letter. Letters
  and replies stay readable in Correspondence and per-letter threads; the
  new-letter dot is session-only. No rewards, daily tasks, notifications,
  settings, crops, or new world ids.
- **Art and data:** 10 new Wickholm Cape SVGs (region scene, eight postcard
  illustrations, `whale-hail.svg`) and two stationery SVGs
  (`mail-postmark.svg`, `mail-seal.svg`); save schema 5; DSH compatibility
  remains `^0.3.0-rc.2` (verified with `0.3.0-rc.4`); Node.js 20 or newer;
  dependency-free, local-only, no network requests, no model calls.
- **Non-blocking residuals:** optional 320 px English sheet-title wrapping
  (F1); keyboard focus falls to the page body after a polling auto-return from
  archive/thread (A1); one unused CSS class; the shared dark muted-text token
  at 3.85:1; and the optional 3A whale-overlay lane. None is a blocker or
  major, and no blocker or major finding is open.

## Distribution

| Check | Result |
|---|---|
| Release candidate tarball (pre-publication) | Final candidate `dsh-focus-world-0.2.5.tgz`: 2,147,297 bytes, 85 files, SHA-256 `9b98a58da495f62f3b8f1208cced60ee982ef10b6acfb35d2bf2f79a17983996`, SHA-1 `2dbff11886f70e19b7076697b40c2305d50de01c`, SHA-512 `sha512-qePo+Gx2NtJp9CNg/X/4gooVlN02G9ReXjQpsE5ORcDorSoYcZ7tr8knBAssOHpBfftyDpWbTMw/eifiTr/vSQ==`. A clean-profile candidate smoke passed on the 2,147,167-byte preflight candidate; the final repack differs only in documentation wording, with runtime, assets and tests unchanged. The final candidate is byte-identical to the registry tarball, whose clean-install smoke is recorded below. |
| npm version and registry tarball | `0.2.5`; `latest` = `0.2.5`; published `2026-12-23T09:11:49.230Z`; registry `dist.shasum` = `2dbff11886f70e19b7076697b40c2305d50de01c`; `dist.integrity` = `sha512-qePo+Gx2NtJp9CNg/X/4gooVlN02G9ReXjQpsE5ORcDorSoYcZ7tr8knBAssOHpBfftyDpWbTMw/eifiTr/vSQ==`; downloaded tarball 2,147,297 bytes, 85 files, SHA-256 `9b98a58da495f62f3b8f1208cced60ee982ef10b6acfb35d2bf2f79a17983996`; byte-identical to the tested final candidate. Registry `gitHead` = `027185a653158c3b9be07f182c1e89754370ced8` |
| Post-publication clean install | Passed. Fresh DSH profile and independent `DSH_HOME`; `dsh-focus-world@0.2.5` installed from the registry (85/85 installed files hash-match the registry tarball extraction); Settings showed `专注小世界 v0.2.5`; exported state `appVersion 0.2.5`, schema 5. Fresh state had 4 tabs and no Mail/Axi; importing a valid v5 discovery-08 fixture gave 5 tabs and the first letter; a real select + send reply produced the waiting state and an exact 8-hour `nextReplyAt`; a 3A region/journal smoke passed; 0 console/page errors or failed plugin requests. Temp environment cleaned; real profile untouched |
| GitHub `main` | Release commit `027185a653158c3b9be07f182c1e89754370ced8` (`Release dsh-focus-world 0.2.5`); CI run `51294933024` succeeded. This post-publication verification record is committed to `main` separately |
| GitHub tag `v0.2.5` and Release | Annotated tag `v0.2.5` at the release commit; Release `494300093` published `2026-12-23T09:12:36Z` with asset `dsh-focus-world-0.2.5.tgz` (2,147,297 bytes, GitHub asset digest `sha256:9b98a58da495f62f3b8f1208cced60ee982ef10b6acfb35d2bf2f79a17983996`), created by the release workflow from the checksum-verified registry tarball |
| Release workflow | Run `51294939189` succeeded. `0.2.5` had already been published to npm manually, so the workflow skipped only `npm publish`, verified the registry tarball against `dist.integrity` and `dist.shasum`, and created the GitHub Release; its generated notes include the schema-5 / old-build incompatibility warning |
| npm mirror | `0.2.5` available on `registry.npmmirror.com` (`latest` = `0.2.5`), checked `2026-12-23T09:14Z` |
| Community catalog | Not submitted in this release; handled separately by the maintainer |

## Notes

- 0.2.5 adds the **Wickholm Cape** destination and the **Mail** tab, and raises
  the save schema to version 5 as described above.
- Save schema 5 is not backward-readable: 0.2.4 (schema 3) and the schema-4
  Wickholm Cape preview cannot read it. Export a save before rolling back to
  an older build; older exports remain importable in 0.2.5.
- All 0.2.5 artwork is original, self-contained SVG. The Wickholm Cape set and
  the two stationery SVGs add no third-party assets and use no DeepSeek or DSH
  logo.
- No runtime dependencies were added. The DSH compatibility range remains
  `^0.3.0-rc.2`, verified with `0.3.0-rc.4`; Node.js 20 or newer is required.
- The copy of this file inside the npm tarball is the pre-publication snapshot;
  this repository copy records the published details.
- Update and release verification follows `RELEASE.md`; DSH upgrade checks are
  listed in `UPGRADING.md`.
