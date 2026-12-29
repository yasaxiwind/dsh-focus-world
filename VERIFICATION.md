# Verification — dsh-focus-world 0.3.2

Release verification for the early test build, covering the 0.3.2 release
(2026-12-29): the 3D update — Saltmirror Flats and Highmoor, 24 discoveries,
four music tracks, and two music settings — together with the accepted
post-0.3.1 review follow-up that was not part of 0.3.1. This repository copy is the **published 0.3.2 verification** (publication
2026-12-29). The copy inside the npm tarball keeps the pre-publication snapshot;
the Distribution record below records the final candidate, registry, and
GitHub details added to the repository after publication. It is a public
record; it contains no local paths, credentials, or personal data.

## Environment

- DSH: declared compatibility `engines.dsh` = `^0.4.0-rc.1`, verified with
  **`0.4.0-rc.1`** (unchanged from 0.3.1; 0.3.0 declared `^0.3.0-rc.2`,
  verified with `0.3.0-rc.4`)
- Node.js: local v24.21.0 for the test and QA runs; GitHub Actions uses
  Node.js 22; `engines.node` = `>=20`
- npm: local 11.19.0; GitHub Actions uses the npm bundled with setup-node
- Browser QA: Chrome 159.0.8154.113 headless in the DSH web client, DSH
  `0.4.0-rc.1`, isolated `DSH_HOME` and clean profiles; 320/380/430 responsive
  checks, light/dark, Chinese/English, and reduced motion
- Candidate date: 2026-12-29
- Save schema: **8** (adds Saltmirror Flats and Highmoor destinations, routes,
  24 discovery ids, and `musicTrack`/`musicVolume`; versions 1–7 migrate and
  v7 → v8 adds only the music defaults)
- Package: `dsh-focus-world@0.3.2`, dependency-free and local-only

### Candidate source fingerprint

SHA-256 of the final 0.3.2 candidate sources used for the checks below:

| File | SHA-256 |
|---|---|
| `package.json` | `8c0815aff79ea91733da592a415f89b0e6c4b3d1936f6966c9aaea5b075186ff` |
| `index.js` | `23f7936fa424c2c074aeebc06ee17fd0289bdf3c97078320d6a6991377ccae49` |
| `client.js` | `e38c89092b464ffce1dbb63073324b4e8c0dda130206695d3ad8cc1cb2cc2fa4` |
| `cordis.patch.yml` | `d24cf3b50b2698893871e3742dbd4848f5235b4098161ee045b6d866f32cc69b` |
| `lib/engine.js` | `1a27268d5579caadc341cecf18cac56af7b05a434d6f82ae7c7711678ccc17d5` |
| `lib/rules.js` | `fcda5ce55a831b57c099de60f881b6513510bea619e86275f7200108655202d1` |
| `lib/discoveries.js` | `fbedd504fbb1e70981863ab825e5d3a3a6a1e177e072b208680b934a70f3295e` |
| `lib/content-en.js` | `be6314931c98925271797d29637c84bd7b0185f1610dcaa38b3dbf8439c2e869` |
| `lib/letters.js` | `7899213233ab553cb888336ffbb19b8c29bd4348dffe9702c58a2d91138c5d70` |
| `locale/en.json` | `8091acbc4a0efa98c640db3f94e7db9f87673a9e045d75d3fd1c98b07cc35428` |
| `locale/zh.json` | `7fab3cb0ed6aeea17ce38664dcf8018e2c48c24b1ca0c4bd50971eb8d770eb31` |
| `market/index.json` | `c54d19715e32f1c3006c4c39ea8b985e2a93cb6694c5142d5d4a89fe6347addd` |

The runtime, library, assets, and tests match the 0.3.2 development source
through `scripts/sync-release.mjs`; the public package keeps its own name and
packaging fields, and the client uses the public module id. The public docs,
locale files, `market/index.json`, changelog, and release metadata are
maintained here and are fingerprinted above where relevant. The full candidate
tarball size and checksums are recorded in the maintainer's candidate metadata
and, after publication, in the repository's Distribution record; they are not
self-referential entries inside this shipped copy.

## Pre-publication checks

| Check | Result |
|---|---|
| `npm test` | **213 tests passed**: 73 engine, 56 host, 84 client helper; includes `node --check index.js` and `node --check client.js`; 0 failures, cancelled, skipped, or todo |
| `npm run verify:package` | Passed (**254 checks**): version constants, README policy/install links/engine range across docs, market metadata, all new SVG and OGG files, discovery postcards, scene family, required screenshots, and the package file list |
| `npm run release:check` | Passed (213 tests + 254 verification checks) |
| Final candidate tarball | **179 files** including **142 SVG assets + icon.svg + docs/preview.svg = 144 SVGs**, 3 WAV files, and 4 OGG files; no tests, scripts, workflows, internal asset notes, browser screenshots, tarballs, or `.npmrc`. Full size and SHA-256/SHA-1/SHA-512 are recorded in the candidate metadata/release record, not inside the tarball. |
| Runtime sync | Development and public runtime, library, assets, tests, and package version/engines match at 0.3.2; `sync-release --check` passes; the public package keeps its own name, module id, and packaging fields |
| Release identity | `package.json`, Host `APP_VERSION`, Client `VERSION`, the first CHANGELOG entry, README install links, market index, and release workflow notes agree on 0.3.2 / `0.4.0-rc.1` |
| 3D-06 integration QA | **PASS** — 0 blockers, 0 major findings, no new product defects, 1 known minor carryover (**FW-3D05-MINOR-01**); 172 suite-level assertions plus 8/8 full 64-layout cells in isolated DSH 0.4.0-rc.1 |
| 3D-05 browser QA | **PASS** — 0 blockers, 0 major findings, 1 minor (the same known asset-route observation), 1,669 script assertions, 8/8 matrix cells, four tracks and dual audio players verified |
| Human listening review | Still pending; objective loudness, file checks, and browser playback checks passed. No human listening pass is claimed. |
| Public release state at candidate time | No 0.3.2 public commit, tag, npm publication, or GitHub Release existed when this pre-publication snapshot was prepared. The public repository HEAD was still `6a120702b7883d8a50737fd05fc045aaaac0a612`; the 3D work and release metadata were uncommitted in the working tree. |

### Automated tests

- **213/213** tests pass: engine 73, host 56, client helper 84, with 0
  failures, cancelled, skipped, or todo. The 3D-06 closure and independent
  integration reviewer both re-ran the suite at 213/213.
