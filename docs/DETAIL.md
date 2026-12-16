![Focus World: a small island above the clouds, with a traveler and a plot of crops](preview.svg)

# Focus World

A quiet focus companion for DeepSeek Harness. Start a focus session from the floating island capsule, and a small island grows alongside your work: tend crops, send a traveler on short journeys, collect discoveries, and watch your progress add up.

## Focus sessions

- Choose a fixed session from 5 to 120 minutes, with 15, 25, and 50 minute presets.
- Or use Flowtime count-up and finish when you are ready.
- Pause, resume, or end early from the panel.
- After a completed session, the island can offer a 5-minute break, or a 10-minute break after a session longer than 25 minutes. Breaks can be skipped.
- Optional notifications and a completion chime keep you aware of the session state.

## The island

- Up to eight plots of soil and three crops: Morning Sprout, Golden Ear, and Star-Blue Flower.
- Crops grow while you focus, mature over time, and can be harvested for coins.
- Coins unlock the remaining plots, the Star-Blue Flower, the Windbell Valley and Firefly Marsh routes, and four decorations: Warm Lantern, Birdhouse, Tree Swing, and Mailbox.
- Send the traveler to Edgewood Trail, Windbell Valley, or Firefly Marsh. Each route brings back one of 24 discoveries; the journal keeps them all.

## Panel, statistics, and saves

The panel has four tabs: Island, Journal, Statistics, and Settings. Statistics summarize the most recent 50 rounds, including focus time, average session length, completion and early-end counts, mode and destination, discoveries, and harvests.

Export the island as a JSON save, import it later, or reset the island from Settings. Saves and their previous versions are stored locally.

## Sound and scene

Rain, Breeze, and Stream are three offline ambient loops with a volume control. They play only after you press play. The island scene adds seasonal accents based on the local date, plus decorative rain or snow; these effects can be turned off.

The capsule can be dragged to a comfortable position, moved to a bottom-left or bottom-right preset, or reset in Settings. Hide the capsule when you prefer the small leaf entry.

## Language and DSH integration

The interface and content follow the DSH language setting (Chinese or English). Optional DSH session linking lists recent session titles and open todos in the start sheet so one can be used as the round label; conversation content is never read and session IDs are not saved.

## Agent tool

The read-only `focus_world_status` tool lets a DSH agent check the current focus state, coins, plots, journal progress, and destination. It never returns round labels, history, settings, or file paths.

## Privacy

All progress stays in DSH's local data directory. The plugin has no telemetry, makes no network requests, and does not call a model.
