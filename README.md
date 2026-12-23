# dsh-focus-world

[English](README.md) | [中文](README.zh.md)

[![npm version](https://img.shields.io/npm/v/dsh-focus-world)](https://www.npmjs.com/package/dsh-focus-world)
[![license](https://img.shields.io/github/license/yasaxiwind/dsh-focus-world)](LICENSE)
[![CI](https://github.com/yasaxiwind/dsh-focus-world/actions/workflows/ci.yml/badge.svg)](https://github.com/yasaxiwind/dsh-focus-world/actions/workflows/ci.yml)

> **Early test build.** This is an early test version of the plugin. Many updates are coming soon, so features and details may change frequently. Feedback is welcome.

Focus World is a quiet focus companion for [DeepSeek Harness](https://github.com/deepseek-ai). Start a focus session from the floating island capsule, and a small island grows alongside your work: Xiaotai tends the fields, Yunzhou the whale sets off on short journeys, discoveries fill the journal, a lighthouse keeper's letters wait in the mail, and your progress adds up in local statistics.

![Focus World panel: the island with Xiaotai tending the fields and Yunzhou the whale in the scene](docs/screenshots/panel.png)

*The panel above shows Xiaotai by the fields and Yunzhou, the whale companion, in the island scene.*

## Screenshots

![Focus World journal page: the Wickholm Cape heading and its completion page signed — Yunzhou, above a postcard illustration](docs/screenshots/journal.png)

![Wickholm Cape region page: the lighthouse in the sea mist, with Yunzhou hailing the lamp](docs/screenshots/region.png)

![The Mail tab's reply view: two reply choices for a letter from Axi and the Send it with Yunzhou button](docs/screenshots/mail.png)

![Axi's signed friendship keepsake](docs/screenshots/keepsake.png)

The screenshots use synthetic demo labels and progress; no personal data is shown.

## Features

- **Focus sessions in two modes.** Use a fixed session from 5 to 120 minutes (with 15, 25, and 50 minute presets) or Flowtime count-up. Start, pause, resume, and finish when you are ready. Quick start and the start sheet remember the latest focus mode; fixed sessions remember the minutes selected when they start.
- **Automatic breaks.** After a completed session, the island can offer a short 5-minute break, or a 10-minute break after a session longer than 25 minutes. Breaks can be skipped. From the settlement card, “Skip the break and start another round” opens the start sheet; the remaining break is skipped only when the next round actually starts.
- **A living island.** Tend a 4×4 field of up to 16 plots, starting with 4, and six crops: Morning Sprout, Golden Ear, Star-Blue Flower, Dew Radish, Wild Berry, and the rare Glowgrass. Crops grow while you work, mature over time, and can be harvested for coins, and empty plots can be replanted automatically. They grow at full speed while you focus (one focused minute is one growth minute), at a quarter speed during breaks and while idle or offline (one idle stretch counts up to 8 hours), and not at all while paused. Before a round starts, the start sheet and island view preview which crops will be replanted, their growth minutes, the total cost, and how many plots stay empty when coins are short.
- **Meadow notice boards.** Locked plots are meadow notice boards with their expansion cost painted on the wood. Selecting a board opens a confirmation dialog showing the cost and your coins, plus any shortfall, the missing prerequisite by name, or a note that expansion waits until the focus session ends. Cancel, the close button, Escape, and the backdrop close the dialog and return focus to the board; dismissals are blocked while a purchase is in progress. Twelve sequential expansions take the field from 4 to 16 plots.
- **Rare seeds.** Rare seeds are not auto-seeded by default, but you can still plant an unlocked rare crop by hand. Turn on “Auto-seed rare seeds too” in Settings to include rare seeds in automatic replanting. While it is off, automatic replanting sows Morning Sprout on an empty plot whose last crop was rare; when that happens, the seed preview shows the seeds actually being bought plus a note, and the remembered last crop is kept so that turning the setting on restores rare auto-seeding. Once a rare crop is unlocked, the seed picker tags it and shows a short hint while rare auto-seeding is off.
- **Island upgrades.** Spend coins to unlock the Star-Blue Flower, Dew Radish, Wild Berry, and Glowgrass seeds, unlock the Windbell Valley, Firefly Marsh, and Wickholm Cape routes, and add the Warm Lantern, Treetop Birdhouse, Tree Swing, and Pathside Mailbox to the scene. The “Growing up” list holds seven rows: Star-Blue Seeds, Dew Radish Seeds, Wild Berry Seeds, Glowgrass Seeds, Windbell Valley Route, Firefly Marsh Route, and Wickholm Cape Route. Plot expansions live on the meadow notice boards, and decorations have their own section. Dew Radish and Wild Berry need Star-Blue Flower first; Glowgrass needs both of them first, plus the rare Windbell Valley discovery “Luminous Seeds.” The Wickholm Cape Route needs the Firefly Marsh route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the Mud,” and 320 coins. Options that are unavailable during a focus session, short of coins, missing a prerequisite, or awaiting a rare discovery say why.
- **A quiet companion.** Xiaotai appears in the island scene with the role tag “Xiaotai · tending the fields,” and the original sky-whale companion Yunzhou (dusk teal, cream, and coral, with a hanging star lantern) appears in the scene, the welcome page, a small badge on the capsule thumbnail, and the side-tab icon. The capsule's world line names the leading crop and whether Xiaotai is by the fields, Yunzhou is in a destination, or Yunzhou is back for a break; it never shows percentages or discovery counts. The capsule keeps its size and docking geometry, and the scene adds no visible name tag for the whale.
- **Wickholm Cape.** A fourth destination opens beyond Firefly Marsh: a misty cape with a lighthouse and the lamp keeper's cottage. The cape holds eight new discoveries (six common, two rare — “Dusk in the Lamp” and “The Keeper of the Lamp”), and the rare “The Keeper of the Lamp” is where you first meet Axi, the Lamp Keeper. Each new discovery has an original 240×160 postcard illustration shown full-width when found; the original 24 stay text-only. A region page opens once after buying the route and can be reopened from the journal's Wickholm Cape heading (“Open this page”): it shows the dusk lighthouse scene, Yunzhou in a fifth pose, “Hail the Lamp,” the unlock story, the keeper's status, and a completion page signed “— Yunzhou” once all eight discoveries are found. The original 24 discovery entries are unchanged; with the new route there are four destinations, 32 discoveries, and seven entries in “Growing up.”
- **Mail and Axi.** Once “The Keeper of the Lamp” has been found, a fifth **Mail** tab appears between Journal and Statistics. Four letters from Axi arrive in turn; each offers two fixed replies, both equally valid. Choose one, then press “Send it with Yunzhou” to send it. Each reply then waits a fixed eight hours of real time, and the answer appears the next time you open or refresh the plugin, with no countdown. After the fourth reply's wait, a signed friendship keepsake, “For a Friend on the Island,” arrives and the correspondence ends; all four letters and the keepsake stay readable under “Correspondence.” A new-letter dot lives only for the current panel session. Mail adds no rewards, daily tasks, countdowns, notifications, settings, crops, or economy, and `focus_world_status` does not expose it.
- **Discovery rules.** Flowtime counts 5 or more focused minutes as a completed round; ending under 5 minutes settles as an early end without discoveries. Fixed sessions ended early after 5 or more focused minutes bring one discovery, while ending under 5 minutes brings none; a completed session can bring one or two. The first two completed sessions guarantee a new discovery, duplicate discoveries turn into coins, and one settlement never draws the same discovery twice.
- **Small journeys and a keepsake journal.** Send Yunzhou to Edgewood Trail, Windbell Valley, Firefly Marsh, or Wickholm Cape. Each route has 8 local discoveries (32 in all). The original 24 discovery entries keep their original “traveler” wording; the journal's introduction links the two as “the traveler Yunzhou,” and newer interface copy uses Yunzhou's name. The journal lists only discoveries you have found, never shows progress counts or placeholder cards, and adds a keepsake page to a route once all 8 of its discoveries are found. Repeated discoveries read “Met it again.” without a number.
- **Round statistics.** Review the most recent 50 rounds, including total focus time, average session length, completion and early-end counts, per-round mode and destination, discoveries, and harvests.
- **Save management.** Export your island as a JSON file, import it later, or reset the island from Settings. Saves and exports use schema version 5. It adds one top-level field, `mail` (the replies you have sent and when the next answer is due), and no new settings, crops, or economy. Saves and exports from schema versions 1 through 4 load and import automatically: coins, plots, upgrades, crops, discoveries, statistics, and sessions, history, and reports are preserved. Schema 5 exports also keep mail progress on import. Version 3 (0.2.3 and 0.2.4) keeps its 16 plot slots and rare-seed setting, and version 4 (an earlier Wickholm Cape preview) receives an empty mailbox; version 1 and 2 saves pass through the earlier migrations first. Loading an older save writes a versioned safety copy named for its original schema (`state.v1-<timestamp>.json` through `state.v4-<timestamp>.json`) before the migrated state replaces the save, and normal saves keep their `.bak` backup. Migration does not grant new crops, upgrades, or discoveries. Schema 5 saves cannot be read by 0.2.4 (schema 3) or the schema-4 preview, so export a save before returning to an older build. Actions, imports, and resets are saved before they are applied; progress from a running timer auto-saves about every 30 seconds. If an automatic save fails, the current state can still be read and exported.
- **Ambient sound.** Play Rain, Breeze, or Stream as a quiet background loop, with a volume control. Tracks never start on their own; use the play button when you want them.
- **Scene atmosphere and time of day.** The island scene follows the local date with spring, summer, autumn, or winter accents and decorative rain or snow, and adds soft morning, afternoon, dusk, or night light that follows your local clock. The capsule thumbnail picks up the same time-of-day tint. One “Scene atmosphere” setting switches all of this decoration off and on without changing any numbers.
- **A capsule that fits your layout.** Drag the island capsule wherever it is comfortable, use the bottom-left or bottom-right preset, or reset its position in Settings. Release it with its outer edge less than 10 pixels from the left or right edge to tuck it into a slim side tab; click or activate the tab to bring it back without opening the panel, or drag it out to reposition it. The saved side returns after a reload, and the corner presets or reset clear it. The side tab is hidden while the capsule is hidden or the window is narrow; your saved side returns when the capsule does. Hide the capsule when you prefer a compact leaf entry.
- **Quiet completion.** If a focus session ends while the panel is closed, a small completion bubble appears beside the capsule, side tab, or leaf entry instead of opening a report over your work. It says “Focus complete” when the report contains a completed session and “News from the island” otherwise. It does not move focus or block the rest of the page, waits while you hover or focus it, fades after about 10 seconds, and leaves a small unread dot on the entry. Click the bubble, capsule, or leaf entry to open the panel and the report; activating a side tab first brings the capsule back, and the report still appears directly when the panel is already open.
- **Chinese and English.** The interface and plugin content follow the DSH language setting.
- **Optional DSH session labels.** Turn on DSH session linking to choose a recent session title or open todo in the start sheet and use it as the round label. The plugin never reads conversation content, and session IDs are not saved.
- **A read-only agent tool.** DSH agents can call `focus_world_status` to see the current focus state, coins, plots, journal progress, and destination. The tool never returns round labels, history, settings, file paths, or mail.
- **Keyboard and screen-reader friendly.** The timer and tab bar stay visible while scrolling, tabs return to the top, pickers move focus into view, notice-board dialogs keep focus inside, start on Cancel, return it to the board, and stay open while a purchase is processing, and unavailable choices explain why. Toasts and import confirmations are announced. The capsule and side tab name the current mode, time or action, and world state; the leaf entry and resource chip have complete names, and waiting reports are exposed on every entry. The scene's whale carries descriptive alternative text, while its decorative capsule badge, side-tab icon, and welcome illustration stay out of the accessibility tree. A quiet completion is announced once without opening a dialog and can be reached from the unread entry. The Wickholm Cape region page reuses the modal focus trap, Escape handling, and inert background. The conditional Mail tab joins the tab bar's arrow-key and Home/End order; reply choices are native radio inputs with an explicit send button, a busy state, and an inline error that keeps the chosen reply. Waiting for a reply is announced as a status message, and the archive, thread, and keepsake views move focus to their heading while background refreshes do not steal it. Reduced-motion settings also calm the region page's whale-hail entrance and the new-letter dot, alongside toasts, the whale's gentle motion, and the capsule and bubble motion.
- **Local-first by design.** Progress lives in DSH's local data directory. The plugin has no telemetry, makes no network requests, and does not call a model. Mail is bundled content: the save records only each sent reply's id and send time, and when the next answer is due; it never stores letter text.

## Install

### From npm

```sh
dsh plugin --profile <profile> add dsh-focus-world
```

In DSH Desktop, open **Settings → Plugins → + Add plugin** and enter `dsh-focus-world`.

### From the GitHub Release

Download `dsh-focus-world-0.2.5.tgz` from the [v0.2.5 release](https://github.com/yasaxiwind/dsh-focus-world/releases/tag/v0.2.5), then install it locally:

```sh
dsh plugin --profile <profile> add ./dsh-focus-world-0.2.5.tgz
```

Requires DSH `^0.3.0-rc.2` (verified with `0.3.0-rc.4`) and Node.js 20 or newer.

## License

[MIT](LICENSE)

- GitHub: [yasaxiwind/dsh-focus-world](https://github.com/yasaxiwind/dsh-focus-world)
- npm: [dsh-focus-world](https://www.npmjs.com/package/dsh-focus-world)
- Issues: [github.com/yasaxiwind/dsh-focus-world/issues](https://github.com/yasaxiwind/dsh-focus-world/issues)