- Coverage highlights:
  - **Saltmirror Flats and Highmoor:** eight SVGs and four OGG files present
    with dimensions and budgets; 12 discoveries per region (9 common, 3 rare);
    route gates at 36 discoveries + 600 coins after Ember Spring and 48
    discoveries + 780 coins after Saltmirror Flats; no rare gate; rare chance
    0.30; 12-card region pages and completion only at 12/12; no keeper/Axi/Mail;
    fail-closed arrival whales; old five regions remain 8/8.
  - **Music:** four tracks, groups, Off default, independent volume, no
    autoplay, explicit Play/Stop, switching, fail-closed error handling, dual
    ambient/music players, 15 settings, and 485 dictionary keys.
  - **Schema 8:** v1–v7 migration chain, v7 → v8 adding only `musicTrack: 'off'`
    and `musicVolume: 0.25`, `state.v7-*` safety copy, imports 1–8 and
    rejection of 9+, old-build rejection, and no content granted by migration.
  - **Accepted follow-up:** seed-preview confirmation for upgrades, Plant now,
    crop prerequisite/reward/fit copy, accurate growth help, current-round
    settlement and separate journal total, Settings-only notification
    permission, contrast/focus/320px layout fixes, and integer coin validation.
  - **Preservation:** earlier region pages, old 40 discovery entries and art,
    Mail, seasonal scenes, Plot seasons, Rainbud Shoot, Ember Spring, Axi
    portrait/keepsake, and prior save migrations remain covered.

### Browser QA

- **3D-06 integration QA — PASS:** isolated DSH 0.4.0-rc.1, Node v24.21.0,
  Chrome 159 headless, fresh `DSH_HOME`/profile. Six runs cleaned up their
  temporary state and ports. Old five regions passed 10/10 regression checks;
  the full 64/64 discovery and 7-group journal passed 18/18 plus all 8 layout
  cells across 320/430, Chinese/English, light/dark; Mail passed 9/9; ambient
  plus music playback/stop/volume passed 18/18 including full loop wrap;
  keyboard/focus passed 13/13; reduced motion passed 14/14; schema UI checks
  passed 4/4; and startup migration from v3/v4/v5/v6/v7 to v8 each passed
  14/14 with safety copies and music defaults only. No new product bugs, 0
  blockers, 0 major findings, and the one known minor carryover.
- **3D-05 browser QA — PASS:** 1,669 script assertions, 0 blocker, 0 major,
  1 minor; 8/8 matrix cells (320/430 × zh/en × light/dark); 4 tracks loaded and
  played through real HTTP; duration decoded as 72/80/72/75 seconds from Blob,
  `currentTime` advanced, loop, playing-switch, stop/off, volumes 0/0.25/0.6/1,
  ambient+music simultaneous playback and separate stop, no autoplay on reload,
  session/region start or end, import stops audio, failure toast/recovery, and
  no external requests; schema v8 UI export/import and v9 rejection; startup
  v7→v8 migration; reduced motion; all new music controls keyboard reachable.
- **Known minor (FW-3D05-MINOR-01):** the binary asset response streams without
  `Content-Length` or Range/206 support, so direct `HTMLAudioElement.duration`
  reports `Infinity` and `seekable` spans 0 to Infinity (the ambient WAVs also
  do this). Playback, looping, track switching, Stop/Off, volume, and error
  recovery are unaffected; there is no seek/progress UI. This is carried as
  the single known minor and does not block the release.
- **Limits:** no human listening review was possible in this environment; real
  screen-reader software, other browsers, touch, high-contrast, and in-place
  migration of the daily profile were not tested. These limits do not change
  the release verdict.

### Independent review

- **3D-06 integration review:** PASS WITH MINOR; no required fixes; the only
  minor is the known FW-3D05-MINOR-01. Independently re-ran 213/213 tests, 9/9
  syntax checks, 14/14 data checks, 15/15 schema/security/route checks, and
  10/10 client/SSR/hooks checks; verified asset hashes and migration chains.
- **Content/copy review:** PASS — CLEAN; 24 bilingual discovery strings, old 40
  unchanged, 485 keys, 451 old keys preserved, and 0 player-facing banned
  terms in reviewed new copy. Final UI copy checks in 8 cells passed.
- **Art G3:** PASS; no required art/UI fixes; 28 SVG hashes unchanged from the
  approved set; real-UI region/whale/postcard/11-of-12/12-of-12 checks passed.
- **Audio G3:** PASS WITH MINOR; 4/4 files byte-identical to the approved
  assets, independently measured −20.0 to −20.1 LUFS and −7.4 to −8.5 dBFS; 69/69
  real playback checks passed; the only minor is the shared asset-route
  observation, not an audio-asset defect.
- **3D-07 docs/packaging review:** initial PASS WITH MINOR (three documentation
  typos/omissions), all fixed, closure review **PASS** with no remaining
  required items.

## What 0.3.2 includes

- **Saltmirror Flats and Highmoor:** the sixth and seventh destinations, with
  twelve discoveries each (nine common, three rare), original 560×260 scenes,
  twenty-four 240×160 postcards, region-only arrival whales, and read-only
  twelve-card pages. Routes need 36 unique discoveries + 600 coins after Ember
  Spring, and 48 unique discoveries + 780 coins after Saltmirror Flats; no
  rare-discovery gate; rare chance 0.30. Completion appears only at 12/12;
  there is no keeper, Axi, or Mail content, and both regions are reachable
  before “The Keeper of the Lamp.” The earlier five regions keep 8/8.
- **Music:** four original offline OGG loops — Ambient music: Saltmirror Flats,
  Highmoor; Light music: Between Pages, Evening Lamp — totaling 3,204,520
  bytes. `musicTrack` defaults to `off`; `musicVolume` defaults to 0.25. The
  Settings block has Off, four tracks, an independent volume slider, Play, and
  Stop. Nothing autoplays; ambient sound and music can play simultaneously with
  separate volumes; playback state is not saved; closing the panel does not
  stop music, while leaving/unmounting/Off/import does.
- **Counts:** 7 destinations, 64 discoveries (48 common, 16 rare), 27 upgrades
  (12 plot, 5 crop, 6 route, 4 decoration; 18,180 coins total), 11 “Growing up”
  rows, 7 crops, 16 plots, 4 decorations, 15 settings, 485 dictionary keys in
  each language, 142 SVG assets, 3 ambient WAVs, and 4 music OGGs. The new SVG
  set totals 260,580 bytes and the approved four OGG files total 3,204,520
  bytes.
- **Accepted post-0.3.1 audit follow-up:** confirmation before an upgrade that
  would leave a next-round seed shortfall under the current empty plots; Plant
  now for empty affordable plots plus rare unlock/first-harvest hints; specific
  crop prerequisites, reward values, fit notes, and corrected order; accurate
  growth help; settlement summaries limited to the current round with a
  separate journal total and “Keep it” primary; Settings-only notification
  permission; accessible contrast and focus styling; full English crop-name
  wrapping, non-overlapping 320px header, helper-role placement, and stable
  panel height; and integer-only manual coin imports.
