# Security

## Data handling

- Focus World stores its save in DSH's local data directory at `focus-world/state.json` under `$DSH_HOME` (for example `~/.dsh/focus-world/state.json`). DSH profiles on the same installation currently share this save file.
- The plugin has no telemetry, makes no external network requests, and does not call a model.
- Panel routes are same-origin, authenticated DSH routes under `/api/focus-world/`; no route is exposed publicly.
- Actions, imports, and resets are written to disk before they take effect. Pure timer progress is auto-saved about every 30 seconds, and a save in progress keeps the previous main save as an atomic backup.
- Saves use schema version 5 in 0.3.0. Version 5 was introduced by 0.2.5 for the Wickholm Cape destination and its eight discoveries; it adds a top-level `mail` object with the ids of sent replies, their timestamps, and `nextReplyAt`. Letter text is bundled with the plugin; no message text, unread state, or completion flag is stored in the save. 0.3.0 adds no crops, plots, settings, economy, data collection, or save fields; it adds only visual artwork (postcards, seasonal scene layers, and Axi's portrait and keepsake band). Version 1–4 saves and exports are validated and migrated on load or import. A load that migrates an older save writes a versioned safety copy named for its original schema (`state.v1-<timestamp>.json` through `state.v4-<timestamp>.json`) before overwriting; if that copy cannot be written, the old save is left untouched and migration is refused. Imports write their own timestamped pre-import backup before replacing the save. Schema version 5 saves cannot be read by 0.2.4 (schema 3) or by a schema 4 Wickholm Cape preview build.
- Export is a local JSON download. Import accepts only this plugin's save envelope, is size-limited, migrates older schema exports, and backs up the current save before replacing it.
- Removing the plugin or a DSH profile does not delete the save. Resetting from Settings overwrites the main save and keeps timestamped local backups; use export first if you want a copy.
- Mail is a local-only correspondence with bundled letter content. Sending a reply stores only its reply id and timestamp; nothing is sent over a network and no model is called. The Mail tab appears only after the discovery that introduces Axi, and a new-letter dot is kept in the current panel session only.
- Optional DSH session linking reads recent session titles and open todo projections only for the start-sheet list. It does not read conversation content and does not save session IDs.
- The `focus_world_status` agent tool is read-only. It reports island state only (12 fields) and never returns round labels, history, settings, file paths, or mail.

## Reporting a vulnerability

Please report security issues through GitHub Security Advisories on the repository:

https://github.com/yasaxiwind/dsh-focus-world/security/advisories

For non-sensitive reports, open an issue at:

https://github.com/yasaxiwind/dsh-focus-world/issues

Include the DSH version, plugin version, and reproduction steps. Please do not include personal save data in a public report.
