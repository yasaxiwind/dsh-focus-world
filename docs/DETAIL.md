![Focus World: a tiny floating island with a helper, a warm lantern, a treetop birdhouse, a tree swing, and a pathside mailbox](preview.svg)

# Focus World

> Early test build. Many updates are coming soon, so features and details may change frequently.

A quiet focus companion for DeepSeek Harness. Start a focus session from the floating island capsule, and a small island grows alongside your work: Xiaotai tends the fields, Yunzhou the whale — the traveler — sets off on short journeys, discoveries fill the journal, and your progress adds up in local statistics.

## Focus sessions

- Choose a fixed session from 5 to 120 minutes, with 15, 25, and 50 minute presets.
- Or use Flowtime count-up and finish when you are ready; ending after 5 or more focused minutes settles as a completed round, while ending under 5 minutes settles as an early end without discoveries.
- Pause, resume, or end early from the panel; fixed sessions settle by the time actually focused.
- Quick start and the start sheet remember the latest mode, and a fixed session remembers the minutes selected when it starts.
- After a completed session, the island can offer a 5-minute break, or a 10-minute break after a session longer than 25 minutes. Breaks can be skipped; from the settlement card, the remaining break is skipped only when the next round actually starts.
- Optional notifications and a completion chime keep you aware of the session state.

## Companions and quiet completion

Xiaotai appears in the island scene with the small role tag “Xiaotai · tending the fields.” The other companion is Yunzhou the whale (云舟): an original sky-whale, and the name and visible form of the traveler. The design follows a lantern-glider direction: a dusk-teal cloud cap, back, and wings; an oat-cream face and belly; a coral neck ribbon; a hanging gold star lantern; and a gold star-over-wave mark on the back. Yunzhou carries no satchel and uses no DeepSeek or DSH logo. The whale is drawn in three poses on one 160×96 canvas — idle, away while a focus session runs or is paused, and back for a break — with a separate 64×64 icon for the capsule badge and side-tab icon. The four original SVGs ship as `whale-idle.svg`, `whale-away.svg`, `whale-back.svg`, and `whale-icon.svg`.

Yunzhou appears in the panel scene, the welcome page hero, the capsule thumbnail as a small badge, and the side tab as its icon. The scene shows the whale without a visible name tag; the role tag remains Xiaotai's. The start sheet, the settlement report, and the journal pages add no new Yunzhou illustration.

The capsule's world line names the leading crop and what Xiaotai or Yunzhou is doing. It reads “{crop} · Xiaotai by the fields” when idle, with the whale badge always present; “{crop} · Yunzhou in {destination}” during focus and pause; and “{crop} · Yunzhou is back” during a break. The full world line remains available in the capsule's title and accessible name. The capsule's size and docking geometry are unchanged.

The rest of the interface names the pair more clearly. The welcome page's first bullet reads “Start a session: Xiaotai tends the fields, and Yunzhou the whale sets off.” The field hint names Xiaotai in all three states: “Tap an empty plot — Xiaotai will plant the next round,” “Focusing — Xiaotai is tending the fields,” and “Paused — Xiaotai is taking a breather too.” The start sheet asks “Where should Yunzhou go?” and says “Yunzhou will be with you for the whole round.” The short report when a session ends under 5 minutes reads “Under 5 minutes, so Yunzhou came back empty-handed.” The notification body says “The island has received this session, and Yunzhou is back.” The journal introduction reads “Little things the traveler Yunzhou brings back,” the locked-route line reads “Yunzhou hasn’t been to {destination} yet,” and the Glowgrass, Windbell Valley, and Firefly Marsh upgrade descriptions name Yunzhou.

The 24 discovery entries — titles and bodies, in Chinese and English — keep their original “traveler” wording. They are kept as written rather than rewritten, and the journal introduction bridges the old wording and the name as “the traveler Yunzhou.” New interface copy uses Yunzhou.

The whale companion is presentation and copy only: Yunzhou adds no gameplay, settings, save fields, economy changes, or discovery content. Saves remain schema version 3, the 24 discoveries across three destinations are unchanged, and the 16 plots and six crops keep their existing rules and prices.