- **Saves and compatibility:** schema 8. Saves and exports from versions 1–7
  load and import automatically. Version 7 → 8 adds only the two music
  defaults and grants no new regions, routes, discoveries, upgrades, or other
  content. Loading an older save writes `state.v1-<timestamp>.json` through
  `state.v7-<timestamp>.json`; if that copy cannot be written, the old save is
  left untouched and migration is refused. Imports accept 1–8 and reject 9 or
  later. Schema 8 saves cannot be read by 0.3.1 or earlier; export before
  rolling back. DSH compatibility remains `^0.4.0-rc.1` (verified with
  `0.4.0-rc.1`) and Node.js 20 or newer is required.

## Distribution record (0.3.2)

**Published 2026-12-29.** The final candidate and registry tarball are
byte-identical. The npm tarball keeps the pre-publication snapshot; this
repository copy records the distribution details added after publication.

| Item | Record |
|---|---|
| Release candidate (pre-publication, final) | `dsh-focus-world-0.3.2.tgz`: **5,596,566 bytes**, 179 files; SHA-256 `3d0263f0289f7ee59e61a1db1b3df1cefb974d41a74d39e4d0ecc8901077c38c`; SHA-1 `6f0a5efa70dc4070886c10563a8b64e301694256`; SHA-512 `sha512-AGNx3i2dRw+kzR4C/PUmEd3grjJ/vmg1DfcBRhuRH21na7sxm5RtJQ+sSC7BAeD9lAqE0/9rm08s96hS6Ny93w==`. Contents: 142 SVG assets + `icon.svg` + `docs/preview.svg` (144 SVGs), 3 WAV, 4 OGG; no tests/scripts/notes/tarballs. Independent preflight: READY WITH ADMIN GATES (R1 dev/public NOTES sync fixed; R2/R3 handled before publication). Clean-profile candidate smoke: **PASS** (51/51 assertions). |
| npm version and registry tarball | `0.3.2`; `latest` = `0.3.2`; published **2026-12-29T04:05:11.371Z** (modified 2026-12-29T04:05:11.525Z); `gitHead` `5aa5c8fef1a22a6d1ca88b3dd01c7c4499db0a76`; registry tarball <https://registry.npmjs.org/dsh-focus-world/-/dsh-focus-world-0.3.2.tgz> is **5,596,566 bytes**, 179 files, byte-identical to the final candidate; `dist.shasum` `6f0a5efa70dc4070886c10563a8b64e301694256`; `dist.integrity` `sha512-AGNx3i2dRw+kzR4C/PUmEd3grjJ/vmg1DfcBRhuRH21na7sxm5RtJQ+sSC7BAeD9lAqE0/9rm08s96hS6Ny93w==`; `dist.fileCount` 179; `dist.unpackedSize` 7,310,154 bytes. |
| Post-publication clean install | **PASS** — fresh isolated `DSH_HOME` and profile `qa032p` on DSH 0.4.0-rc.1 / Node v24.21.0 / Chrome 159: registry install `dsh-focus-world@0.3.2` exit 0 (reused 0, downloaded 1); **179/179 installed files SHA-256-equal to the registry tarball**; lock integrity equals registry; fresh schema 8, 7 destinations / 64 discoveries / 27 upgrades / 15 settings / 485 dictionary keys; Plugins and Settings UI show v0.3.2 / running; music/ambient, Saltmirror 11/12, Highmoor 12/12, old Wickholm/Ember, v7→v8 import, v8 export (`appVersion 0.3.2`, schema 8), v9 rejection and cleanup passed; 0 non-deliberate app errors; 63/63 smoke assertions plus 12/12 harness preparation checks. Detailed smoke report is retained in the maintainer release archive. |
| GitHub `main` | Release commit **`e1e5bfd18b99008ba434040d6e7fe1eaa280c29d`** (parent prior 0.3.1 record `5e1023c4ded535336bd039ee2a96f42b30cb6083`; tree `f69a19b21b6f5a5bfa5929f1db907a225380244b`), same tree as local release commit `5aa5c8fef1a22a6d1ca88b3dd01c7c4499db0a76` (commit timestamps normalize differently via the REST Git Data API). CI run **52446213635**: success. |
| GitHub tag `v0.3.2` and Release | Annotated tag object `bacb44534f85536a3df5df661dd6f1364428085d` → `e1e5bfd`; Release id **501846950**, published **2026-12-29T04:07:54Z**; asset `dsh-focus-world-0.3.2.tgz` (5,596,566 bytes, digest `sha256:3d0263f0289f7ee59e61a1db1b3df1cefb974d41a74d39e4d0ecc8901077c38c`); <https://github.com/yasaxiwind/dsh-focus-world/releases/tag/v0.3.2>. |
| Release workflow | Run **52446241233** — success (tag/version verify, test, verify package, check npm visibility, **Publish to npm skipped** because the version was already present, registry tarball/checksum verification, and Create or complete GitHub Release all succeeded). |
| npm mirror | `registry.npmmirror.com/dsh-focus-world/latest` = `0.3.2`; `dist.shasum` = `6f0a5efa70dc4070886c10563a8b64e301694256`; tarball <https://registry.npmmirror.com/dsh-focus-world/-/dsh-focus-world-0.3.2.tgz>; checked after publication on 2026-12-29. |
| Earlier candidate smoke | No earlier candidate was published: one final candidate was built and pinned after all release-doc edits; the non-shipped NOTES sanitization did not alter it. Final candidate clean-profile smoke PASS; independent preflight confirmed all 179/179 files match the public tree. |
| Marketplace catalog | Existing community catalog entry from the 0.3.1 cycle points to this npm package; no new catalog PR was made for 0.3.2 (handled separately from the release workflow). |

---

# 0.3.1 verification record (published 2026-12-27)

> Historical record retained from the 0.3.1 release. It describes schema 7 and
> 0.3.1 features; the 0.3.2 sections above record current compatibility.

Release verification for the early test build, covering the post-0.3.0
**3C-07 through 3C-12** updates: seasonal plot decals, three seasonal idle
poses for Yunzhou, Rainbud Shoot, and the fifth destination Ember Spring. This
is a public record; it contains no local paths, credentials, or personal data.

This repository copy is the **published 0.3.1 verification** (publication
2026-12-27). The copy inside the npm tarball keeps the pre-publication
snapshot; the table below records the final candidate and registry details
added to the repository after publication. The 0.3.0 record is preserved
below as history.

## Environment

- DSH: declared compatibility `^0.4.0-rc.1`, verified with **`0.4.0-rc.1`**
  (0.3.0 declared `^0.3.0-rc.2`, verified with `0.3.0-rc.4`)
- Node.js: local v24.21.0 for the 3C-07–3C-12 test and QA runs; GitHub Actions
  uses Node.js 22
- npm: local 11.19.0; GitHub Actions uses the npm bundled with setup-node
- Browser QA history: Chrome 159.0.8154.113 headless in the DSH web client; DSH
  `0.3.0-rc.4` for 3C-07/3C-08 QA, `0.3.0-rc.5` for 3C-09 and 3C-12 QA, and
  **`0.4.0-rc.1`** for the 3C-13 closeout compatibility QA; 320/380/430
  responsive checks, light/dark and Chinese/English
