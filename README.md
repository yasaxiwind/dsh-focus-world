# dsh-focus-world

[English](README.md) | [中文](README.zh.md)

[![npm version](https://img.shields.io/npm/v/dsh-focus-world)](https://www.npmjs.com/package/dsh-focus-world)
[![license](https://img.shields.io/github/license/yasaxiwind/dsh-focus-world)](LICENSE)
[![CI](https://github.com/yasaxiwind/dsh-focus-world/actions/workflows/ci.yml/badge.svg)](https://github.com/yasaxiwind/dsh-focus-world/actions/workflows/ci.yml)

> **Early test build.** This is an early test version of the plugin. Many updates are coming soon, so features and details may change frequently. Feedback is welcome.

Focus World is a quiet focus companion for [DeepSeek Harness](https://github.com/deepseek-ai). Start a focus session from the floating island capsule, and a small island grows alongside your work: tend crops, send a traveler on short journeys, collect discoveries, and watch your progress add up in local statistics.

![Focus World panel](docs/screenshots/panel.png)

## Screenshots

![Focus World journal keepsake page](docs/screenshots/journal.png)

The screenshots use synthetic demo labels and progress; no personal data is shown.

## Features

- **Focus sessions in two modes.** Use a fixed session from 5 to 120 minutes (with 15, 25, and 50 minute presets) or Flowtime count-up. Start, pause, resume, and finish when you are ready. Quick start and the start sheet remember the latest focus mode; fixed sessions remember the minutes selected when they start.
- **Automatic breaks.** After a completed session, the island can offer a short 5-minute break, or a 10-minute break after a session longer than 25 minutes. Breaks can be skipped. From the settlement card, “Skip the break and start another round” opens the start sheet; the remaining break is skipped only when the next round actually starts.
- **A living island.** Tend up to eight plots with three crops. Crops grow while you work, can be harvested for coins, and can be replanted automatically. Before a round starts, the start sheet and island view preview which crops will be replanted, their growth minutes, the total cost, and how many plots stay empty when coins are short.
- **A quiet companion.** Xiaotai appears in the island scene with a small role tag. The capsule's world line names the leading crop and whether Xiaotai is by the fields, the traveler is away at a destination, or the traveler has come back for a break; it never shows percentages or discovery counts.
- **Discovery rules.** Flowtime counts 5 or more focused minutes as a completed round; ending under 5 minutes settles as an early end without discoveries. Fixed sessions ended after 5 or more focused minutes bring one discovery, while ending under 5 minutes brings none. The first two completed sessions guarantee a new discovery, duplicate discoveries turn into coins, and one settlement never draws the same discovery twice.
- **Small journeys and a keepsake journal.** Send a traveler to Edgewood Trail, Windbell Valley, or Firefly Marsh. Each route has 8 local discoveries (24 in all). The journal lists only discoveries you have found, never shows progress counts or placeholder cards, and adds a keepsake page to a route once all 8 of its discoveries are found. Repeated discoveries read “Met it again.” without a number.
- **Island upgrades.** Spend coins to open the remaining plots, unlock the Star-Blue Flower, reach new destinations, and add the Warm Lantern, Treetop Birdhouse, Tree Swing, and Pathside Mailbox to the scene. Empty plots and upgrades that are unavailable during a focus session say why.
- **Round statistics.** Review the most recent 50 rounds, including total focus time, average session length, completion and early-end counts, per-round mode and destination, discoveries, and harvests.
- **Save management.** Export your island as a JSON file, import it later, or reset the island from Settings. Actions, imports, and resets are saved before they are applied; progress from a running timer auto-saves about every 30 seconds. A previous save is kept as an atomic backup, and if an automatic save fails, the current state can still be read and exported.
- **Ambient sound.** Play Rain, Breeze, or Stream as a quiet background loop, with a volume control. Tracks never start on their own; use the play button when you want them.
- **Scene atmosphere and time of day.** The island scene follows the local date with spring, summer, autumn, or winter accents and decorative rain or snow, and adds soft morning, afternoon, dusk, or night light that follows your local clock. The capsule thumbnail picks up the same time-of-day tint. One “Scene atmosphere” setting switches all of this decoration off and on without changing any numbers.
- **A capsule that fits your layout.** Drag the island capsule wherever it is comfortable, use the bottom-left or bottom-right preset, or reset its position in Settings. Release it with its outer edge less than 10 pixels from the left or right edge to tuck it into a slim side tab; click or activate the tab to bring it back without opening the panel, or drag it out to reposition it. The saved side returns after a reload, and the corner presets or reset clear it. The side tab is hidden while the capsule is hidden or the window is narrow; your saved side returns when the capsule does. Hide the capsule when you prefer a compact leaf entry.
- **Quiet completion.** If a focus session ends while the panel is closed, a small completion bubble appears beside the capsule, side tab, or leaf entry instead of opening a report over your work. It says “Focus complete” when the report contains a completed session and “News from the island” otherwise. It does not move focus or block the rest of the page, waits while you hover or focus it, fades after about 10 seconds, and leaves a small unread dot on the entry. Click the bubble, capsule, or leaf entry to open the panel and the report; activating a side tab first brings the capsule back, and the report still appears directly when the panel is already open.
- **Chinese and English.** The interface and plugin content follow the DSH language setting.
- **Optional DSH session labels.** Turn on DSH session linking to choose a recent session title or open todo in the start sheet and use it as the round label. The plugin never reads conversation content, and session IDs are not saved.
- **A read-only agent tool.** DSH agents can call `focus_world_status` to see the current focus state, coins, plots, journal progress, and destination. The tool never returns round labels, history, settings, or file paths.
- **Keyboard and screen-reader friendly.** The timer and tab bar stay visible while scrolling, tabs return to the top, pickers move focus into view, unavailable choices explain why, and toasts and import confirmations are announced. The capsule and side tab name the current mode, time or action, and world state; the leaf entry and resource chip have complete names, and waiting reports are exposed on every entry. A quiet completion is announced once without opening a dialog and can be reached from the unread entry. Reduced-motion settings also calm toasts and the new capsule and bubble motion.
- **Local-first by design.** Progress lives in DSH's local data directory. The plugin has no telemetry, makes no network requests, and does not call a model.

## Install

### From npm

```sh
dsh plugin --profile <profile> add dsh-focus-world
```

In DSH Desktop, open **Settings → Plugins → + Add plugin** and enter `dsh-focus-world`.

### From the GitHub Release

Download `dsh-focus-world-0.2.2.tgz` from the [v0.2.2 release](https://github.com/yasaxiwind/dsh-focus-world/releases/tag/v0.2.2), then install it locally:

```sh
dsh plugin --profile <profile> add ./dsh-focus-world-0.2.2.tgz
```

Requires DSH `^0.3.0-rc.2` (verified with `0.3.0-rc.2`) and Node.js 20 or newer.

## License

[MIT](LICENSE)

- GitHub: [yasaxiwind/dsh-focus-world](https://github.com/yasaxiwind/dsh-focus-world)
- npm: [dsh-focus-world](https://www.npmjs.com/package/dsh-focus-world)
- Issues: [github.com/yasaxiwind/dsh-focus-world/issues](https://github.com/yasaxiwind/dsh-focus-world/issues)