When a session finishes while the panel is closed, a small completion bubble appears beside the capsule, its side tab, or the leaf entry instead of opening a report over what you are doing. Focus stays where it was and the rest of the page remains usable. The bubble says “Focus complete” when the report includes a completed session and falls back to a neutral news message otherwise; it is announced once to screen readers, pauses its remaining time while hovered or focused, fades after about 10 seconds, and leaves an unread dot on the entry. Clicking the bubble, capsule, or leaf entry opens the panel and the existing report card; activating a side tab first brings the capsule back. When the panel is already open, the report still appears directly, and Escape only marks a report as read while that card is actually shown.

## The island

A 4×4 field holds up to 16 plots; a new island starts with 4, and 12 sequential expansions take it to 16. Crops keep growing: at full speed during focus, at a quarter speed during breaks and while idle or offline (one idle stretch counts up to 8 hours), and not at all while paused.

Six crops are available. Growth is measured in growth minutes; at full focus speed, one focused minute is one growth minute.

| Crop | Unlock | Growth | Seed (coins) | Harvest (coins) |
|---|---|---:|---:|---:|
| Morning Sprout | Available from the start | 10 | 5 | 12 |
| Dew Radish | 100 coins, after Star-Blue Flower | 20 | 16 | 52 |
| Golden Ear | Available from the start | 25 | 10 | 32 |
| Wild Berry | 180 coins, after Star-Blue Flower | 35 | 20 | 90 |
| Star-Blue Flower | 120 coins | 50 | 24 | 85 |
| Glowgrass (rare) | 260 coins, after Dew Radish and Wild Berry, and after finding the Windbell Valley rare discovery “Luminous Seeds” | 80 | 40 | 200 |

- Locked plots are meadow notice boards painted with their expansion cost. Selecting a board opens a confirmation dialog with the expansion description, cost, and current coins, plus whichever availability note applies: a shortfall, the missing prerequisite by name, or the focus-mode note; the dialog traps focus, starts on Cancel, and returns focus to the board when closed, and it cannot be dismissed while a purchase is in progress. The 12 expansions cost 80, 160, 280, 480, 650, 850, 1100, 1400, 1750, 2150, 2600, and 3100 coins. Plots are expanded only from the boards; the “Growing up” list keeps six rows—Star-Blue Seeds, Dew Radish Seeds, Wild Berry Seeds, Glowgrass Seeds, Windbell Valley Route, and Firefly Marsh Route—and decorations have their own section.
- Before a round starts, the start sheet and island view preview the automatic replanting plan: crops, counts, growth minutes, total cost, and plots left empty when coins are short. Automatic replanting fills empty plots only. Rare seeds are not auto-seeded unless “Auto-seed rare seeds too” is on (off by default): while it is off, an empty plot whose last crop was rare is replanted with Morning Sprout, the preview shows the seeds actually being bought and adds a note when a rare plot falls back to Morning Sprout, and the remembered last crop is kept so turning the setting on restores rare auto-seeding. Once a rare crop is unlocked, the seed picker tags it and shows a short hint while rare auto-seeding is off. Unlocked rare crops can still be planted by hand.
- Coins unlock seeds, the Windbell Valley and Firefly Marsh routes, and four decorations: Warm Lantern, Treetop Birdhouse, Tree Swing, and Pathside Mailbox. Dew Radish and Wild Berry need Star-Blue Flower first; Glowgrass needs Dew Radish and Wild Berry plus the rare Windbell Valley discovery “Luminous Seeds.”
- Send Yunzhou to Edgewood Trail, Windbell Valley, or Firefly Marsh. Each route has its own 8 local discoveries (24 across all three routes); the 24 discovery entries keep their original “traveler” wording. The journal lists only collected discoveries, with no progress counts or unknown placeholder cards; repeated discoveries read “Met it again.” without a number. Once every current discovery on a route has been found, a keepsake page appears above that route's cards. One settlement never draws the same discovery twice, completed sessions bring discoveries with a new-discovery guarantee for the first two, and duplicate discoveries turn into coins. Fixed sessions ended early after 5 or more focused minutes bring one discovery; ending under 5 minutes brings none.

## Panel, statistics, and saves

