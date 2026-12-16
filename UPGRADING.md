# DSH upgrade checklist

Use this checklist before changing the declared DSH compatibility range or
telling users that a new DSH release is supported. Focus World is verified with
DSH `0.3.0-rc.2` and currently declares `^0.3.0-rc.2`.

## 1. Back up first

- Export a JSON save from Focus World Settings and keep the file somewhere safe.
- Make a copy of the local save at `$DSH_HOME/focus-world/state.json` while DSH
  is not running (or immediately after a clean shutdown).
- Do not test a new DSH version or plugin build against the only copy of a save
  you care about.

## 2. Use an isolated environment

- Run the candidate DSH version with an independent `DSH_HOME` and a clean
  profile. Do not point the test at the daily-use profile.
- Install the candidate release tarball or npm version into that clean profile.
- Record the DSH version, plugin version, Node.js version, and operating system.

## 3. Verify the public integration points

| Area | What to check |
|---|---|
| Panel | The island capsule appears, opens the panel, and the tab bar/timer remain usable while scrolling. |
| Focus flow | Start a fixed session and a Flowtime session; pause, resume, end early, and finish a session; confirm the settlement card and journal/statistics update. |
| Language | Switch between Chinese and English; no missing keys or untranslated key names appear in the panel, start sheet, or toasts. |
| Ambient sound | Play and stop a track through the authenticated asset route; volume control works. |
| Agent tool | `focus_world_status` is registered and returns island state only, with no round labels, history, settings, or file paths. |
| DSH session picker | When session linking is enabled, recent session titles and open todos appear in the start sheet without reading conversation content or saving session IDs. |
| Save compatibility | Load a save created by the previous release in an isolated `DSH_HOME`; confirm version migration, settings, history, journal, and export/import still work. |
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
