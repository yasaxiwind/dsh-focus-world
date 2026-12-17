# DSH upgrade checklist

Use this checklist before changing the declared DSH compatibility range or
telling users that a new DSH release is supported. Focus World is verified with
DSH `0.3.0-rc.2` and currently declares `^0.3.0-rc.2`.

## Save compatibility (schema 3)

Focus World 0.2.4 writes schema version 3 (16 plot slots and
`settings.autoSeedRare`), the same schema as 0.2.3. The 0.2.4 release is a
presentation and copy update for the Yunzhou whale companion: it adds no save
fields, routes, or settings, and no new migration. Version 1 and version 2
saves and exports, including 0.2.2 saves, are accepted on load and import and
migrate automatically:

- coins, unlocked plots, purchased upgrades, crops, discoveries, statistics,
  and sessions, history, and reports are preserved;
- empty plot slots are appended and `autoSeedRare` is set to `false`;
- version 1 saves pass through version 2 first;
- 0.2.3 saves load in 0.2.4 without migration, and 0.2.4 saves stay on schema
  version 3;
- loading an older save writes a versioned safety copy
  (`state.v1-<timestamp>.json` or `state.v2-<timestamp>.json`) before the
  migrated state replaces it; if the copy cannot be written, the old save is
  left untouched and the migrated state is not loaded. Normal saves keep the
  `.bak` backup, and imports keep their timestamped pre-import backup;
- migration never grants new crops or upgrades to older saves.

Schema version 3 saves and exports cannot be read by 0.2.2 or earlier builds.
Before upgrading a profile that might need to roll back, export a JSON save and
keep a copy of the old state file or the older plugin build. Older exports
remain importable into 0.2.4 and migrate on import. The 0.2.4 whale companion
adds no DSH integration points, routes, or save fields; the panel, asset,
companion, session-picker, and agent-tool checks below still apply.

## 1. Back up first

- Export a JSON save from Focus World Settings and keep the file somewhere safe.
- Make a copy of the local save at `$DSH_HOME/focus-world/state.json` while DSH
  is not running (or immediately after a clean shutdown).
- Do not test a new DSH version or plugin build against the only copy of a save
  you care about.
- Loading a schema 1 or 2 save in 0.2.4 migrates it to schema 3; keep the old
  save and a 0.2.2 or earlier build around if you may need to roll back. A
  0.2.3 save loads in 0.2.4 without migration.

## 2. Use an isolated environment

- Run the candidate DSH version with an independent `DSH_HOME` and a clean
  profile. Do not point the test at the daily-use profile.
- Install the candidate release tarball or npm version into that clean profile.
- Record the DSH version, plugin version, Node.js version, and operating system.

## 3. Verify the public integration points

| Area | What to check |
|---|---|
| Panel | The island capsule appears, opens the panel, and the tab bar/timer remain usable while scrolling. |
| Companion | The panel scene, welcome page, capsule badge, and side-tab icon show the original whale Yunzhou; the scene keeps Xiaotai's role tag and adds no whale name tag. The capsule world line and new copy name Yunzhou, while the 24 existing discovery entries keep their original “traveler” wording. |
| Focus flow | Start a fixed session and a Flowtime session; pause, resume, end early, and finish a session; confirm the settlement card and journal/statistics update. |
| Language | Switch between Chinese and English; no missing keys or untranslated key names appear in the panel, start sheet, or toasts. |
| Ambient sound | Play and stop a track through the authenticated asset route; volume control works. |
| Agent tool | `focus_world_status` is registered and returns island state only, with no round labels, history, settings, or file paths. |
| DSH session picker | When session linking is enabled, recent session titles and open todos appear in the start sheet without reading conversation content or saving session IDs. |
| Save compatibility | Load a save or export created by 0.2.2 (schema 2), and a schema 1 save if one is available, in an isolated `DSH_HOME`; confirm migration to schema 3, the `state.v1-*`/`state.v2-*` safety copy, preserved settings/history/journal, and working export/import. Confirm a 0.2.3 save loads in 0.2.4 without migration. |
| Failure paths | Confirm an invalid import is rejected without changing the current save, and a failed action does not apply. |

## 4. Update together

If all checks pass, update these together in one change:

- `package.json` → `engines.dsh`
- `index.js` / `client.js` → only if the integration itself changed
- `README.md` and `README.zh.md` → compatibility statement
- `docs/DETAIL.md`, `docs/DETAIL.zh.md`, `UPGRADING.md`, `RELEASE.md`, and
  `VERIFICATION.md` → compatibility/verified-version text
- `.github/workflows/release.yml` → the verified DSH version named in release notes
- `market/index.json` → rebuild with `npm run market:build`
- `VERIFICATION.md` → record the DSH version and checks performed

Run `npm run release:check` and `npm pack --dry-run` before publishing a release.

If any check fails, do not raise the supported range; keep the previous range
and document the failure in the next release verification.