- Candidate date: 2026-12-27
- Save schema: **7** (v7 adds Ember Spring destination, route, and discovery
  content ids; v6 added Rainbud Shoot; v5 added `mail`)
- Package: `dsh-focus-world@0.3.1`, dependency-free and local-only

### Candidate source fingerprint

SHA-256 of the pre-publication 0.3.1 candidate used for the checks below:

| File | SHA-256 |
|---|---|
| `package.json` | `11921bf3386a1a7e87aace6f74992d00f7fb901cd986c7d714714513dfeec4aa` |
| `index.js` | `e181c60a0d375a69871f1a99dd560110aa7870ee101124903f8de7337a855b27` |
| `client.js` | `bfb976f8ce446c2b7ad6290fbd0403475af87f1063529ffefb0df17523c297c8` |
| `cordis.patch.yml` | `d24cf3b50b2698893871e3742dbd4848f5235b4098161ee045b6d866f32cc69b` |
| `lib/engine.js` | `ae2123474c155999f796bf6f006909afcee81af9ef3462cd92682175c4964743` |
| `lib/rules.js` | `6b0063c61211d4cb2d022b4c0f54fd58588eaa45f040c73b61b85947adc4b9bf` |
| `lib/discoveries.js` | `6066fed6a15dd608f2b9156f424cc1e126625200432999e747191c08b3b6f48a` |
| `lib/content-en.js` | `79d60fc48eec28690dc1633596c2850e4506dcaf914fae9f098ec81629c04557` |
| `lib/letters.js` | `7899213233ab553cb888336ffbb19b8c29bd4348dffe9702c58a2d91138c5d70` |
| `locale/en.json` | `e849ea96e1925670177657d2b844512f4a965ee158b7f38c9d32bd0a356208af` |
| `locale/zh.json` | `f77b6041455502f929752f8cab2b4423470f5c3e015836bba6fc998085b93fa9` |
| `market/index.json` | `577be4b12f8dbd0ed4d49fafd9702958b26e1b491cc6c4f728cefd34317a0f88` |

The library hashes match the final 3C-12 QA-tested sources. The current
`index.js`, `client.js`, and `package.json` differ from the tested development
copy only where the release identity requires it: version constants
(0.3.0 → 0.3.1), the public package name and packaging fields, and the client's
public module id. The final tarball and registry hashes are recorded in the
Distribution record after publication.

## Pre-publication checks

| Check | Result |
|---|---|
| `npm test` | **177 tests passed**: 67 engine, 51 host, 59 client helper; includes `node --check index.js` and `node --check client.js` |
| `npm run verify:package` | Passed (**221 checks**), including version constants, public README policy/install links/engine range across docs, market metadata, all 20 new 3C-07–3C-12 assets, all 40 discovery postcards, the 16-file seasonal scene family, the required screenshots, and the package file list |
| `npm pack --dry-run --ignore-scripts` | Passed; **147 files**, **2.3 MB** packed and **3.7 MB** unpacked, including the 20 new assets; no tests, scripts, workflows, internal documents, browser screenshots, tarballs, or `.npmrc` |
| `npm run release:check` | Passed |
| JSON parsing | `package.json`, `locale/en.json`, `locale/zh.json`, and `market/index.json` parse successfully |
| Runtime sync | Development and public runtime, library, assets, tests, and package version/engines match at 0.3.1; the public package keeps its own package name, public client module id, and packaging fields |
| Release identity | `package.json`, Host `APP_VERSION`, Client `VERSION`, the first CHANGELOG entry, market index, README install links, and the release workflow's verified DSH note agree on 0.3.1 / `0.4.0-rc.1` |
| Stability | Full-suite runs ×3 and host-suite runs ×5 passed at 177/177 during 3C-12 delivery and final release checks |
| DSH 0.4.0-rc.1 closeout QA | PASS, 7/7 areas, 0 open defects; QA report and evidence retained in the release archive |

### Automated tests

- **177/177** tests pass: engine 67, host 51, client helper 59, 0 failures,
  cancelled, skipped, or todo. Checkpoints: 154/154 after 3C-07/3C-08 (engine
  60, host 45, client 49, including two Panel SSR tests), 165/165 after 3C-09
  (65/47/53), and 177/177 after 3C-10–3C-12 (67/51/59).
- `node --check` passed for the source and test files; the full suite was run
  three times and the host suite five times for the final 3C-12 files.
- Coverage highlights:
  - **Plot seasons (3C-07):** four 96×72 SVGs, per-file and total budgets,
    flat-SVG safety, asset routes, the strict enabled/season mapping, locked
    plot and notice-board exclusion, panel DOM order (base → decal → crop), and
    the zero-decal state when Scene atmosphere is off.
  - **Seasonal whale idle poses (3C-08):** three new 160×96 assets and the old
    five whale files frozen; the full season × weather × time × enabled mapping
    (rain precedence, winter-only snow, clear-night-only hush); away/back never
    overridden by weather; the three new alt keys; panel SSR for pose, alt,
    class, and `data-whale-pose`.
  - **Rainbud Shoot (3C-09):** crop data, copy, order, and counts; 100-coin
    unlock after Star-Blue Flower; 15-minute and 50-minute rounds each harvest
    once (net 24); standard auto-replant behaviour with rare auto-seeding off
    and on; the old six crops and 18 crop SVGs frozen; the purchase-preview
    warning copy.
  - **Ember Spring and schema 7 (3C-10–3C-12):** frozen v6 content rejects
    Ember ids while v7 accepts them; v1–v6 migrate and v7 loads as-is; imports
    accept 1–7 and reject 8, 0, and non-numbers; the safety copy includes v6;
    the route gate at 27/28 discoveries, 439/440 coins, and missing Wickholm
    prerequisite; region-page 0/3/7/8 subsets, no keeper row or substitute, and
    completion only at 8/8; arrival whale mapping, only-region usage, and
    no-hail fallback; the ten new assets' dimensions, budgets, static safety,
    and paths; old Wickholm DOM/copy and old 3A hashes.
  - **Preservation:** the 3A, 3B, and 3C-01–3C-06 coverage remains and passes,
    including Mail letters, replies, waits, archive/thread/keepsake, and the
    old-build save rejection paths.

### Browser QA

