# Release checklist

Everything below runs from the repository root. Steps marked **publish** upload
artifacts outside this machine. A release is only made when the maintainer
explicitly asks for that version; nothing here changes the version or pushes a
tag automatically.

## 1. Authentication and release path

- The tag workflow in `.github/workflows/release.yml` uses the repository secret
  `NPM_TOKEN` (a granular npm token with publish access to this package and 2FA
  bypass) for automatic npm publishing. npm Trusted Publishing is not configured
  for this package yet; if it is adopted later, configure the npm package's
  trusted publisher for this repository and `release.yml`, update the workflow
  and this document, and remove `NPM_TOKEN` at the same time.
- A release may also be published manually with a temporary granular token when
  the workflow secret is not configured or a maintainer explicitly chooses the
  manual path. Keep the token in a temporary npm config or environment outside
  the repository; never commit it, paste it into a tracked file, or include it in
  a screenshot. Revoke the temporary token when it is no longer needed.
- Both paths are supported by the workflow: if the version is already on npm,
  the workflow skips only `npm publish`; it still verifies the tag and package,
  downloads the registry tarball, verifies its checksums, and creates the GitHub
  Release.

## 2. Sync and checks

Keep runtime files and tests in sync with the development source before
preparing a release. The public READMEs, `docs/`, `CHANGELOG.md`, `SECURITY.md`,
`RELEASE.md`, `UPGRADING.md`, workflows, locale files, `market/index.json`, and
packaging fields in `package.json` are maintained in this repository.

```sh
npm test
npm run verify:package
npm run release:check
npm pack --dry-run
```

`npm run release:check` runs the tests and package verification. `npm pack
--dry-run` must list the runtime files, locale files, docs, market index, and
release documents, and must not include tests, scripts, browser screenshots,
tarballs, or internal planning documents. The package is dependency-free.

## 3. Version

Keep these in sync:

- `package.json` → `version` and `engines`
- `index.js` → `APP_VERSION`
- `client.js` → `VERSION`
- the first entry in `CHANGELOG.md`
- `README.md` and `README.zh.md` → release tag link, tarball name, and
  `engines.dsh` text
- `locale/en.json` and `locale/zh.json` → feature descriptions (the market index
  copies them)
- `docs/DETAIL.md`, `docs/DETAIL.zh.md`, `UPGRADING.md`, `RELEASE.md`, and
  `VERIFICATION.md` → compatibility range text
- `market/index.json` → `plugins[0].versions[0].version`, `engines.dsh`, and
  `publishTimestamp`
- `.github/workflows/release.yml` → the verified DSH version named in release notes
- `VERIFICATION.md` → release heading and checks (update distribution details
  after publishing)

`npm run verify:package` checks the package, Host/Client version constants,
CHANGELOG, market index, README install links, README compatibility range, and
public README policy. After changing the version or metadata, rebuild the market
index:

```sh
npm run market:build
```

The current declared DSH range is `^0.4.0-rc.1`, verified with `0.4.0-rc.1`
(0.3.0 declared `^0.3.0-rc.2`, verified with `0.3.0-rc.4`). Update the package,
READMEs, locale files, market index, and verification together if the range
changes. 0.3.1 uses save schema version 7; release notes and the changelog must
say that 0.3.0 and earlier (schema 5 or older) and the unreleased schema-6
3C-09 development build cannot read schema 7 saves. Schema versions 1–6
migrate to version 7; imports accept 1–7 and reject 8 or later.

## 4. Publish to npm — **publish**

### Manual path

1. Run the checks in section 2 and commit the release-ready files.
2. Publish with a temporary npm config outside the repository:

   ```sh
   npm publish --access public
   npm view dsh-focus-world@<version> version dist.tarball dist.integrity dist.shasum
   ```

3. Continue to sections 5–7.

New npm versions can report "being processed" for a few minutes before
`npm view` and downloads show them. Wait until
`npm view dsh-focus-world@<version> version` returns the version before pushing
the release tag. The tag workflow retries npm visibility for a few minutes; if a
tag is pushed before the registry is ready and the workflow fails, rerun the
failed Release workflow after the version appears (or after configuring
`NPM_TOKEN`).

