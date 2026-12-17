# Changelog

## 0.2.2 — 2026-12-17

Early test build update: the island feels more alive, its capsule can tuck into the screen edge, and a finished focus session no longer interrupts typing.

### Helper, capsule, and scene

- Xiaotai now appears in the island scene with a small “Xiaotai · tending the fields” name tag, and the first onboarding item introduces Xiaotai.
- The capsule gains an additional world-state line: the leading crop plus Xiaotai in idle, the traveler and destination during focus or pause, and the traveler's return during a break. It never shows percentages or discovery counts.
- The capsule is now 90px tall; its main button's accessible name includes the current mode, time or action, world state, and an unread-report suffix when one is waiting.
- Morning, afternoon, dusk, and night lighting follows the local time of day on the island scene and the capsule thumbnail. The existing setting is renamed “Scene atmosphere” and still switches all seasonal, weather, and time-of-day decoration off together.
- Drag the capsule and release it within 10px of the left or right edge to tuck it into a slim side tab. Click or activate the tab to bring the capsule back without opening the panel; drag it out to reposition it. The tab keeps the saved side across reloads, is hidden while the capsule is hidden or the window is narrow, and is cleared by the corner presets and reset. Hiding the capsule or using the leaf entry keeps the saved side for when it returns.
- Side docking is stored in the local save as `settings.capsuleDock` (`null`, `left`, or `right`). Saves from 0.2.1 without this field load as untucked; the schema version stays 2.

### Quiet completion

- When a focus session finishes while the panel is closed, the report no longer opens a modal over your work. A small completion bubble appears beside the capsule, side tab, or leaf entry, without moving focus, adding a backdrop, or making the rest of the page inert.
- The bubble reads “Focus complete” when the report contains a completed focus session, and falls back to a neutral “News from the island” message otherwise. It is announced once to screen readers and auto-hides after about 10 seconds, pausing its remaining time while hovered or focused. A small unread dot stays on the entry until the report is accepted.
- Clicking the bubble, capsule, or leaf entry opens the panel and shows the existing report card, with the same focus trap and “Take it in” action. Opening the panel while a report waits also shows the card directly.
- Pressing Escape in quiet mode does not silently mark the report as read. A new settlement event added to an existing pending report re-opens the bubble and announces it again.
- Chimes, system notifications, first-load silence, and import behavior keep their existing rules.

### Journal and counts

- The journal now lists only discoveries you have found. Undiscovered placeholders, “still undiscovered” counts, route progress fractions, and unlock-requirement details are gone; locked routes show a lock icon with a gentle sentence, and unlocked routes with nothing found show a quiet empty state.
- Repeated discoveries show “Met it again.” once without a number. Statistics still keep their data view, and route/seed unlock requirements in the Island tab still show the numbers needed to act.
- Resource chip and settlement summary both read “Recorded {found}” without a denominator; the resource chip also has a complete accessible name.
- When every current discovery on a route has been found, a keepsake page (“An extra page in the journal”) appears above that route's collected cards. It is derived from the save, appears after reloads and imports, and brings no rewards, sounds, or notifications.

### Accessibility and compatibility

- Capsule, side tab, leaf entry, and report bubble have accessible names; unread state is exposed on the entry; the bubble's live region announces a new notice once.
- Reduced-motion styles cover the new bubble, side tab, and time-of-day tint; decorative time-of-day layers ignore pointer input and do not tint text or controls.
- Existing 0.2.1 saves, exports, and imports remain valid; `capsuleDock` is optional for older v2 saves and is added during v1-to-v2 migration.
- The DSH compatibility range remains `^0.3.0-rc.2` (verified with `0.3.0-rc.2`), and the package remains dependency-free and local-only.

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
