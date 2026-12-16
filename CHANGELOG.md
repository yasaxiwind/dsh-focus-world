# Changelog

## 0.2.1 — 2026-12-16

Early test build update: clearer start plans, reliable sessions, and easier keyboard and screen-reader use.

### Focus and start sheet

- Quick start and the start sheet remember the latest focus mode; a fixed session remembers the minutes selected when it starts.
- Flowtime and fixed start footers explain that ending before 5 minutes brings no discovery.
- On the settlement card, “Skip the break and start another round” opens the start sheet; the remaining break is skipped only when the next round actually starts.
- Flowtime is described as finishing and settling, including its 5-minute completed-round rule.
- Reset confirmation now states that resetting is not reversible.

### Island, journal, and discoveries

- The start sheet and island field hint preview the automatic replanting plan: crops, counts, growth minutes, total coins, and plots left empty when coins are short.
- Crops are described consistently in growth minutes.
- Discoveries within one settlement are de-duplicated; new-discovery protection for the first two completed sessions is preserved.
- The journal shows collected discoveries and summarizes still-undiscovered entries per route with a remaining count.
- Empty plots and upgrades unavailable during a focus session now explain why.
- Seed options that cost more than the current coins stay focusable and show a visible “Not enough coins” tag.

### Accessibility and interface

- The focus timer and tab bar stay visible while the panel scrolls, and switching tabs returns to the top.
- Opening the seed picker scrolls it into view and moves focus; closing it returns focus to the plot or panel.
- Toasts use a persistent live region; error toasts stay visible longer; the reduced-motion preference also calms toasts.
- Import confirmation announces the file name and warning, receives focus, and cancels with Escape without closing the whole panel.

### Reliability and data

- Clock rollback is treated as zero: focus, growth, and discovery time are not double-counted, and pausing, resuming, starting, finishing, or skipping a break during a rollback uses the pre-rollback baseline.
- Passive autosave for pure time progression is throttled to at most once every 30 seconds; actions, imports, and resets are still saved before they are applied.
- Unpersisted progress is flushed once when a clock rollback is detected, including when the next request is a rejected action.
- Previous saves are written as atomic backups (temporary file, fsync, rename).
- Automatic save failures degrade to a warning: the current state can still be read and exported. Failed actions are not committed, failed imports and resets leave the current save unchanged, and a failed initial save is retried at the next autosave opportunity.

### Compatibility and release

- The DSH compatibility range is aligned to `^0.3.0-rc.2` (verified with `0.3.0-rc.2`) across the package, market index, and documentation.
- Release workflow checks the tag against the package version, decouples GitHub Release creation from whether npm already has the version, and uploads the registry tarball after verifying its checksums.

## 0.2.0 — 2026-12-16

Initial public test build.

### Focus

- Fixed-length focus sessions from 5 to 120 minutes, with 15, 25, and 50 minute presets.
- Flowtime count-up mode with start, pause, resume, and a finish that settles the session; 5 or more focused minutes count as a completed round, while ending under 5 minutes settles as an early end without discoveries.
- Optional 5-minute short breaks and 10-minute long breaks after completed sessions; breaks can be skipped.
- Optional system notifications and a completion chime.

### Island

- Up to eight plots and three crops: Morning Sprout, Golden Ear, and Star-Blue Flower.
- Crops grow during focus sessions and can be harvested for coins; optional automatic replanting.
- Three destinations: Edgewood Trail, Windbell Valley, and Firefly Marsh, with 24 local discoveries (8 per route) and a journal that records them.
- Eleven island upgrades, including plot expansions, crops, routes, and four decorations: Warm Lantern, Treetop Birdhouse, Tree Swing, and Pathside Mailbox.

### Progress and atmosphere

- Statistics for the most recent 50 rounds: focus time, average session, completion and early ends, mode, destination, discoveries, and harvests.
- JSON save export, import, and reset, with local save copies.
- Three offline ambient loops: Rain, Breeze, and Stream, with volume control.
- Seasonal and weather accents that follow the local date and can be switched off.
- Draggable capsule with bottom-left and bottom-right presets, reset, and a compact leaf entry when hidden.
- Chinese and English interface and content.
- Optional DSH session labels from recent session titles or open todos; conversation content and session IDs are not saved.

### Agent

- Read-only `focus_world_status` tool reporting focus state, coins, plots, journal progress, and destination.

### Privacy

- Local-only data, no telemetry, no network requests, and no model calls from the plugin.
