# Verification — dsh-focus-world 0.2.1

Release verification for the early test build. This is a public record; it
contains no local paths, credentials, or personal data.

## Environment

- DSH: 0.3.0-rc.2
- Node.js: local v24.21.0; GitHub Actions uses Node.js 22
- npm: local 11.19.0; GitHub Actions uses the npm bundled with setup-node
- Browser: Chromium in the DSH web client
- Release date: 2026-12-16

## Pre-publication checks

| Check | Result |
|---|---|
| `npm test` | **73 tests passed**: 41 engine, 25 host, 7 client helper |
| `node --check index.js`, `node --check client.js` | Passed (included in `npm test`) |
| `npm run verify:package` | Passed (132 checks), including version constants, public README policy/install links/engine range across docs, market metadata, and package file list |
| `npm pack --dry-run` | Passed; 55 files, no tests, scripts, workflows, internal planning/review documents, or tarballs |
| `npm run release:check` | Passed |
| Stability | 100 repeated host-test runs and 40 repeated full-suite runs passed after Windows temp-file cleanup hardening |
| JSON parsing | Package, both locale files, and market index parse successfully |
| Runtime sync | Public runtime, library, assets, tests, and package version/engines match the development source (`sync:release:check` passed before the release commit) |

## Clean installations

| Check | Result |
|---|---|
| Fresh DSH profile and independent DSH_HOME, install from the candidate tarball (SHA-256 `bc27ba2251b5c543e1bc85f3127642a66a7ab6aeafdba95f3cffba8ec890bde4`, byte-identical to the registry tarball) | Passed; onboarding and panel loaded, Settings showed `v0.2.1`, auto-seeding preview showed growth minutes and cost, fixed 25-minute session started, ended early with the report, and returned to Settings |
| Fresh DSH profile and independent DSH_HOME, install `dsh-focus-world@0.2.1` from npm | Passed; panel loaded with the 0.2.1 auto-seeding preview and Settings showed `v0.2.1` |
| Host suite coverage | Read-only `focus_world_status` registration/response, authenticated routes, assets, import/export, and save failure paths are covered by the 73 automated tests; no LLM session was invoked during this verification |

## Distribution

| Check | Result |
|---|---|
| npm version and registry tarball | `0.2.1`; `latest` = `0.2.1`; published `2026-12-16T15:00:53Z`; registry SHA-1 `8578b617da6a257d482e175e378d94afef42d1c8`; `dist.integrity` = `sha512-ugWc2vM3VIlo+sHvUTYCKdkHA4DkIR4YmYvn665+s+WLBScUP3VBUitMqt5aBaYR6uEE2EJYAnn1Q0hukTve5A==`; downloaded tarball is 1,565,776 bytes, 55 files, SHA-256 `bc27ba2251b5c543e1bc85f3127642a66a7ab6aeafdba95f3cffba8ec890bde4`; checksums match |
| GitHub `main` | `67e8f7b3c02281b24bf52ffe0cf84532b60e44a9` pushed; CI run 49826350131 succeeded |
| GitHub tag `v0.2.1` and Release | Tag at `67e8f7b`; Release 484984071 published `2026-12-16T15:02:04Z` with `dsh-focus-world-0.2.1.tgz` (1,565,776 bytes, GitHub asset digest `sha256:bc27ba2251b5c543e1bc85f3127642a66a7ab6aeafdba95f3cffba8ec890bde4`) downloaded from the registry and verified against `dist.integrity` and `dist.shasum` |
| Release workflow | Run 49826613948 succeeded on attempt 2. The first attempt ran while npm was still processing the manual publish and failed at the publish-visibility step; after `0.2.1` became visible on npm, the run was rerun and completed the checksum-verified Release. The repository workflow and `RELEASE.md` now document waiting for npm visibility and retry longer before failing; future releases should push the tag after `npm view dsh-focus-world@<version> version` succeeds |
| npm mirror | `0.2.1` available on `registry.npmmirror.com` |
| Community catalog | Not submitted in this release; handled separately by the maintainer |

## Notes

- No runtime dependencies were added.
- The DSH compatibility range is `^0.3.0-rc.2`, verified with `0.3.0-rc.2`.
- The copy of this file inside the npm tarball is the pre-publication snapshot;
  this repository copy records the post-publication checks.
- Update and release verification follows `RELEASE.md`; DSH upgrade checks are
  listed in `UPGRADING.md`.