The panel has four tabs: Island, Journal, Statistics, and Settings. The resource chip and settlement summary read “Recorded {found}” without a denominator. Statistics summarize the most recent 50 rounds, including focus time, average session length, completion and early-end counts, mode and destination, discoveries, and harvests; route and seed unlock requirements on the Island tab still show the numbers needed to act.

Export the island as a JSON save, import it later, or reset the island from Settings. Saves and exports use schema version 3. The 0.2.4 release keeps the 0.2.3 schema (16 plot slots and `settings.autoSeedRare`) and adds no new migration, so 0.2.3 saves load as they are. Version 1 and version 2 saves and exports, including those from 0.2.2, are accepted on load and import and migrated automatically: coins, unlocked plots, purchased upgrades, crops, growth, discoveries, statistics, and sessions, history, and reports are preserved; empty plot slots are appended and “Auto-seed rare seeds too” starts off. Version 1 saves pass through version 2 first. When an older save is loaded and migrated, a versioned safety copy (`state.v1-<timestamp>.json` or `state.v2-<timestamp>.json`) is written before the migrated state replaces it, and the normal `.bak` backup remains. Migration does not grant new crops or upgrades, and 0.2.2 or earlier builds cannot read schema version 3 saves (0.2.3 and 0.2.4 both write schema version 3); export a save first if you may return to an older build.

Actions, imports, and resets are saved before they are applied, and progress from a running timer auto-saves about every 30 seconds. The previous save is kept as an atomic backup; if an automatic save fails, the current state can still be read and exported.

## Accessibility and interface

The timer and tab bar stay visible while scrolling, changing tabs returns to the top, and the seed picker scrolls into view and manages focus. Meadow notice board dialogs trap focus, start on Cancel, return focus to the board (or the new plot after a purchase), and cannot be dismissed while a purchase is in progress. Empty plots and upgrades that are unavailable during a focus session say why, seed options that cost more than the current coins are marked visibly, the seed picker tags rare crops, and the Glowgrass unlock row names the rare discovery it needs. Toasts and import confirmations are announced to assistive technology, and toasts follow the system reduced-motion preference. The capsule, side tab, leaf entry, and resource chip have complete accessible names; unread reports are exposed on the entry, a quiet completion is announced once, and reduced-motion styles cover the new capsule, side-tab, bubble, and time-of-day effects as well as the whale's gentle bobbing and drift. The scene's whale image has descriptive alternative text, “Yunzhou, a little whale carrying a star lantern”; its capsule badge, side-tab icon, and welcome illustration are decorative and hidden from assistive technology, so the capsule world line is not spoken twice.

## Sound and scene

Rain, Breeze, and Stream are three offline ambient loops with a volume control. They play only after you press play. The island scene follows the local date with seasonal accents and decorative rain or snow, and adds soft morning, afternoon, dusk, or night light from your local clock; the capsule thumbnail picks up the same time-of-day tint. The “Scene atmosphere” setting switches all of this decoration off and on without changing any numbers.

The capsule can be dragged to a comfortable position, moved to a bottom-left or bottom-right preset, or reset in Settings. Release it with its outer edge less than 10 pixels from the left or right edge to tuck it into a slim side tab; click or activate the tab to bring it back without opening the panel, or drag it out to reposition it. The saved side returns after a reload, and the presets or reset clear it. The side tab is hidden while the capsule is hidden or the window is narrow, and the saved side returns when the capsule does. Hide the capsule or narrow the window to use the small leaf entry.

## Language and DSH integration

The interface and content follow the DSH language setting (Chinese or English). Optional DSH session linking lists recent session titles and open todos in the start sheet so one can be used as the round label; conversation content is never read and session IDs are not saved.

Requires DSH `^0.3.0-rc.2` (verified with `0.3.0-rc.2`) and Node.js 20 or newer. The plugin is dependency-free and local-only.

## Agent tool

The read-only `focus_world_status` tool lets a DSH agent check the current focus state, coins, plots, journal progress, and destination. It never returns round labels, history, settings, or file paths.

## Privacy

All progress stays in DSH's local data directory. The plugin has no telemetry, makes no network requests, and does not call a model.