- **3C-12 Ember Spring + schema 7 QA — PASS, 0 3C-12 product defects:** all 7
  required areas passed on an isolated profile with DSH `0.3.0-rc.5`, Chrome
  159, and Node 24.21.0. Fresh schema-7 state showed 5 destinations, 40
  discoveries, 25 upgrades, 7 crops, 9 growth rows, 16 plot slots, 4
  decorations, 13 settings, and 414 dictionary keys. Real route probes: 27
  discoveries → `insufficient-discoveries`; 439 coins → `insufficient-gold`;
  missing Wickholm route → `upgrade-locked`; 28 discoveries + 440 coins + the
  Wickholm route (with “The Keeper of the Lamp” absent and Mail locked)
  purchased for 440 coins, added only the route/destination, opened the region
  page once, and the journal reopened it. Ember subsets 0/3/7/8 passed with
  eight 240×160 cards, completion only at 8/8 and signed “— Yunzhou”, no keeper
  row or substitute, and no pre-08 Axi/Wickholm/Mail spoilers. The arrival
  whale appeared only on the Ember page — not on welcome, idle day, idle
  night, away, back, report, or capsule — and a forced 404 removed the overlay
  without a hail fallback. The 12-cell matrix (320/380/430 × zh/en ×
  light/dark × 5 views) produced 60 screenshots with no overflow and 0 errors.
  Schema checks covered genuine v6 startup → v7 with a deep-equal
  `state.v6-*.json` safety copy and preserved data/mail, real UI v7 import,
  v8 rejection with state/files unchanged, v7 export, and rejection by the
  public 0.3.0/schema-5 build. Clean-path page/console/network errors were 0
  (deliberate 400/404 probes excluded).
- **3C-09 Rainbud QA — PASS, 0 defects:** DSH `0.3.0-rc.5`; 32/32 matrix
  screenshots (320/430 × zh/en × light/dark × upgrade row, growth list, field
  stages, picker) with zero overflow or clipped text. Real purchase 600→500,
  planting 500→490, a 15-minute round harvested 34 (net +24), and a 50-minute
  round also harvested once (+34); `autoSeedRare` off/on preview and actual
  replanting both stayed Rainbud; a genuine v5 startup migrated to v6 with a
  deep-equal `state.v5-*.json` safety copy and no gifted Rainbud; v6 import was
  accepted and the future v7 was rejected with state unchanged; old 18 crop
  SVGs were unchanged and the regression set passed.
- **3C-07 plot-season QA — PASS, 0 defects:** DSH `0.3.0-rc.4`; 48/48 cells
  (320/380/430 × zh/en × light/dark × four seasons) showed 16 plots as 12
  unlocked + 4 locked notice boards and exactly 12 decals when on, 0 when off;
  assets matched disk bytes and hashes; reduced motion, old-field art, and
  journal/mail/region regressions passed; 0 page/console/HTTP errors.
- **3C-08 seasonal whale QA — PASS, 0 defects:** DSH `0.3.0-rc.4`; 48/48 cells
  (rain/snow/hush/idle) matched asset, alt, class, and `data-whale-pose` with
  no overlap; 16/16 session contexts kept away/back and the old alt; toggling
  Scene atmosphere off returned idle (rain) as expected; region, welcome,
  report, and capsule sentinels passed; 0 application errors.
- **DSH `0.4.0-rc.1` compatibility QA — PASS (3C-13 closeout):** all 7 required
  areas passed on a fresh temp profile with DSH **0.4.0-rc.1**, Node v24.21.0,
  Chrome 159.0.8154.113, linked dev copy 0.3.1/schema 7; 0 blocker, 0 major,
  0 open minor. Verified DSH Plugins shows **专注小世界 v0.3.1 / 运行中** with
  no refusal; 177/177 tests ×3 and host 51/51 ×5; fresh 5 destinations / 40
  discoveries / 25 upgrades / 7 crops / 9 growth rows / 13 settings. Covered
  fixed-focus and Flowtime flows, stats, settings/language switch, ambient
  play/stop, `focus_world_status` 12-key output with journal.total 40, Wickholm
  page and keeper, Mail keepsake/Axi art, a real four-round reply flow with
  eight fixed replies and exact 8-hour waits, all 40 postcard assets (old 24
  byte-identical to 0.3.0), and pre-08 gating (Ember page reachable with no
  Axi/Mail spoiler; no Mail tab until wickholm-08). Regression: **16/16**
  season × time cells plus **4/4** weather states, lantern glow only at
  dusk/night, Scene atmosphere off returns the plain `island.svg`, 16 season
  plot decals and correct whale idle poses; Rainbud 15-minute flow and 50-minute
  single harvest; Ember route gate 27/28, 439/440, prerequisite, real purchase
  once, 8/8 completion/sign; genuine v6→v7 startup with deep-equal safety copy,
  v7 import, v8 rejection, v7 export 0.3.1/schema 7, old 0.3.0 build rejection;
  a 12-cell (320/380/430 × zh/en × light/dark × 5 views) responsive matrix with
  0 overflow/errors and reduced-motion checks. Isolated server/CDP ports and
  temp state were removed; dev 142 files and public runtime stayed
  hash-identical; 146 QA screenshots plus closure probe, evidence manifest 274
  files. One minor QA finding, **FW-3C13-MINOR-01** (stale dev `locale`
  description shown in DSH plugin detail), was fixed by syncing the updated
  0.3.1 public locale into dev and confirmed live; it is **FIXED & CLOSED**.
  The independent QA report and evidence manifest are retained in the
  maintainer release archive. Browser QA history above refers to
  earlier dev builds; this 0.4.0-rc.1 run is the release closeout gate.
- Non-blocking observation retained: at 320 px the shared scene header's
  app-name pill can be partly covered by the season-weather chip and the
  helper-role pill ellipsizes. This predates 3C-12 and is not introduced by
  Ember Spring; Ember rows, pages, and completion content fit at 320/380/430.

### Independent review

- **3C-07/3C-08:** art review 3C-07 **PASS WITH MINOR** (report wording fixed;
  assets accepted as-is); 3C-08 art **PASS** with no findings. The combined
  code review first returned **NEEDS REVISION** for missing Panel SSR tests and
  documentation only — no runtime defect; the tests were added, assertions
  tightened, and docs completed, and the re-review returned **PASS WITH
  MINOR**.
- **3C-09:** art **PASS WITH MINOR** (documentation-only notes; assets accepted
  as-is; old 18 crop SVGs frozen); code **PASS WITH MINOR** with no
  blocker/major/product-code defect. The independent economy simulation's
  original **NO-GO** is retained and is not rewritten as a pass; the lead
  accepted a limited override for Rainbud strictly as a 15-minute specialist,
  with the single-harvest caveat visible in the upgrade description and the
  known trade-offs recorded. Browser QA **PASS**.
- **3C-10–3C-12:** content review **PASS WITH MINOR** (F1–F5 fixed; the eight
  discoveries, their rarity, and the route gate unchanged); art G2 **PASS WITH
  MINOR** (a missing top-level index was added; 10 assets accepted and frozen);
  an independent schema-7 data/validation review **PASS WITH MINOR** (no
  fixes required); final code review **PASS WITH MINOR** with no
  blocker/major/product-code defect; browser QA **PASS**.

## What 0.3.1 includes

