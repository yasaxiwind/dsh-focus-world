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
| Feature QA | In an isolated DSH profile and independent DSH_HOME: docking the capsule at the right edge persisted across a reload, and left- and right-edge docks remained stable well beyond the client fallback timer in retests; a real 5-minute fixed focus ending while text was being typed in the DSH input kept focus, showed the completion bubble without a modal or backdrop, auto-hid after about 10 seconds with an unread dot remaining, and opened the report only on click; focus pausing the bubble preserved the remaining time; the journal keepsake page appeared after a full route; all checks used disposable test data |
| Independent review | No blocker or major findings; review follow-ups applied (event-aware pending-report notice key, remaining-time pause and fade, shared dock fallback timer, resource-chip accessible name, explicit 90px capsule height, extra tests) |

## Clean installations

| Check | Result |
|---|---|
| Candidate tarball clean-profile install (pre-publication) | Passed. Candidate `dsh-focus-world-0.2.2.tgz` (SHA-256 `4229c50790d37f4463596662837004986bd77d5bb00acf17139ce641f8cdbb47`, 1,681,018 bytes, byte-identical to the registry tarball) installed into a fresh DSH profile and independent DSH_HOME; the panel loaded with the Xiaotai role tag, capsule world line, and “Recorded 0” resource chip; Settings showed `v0.2.2` and the renamed “Scene atmosphere” setting |
| Fresh DSH profile and independent DSH_HOME, install `dsh-focus-world@0.2.2` from npm | Passed; the panel loaded with the Xiaotai role tag, capsule world line, and “Recorded 0” resource chip; Settings showed `v0.2.2` and the “Scene atmosphere” setting; a fixed session started and ended early with the report; Journal and Statistics opened with the new count-free journal and data statistics; ambient rain played and stopped; dragging the capsule to the left edge persisted for more than 17 seconds and saved `settings.capsuleDock = "left"` |
| Host suite coverage | Read-only `focus_world_status` registration/response, authenticated routes, assets, import/export, `capsuleDock` validation and save compatibility, and save failure paths are covered by the 78 automated tests; no LLM session was invoked during this verification |

## Distribution

| Check | Result |
|---|---|
| npm version and registry tarball | `0.2.2`; `latest` = `0.2.2`; published `2026-12-17T06:34:43Z`; registry SHA-1 `0a052d17c1842e3687b58e5f4c16f7092f5a4c28`; `dist.integrity` = `sha512-OvKYwNltgy1seet93S+cXzEGd7iZQ8cKnhmjZSvv/dorcTvez/A9hAjdzbT3+hvugn/CJ4MoE6kGTbbeYa19+Q==`; downloaded tarball is 1,681,018 bytes, 56 files, SHA-256 `4229c50790d37f4463596662837004986bd77d5bb00acf17139ce641f8cdbb47`; byte-identical to the tested candidate and checksums match. Registry `gitHead` is `202f7f6ebd0b02b7edfa0ab7ce5b0a19559bd4c9` |
| GitHub `main` | `202f7f6ebd0b02b7edfa0ab7ce5b0a19559bd4c9` pushed; CI run 49993332401 succeeded. The post-publication verification record is committed to `main` separately |
| GitHub tag `v0.2.2` and Release | Tag `v0.2.2` at `202f7f6`; Release 485935135 published `2026-12-17T06:36:07Z` with `dsh-focus-world-0.2.2.tgz` (1,681,018 bytes, GitHub asset digest `sha256:4229c50790d37f4463596662837004986bd77d5bb00acf17139ce641f8cdbb47`), created by the release workflow from the checksum-verified registry tarball |
| Release workflow | Run 49993341068 succeeded. Because `0.2.2` was already published to npm manually, it skipped only `npm publish`, verified the registry tarball against `dist.integrity` and `dist.shasum`, and created the GitHub Release |
| npm mirror | `0.2.2` available on `registry.npmmirror.com` (`latest` = `0.2.2`) |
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
