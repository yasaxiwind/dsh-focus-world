# Verification — dsh-focus-world 0.2.2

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
| `npm test` | **78 tests passed**: 42 engine, 25 host, 11 client helper |
| `node --check index.js`, `node --check client.js` | Passed (included in `npm test`) |
| `npm run verify:package` | Passed (132 checks), including version constants, public README policy/install links/engine range across docs, market metadata, screenshots, and package file list |
| `npm pack --dry-run` | Passed; 56 files, no tests, scripts, workflows, internal planning/review documents, or tarballs |
| `npm run release:check` | Passed |
| Stability | 5 repeated full-suite runs and 20 repeated host-suite runs passed |
| JSON parsing | Package, both locale files, and market index parse successfully |
| Runtime sync | Public runtime, library, assets, tests, and package version/engines match the development source (`sync:release:check` passed before the release commit) |
| Feature QA | In an isolated DSH profile and independent DSH_HOME: docking the capsule to both left and right edges persisted across reloads; a real 5-minute fixed focus ending while text was being typed in the DSH input kept focus, showed the completion bubble without a modal or backdrop, auto-hid after about 10 seconds with an unread dot remaining, and opened the report only on click; focus pausing the bubble preserved the remaining time; the journal keepsake page appeared after a full route; all checks used disposable test data |
| Independent review | No blocker or major findings; review follow-ups applied (event-aware pending-report notice key, remaining-time pause and fade, shared dock fallback timer, resource-chip accessible name, explicit 90px capsule height, extra tests) |

## Clean installations

| Check | Result |
|---|---|
| Candidate tarball clean-profile install (pre-publication) | Pending; to be recorded in the repository copy after publication |
| Fresh DSH profile and independent DSH_HOME, install `dsh-focus-world@0.2.2` from npm | Pending; to be recorded in the repository copy after publication |
| Host suite coverage | Read-only `focus_world_status` registration/response, authenticated routes, assets, import/export, `capsuleDock` validation and save compatibility, and save failure paths are covered by the 78 automated tests; no LLM session was invoked during this verification |

## Distribution

| Check | Result |
|---|---|
| npm version and registry tarball | Pending publication — this file inside the npm tarball is the pre-publication snapshot |
| GitHub `main`, tag `v0.2.2`, and Release | Pending publication — recorded in the repository copy after release |
| Release workflow | Pending publication |
| npm mirror | Pending publication |
| Community catalog | Not submitted in this release; handled separately by the maintainer |

## Notes

- No runtime dependencies were added.
- The DSH compatibility range remains `^0.3.0-rc.2`, verified with `0.3.0-rc.2`.
- Save schema version stays 2; 0.2.1 saves and exports without `settings.capsuleDock`
  load as untucked, and v1 saves are migrated with `capsuleDock: null`.
- The copy of this file inside the npm tarball is the pre-publication snapshot;
  this repository copy records the post-publication checks.
- Update and release verification follows `RELEASE.md`; DSH upgrade checks are
  listed in `UPGRADING.md`.
