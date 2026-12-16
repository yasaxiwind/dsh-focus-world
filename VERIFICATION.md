# Verification — dsh-focus-world 0.2.0

Release verification for the early test build. This is a public record; it
contains no local paths, credentials, or personal data.

## Environment

- DSH: 0.3.0-rc.2
- Test runner: Node.js 24.22.3; CI uses Node.js 22
- Browser: Chromium in the DSH web client
- Release date: 2026-12-16
- npm publication: 2026-12-16T07:49:31Z

## Source and package checks

| Check | Result |
|---|---|
| `npm test` | 57 tests passed: 35 engine, 19 host, 3 client helper |
| `node --check index.js`, `node --check client.js` | Passed |
| JSON parsing | Package and both locale files parse successfully |
| SVG validation | 29 SVGs valid XML; no scripts, event handlers, external references, or foreign objects |
| WAV headers | 3 ambient loops are valid RIFF/WAVE files |
| Repository text scan | No local absolute paths in release text files |
| `npm run verify:package` | Passed |
| `npm pack --dry-run` | Passed; 55 files, no tests, scripts, workflows, screenshots, or tarballs |
| Test stability | 80 repeated full-suite runs passed after hardening test-only flakes |

## Clean installations

| Check | Result |
|---|---|
| Fresh DSH profile, install from the release tarball | Passed |
| Panel reachable; Flowtime start, pause, resume, early finish, settlement report | Passed |
| Statistics, journal, and settings tabs | Passed |
| Ambient Rain plays and stops through the authenticated local asset route | Passed |
| Light and dark themes | Passed; panel, text, cards, and primary button remain legible in both |
| `focus_world_status` from a DSH agent session | Passed; returned state JSON only, with no round labels, history, settings, or paths |
| Chinese UI | Passed |
| Fresh DSH profile, install `dsh-focus-world@0.2.0` from npm | Passed; settings shows version 0.2.0; fixed 25-minute session started and ended early with a settlement report |

## Distribution

| Check | Result |
|---|---|
| npm version and registry tarball | `0.2.0`; `latest` = `0.2.0`; registry SHA-1 `7df79381aebff2ff1160b977948359254743de89`; downloaded tarball matches |
| GitHub `main` | Pushed; final code/test commit CI passed (run 49749060456) |
| GitHub tag `v0.2.0` and Release | Tag pushed at `645cd52`; Release 484444627 with `dsh-focus-world-0.2.0.tgz` (1,555,062 bytes, SHA-256 `b14a4311841eaa77fc07d694d5242c8a87a0290f2d7e3324da9be93bf221b55c`) |
| CI workflow | Passed on the final code/test commit (run 49749060456) |
| Release workflow on tag | Passed (run 49749150392); the package version was already published, so the npm publish step was skipped |
| npm mirror | `0.2.0` available on `registry.npmmirror.com` |
| Community catalog | Time-gated by repository age; the repository was created on 2026-12-16 and is eligible after one day |

## Notes

A test-only assertion about duplicate discoveries within one expedition was
hardened after an intermittent CI failure. One Windows temp-directory cleanup
in the host tests was also made retry-safe. Runtime files were unchanged, and
the published package excludes test sources.