- **3C-07 — Plot seasons:** four original 96×72 flat SVGs
  (`plot-season-spring/summer/autumn/winter.svg`; 5,311 bytes against a
  6,144-byte budget) on unlocked plots only, empty or planted. Locked plots
  and notice boards have none; with “Scene atmosphere” off none are drawn. No
  new setting, locale key, animation, or save field.
- **3C-08 — Seasonal whale idle poses:** three original 160×96 SVGs
  (`whale-rain.svg`, `whale-snow.svg`, `whale-hush.svg`; 17,836 bytes against a
  19,968-byte budget). Idle-only and requiring Scene atmosphere: rain → rain,
  winter snow → snow, clear night → hush, otherwise idle; running/paused/
  Flowtime keeps away and a break keeps back. `whale-hail.svg` stays the
  Wickholm Cape pose. Three new alt texts; existing alt unchanged; no new
  state.
- **3C-09 — Rainbud Shoot:** the seventh crop, standard and non-rare, 15 growth
  minutes, seed 10 → harvest 34 (net 24), unlocked by a 100-coin upgrade after
  Star-Blue Flower. It is a 15-minute specialist; the upgrade description says
  longer focus sessions harvest it only once, and a 50-minute round still
  harvests once. Standard auto-replant behaviour, unaffected by rare
  auto-seeding. Three new 48×48 stage SVGs (8,480 bytes against a
  15,360-byte budget); old crops unchanged.
- **3C-10–3C-12 — Ember Spring:** the fifth destination `ember-spring` with
  eight whale-POV discoveries (six common, two rare — “The Warm-Place Flower”
  and “Warm Wings”), each with an original 240×160 postcard. The route needs
  28 unique discoveries, 440 coins, and the Wickholm Cape route, with no rare
  discovery gate; rare-discovery chance 0.56. Buying it opens the region page
  once: original 560×260 `region-ember-spring.svg`, the arrival whale
  `whale-ember.svg` used only there, the unlock story, no keeper row or
  substitute, and a completion page signed “— Yunzhou” only at 8/8. Ten new
  art files total 79,636 bytes against a 195,584-byte budget. Seven new
  dictionary keys (414 total); no Axi, Mail, companion, setting, currency, or
  plot is added.
- **Counts:** 5 destinations, 40 discoveries (all with original postcards),
  25 upgrades (12 plot / 5 crop / 4 route / 4 decoration), 9 “Growing up” rows
  (5 seeds + 4 routes), 7 crops, 16 plots, 4 decorations, 13 settings, and
  16,800 coins to buy every upgrade. The 20 new assets total 111,263 bytes
  against a 237,056-byte budget.
- **Preserved:** Wickholm Cape's route, region page, keeper row, and eight
  postcards; the original 24 discovery titles/bodies (including “traveler”
  wording); Mail's four letters, replies, waits, keepsake, and Mail still
  unlocking only through “The Keeper of the Lamp”; and all 3C-01–3C-06
  seasonal scenes, postcards, portrait, and keepsake band.
- **Saves and compatibility:** save schema 7. Schema 1–6 load and import
  automatically; migration preserves data and mail and grants no new content.
  Loading a schema 1–6 save writes `state.v1-<timestamp>.json` through
  `state.v6-<timestamp>.json`; imports accept 1–7 and reject 8 or later.
  0.3.0 and earlier (schema 5 or older) and the unreleased schema-6 3C-09
  development build cannot read schema 7 saves. DSH compatibility is
  `^0.4.0-rc.1` (verified with `0.4.0-rc.1`); Node.js 20 or newer is required.
  The package remains dependency-free and local-only.

## Distribution record (0.3.1)

**Published 2026-12-27.** The final candidate and registry tarball are
byte-identical. The npm tarball keeps the pre-publication snapshot; this
repository copy records the distribution details added after publication.

| Item | Record |
|---|---|
| Release candidate (pre-publication, final) | `dsh-focus-world-0.3.1.tgz`: **2,347,601 bytes**, 147 files; SHA-256 `b103a32364495ccd61a2835672c91f8bdedd2bccb4c8d6cc32de5c2e5b51d6ff`; SHA-1 `807965fc37617fc10b5564da6ec7233a08134aa5`; SHA-512 `sha512-tCvEP6gkroS/xS9KKQLqR0U6pUQMuZ81rw/1VjLVZaKYtMEyiPHb08pjoXuE4hbNkQpZrhJpQTMurkFfTHxjKA==`. Independent preflight: READY WITH MINOR, with only the Git-history re-parent gate (resolved); no package or open documentation defect. Clean-profile candidate smoke: PASS. |
| npm version and registry tarball | `0.3.1`; `latest` = `0.3.1`; published **2026-12-27T12:21:09.754Z**; `gitHead` `03a2784b7d119d5cf14c5e022d7924892a87ca79`; registry tarball <https://registry.npmjs.org/dsh-focus-world/-/dsh-focus-world-0.3.1.tgz> is **2,347,601 bytes**, 147 files, byte-identical to the final candidate; `dist.shasum` `807965fc37617fc10b5564da6ec7233a08134aa5`; `dist.integrity` `sha512-tCvEP6gkroS/xS9KKQLqR0U6pUQMuZ81rw/1VjLVZaKYtMEyiPHb08pjoXuE4hbNkQpZrhJpQTMurkFfTHxjKA==`; `dist.fileCount` 147; `dist.unpackedSize` 3,670,887 bytes. |
| Post-publication clean install | **PASS** — fresh isolated `DSH_HOME` and profile `qa031p` on DSH 0.4.0-rc.1 / Node 24.21.0 / Chrome 159: registry install `dsh-focus-world@0.3.1` exit 0; 147/147 installed files SHA-256-equal to the registry tarball; lock integrity equals registry; fresh schema 7, 5 destinations / 40 discoveries / 25 upgrades / 7 crops / 9 growth rows; Settings and Plugins UI show v0.3.1 / running; Ember page, Rainbud, old Wickholm/Mail, v6→v7 import, v7 export (appVersion 0.3.1, schema 7), v8 rejection and cleanup passed; 0 non-deliberate app errors. Detailed smoke report is retained in the maintainer release archive. |
| GitHub `main` | Release commit **`e447e19c93ec419f115f9fc41f8502db766678a0`** (parent `1c62fe3`; tree `bf06dfa49bef0ea93ca2b85e1ddf8d8e0287bdd6`), same tree as the local release commit `03a2784b7d119d5cf14c5e022d7924892a87ca79` (commit timestamps normalize differently via the REST Git Data API). CI run **52107447316**: success. |
| GitHub tag `v0.3.1` and Release | Annotated tag object `0e8895197df466f7cd31799794bf6426f68e497b` → `e447e19`; Release id **499523039**, published **2026-12-27T12:23:00Z**; asset `dsh-focus-world-0.3.1.tgz` (2,347,601 bytes, digest `sha256:b103a32364495ccd61a2835672c91f8bdedd2bccb4c8d6cc32de5c2e5b51d6ff`); <https://github.com/yasaxiwind/dsh-focus-world/releases/tag/v0.3.1>. |
| Release workflow | Run **52107873571** — success (tag/version verify, test, verify package, check npm visibility, **Publish to npm skipped** because the version was already present, registry tarball/checksum verification, and Create or complete GitHub Release all succeeded). |
| npm mirror | `registry.npmmirror.com/dsh-focus-world/latest` = `0.3.1`; `dist.shasum` = `807965fc37617fc10b5564da6ec7233a08134aa5`; tarball <https://registry.npmmirror.com/dsh-focus-world/-/dsh-focus-world-0.3.1.tgz>; checked after publication on 2026-12-27. |
| Earlier candidate smoke | No earlier candidate was separately smoke-tested: only docs-only repacks preceded the final candidate (2,347,636 / 2,347,631 B, discarded). Final candidate clean-profile smoke PASS; independent preflight confirmed all 147/147 files match the public tree. |
| Marketplace catalog | Community catalog PR #26758 was merged (merge commit `8ff5185659966a1de3d48f18afdeb315907a00ce`); the existing community listing points to this npm package and no new PR is needed. |

