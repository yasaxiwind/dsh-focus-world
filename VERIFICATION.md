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

## Distribution and clean-install verification

Post-publication verification (npm publication, registry tarball checksums,
GitHub tag/Release asset, CI and Release workflows, npm mirror, and clean-profile
installs) is recorded in this file on `main` after the release. The copy of this
file inside the npm tarball is the pre-publication snapshot.

## Notes

- No runtime dependencies were added.
- The DSH compatibility range is `^0.3.0-rc.2`, verified with `0.3.0-rc.2`.
- Update and release verification follows `RELEASE.md`; DSH upgrade checks are
  listed in `UPGRADING.md`.
