# Security

## Data handling

- Focus World stores its save in DSH's local data directory at `focus-world/state.json` under `$DSH_HOME` (for example `~/.dsh/focus-world/state.json`). DSH profiles on the same installation currently share this save file.
- The plugin has no telemetry, makes no external network requests, and does not call a model.
- Panel routes are same-origin, authenticated DSH routes under `/api/focus-world/`; no route is exposed publicly.
- Actions, imports, and resets are written to disk before they take effect. Pure timer progress is auto-saved about every 30 seconds, and a save in progress keeps the previous main save as an atomic backup.
- Saves use schema version 7 in 0.3.1. Version 7 adds content ids only: the fifth destination Ember Spring, its route, and eight discoveries. Version 6 (the 3C-09 development build) added Rainbud Shoot; version 5 (0.2.5 and 0.3.0) added a top-level `mail` object with the ids of sent replies, their timestamps, and `nextReplyAt`. Letter text is bundled with the plugin; no message text, unread state, or completion flag is stored in the save. 0.3.1 adds no new setting, currency, plot, or companion, and no new data collection; it adds the Ember Spring content, Rainbud Shoot, seasonal plot decals, and seasonal whale idle poses. Versions 1–6 saves and exports are validated and migrated on load or import, preserving data and mail and granting no new content. A load that migrates an older save writes a versioned safety copy named for its original schema (`state.v1-<timestamp>.json` through `state.v6-<timestamp>.json`) before overwriting; if that copy cannot be written, the old save is left untouched and migration is refused. Imports write their own timestamped pre-import backup before replacing the save, accept schema versions 1–7, and reject version 8 or later. Schema version 7 saves cannot be read by 0.3.0 or earlier (schema 5 or older) or by the schema-6 3C-09 development build.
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