---

## 0.3.0 verification record (published 2026-12-26)

> Historical record. The statements below describe 0.3.0 (schema 5, DSH
> `^0.3.0-rc.2`, verified with `0.3.0-rc.4`). See the 0.3.1 sections above for
> current compatibility.

Release verification for the early test build, covering the **3C “The Lantern
Almanac” / 岁时灯册** update. This is a public record; it contains no local
paths, credentials, or personal data.

This is the release verification record for 0.3.0. The copy inside the npm
tarball keeps the pre-publication snapshot; this repository copy records the
published distribution details added after release.

### Environment

- DSH: declared compatibility `^0.3.0-rc.2`, verified with **`0.3.0-rc.4`**
- Node.js: local v24.21.0; GitHub Actions uses Node.js 22
- npm: local 11.19.0; GitHub Actions uses the npm bundled with setup-node
- Browser: Chrome 159.0.8154.113 headless in the DSH web client; 320/380/430
  responsive checks, 1258-wide checks, light/dark and Chinese/English
- Release date: 2026-12-26
- Save schema: **5** (unchanged from 0.2.5; no new fields or migrations)
- Package: `dsh-focus-world@0.3.0`, dependency-free and local-only

### Pre-publication checks

| Check | Result |
|---|---|
| `npm test` | **148 tests passed**: 60 engine, 43 host, 45 client helper; includes `node --check index.js` and `node --check client.js` |
| `npm run verify:package` | Passed (**201 checks**), including version constants, public README policy/install links/engine range across docs, market metadata, all 32 discovery postcards, the 16-file seasonal scene family, the two new Mail art files, the required screenshots, and the package file list |
| `npm pack --dry-run --ignore-scripts` | Passed; **127 files**, **2.3 MB** packed and **3.5 MB** unpacked, including the new 3C assets and refreshed screenshots; no tests, scripts, workflows, internal documents, browser screenshots, tarballs, or `.npmrc` |
| `npm run release:check` | Passed |
| JSON parsing | `package.json`, `locale/en.json`, `locale/zh.json`, and `market/index.json` parse successfully |
| Runtime sync | Development and public runtime, library, assets, tests, and package version/engines match at 0.3.0 |
| Release identity | `package.json`, Host `APP_VERSION`, Client `VERSION`, the first CHANGELOG entry, market index, README install links, and the release workflow's verified DSH note agree on 0.3.0 / `0.3.0-rc.4` |
| Stability | Full-suite runs ×3 and host-suite runs ×5 passed at 148/148 during 3C delivery and final release checks |

#### Automated tests

- **148/148** tests pass: engine 60, host 43, client helper 45, 0 failures.
  Checkpoints: 140/140 after the first postcard batch, 144/144 after seasonal
  layers, 145/145 after Windbell postcards, 146/146 after Firefly postcards
  and 148/148 after Axi's portrait and keepsake band.
- `node --check` passed for the source and test files; full-suite runs were
  repeated and the host suite was run five times.
- Coverage highlights:
  - **Postcards:** 24 new original 240×160 postcards across Edgewood Trail,
    Windbell Valley and Firefly Marsh; all 32 discoveries now have a valid
    `art` mapping and existing file; original 24 titles/bodies stay frozen;
    six common and two rare cards per route; per-card and per-batch budgets,
    real flat-SVG safety, asset routes, and common/rare field colours are
    checked.
  - **Seasonal scene family:** 16 original 560×260 SVGs (four bases, four
    features, light layers, optional glows and two weather layers); layering
    order, scene/weather decisions, atomic fallback when a base or light fails,
    rain hiding flying seasonal particles, one winter snow family, and
    reduced-motion behaviour.
  - **Mail art:** `portrait-axi.svg` (96×96, 3,883 B) and
    `letter-keepsake-band.svg` (320×48, 2,399 B); frozen `MAIL_ART` mapping for
    the four letters and keepsake; 32 px sender portrait on every full letter
    sheet, 56 px portrait plus band at the keepsake; `mail-seal.svg` and
    `mail-postmark.svg` byte-identical and still the only `mail-*` files;
    no optional cup stamp.
  - **3A/3B preservation:** Wickholm Cape region/unlock/art, Mail letters,
    replies, opener variants, fixed 8-hour wait, archive/thread/keepsake,
    schema v5 validation and v1–v4 migration chain, import/export, and
    `focus_world_status` privacy tests remain unchanged and passing.

#### Browser QA

- **3C-06 Mail art QA — PASS, 0 product defects:** 103 items (86 PNG captures
  and 17 data/text files) on an isolated profile with DSH 0.3.0-rc.4, Chrome
  159 and Node 24.21.0. Six Mail states × four locale/theme combinations ×
  320/430 = **48 cells with 0 errors**; 32 additional single-letter cells;
  616 text blocks with zero pairwise overlap; sender portraits 32×32 and
  keepsake portrait 56×56 at the approved slots; the live keepsake band
  measured 320×48 at 430 and 212×31.8 at 320 (scaled, readable); seal →
  band → portrait → eyebrow/title order verified; archive rows remain
  postmark-only; four real replies, four 8-hour waits (`28,800,000 ms`) and
  real navigation through archive, thread and keepsake passed; reduced-motion
  re-run had zero geometry differences and no new animation; `#fff8e8` paper
  stayed fixed in light and dark themes; 0 application console/page/HTTP
  errors; all four new Mail art responses matched disk bytes.
- **3C-05 Firefly QA — PASS, 0 defects:** 128 Firefly cards across 16
  locale/theme/width cells; 32-card coexistence proof with all 32 artworks;
  16 report-modal cells; contrast checks; reduced motion and regression.
- **3C-04 Windbell QA — PASS, 0 defects:** 128 Windbell cards across 16
  locale/theme/width cells, report modal, coexistence, reduced motion and
  network checks.
