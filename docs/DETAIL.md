![Focus World: a tiny floating island with a helper, a warm lantern, a treetop birdhouse, a tree swing, and a pathside mailbox](preview.svg)

# Focus World

> Early test build. Many updates are coming soon, so features and details may change frequently.

A quiet focus companion for DeepSeek Harness. Start a focus session from the floating island capsule, and a small island grows alongside your work: tend crops, send a traveler on short journeys, collect discoveries, and watch your progress add up.

## Focus sessions

- Choose a fixed session from 5 to 120 minutes, with 15, 25, and 50 minute presets.
- Or use Flowtime count-up and finish when you are ready; ending after 5 or more focused minutes settles as a completed round, while ending under 5 minutes settles as an early end without discoveries.
- Pause, resume, or end early from the panel; fixed sessions settle by the time actually focused.
- Quick start and the start sheet remember the latest mode, and a fixed session remembers the minutes selected when it starts.
- After a completed session, the island can offer a 5-minute break, or a 10-minute break after a session longer than 25 minutes. Breaks can be skipped; from the settlement card, the remaining break is skipped only when the next round actually starts.
- Optional notifications and a completion chime keep you aware of the session state.

## The island

- Up to eight plots of soil and three crops: Morning Sprout, Golden Ear, and Star-Blue Flower. Crops grow while you focus, mature over time, and can be harvested for coins.
- Before a round starts, the start sheet and island view preview the automatic replanting plan: crops, counts, growth minutes, total cost, and plots left empty when coins are short. Automatic replanting fills empty plots only.
- Coins unlock the remaining plots, the Star-Blue Flower, the Windbell Valley and Firefly Marsh routes, and four decorations: Warm Lantern, Treetop Birdhouse, Tree Swing, and Pathside Mailbox.
- Send the traveler to Edgewood Trail, Windbell Valley, or Firefly Marsh. Each route has its own 8 local discoveries (24 across all three routes); the journal keeps collected discoveries and counts how many are still undiscovered on each route. One settlement never draws the same discovery twice, completed sessions bring discoveries with a new-discovery guarantee for the first two, and duplicate discoveries turn into coins. Fixed sessions ended early after 5 or more focused minutes bring one discovery; ending under 5 minutes brings none.

## Panel, statistics, and saves

The panel has four tabs: Island, Journal, Statistics, and Settings. Statistics summarize the most recent 50 rounds, including focus time, average session length, completion and early-end counts, mode and destination, discoveries, and harvests.

Export the island as a JSON save, import it later, or reset the island from Settings. Actions, imports, and resets are saved before they are applied, and progress from a running timer auto-saves about every 30 seconds. The previous save is kept as an atomic backup; if an automatic save fails, the current state can still be read and exported.

## Accessibility and interface

The timer and tab bar stay visible while scrolling, changing tabs returns to the top, and the seed picker scrolls into view and manages focus. Empty plots and upgrades that are unavailable during a focus session say why, seed options that cost more than the current coins are marked visibly, toasts and import confirmations are announced to assistive technology, and toasts follow the system reduced-motion preference.

## Sound and scene

Rain, Breeze, and Stream are three offline ambient loops with a volume control. They play only after you press play. The island scene adds seasonal accents based on the local date, plus decorative rain or snow; these effects can be turned off.

The capsule can be dragged to a comfortable position, moved to a bottom-left or bottom-right preset, or reset in Settings. Hide the capsule when you prefer the small leaf entry.

## Language and DSH integration

The interface and content follow the DSH language setting (Chinese or English). Optional DSH session linking lists recent session titles and open todos in the start sheet so one can be used as the round label; conversation content is never read and session IDs are not saved.

Requires DSH `^0.3.0-rc.2` (verified with `0.3.0-rc.2`).

## Agent tool

The read-only `focus_world_status` tool lets a DSH agent check the current focus state, coins, plots, journal progress, and destination. It never returns round labels, history, settings, or file paths.

## Privacy

All progress stays in DSH's local data directory. The plugin has no telemetry, makes no network requests, and does not call a model.
