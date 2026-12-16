# Security

## Data handling

- Focus World stores its save in DSH's local data directory at `focus-world/state.json` under `$DSH_HOME` (for example `~/.dsh/focus-world/state.json`). DSH profiles on the same installation currently share this save file.
- The plugin has no telemetry, makes no external network requests, and does not call a model.
- Panel routes are same-origin, authenticated DSH routes under `/api/focus-world/`; no route is exposed publicly.
- Actions, imports, and resets are written to disk before they take effect. Pure timer progress is auto-saved about every 30 seconds, and a save in progress keeps the previous main save as an atomic backup.
- Export is a local JSON download. Import accepts only this plugin's save envelope, is size-limited, and backs up the current save before replacing it.
- Removing the plugin or a DSH profile does not delete the save. Resetting from Settings overwrites the main save and keeps timestamped local backups; use export first if you want a copy.
- Optional DSH session linking reads recent session titles and open todo projections only for the start-sheet list. It does not read conversation content and does not save session IDs.
- The `focus_world_status` agent tool is read-only. It reports island state only and never returns round labels, history, settings, or file paths.

## Reporting a vulnerability

Please report security issues through GitHub Security Advisories on the repository:

https://github.com/yasaxiwind/dsh-focus-world/security/advisories

For non-sensitive reports, open an issue at:

https://github.com/yasaxiwind/dsh-focus-world/issues

Include the DSH version, plugin version, and reproduction steps. Please do not include personal save data in a public report.
