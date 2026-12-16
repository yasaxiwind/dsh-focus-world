# Release checklist

Everything below runs from the repository root. Steps marked **publish** upload
artifacts outside this machine.

## 1. Checks

```sh
npm test
npm run verify:package
npm pack --dry-run
```

The package is dependency-free. `npm test` runs the syntax checks and the engine,
host, and client test suites. `npm pack --dry-run` must list the runtime files,
locale files, docs, market index, and release documents, and must not include
tests, scripts, browser screenshots, or tarballs.

## 2. Version

Keep these in sync:

- `package.json` → `version`
- the first entry in `CHANGELOG.md`
- `market/index.json` → `plugins[0].versions[0].version`

After changing the version or metadata, rebuild the market index:

```sh
npm run market:build
```

## 3. Build the release tarball

```sh
npm pack
```

This writes `dsh-focus-world-<version>.tgz`. Inspect the listing before
publishing:

```sh
tar -tzf dsh-focus-world-<version>.tgz
```

## 4. Publish to npm — **publish**

Use a granular npm access token with read/write access for this package and
2FA bypass. Keep it in a temporary npm config outside the repository; never
commit it, paste it into a tracked file, or include it in a screenshot.

```sh
npm publish --access public
npm view dsh-focus-world version dist.tarball
```

The registry tarball is the authoritative artifact for the GitHub Release.

## 5. Install from the registry

In a clean DSH profile:

```sh
dsh plugin --profile <clean-profile> add dsh-focus-world@<version>
```

Run the core smoke test in the browser: open the panel, start and end a focus
session, check the journal and stats tabs, toggle the ambient track, and call
the agent tool once. Remove the test profile afterwards.

## 6. GitHub Release — **publish**

```sh
git tag -a v<version> -m "dsh-focus-world <version>"
git push origin main
git push origin v<version>
```

Create a GitHub Release for the tag with the registry tarball attached. Release
notes should cover the changes, install command, npm package link, and DSH
compatibility.

## 7. Mirrors

`registry.npmmirror.com` mirrors npm automatically. If the new version is
missing after a short wait, request a sync and recheck:

```sh
curl -s https://registry.npmmirror.com/dsh-focus-world/latest
curl -s -X PUT https://registry.npmmirror.com/dsh-focus-world/sync
```

## 8. Discovery catalog

The community catalog entry is one YAML file in
`awesome-dsh-plugin/awesome-dsh-plugin`:

```text
data/plugins/yasaxiwind__dsh-focus-world.yml
```

```yaml
url: https://github.com/yasaxiwind/dsh-focus-world
name: yasaxiwind/dsh-focus-world
category: tools
description:
  en: 'A quiet focus companion for DeepSeek Harness: fixed or Flowtime focus sessions, a growing island with crops and discoveries, local statistics, ambient sound, and a read-only status tool.'
  zh: 'DeepSeek Harness 的安静专注陪伴插件：固定或 Flowtime 专注、可成长的小岛与发现、本机统计、环境音和只读状态工具。'
```

The repository must carry the `dsh-plugin` topic and be at least one day old
before the pull request is opened. Add only that file; do not edit generated
README files. Catalog refreshes and npm probing can take a day or two.

## 9. After publishing

Record the npm version and tarball hash, GitHub Release asset, workflow result,
mirror status, and clean-profile install result in `VERIFICATION.md`. Do not
change a published version or move a published tag; publish a new version for
fixes.
