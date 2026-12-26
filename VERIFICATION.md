# Verification — dsh-focus-world 0.3.0

Release verification for the early test build, covering the **3C “The Lantern
Almanac” / 岁时灯册** update. This is a public record; it contains no local
paths, credentials, or personal data.

This is the release verification record for 0.3.0. The copy inside the npm
tarball keeps the pre-publication snapshot; this repository copy records the
published distribution details added after release.

## Environment

- DSH: declared compatibility `^0.3.0-rc.2`, verified with **`0.3.0-rc.4`**
- Node.js: local v24.21.0; GitHub Actions uses Node.js 22
- npm: local 11.19.0; GitHub Actions uses the npm bundled with setup-node
- Browser: Chrome 159.0.8154.113 headless in the DSH web client; 320/380/430
  responsive checks, 1258-wide checks, light/dark and Chinese/English
- Release date: 2026-12-26
- Save schema: **5** (unchanged from 0.2.5; no new fields or migrations)
- Package: `dsh-focus-world@0.3.0`, dependency-free and local-only

## Pre-publication checks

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

### Automated tests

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

### Browser QA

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

### Independent review

- **Art reviews:** 3C-01, 3C-02, 3C-03, 3C-04, 3C-05 and 3C-06 each returned
  **PASS WITH MINOR** with no blocker or major. The 3C-06 portrait and band
  were accepted as-is; its only note was a report-text wording fix (no asset
  change). 3C-03's particle fix was retested before its final pass.
- **Code reviews:** 3C-01 through 3C-06 each returned **PASS WITH MINOR** with
  no blocker or major. Minor documentation follow-ups were completed before
  release; test suites were rerun after the final edits.

## What 0.3.0 includes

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

## Distribution record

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