- **3C-03 seasonal scene QA — PASS after one fix:** one particle-readability
  defect was fixed and retested (large tiled sprites reduced to small
  individual particles below the 31% cap); layered scene/season/weather/
  reduced-motion/fallback paths, locale/theme/width matrix, and non-scene
  regression passed.
- **3C-02 Edgewood QA — PASS, 0 defects:** all eight Edgewood postcards in
  128 journal cells, report modal, coexistence, contrast and text-only-row
  fallback checks passed.
- **3C-01 light/lantern QA — PASS, 0 defects:** four time-of-day light layers
  and two optional glow layers on 28 primary frames and 430 frames; atomic
  legacy fallback, lane conditions and reduced-motion behavior passed.
- Non-blocking observations retained: at 320 px English, a few long pill or
  sender lines wrap; the report-modal art keeps the existing 220 px max height
  with side gutters at wide sizes; the live 320 px keepsake band is 212 px
  wide (clear and proportionate). None causes clipping, overlap, or blocked
  reading.

#### Independent review

- **Art reviews:** 3C-01, 3C-02, 3C-03, 3C-04, 3C-05 and 3C-06 each returned
  **PASS WITH MINOR** with no blocker or major. The 3C-06 portrait and band
  were accepted as-is; its only note was a report-text wording fix (no asset
  change). 3C-03's particle fix was retested before its final pass.
- **Code reviews:** 3C-01 through 3C-06 each returned **PASS WITH MINOR** with
  no blocker or major. Minor documentation follow-ups were completed before
  release; test suites were rerun after the final edits.

### What 0.3.0 includes

- **3C-01 / 3C-03 — The Lantern Almanac scene:** 16 original 560×260 SVGs
  layered as seasonal base, matching feature, time-of-day light, optional
  lantern/lights glow and optional rain/snow; scene atmosphere switch and
  atomic legacy fallback. No number or save changes.
- **3C-02 / 3C-04 / 3C-05 — all 32 discovery postcards:** 24 new original
  240×160 postcards for Edgewood Trail, Windbell Valley and Firefly Marsh;
  Wickholm Cape's eight already existed. Old titles, bodies, rarity, and order
  are unchanged, including the “traveler” wording. Total new postcard bytes:
  74,145 + 66,075 + 88,510 = 228,730.
- **3C-06 — Axi portrait and keepsake band:** two new decorative SVGs
  (`portrait-axi.svg`, `letter-keepsake-band.svg`) in a separate `MAIL_ART`
  map; sender-row 32 px portrait, keepsake 56 px portrait and 320×48 band. The
  optional cup stamp was not made; no letter/reply/wait/save changes.
- **Unchanged:** four destinations, 32 discoveries (24 original + 8 Wickholm
  Cape), six crops, 16 plots, 23 upgrades, seven “Growing up” rows, all
  gameplay numbers, and save schema 5. A 0.2.5 save loads without migration.
  0.2.4 (schema 3) and schema-4 Wickholm Cape preview builds cannot read
  schema-5 saves; export a save before rolling back. DSH compatibility remains
  `^0.3.0-rc.2` (verified with 0.3.0-rc.4); Node.js 20 or newer is required.
  The plugin remains dependency-free and local-only.

### Distribution record (0.3.0)

Recorded in the public repository copy after publication; the npm tarball
keeps the pre-publication snapshot above.

| Item | Record |
|---|---|
| Release candidate (pre-publication, final) | `dsh-focus-world-0.3.0.tgz`: **2,296,929 bytes**, 127 files; SHA-256 `e81533dbaadd2241cc35cb21c01afccc26d9f0ac53982dfb6800fb1be2d7ab52`; SHA-1 `3e92d514105b0bfe498e3735aeabb0b027b7aab2`; SHA-512 `sha512-c8YtYDkHfANCVqB4Pf6Jv/8NJ2iZWqZi3ollbRZQlxfxmR9gaePQK3j7BEmR3KrzRBuaq9wokea5Il6WwMDoRA==` |
| npm version and registry tarball | `0.3.0`; `latest` = `0.3.0`; published `2026-12-26T06:08:26.803Z`; registry tarball <https://registry.npmjs.org/dsh-focus-world/-/dsh-focus-world-0.3.0.tgz> is **2,296,929 bytes**, byte-identical to the final candidate; `dist.shasum` = `3e92d514105b0bfe498e3735aeabb0b027b7aab2`; `dist.integrity` = `sha512-c8YtYDkHfANCVqB4Pf6Jv/8NJ2iZWqZi3ollbRZQlxfxmR9gaePQK3j7BEmR3KrzRBuaq9wokea5Il6WwMDoRA==`; `fileCount` 127; `unpackedSize` 3,473,896 |
| Post-publication clean install | Passed. A fresh temporary DSH home and clean profile installed `dsh-focus-world@0.3.0` from the registry by exact version; all 127 installed files matched the registry extraction; Settings showed `专注小世界 v0.3.0`. A validated schema-5 keepsake fixture showed the winter layered scene, all 32 journal postcards, the keepsake's seal → band → portrait order and a 32 px sender portrait; export reported appVersion 0.3.0 / schema 5; there were no application HTTP errors, page errors, console errors, or external requests. |
| GitHub `main` | Release commit `107c1d934cf50efcc44f5d8c9ea8253811bb5dfc` (`Release dsh-focus-world 0.3.0`); CI run `51907578533` succeeded. This post-publication verification record is committed to `main` separately. |
| GitHub tag `v0.3.0` and Release | Annotated tag `v0.3.0` at the release commit; Release `498105824` published `2026-12-26T06:12:57Z` with asset `dsh-focus-world-0.3.0.tgz` (2,296,929 bytes, GitHub asset digest `sha256:e81533dbaadd2241cc35cb21c01afccc26d9f0ac53982dfb6800fb1be2d7ab52`); <https://github.com/yasaxiwind/dsh-focus-world/releases/tag/v0.3.0> |
| Release workflow | Run `51907582126` succeeded. `0.3.0` had already been published to npm manually, so the workflow skipped only `npm publish`, then downloaded and verified the registry tarball against `dist.integrity` and `dist.shasum` and created the GitHub Release. |
| npm mirror | `0.3.0` was visible on `registry.npmmirror.com` (`latest` = `0.3.0`, shasum `3e92d514105b0bfe498e3735aeabb0b027b7aab2`), checked `2026-12-26T06:17Z` |
| Earlier candidate smoke | Passed on a pre-publication candidate with identical runtime and assets (`2,296,940` bytes, SHA-256 `67959665a696cfc6184e4a9121cf7a02a45ad2d548ea2b9a41afab740e2a7274`). The final candidate changed only four release-doc wording lines, passed an independent preflight, and the post-publication registry install above verified the final artifact. |
| Marketplace catalog | Pull request submitted to `awesome-dsh-plugin/awesome-dsh-plugin` (one plugin YAML file; the submission gate and checks passed; awaiting maintainer review). |