### Workflow path

If the `NPM_TOKEN` repository secret is configured, pushing the release tag in
section 6 publishes the missing version automatically (`npm publish
--provenance --access public`), then downloads and checks the registry tarball
for the GitHub Release. If the version already exists, only the npm publish step
is skipped.

The registry tarball is the authoritative artifact for the GitHub Release; a
local `npm pack` tarball is never uploaded by the workflow.

## 5. Install from the registry

In a clean DSH profile, using an independent `DSH_HOME` where possible:

```sh
dsh plugin --profile <clean-profile> add dsh-focus-world@<version>
dsh --profile <clean-profile> --no-open
```

Run the core smoke test: open the panel, start and end a focus session, check the
journal and statistics tabs, toggle an ambient track, verify the Settings version,
and confirm `focus_world_status` is registered and returns state only. Remove the
test profile afterwards. For 0.3.1, also check the seven crops including Rainbud
Shoot (15-minute specialist, 100 coins after Star-Blue Flower, longer focus
sessions harvest once), the five-destination journal with 40 postcards and five
groups, Ember Spring (28 unique discoveries + 440 coins + the Wickholm Cape
route, no rare gate; region page with no keeper row; arrival whale only there),
the plot-season decals with “Scene atmosphere” on and off, and the three
seasonal whale idle poses. The Wickholm Cape region page, the conditional Mail
tab (including that it is absent before “The Keeper of the Lamp” is found, and
that Ember Spring does not unlock it), the seasonal scene layers, and Axi's
portrait/keepsake band remain regression checks. The upgrade checklist in
`UPGRADING.md` lists the full set of checks when validating a new DSH version.

## 6. Tag, CI, and GitHub Release — **publish**

```sh
git tag -a v<version> -m "dsh-focus-world <version>"
git push origin main
git push origin v<version>
```

The tag workflow checks that the tag equals `v<package.json version>`, runs the
tests and package verification, verifies the registry tarball against npm's
`dist.integrity` and `dist.shasum`, and creates or completes the GitHub Release
with the registry tarball attached. Release creation is not conditional on
whether npm had to publish the version. It retries npm visibility for a few
minutes, so a fresh manual publish may still be processing; if the tag was
pushed before the version became visible and the run failed, rerun it after
checking `npm view dsh-focus-world@<version> version`.

If Actions is unavailable, perform the same steps manually: download the registry
tarball with `npm pack dsh-focus-world@<version> --pack-destination release-asset`,
verify its SHA-512 against `npm view dsh-focus-world@<version> dist.integrity`
(and SHA-1 against `dist.shasum`), and create the Release with that downloaded
tarball, not a local pack. Release notes should cover the changes, install
command, npm package link, and DSH compatibility; for 0.3.1, also note that
saves use schema version 7, that schema versions 1–6 migrate on load and import
without granting new content, and that 0.3.0 and earlier (schema 5 or older)
and the unreleased schema-6 3C-09 development build cannot read schema 7 saves.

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
before a catalog PR is opened. Add only that file; do not edit generated README
files. Catalog submission is handled separately from the release workflow and
only with the maintainer's explicit arrangement.

## 9. After publishing

Record the npm version and tarball hashes, GitHub Release asset and SHA-256,
workflow results, mirror status, and clean-profile install result in
`VERIFICATION.md`, then commit that record to `main`. The `VERIFICATION.md`
inside the npm tarball is the pre-publication snapshot; the post-publication
record lives in the repository. Do not change a published version or move a
published tag; publish a new version for fixes. The tarball's `Distribution`
section records only that the published details live in the repository; after
publication, replace it in the repository copy with the candidate and registry
tarball checksums, npm metadata, clean-install result, workflow runs, tag and
Release ID, mirror status, and any catalog note.

## 10. DSH upgrade checklist

Before changing the supported DSH range or validating a new DSH release, follow
`UPGRADING.md`: back up the save, verify with an independent `DSH_HOME` and clean
profile, check the panel, language, ambient sound, agent tool, optional DSH
session picker, and loading an existing save, then update the declared range and
documentation together.
