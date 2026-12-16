# Changelog

## 0.2.0 — 2026-12-16

Initial public test build.

### Focus

- Fixed-length focus sessions from 5 to 120 minutes, with 15, 25, and 50 minute presets.
- Flowtime count-up mode with start, pause, resume, and early finish.
- Optional 5-minute short breaks and 10-minute long breaks after completed sessions; breaks can be skipped.
- Optional system notifications and a completion chime.

### Island

- Up to eight plots and three crops: Morning Sprout, Golden Ear, and Star-Blue Flower.
- Crops grow during focus sessions and can be harvested for coins; optional automatic replanting.
- Three destinations: Edgewood Trail, Windbell Valley, and Firefly Marsh.
- 24 local discoveries and a journal that records them.
- Eleven island upgrades, including plot expansions, crops, routes, and four decorations: Warm Lantern, Birdhouse, Tree Swing, and Mailbox.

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
