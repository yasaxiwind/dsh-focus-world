# dsh-focus-world

[English](README.md) | [中文](README.zh.md)

[![npm version](https://img.shields.io/npm/v/dsh-focus-world)](https://www.npmjs.com/package/dsh-focus-world)
[![license](https://img.shields.io/github/license/yasaxiwind/dsh-focus-world)](LICENSE)
[![CI](https://github.com/yasaxiwind/dsh-focus-world/actions/workflows/ci.yml/badge.svg)](https://github.com/yasaxiwind/dsh-focus-world/actions/workflows/ci.yml)

> **Early test build.** This is an early test version of the plugin. Many updates are coming soon, so features and details may change frequently. Feedback is welcome.

Focus World is a quiet focus companion for [DeepSeek Harness](https://github.com/deepseek-ai). Start a focus session from the floating island capsule, and a small island grows alongside your work: tend crops, send a traveler on short journeys, collect discoveries, and watch your progress add up in local statistics.

![Focus World panel](docs/screenshots/panel.png)

## Screenshots

![Focus World statistics](docs/screenshots/stats.png)

The screenshots use synthetic demo labels and progress; no personal data is shown.

## Features

- **Focus sessions in two modes.** Use a fixed session from 5 to 120 minutes (with 15, 25, and 50 minute presets) or Flowtime count-up. Start, pause, resume, and finish when you are ready. Quick start and the start sheet remember the latest focus mode; fixed sessions remember the minutes selected when they start.
- **Automatic breaks.** After a completed session, the island can offer a short 5-minute break, or a 10-minute break after a session longer than 25 minutes. Breaks can be skipped. From the settlement card, “Skip the break and start another round” opens the start sheet; the remaining break is skipped only when the next round actually starts.
- **A living island.** Tend up to eight plots with three crops. Crops grow while you work, can be harvested for coins, and can be replanted automatically. Before a round starts, the start sheet and island view preview which crops will be replanted, their growth minutes, the total cost, and how many plots stay empty when coins are short.
- **Discovery rules.** Flowtime counts 5 or more focused minutes as a completed round; ending under 5 minutes settles as an early end without discoveries. Fixed sessions ended after 5 or more focused minutes bring one discovery, while ending under 5 minutes brings none. The first two completed sessions guarantee a new discovery, duplicate discoveries turn into coins, and one settlement never draws the same discovery twice.
- **Small journeys.** Send a traveler to Edgewood Trail, Windbell Valley, or Firefly Marsh. Each route has 8 local discoveries (24 in all); the journal records collected discoveries and counts how many are still undiscovered on each route.
- **Island upgrades.** Spend coins to open the remaining plots, unlock the Star-Blue Flower, reach new destinations, and add the Warm Lantern, Treetop Birdhouse, Tree Swing, and Pathside Mailbox to the scene. Empty plots and upgrades that are unavailable during a focus session say why.
- **Round statistics.** Review the most recent 50 rounds, including total focus time, average session length, completion and early-end counts, per-round mode and destination, discoveries, and harvests.
- **Save management.** Export your island as a JSON file, import it later, or reset the island from Settings. Actions, imports, and resets are saved before they are applied; progress from a running timer auto-saves about every 30 seconds. A previous save is kept as an atomic backup, and if an automatic save fails, the current state can still be read and exported.
- **Ambient sound.** Play Rain, Breeze, or Stream as a quiet background loop, with a volume control. Tracks never start on their own; use the play button when you want them.
- **Seasonal and weather visuals.** The island scene follows the local date with spring, summer, autumn, or winter accents and decorative rain or snow. These effects can be switched off.
- **A capsule that fits your layout.** Drag the island capsule wherever it is comfortable, use the bottom-left or bottom-right preset, or reset its position in Settings. Hide it when you prefer a compact leaf entry.
- **Chinese and English.** The interface and plugin content follow the DSH language setting.
- **Optional DSH session labels.** Turn on DSH session linking to choose a recent session title or open todo in the start sheet and use it as the round label. The plugin never reads conversation content, and session IDs are not saved.
- **A read-only agent tool.** DSH agents can call `focus_world_status` to see the current focus state, coins, plots, journal progress, and destination. The tool never returns round labels, history, settings, or file paths.
- **Keyboard and screen-reader friendly.** The timer and tab bar stay visible while scrolling, tabs return to the top, pickers move focus into view, unavailable choices explain why, and toasts and import confirmations are announced. Reduced-motion settings also calm toasts.
- **Local-first by design.** Progress lives in DSH's local data directory. The plugin has no telemetry, makes no network requests, and does not call a model.

## Install

### From npm

```sh
dsh plugin --profile <profile> add dsh-focus-world
```

In DSH Desktop, open **Settings → Plugins → + Add plugin** and enter `dsh-focus-world`.

### From the GitHub Release

Download `dsh-focus-world-0.2.1.tgz` from the [v0.2.1 release](https://github.com/yasaxiwind/dsh-focus-world/releases/tag/v0.2.1), then install it locally:

```sh
dsh plugin --profile <profile> add ./dsh-focus-world-0.2.1.tgz
```

Requires DSH `^0.3.0-rc.2` (verified with `0.3.0-rc.2`) and Node.js 20 or newer.

## License

[MIT](LICENSE)

- GitHub: [yasaxiwind/dsh-focus-world](https://github.com/yasaxiwind/dsh-focus-world)
- npm: [dsh-focus-world](https://www.npmjs.com/package/dsh-focus-world)
- Issues: [github.com/yasaxiwind/dsh-focus-world/issues](https://github.com/yasaxiwind/dsh-focus-world/issues)
