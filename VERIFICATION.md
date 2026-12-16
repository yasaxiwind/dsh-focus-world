# Verification — dsh-focus-world 0.2.0

Release verification for the early test build. This is a public record; it
contains no local paths, credentials, or personal data.

## Environment

- DSH: 0.3.0-rc.2
- Test runner: Node.js 24.22.3; CI uses Node.js 22
- Browser: Chromium in the DSH web client
- Release date: 2026-12-16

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
| Tarball | `dsh-focus-world-0.2.0.tgz` built and inspected; final registry digest recorded below after publication |

## Clean installation

A fresh DSH profile was created and the release tarball was installed into it.

| Check | Result |
|---|---|
| Plugin loads and the capsule/panel are reachable | Passed |
| Flowtime start, pause, resume, early finish, settlement report | Passed |
| Statistics, journal, and settings tabs | Passed |
| Ambient Rain plays and stops through the authenticated local asset route | Passed |
| Light and dark themes | Passed; panel, text, cards, and primary button remain legible in both |
| `focus_world_status` from a DSH agent session | Passed; returned state JSON only, with no round labels, history, settings, or paths |
| Chinese UI | Passed |

## Distribution

| Check | Result |
|---|---|
| npm version and registry tarball | Pending |
| GitHub `main`, tag, release, and tarball asset | Pending |
| CI and Release workflows | Pending |
| npm mirror | Pending |
| Clean install from npm | Pending |
| Community catalog | Time-gated by repository age |
