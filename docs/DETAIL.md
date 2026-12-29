![Focus World: a tiny floating island with a helper, a warm lantern, a treetop birdhouse, a tree swing, and a pathside mailbox](preview.svg)

# Focus World

> Early test build. Many updates are coming soon, so features and details may change frequently.

A quiet focus companion for DeepSeek Harness. Start a focus session from the floating island capsule, and a small island grows alongside your work: Xiaotai tends the fields, Yunzhou the whale — the traveler — sets off on short journeys, discoveries fill the journal, letters from the lighthouse keeper wait in the mail, and your progress adds up in local statistics.

## 0.3.2 release — the 3D update

The 0.3.2 release (2026-12-29) includes both the accepted post-0.3.1 review follow-up described below and the 3D update. It adds two destinations, 24 discoveries, 28 SVG illustrations, four offline music tracks, and two music settings.

- **Counts in 0.3.2:** 7 destinations; 64 discoveries (48 common and 16 rare); 27 upgrades (12 plot, 5 crop, 6 route, and 4 decoration; 18,180 coins in total); 11 “Growing up” rows (5 seed and 6 route); 7 crops; 16 plots; 4 decorations; 15 settings; save schema 8; 485 dictionary keys in each language; 142 SVG files; 3 ambient WAV files; 4 music OGG files; and 213 passing automated tests (engine 73, host 56, client 84). Package verification passes 254 checks. The earlier five regions keep their 8/8 completion pages, the earlier 40 discoveries keep their text, art, rarity, and order, and the earlier 13 settings keep their defaults and behavior.
- **Saltmirror Flats (sixth destination) and Highmoor (seventh).** The Saltmirror Flats Route needs the Ember Spring route, 36 unique discoveries, and 600 coins. The Highmoor Route needs the Saltmirror Flats route, 48 unique discoveries, and 780 coins. Neither route has a rare-discovery gate; both regions use a rare-discovery chance of 0.30. The full seven-region engine simulation for the numeric gate completed 20,000 of 20,000 runs, with a mean of 152.8 sessions to all 64 discoveries; the earlier five regions showed no change in 5,000 paired runs.

### Saltmirror Flats

A shallow salt lake after rain lays the sky underfoot: white salt crust, quiet water, old wooden rakes, and a high bright sky. Its twelve discoveries are nine common and three rare:

| Discovery | Rarity |
|---|---|
| The Sky Underfoot | Common |
| Salt Flowers | Common |
| The Whiteness at Noon | Common |
| Water Under the Crust | Common |
| The Salt-Maker’s Rake | Common |
| Salt Waves | Common |
| After the Rain | Common |
| What the Birds Wrote | Common |
| Where the Mirror Ends | Common |
| The Lantern in the Mirror | Rare |
| The Whole Sky | Rare |
| A Star of Salt | Rare |

The region scene is `region-saltmirror-flats.svg` (560×260) and the arrival pose is `whale-saltmirror.svg` (160×96). There is no keeper, resident, or new companion.

### Highmoor

A high meadow above the weather: a grassy cliff edge, pale cloudfall, one high star, and, when the clouds open, a small island light far below. Its twelve discoveries are nine common and three rare:

| Discovery | Rarity |
|---|---|
| The Cloud Stair | Common |
| The Rain Below | Common |
| The Cloudfall | Common |
| The Grass Above Weather | Common |
| The Quiet Halfway | Common |
| The Tarn Above Clouds | Common |
| Where the Wind Starts | Common |
| The Highest Star | Common |
| When the Clouds Draw Back | Common |
| The Island Below | Rare |
| Looking Back | Rare |
| The Cloud Sea Blooms | Rare |

The region scene is `region-highmoor.svg` (560×260) and the arrival pose is `whale-highmoor.svg` (160×96). It has no keeper, resident, or new companion.

### New region pages

Each new region has a 560×260 scene, twelve 240×160 postcards, and a region-only arrival pose. The `REGION_ARRIVAL_WHALE` map now has four entries — Wickholm Cape (`whale-hail.svg`), Ember Spring (`whale-ember.svg`), Saltmirror Flats (`whale-saltmirror.svg`), and Highmoor (`whale-highmoor.svg`) — while `WHALE_ASSETS` still has eight entries and does not include any arrival pose beyond hail. If a scene or whale fails to load, the same fail-closed handling removes the missing overlay; there is no fallback to `whale-hail.svg`.

The read-only region page opens once after buying its route and reopens from the journal's region heading. It shows twelve cards; 11/12 does not show a completion page, and 12/12 adds the page signed “— Yunzhou.” Closing the page does not mark it as seen. Neither region has a keeper row, and neither involves Axi, Mail, letters, or a new companion. Both are reachable before “The Keeper of the Lamp” is found; Mail is still unlocked only by that discovery.

### Music

Four original offline OGG Vorbis loops join the three ambient WAV loops:

| Group | Track | File |
|---|---|---|
| Ambient music | Saltmirror Flats | `music-saltmirror.ogg` |
| Ambient music | Highmoor | `music-highmoor.ogg` |
| Light music | Between Pages | `music-between-pages.ogg` |
| Light music | Evening Lamp | `music-evening-lamp.ogg` |

`musicTrack` stores `off` (the default) or one of the four ids; `musicVolume` is an independent 0–1 volume with a default of 0.25. Both settings are saved; the playing state is not. The Settings music block contains Off, four track buttons under the named Ambient music and Light music groups, a volume slider, Play, and Stop. Nothing plays on its own. Choosing a track while stopped only stores the choice; choosing another track while playing switches right away; Stop or Off stops playback; a failed play reports a toast and stops. Closing the panel does not stop music, while leaving the page/unmounting, choosing Off, or importing a save does. Ambient sound and music may play together, each with its own volume. All four tracks are available from the start and are not tied to region progress.

### Schema 8

0.3.2 uses save schema version 8. Version 8 adds the Saltmirror Flats and Highmoor destinations, their routes, 24 discovery ids, and the two music settings (13 to 15 settings). Schema 1–7 saves and exports migrate on load or import; the migration preserves existing data, and version 7 to 8 adds only the music defaults (off and 0.25), never the new regions, routes, discoveries, upgrades, or other content. Loading an older save writes a versioned safety copy (`state.v1-<timestamp>.json` through `state.v7-<timestamp>.json`) before the migrated state replaces it. Imports accept schema 1–8 and reject 9 or later; schema 8 saves cannot be read by 0.3.1 or earlier. The save section below has the full table.

### Assets, budgets, and browser notes

The 28 new SVGs (2 scenes, 24 postcards, and 2 arrival whales) total 260,580 bytes — Saltmirror Flats 121,721 bytes and Highmoor 138,859 bytes — within the 437 KiB (447,488-byte) art budget. The four OGG files total 3,204,520 bytes, within the 3.2 MiB (3,355,443-byte) music budget; they are 44.1 kHz stereo OGG Vorbis, 72–80 seconds each, original synthesized compositions with no external samples. The earlier 114 SVGs and three WAVs are unchanged, giving 142 SVGs and seven audio files in all.

The isolated 3D-05 DSH 0.4.0-rc.1 browser QA passed with 0 blocker, 0 major, and 1 minor finding. The minor finding is that the binary asset route streams without `Content-Length` or Range/206 support, so `HTMLAudioElement.duration` reports `Infinity` and `seekable` starts at 0 and ends at `Infinity`; this also applies to the ambient WAVs. Playback, looping, track switching, Stop, Off, volume, and error recovery are unaffected, and the UI has no seek bar, duration display, or progress control. The 3D-06 integration QA also passed with 0 blockers, 0 major findings, and no new product defects; independent integration, content, art, and audio reviews returned PASS or PASS WITH MINOR with no blocker or major finding. Human listening review is still pending. The package whitelist includes the 28 new SVGs and `assets/*.ogg`.

## 0.3.1 at a glance

**0.3.1** (2026-12-27) includes all post-0.3.0 **3C-07 through 3C-12** work. With 0.3.0's 3C-01–3C-06, stages 3C-01–3C-12 are complete. It adds no new setting, currency, plot, or companion.

- **Plot seasons (3C-07):** four 96×72 seasonal decals on unlocked plots only; they follow “Scene atmosphere”.
- **Seasonal whale idle poses (3C-08):** `whale-rain.svg`, `whale-snow.svg`, and `whale-hush.svg` for the main scene's idle pose.
- **Rainbud Shoot (3C-09):** the seventh crop — standard, 15 growth minutes, seed 10 → harvest 34 (24 net), unlocked for 100 coins after Star-Blue Flower.
- **Ember Spring (3C-10–3C-12):** the fifth destination, with eight whale-POV discoveries (six common, two rare), its own route, region page, arrival whale, and postcards.
- **Counts (0.3.1 release; before the 3D update):** 5 destinations, 40 discoveries, 25 upgrades (12 plot / 5 crop / 4 route / 4 decoration), 9 “Growing up” rows (5 seeds + 4 routes), 7 crops, 16 plots, 4 decorations, 13 settings, 16,800 coins to buy every upgrade, dictionary 414 keys at the 0.3.1 release.
- **Saves:** schema 7; schema 1–6 migrate; imports accept 1–7 and reject 8 or later. 0.3.0 and earlier (schema ≤5) and the unreleased schema-6 3C-09 development build cannot read schema-7 saves.
- **Compatibility:** DSH `^0.4.0-rc.1`, verified with `0.4.0-rc.1`; Node.js 20 or newer. The 0.3.0 release declared `^0.3.0-rc.2` and was verified with `0.3.0-rc.4`.

## Post-0.3.1 review follow-up (included in 0.3.2)

The accepted items from the pre-3D review were implemented after 0.3.1 and are included in 0.3.2; all other items are shelved. That follow-up did not change growth, economy, crop, upgrade, discovery, mail, or notification-default rules. At the time of the follow-up, the save shape, schema 7, and the 13 settings were unchanged and the package still used version 0.3.1. With that follow-up the dictionary had 451 keys and the automated suite passed 188 tests (engine 68, host 52, client 68). An isolated DSH 0.4.0-rc.1 live pass ran 36 checks with no failures, console errors, exceptions, failed requests, or HTTP errors. The 3D update, described above, shipped in the same 0.3.2 release and brings the counts to 485 keys, 213 tests, 15 settings, and schema 8; all of these follow-up changes remain included.

- **Seed preview before purchases (N1-A).** The pure `getUpgradeSeedPreview(state, upgradeId)` runs the existing next-start auto-seed preview on a clone of the state. If buying a direct upgrade would leave too few coins for the seeds of the next round under the current empty plots and rules (some empty plots would be skipped), the UI opens a confirmation showing the balance afterward, seed cost, plots planted, and plots left empty; Cancel is the default, and “Buy anyway” performs the ordinary purchase. Plot-expansion confirmations use the same preview. Direct upgrades without a shortfall stay one click. The preview is labeled as based on the current empty plots; it changes no planting or purchase rule.
- **Crop unlock and planting help (N2-A).** Unlocking a crop opens a non-blocking notice beside the owned row. The row offers “Plant now” when currently empty, affordable plots exist (for example, alongside “Can plant 4 empty plots (-96 coins)”); one click loops the existing plant action over exactly those plots and never replaces a planted crop. A rare unlock notes that rare seeds are not auto-replanted by default and points to the setting. The first rare harvest gets a short hint inferred from the current report and stored history; no “seen” flag or new save field is added.
- **Truthful growth guidance (N7-A).** The “How crops grow” details in the start sheet and the field hint state: focus grows at ×1; breaks, idle, and offline grow at ×0.25, with one idle stretch counted up to 8 hours; growth progress carries between rounds; each plot harvests once per round at focus settlement or when break/offline progress settles; empty plots are auto-seeded only when the next focus starts, never during a break or offline interval; and Flowtime keeps growing at ×1 until the user ends it. Growth rules themselves are unchanged.
- **Settlement report (U1).** The settlement summary counts only the current report: new discoveries and coins brought back (harvest plus duplicate-discovery coins). A zero-return report shows the neutral line “No new discoveries or harvest this time”. The cumulative journal count appears separately as “Journal total: N”, never as the gain of this round. The primary button is “Keep it”, or “Keep it and keep resting” while an automatic break is active; starting another round is secondary. If the report includes the first rare-crop harvest, it adds a one-time hint derived from the current report and stored history, not from a new saved flag.
- **Notification permission (U2-A).** Starting a focus session never calls `Notification.requestPermission` and never shows a permission-error toast. When notifications are on, Settings shows the current permission state and, where applicable, an explicit action (“Allow notifications” when the browser can still prompt, “Check permission” when denied, and a clear unsupported state). Permission is requested only by explicit actions in Settings: the “Allow notifications” button or switching notifications back on in Settings. The stored `notify` default remains `true`.
- **Contrast and layout (U3-A, U4-A).** Semantic success, warm, and secondary text uses local ink variables in light and dark themes; the dark theme raises secondary overlay text, gives semantic pills opaque dark mixed backgrounds, shows the panel close button in dark ink, and uses the brand colour for focus outlines. The panel keeps a stable height across tabs (desktop viewport minus 36px, mobile minus 20px, with `dvh` fallbacks). English crop names wrap in full without an ellipsis. At 320px the title and season chip no longer overlap and the helper role sits above the status line and wraps if needed. Broad font-size, touch-target, or design-token redesign is not part of this change.
- **Growth cards (U5-A).** The “Growing up” order is Star-Blue Flower, Rainbud Shoot, Dew Radish, Wild Berry, Glowgrass, then the six routes. Crop rows name the specific missing prerequisites, show the reward after unlock (growth time, seed cost → harvest, and a fit note such as “fits 50-minute focus”), and Rainbud Shoot now follows Star-Blue Flower. Values and prerequisites are unchanged.
- **Save validation and trust boundary (N8).** World-state validation now requires `world.coins` to be a non-negative integer, so fractional coin totals in a hand-edited save or import are rejected. Progress remains a local single-player record that trusts the local wall clock: moving the clock forward can settle time that has not passed, and local DevTools or page inspection can reveal deterministic settlement inputs. There is no leaderboard or remote progress, and no anti-cheat work is added.

## Focus sessions

- Choose a fixed session from 5 to 120 minutes, with 15, 25, and 50 minute presets.
- Or use Flowtime count-up and finish when you are ready; ending after 5 or more focused minutes settles as a completed round, while ending under 5 minutes settles as an early end without discoveries.
- Pause, resume, or end early from the panel; fixed sessions settle by the time actually focused.
- Quick start and the start sheet remember the latest mode, and a fixed session remembers the minutes selected when it starts.
- After a completed session, the island can offer a 5-minute break, or a 10-minute break after a session longer than 25 minutes. Breaks can be skipped; from the settlement card, the remaining break is skipped only when the next round actually starts.
- Optional notifications and a completion chime keep you aware of the session state. Notification permission is requested only from Settings, never when a focus session starts; when notifications are on, Settings also shows the current permission state.

## Companions and quiet completion

Xiaotai appears in the island scene with the small role tag “Xiaotai · tending the fields.” The other companion is Yunzhou the whale (云舟): an original sky-whale, and the name and visible form of the traveler. The design follows a lantern-glider direction: a dusk-teal cloud cap, back, and wings; an oat-cream face and belly; a coral neck ribbon; a hanging gold star lantern; and a gold star-over-wave mark on the back. Yunzhou carries no satchel and uses no DeepSeek or DSH logo. The whale is drawn in three poses on one 160×96 canvas — idle, away while a focus session runs or is paused, and back for a break — with a separate 64×64 icon for the capsule badge and side-tab icon. The four original SVGs ship as `whale-idle.svg`, `whale-away.svg`, `whale-back.svg`, and `whale-icon.svg`. A fifth pose, `whale-hail.svg` (160×96), appears only on the Wickholm Cape region page, where Yunzhou hails the lamp.

0.3.1 adds three seasonal idle poses on the same 160×96 canvas: `whale-rain.svg` (Yunzhou holds a broad leaf over the star lantern in rain), `whale-snow.svg` (a snow cap with light snow on its shoulders), and `whale-hush.svg` (folded wings, half-closed eyes, and a lowered lantern on a clear night). They are used only for the main scene's idle pose while “Scene atmosphere” is enabled: rain takes precedence and shows the rain pose; snow in winter shows the snow pose; a clear night shows the hush pose; all other weather, seasons, and times of day keep the standard idle pose. A running or paused focus session (including Flowtime) still shows the away pose, and a break still shows the back pose, whatever the weather. The three poses have their own descriptive alternative text; the existing whale alternative text is unchanged. They introduce no new animation, sound, live region, or saved state.

A separate Ember Spring arrival pose, `whale-ember.svg` (160×96), appears on that region page only. It is not one of the eight `WHALE_ASSETS` entries and is not used on the welcome page, capsule, report, session poses, or anywhere else. If its image fails to load, the overlay is removed rather than falling back to the hail pose.

The 3D update adds two more region-only arrival poses, `whale-saltmirror.svg` and `whale-highmoor.svg` (160×96), used on the Saltmirror Flats and Highmoor pages. `REGION_ARRIVAL_WHALE` now maps four regions (hail, ember, saltmirror, and highmoor), while `WHALE_ASSETS` keeps its eight entries; the asset directory has eleven `whale-*.svg` files. These poses have their own alternative text and fail closed like the Ember Spring pose.

Yunzhou appears in the panel scene, the welcome page hero, the capsule thumbnail as a small badge, and the side tab as its icon. The scene shows the whale without a visible name tag; the role tag remains Xiaotai's. The start sheet adds no new Yunzhou illustration.

The capsule's world line names the leading crop and what Xiaotai or Yunzhou is doing. It reads “{crop} · Xiaotai by the fields” when idle, with the whale badge always present; “{crop} · Yunzhou in {destination}” during focus and pause; and “{crop} · Yunzhou is back” during a break. The full world line remains available in the capsule's title and accessible name. The capsule's size and docking geometry are unchanged.

The rest of the interface names the pair more clearly. The welcome page's first bullet reads “Start a session: Xiaotai tends the fields, and Yunzhou the whale sets off.” The field hint names Xiaotai in all three states: “Tap an empty plot — Xiaotai will plant the next round,” “Focusing — Xiaotai is tending the fields,” and “Paused — Xiaotai is taking a breather too.” The start sheet asks “Where should Yunzhou go?” and says “Yunzhou will be with you for the whole round.” The short report when a session ends under 5 minutes reads “Under 5 minutes, so Yunzhou came back empty-handed.” The notification body says “The island has received this session, and Yunzhou is back.” The journal introduction reads “Little things the traveler Yunzhou brings back,” the locked-route line reads “Yunzhou hasn’t been to {destination} yet,” and the Glowgrass, Windbell Valley, and Firefly Marsh upgrade descriptions name Yunzhou.

The original 24 discovery entries — titles and bodies, in Chinese and English — keep their original “traveler” wording. They are kept as written rather than rewritten, and the journal introduction bridges the old wording and the name as “the traveler Yunzhou.” New interface copy uses Yunzhou, and the eight Wickholm Cape, eight Ember Spring, twelve Saltmirror Flats, and twelve Highmoor discoveries are written from Yunzhou's side of the journey.

The whale companion itself adds no gameplay, settings, save fields, economy changes, or discovery content of its own. The field rules now cover 16 plots and seven crops with their existing prices. Wickholm Cape and Mail are 0.2.5 additions, described below, and when released in 0.2.5 they used save schema 5. The 0.3.0 visual additions (postcards for the original 24, seasonal scene layers, and Axi's portrait and keepsake band) are described under “The Lantern Almanac.” The 0.3.1 additions (plot-season decals, seasonal idle poses, Rainbud Shoot, Ember Spring, and schema 7) are described in the island, Ember Spring, and saves sections below; they add no new destination beyond Ember Spring, no setting, and no new companion. The later 3D update adds Saltmirror Flats, Highmoor, 24 discoveries, four music tracks, two settings, and schema 8, described in the 3D section above and the saves section below.

When a session finishes while the panel is closed, a small completion bubble appears beside the capsule, its side tab, or the leaf entry instead of opening a report over what you are doing. Focus stays where it was and the rest of the page remains usable. The bubble says “Focus complete” when the report includes a completed session and falls back to a neutral news message otherwise; it is announced once to screen readers, pauses its remaining time while hovered or focused, fades after about 10 seconds, and leaves an unread dot on the entry. Clicking the bubble, capsule, or leaf entry opens the panel and the existing report card; activating a side tab first brings the capsule back. When the panel is already open, the report still appears directly, and Escape only marks a report as read while that card is actually shown.

## The island

A 4×4 field holds up to 16 plots; a new island starts with 4, and 12 sequential expansions take it to 16. Crops keep growing: at full speed during focus, at a quarter speed during breaks and while idle or offline (one idle stretch counts up to 8 hours), and not at all while paused.

Each planted plot harvests at most once per round. A mature crop is harvested when a focus session ends, or automatically when break or offline progress settles; it is not harvested mid-focus or replanted in the same round. Growth progress carries across rounds. Automatic replanting happens only when the next focus starts, never during a break or while offline. Flowtime grows at ×1 until the user ends it and has no automatic endpoint. The “How crops grow” details in the start sheet and the field hint state these rules.

Seven crops are available. Growth is measured in growth minutes; at full focus speed, one focused minute is one growth minute.

| Crop | Unlock | Growth | Seed (coins) | Harvest (coins) |
|---|---|---:|---:|---:|
| Morning Sprout | Available from the start | 10 | 5 | 12 |
| Rainbud Shoot | 100 coins, after Star-Blue Flower | 15 | 10 | 34 |
| Dew Radish | 100 coins, after Star-Blue Flower | 20 | 16 | 52 |
| Golden Ear | Available from the start | 25 | 10 | 32 |
| Wild Berry | 180 coins, after Star-Blue Flower | 35 | 20 | 90 |
| Star-Blue Flower | 120 coins | 50 | 24 | 85 |
| Glowgrass (rare) | 260 coins, after Dew Radish and Wild Berry, and after finding the Windbell Valley rare discovery “Luminous Seeds” | 80 | 40 | 200 |

- **Rainbud Shoot (0.3.1)** is a standard, non-rare crop with no discovery, season, or weather gate. Its unlock is the “Rainbud Shoot Seeds” upgrade: 100 coins after Star-Blue Flower. Seed 10 coins and harvest 34 coins give a net of 24. It is the better fit among standard crops for a 15-minute focus, not a universal upgrade: the upgrade description states that 15 growth minutes fit a 15-minute focus and that a longer focus session still harvests it only once. In a 25- or 50-minute focus it still harvests just once, so Dew Radish (and Wild Berry at 50 minutes) brings back more per round. The 100-coin unlock is an opportunity cost, though the crop itself still nets 24 coins each harvest; once Glowgrass is unlocked and kept auto-seeded, its 15-minute average is higher as well. After a first manual planting it behaves like the other standard seeds for automatic replanting and is unaffected by “Auto-seed rare seeds too”; it is not a rare fallback. The crop table lists it in growth-minute order between Morning Sprout and Dew Radish, while the “Growing up” upgrade row now follows Star-Blue Flower. It adds no new setting or dictionary key.
- Locked plots are meadow notice boards painted with their expansion cost. Selecting a board opens a confirmation dialog with the expansion description, cost, and current coins, plus whichever availability note applies: a shortfall, the missing prerequisite by name, or the focus-mode note; the dialog traps focus, starts on Cancel, and returns focus to the board when closed, and it cannot be dismissed while a purchase is in progress. The 12 expansions cost 80, 160, 280, 480, 650, 850, 1100, 1400, 1750, 2150, 2600, and 3100 coins. Plots are expanded only from the boards; the “Growing up” list keeps eleven rows — Star-Blue Seeds, Rainbud Shoot Seeds, Dew Radish Seeds, Wild Berry Seeds, Glowgrass Seeds, Windbell Valley Route, Firefly Marsh Route, Wickholm Cape Route, Ember Spring Route, Saltmirror Flats Route, and Highmoor Route — and decorations have their own section. Crop rows name the actual missing prerequisites, show the harvest time, seed-to-harvest reward, and a fit note, and offer “Plant now” for currently empty, affordable plots; one click uses the existing plant action and never replaces a planted crop. If an upgrade purchase would leave too few coins for auto-seeding next round under the current empty plots, a confirmation shows the balance afterward, seed cost, and plots that will stay empty; direct upgrades without a shortfall remain one click, and meadow notice boards use the same preview for plot expansions.
- **Plot-season decals (0.3.1).** Unlocked plots, empty or planted, draw a small seasonal decal over the plot base and beneath the crop: `plot-season-spring.svg` (moss-green twigs with cream and mint petals), `plot-season-summer.svg` (warm ochre tufts with golden points), `plot-season-autumn.svg` (amber leaves and a wheat-gold sheaf), and `plot-season-winter.svg` (blue-white snow caps, frost bands, and snow dots). All four are original 96×72 flat SVGs (5,311 bytes in total). Locked plots and notice boards show no decal. The decal follows the same season as the scene, and with “Scene atmosphere” off none is drawn. The decals add no weather or time layer, animation, locale key, setting, or save field, and no crop, plot, economy, unlock, or replanting rule changes.
- Before a round starts, the start sheet and island view preview the automatic replanting plan: crops, counts, growth minutes, total cost, and plots left empty when coins are short. Automatic replanting fills empty plots only. Rare seeds are not auto-seeded unless “Auto-seed rare seeds too” is on (off by default): while it is off, an empty plot whose last crop was rare is replanted with Morning Sprout, the preview shows the seeds actually being bought and adds a note when a rare plot falls back to Morning Sprout, and the remembered last crop is kept so turning the setting on restores rare auto-seeding. Once a rare crop is unlocked, the seed picker tags it and shows a short hint while rare auto-seeding is off. Unlocked rare crops can still be planted by hand. Previews shown before buying an upgrade use this same calculation on a clone of the state and are labeled as based on the current empty plots; they are advisory and change no planting rule.
- Coins unlock seeds, the Windbell Valley, Firefly Marsh, Wickholm Cape, Ember Spring, Saltmirror Flats, and Highmoor routes, and four decorations: Warm Lantern, Treetop Birdhouse, Tree Swing, and Pathside Mailbox. Dew Radish and Wild Berry need Star-Blue Flower first; Glowgrass needs Dew Radish and Wild Berry plus the rare Windbell Valley discovery “Luminous Seeds.” The Wickholm Cape Route needs the Firefly Marsh route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the Mud,” and 320 coins. The Ember Spring Route needs the Wickholm Cape route, 28 unique discoveries, and 440 coins; it has no rare discovery requirement. The Saltmirror Flats Route needs the Ember Spring route, 36 unique discoveries, and 600 coins; the Highmoor Route needs the Saltmirror Flats route, 48 unique discoveries, and 780 coins. Neither has a rare discovery requirement. Buying every upgrade costs 18,180 coins.
- Send Yunzhou to Edgewood Trail, Windbell Valley, Firefly Marsh, Wickholm Cape, Ember Spring, Saltmirror Flats, or Highmoor. The five earlier routes have 8 local discoveries each (40 in all); Saltmirror Flats and Highmoor have 12 each (24 in all), for 64 discoveries total (48 common and 16 rare). All 64 have original postcard illustrations. The original 24 entries keep their original “traveler” wording, while Wickholm Cape, Ember Spring, Saltmirror Flats, and Highmoor are written from Yunzhou's side. The journal has seven groups and lists only collected discoveries, with no progress counts or unknown placeholder cards; repeated discoveries read “Met it again.” without a number. Once every current discovery on a route has been found, a keepsake page appears above that route's cards — all 8 on the five earlier routes and all 12 on Saltmirror Flats and Highmoor. One settlement never draws the same discovery twice, completed sessions bring discoveries with a new-discovery guarantee for the first two, and duplicate discoveries turn into coins. Fixed sessions ended early after 5 or more focused minutes bring one discovery; ending under 5 minutes brings none.

## Wickholm Cape

Wickholm Cape is the fourth destination: a sea-mist cape with a lighthouse, the keeper's cottage, and stone steps down to the water. It needs the Firefly Marsh route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the Mud,” and 320 coins.

Its eight discoveries are six common and two rare: “The Lamp in the Mist,” “The Steps the Tide Writes,” “The Postbox Facing the Sea,” “The Second Cup,” “A Letter Without an Address,” “Dusk in the Lamp,” “The Keeper’s Log,” and “The Keeper of the Lamp.” Each has an original 240×160 postcard illustration, shown full width when you find it in the journal or the settlement report. Since 0.3.0 the original 24 discoveries also have their own postcards, so all 32 discoveries then known were illustrated; 0.3.1 added Ember Spring's eight, so all 40 discoveries then known were illustrated (see “Ember Spring”). 0.3.2 adds 24 more, so all 64 are illustrated. The rare “The Keeper of the Lamp” is where you first meet Axi, the Lamp Keeper.

![Wickholm Cape region page with the lighthouse scene and Yunzhou hailing the lamp](screenshots/region.png)

Once the route is unlocked, the journal's Wickholm Cape heading offers “Open this page”; buying the route opens the region page once. The page shows the 560×260 lighthouse scene with Yunzhou in the fifth pose, “Hail the Lamp,” the unlock story, and the keeper's status: “Lamp Keeper · Not met yet” before the eighth discovery, “Axi, Lamp Keeper · Met” after it. Once all eight discoveries are found, the page adds a completion page signed “— Yunzhou.” Completing the route does not open the page by itself, and closing it does not mark it as seen. The new art at that release consisted of ten original SVGs — the region scene, eight postcard illustrations, and the whale pose — and the earlier whale poses are unchanged. Reduced motion shows the whale's entrance as a still frame.

Wickholm Cape's route gate, region page, keeper row, eight postcards, and the letters it leads to are preserved in 0.3.1 and later releases. At 0.3.1 the counts were five destinations, 40 discoveries, nine entries in “Growing up” (five seeds and four routes), seven crops, and 16 plots; the 0.2.5 release had four destinations, 32 discoveries, seven rows, and six crops. 0.3.2 adds Saltmirror Flats and Highmoor and brings the totals to seven destinations, 64 discoveries, eleven rows, seven crops, and 16 plots.

## Ember Spring (0.3.1)

Ember Spring is the fifth destination, added in 0.3.1: a sheltered stone hollow with round stone pools, pale steam rising straight from the water, frost that stays at the pool rims, warmth showing in the seams of the stone, and an old wooden ladle resting on a flat warm stone. It has no keeper, resident, or other character.

The **Ember Spring Route** needs the Wickholm Cape route, **28 unique discoveries**, and **440 coins**. It has no rare discovery requirement, and it is not gated on “The Keeper of the Lamp” or on Mail. The destination's rare-discovery chance is 0.56. Wickholm Cape's route, its 20-discovery and rare-discovery gates, and all earlier routes are unchanged.

Its eight discoveries are told from Yunzhou's side of the journey and have no companion id:

| Discovery | Rarity |
|---|---|
| The Steam Arrives First | Common |
| The Pool That Never Freezes | Common |
| Warmth in the Seams | Common |
| The Old Ladle | Common |
| Written in Steam | Common |
| Rain Underground | Common |
| The Warm-Place Flower | Rare |
| Warm Wings | Rare |

Each has an original 240×160 postcard illustration (common cards use a steam-cream paper; the two rare cards use a kiln-brown field with gold lines), shown full width in the journal and the settlement report. Buying the route opens the region page once, and the journal's Ember Spring group can reopen it with “Open this page.” The page has an original 560×260 scene, `region-ember-spring.svg` — the stone hollow described above, with the upper-right whale lane left clear — and the unlock story “Where the Frost Stops”. Yunzhou appears in the arrival pose `whale-ember.svg` (160×96), with its own alternative text; this whale is used only on this region page and is not part of `WHALE_ASSETS`. If the image fails to load, the overlay is removed and the page does not fall back to `whale-hail.svg`. There is no keeper row and no substitute row. Once all eight discoveries are found, the page adds a completion page signed “— Yunzhou.” Closing the page does not mark it as seen.

The region arrival mapping (`REGION_ARRIVAL_WHALE`) is fixed: Wickholm Cape uses `whale-hail.svg`, and Ember Spring uses `whale-ember.svg`. `WHALE_ASSETS` still has exactly eight entries — idle, away, back, icon, hail, rain, snow, and hush — and does not include the Ember arrival pose. Session, welcome, capsule, and report whales never use it.

Ember Spring does not involve Axi, Mail, a second companion, a new setting, currency, plot, or decoration. Before “The Keeper of the Lamp” is found it is still reachable once its route requirements are met, and its page does not mention Axi, Wickholm Cape, or Mail. The Mail tab is still unlocked only by “The Keeper of the Lamp.” Ember Spring adds seven dictionary keys (then 414 in all at the 0.3.1 release; 451 after the post-0.3.1 follow-up; 485 after the 3D update): `regionUnlockEmberSpringTitle`, `regionUnlockEmberSpring`, `regionSceneAltEmberSpring`, `whaleAltEmber`, `journalCompleteEmberSpringEyebrow`, `journalCompleteEmberSpring`, and `journalCompleteEmberSpringSign`. Its ten new art files — the region scene, eight postcards, and the arrival whale — total 79,636 bytes.

## Mail and Axi

Once “The Keeper of the Lamp” has been found, a fifth tab, **Mail**, sits between Journal and Statistics (Island, Journal, Mail, Statistics, Settings). Before that discovery there is no Mail tab or page and Axi is not named. If a reset or import removes the discovery while Mail is open, the panel returns to the Island tab. Ember Spring, Saltmirror Flats, and Highmoor do not change this rule.

Axi's four letters arrive in order: “A Letter with an Address,” “The Second Cup on the Sill,” “Days Without Boats,” and “The Extra One.” Each has two fixed replies, both equally valid; choose one and press “Send it with Yunzhou.” Sending is explicit, cannot be undone, and has no confirmation dialog. The sent reply stays with the letter, and the next letter's opening lines answer the reply you chose.

After each reply, the next answer waits a fixed eight hours of real time. The page shows a quiet “An answer is on its way” card with no countdown, deadline, or date. The answer arrives the next time you open or refresh the plugin, or on the existing background refresh while the panel is open. After the fourth reply's wait, the correspondence ends with a signed keepsake, “For a Friend on the Island,” which quotes your fourth reply; there is no fifth letter. The four letters and the keepsake remain readable under “Correspondence,” either as a list or as one letter's thread.

A small new-letter dot sits on the Mail tab only for the current open panel session; it is cleared once the letter is shown, is not counted, and is not stored. Mail adds no coins, discoveries, crops, settings, daily tasks, rewards, notifications, or sound. `focus_world_status` reports the same fields and does not expose mail. Its two 0.2.5 stationery SVGs, `mail-postmark.svg` and `mail-seal.svg`, are unchanged. 0.3.0 adds Axi's portrait and a keepsake band as separate decorative artwork; see “The Lantern Almanac.”

![Reply choices for a letter from Axi in the Mail tab](screenshots/mail.png)

![Axi's signed friendship keepsake](screenshots/keepsake.png)

## The Lantern Almanac (0.3.0)

The “Lantern Almanac” update completed the journal and atmosphere without adding a new destination, discovery id, crop, setting, reward, or save field. Save schema remained version 5 at that release.

- **The original 24 postcards complete the set.** 0.3.0 adds 24 original 240×160 flat SVG postcards for the three older routes: Edgewood Trail (fern-paper greens), Windbell Valley (oat paper, air blue and bell gold), and Firefly Marsh (reed-mist paper with a framed dusk-pond window on the four night scenes). The eight Wickholm Cape postcards already existed. Six common and two rare cards belong to each route; rare cards use a deeper dusk field. Each card shows the object, place, or small moment named by its discovery text, with no people, readable writing, logos, or cross-region motifs. Titles, bodies, rarity, and order are unchanged, including the original 24's “traveler” wording. Every discovery known at that release had a valid `art` mapping and file; postcards show full-width in the journal and the settlement report, while repeated discoveries remain text rows.
- **The scene is a layered seasonal painting.** Sixteen original 560×260 SVGs make up the scene family: four seasonal bases, four matching feature layers, rain and snow overlays, four time-of-day light veils, and two optional glow layers. The layers run base → season feature → light → public window/star-path lights at dusk/night, plus the Warm Lantern glow only when it is owned and at dusk/night → weather. The “Scene atmosphere” setting still turns decoration off and on without changing numbers; with it off, or when a base or light layer cannot load, the original island scene remains available (the fallback uses both legacy time and season tints). Winter snow uses its snow-covered feature and static snow overlay with the existing subtle seasonal particles, which stay visible under reduced motion; rain hides those flying particles.
- **Axi's adult portrait and a keepsake band.** `portrait-axi.svg` (96×96) is a bust of the same adult Axi from Wickholm Cape, in a cream stamp medallion with a warm cocoa rim: ochre oilskin hat with a short crown and narrow drooping brim, short dark fringe and a pale temple strand, warm tan face, straight brows, level eyes, a small closed half-smile, coral neckerchief, storm-indigo coat, cream collar, and sea-glass pin. It shows no lamp, letter, or other prop. The portrait is 32×32 px beside “From Axi” on every full letter sheet and 56×56 px at the keepsake head; both are decorative (`alt=""`, hidden from assistive technology). `letter-keepsake-band.svg` (320×48) is a quiet tide-stitch strip with two wave rows, three gold lamp ticks, one smaller pale glimmer, and tiny cup accents at its ends. It appears once above the keepsake heading and scales to fit narrow layouts. The two existing `mail-*` files stay untouched; the optional cup stamp is not included. Letter text, replies, the 8-hour wait, and mail state are unchanged.

0.3.1 added Ember Spring's eight postcards on top of this set, so all 40 discoveries then known were illustrated. 0.3.2 adds Saltmirror Flats' and Highmoor's 24 postcards, so all 64 are illustrated.

## Panel, statistics, and saves

The panel has four tabs by default: Island, Journal, Statistics, and Settings. After “The Keeper of the Lamp” is found, a fifth tab, Mail, appears between Journal and Statistics (see above). The journal has seven discovery groups. The resource chip reads “Recorded {found}” without a denominator. The settlement report summarizes only the current round — new discoveries and harvest plus duplicate coins brought back, or the neutral line “No new discoveries or harvest this time” — and lists the cumulative journal count separately as “Journal total: N”; “Keep it” (“Keep it and keep resting” during an automatic break) is primary, and starting another round is secondary. Statistics summarize the most recent 50 rounds, including focus time, average session length, completion and early-end counts, mode and destination, discoveries, and harvests; route and seed unlock requirements on the Island tab still show the numbers needed to act.

Export the island as a JSON save, import it later, or reset the island from Settings. Saves and exports use schema version 8. Version 8 adds the Saltmirror Flats and Highmoor destinations, their routes, 24 discoveries, and two music settings (`musicTrack` default `off`, `musicVolume` default 0.25); it raises the settings count from 13 to 15. Version 7 added content ids only — the Ember Spring destination, its route, and eight discoveries. Version 6 added Rainbud Shoot; version 5 (0.2.5 and 0.3.0) added the top-level `mail` field — the replies you have sent and the time the next answer is due. Schema versions 1–7 saves and exports load and import automatically: coins, unlocked plots, purchased upgrades, crops, growth, discoveries, statistics, and sessions, history, and reports are preserved, and mail is preserved once a save has it (a version 4 Wickholm Cape preview receives an empty mailbox at version 5). Version 5 to 6 and version 6 to 7 only advance the version number: migration grants no Rainbud Shoot, Ember Spring route, discovery, reply, or other new content. Version 7 to 8 adds only the two music defaults (off and 0.25) and never grants the Saltmirror Flats or Highmoor routes, discoveries, upgrades, or any other new content. Loading an older save writes a versioned safety copy named for its original schema (`state.v1-<timestamp>.json` through `state.v7-<timestamp>.json`) before the migrated state replaces it, and the normal `.bak` backup remains. Schema 8 saves cannot be read by 0.3.1 (schema 7) or any earlier version, so export a save first if you may return to an older build. Imports accept schema versions 1–8 and reject version 9 or later.

| Saved version | Where it came from | What Focus World 0.3.2 does on load or import |
|---|---|---|
| 1 | 0.1.0-era save | Migrates through versions 2 and 3, which append empty plot slots and add `autoSeedRare: false`, then continues through versions 4–8. No new crops, routes, discoveries, or replies are granted. |
| 2 | Early 0.2.x save (0.2.2 and similar) | Passes through version 3's 16-plot and rare-seed defaults, then through versions 4–8; no new content is granted. |
| 3 | 0.2.3 and 0.2.4 | Keeps its 16 plot slots and `settings.autoSeedRare`; version 4 → 5 adds an empty mailbox; continues to version 8 without new content. |
| 4 | Schema-4 Wickholm Cape preview | Receives an empty mailbox at version 5; continues through versions 6, 7, and 8 without new content. |
| 5 | 0.2.5 and 0.3.0 | Keeps mail, crops, upgrades, and discoveries; v5 → v6 → v7 → v8 only advances the version. Never grants Rainbud Shoot, Ember Spring, Saltmirror Flats, Highmoor, or their routes and discoveries. |
| 6 | 3C-09 development build (schema 6) | Keeps Rainbud Shoot, mail, and everything else; v6 → v7 → v8 only advances the version. Never grants Ember Spring, Saltmirror Flats, Highmoor, or their routes and discoveries. |
| 7 | 0.3.1 | v7 → v8 adds only the music defaults (`musicTrack: 'off'`, `musicVolume: 0.25`); keeps all existing data and never grants the new destinations, routes, discoveries, upgrades, or other content. |
| 8 | 0.3.2 | Loaded as-is. |
| 9 or later | Later schema | Rejected on import; load validation fails. |

Actions, imports, and resets are saved before they are applied, and progress from a running timer auto-saves about every 30 seconds. The previous save is kept as an atomic backup; if an automatic save fails, the current state can still be read and exported.

This remains a local single-player companion rather than an anti-cheat system. Progress follows the local wall clock, so moving the clock forward can settle time that has not passed, and inspecting the local page with DevTools can reveal deterministic settlement inputs. There is no leaderboard or remote progress. State loading and imports require coin totals to be non-negative integers, and a hand-edited fractional coin total is rejected as invalid.

## Accessibility and interface

The timer and tab bar stay visible while scrolling, changing tabs returns to the top, and the seed picker scrolls into view and manages focus. Meadow notice board dialogs trap focus, start on Cancel, return focus to the board (or the new plot after a purchase), and cannot be dismissed while a purchase is in progress. Empty plots and upgrades that are unavailable during a focus session say why, seed options that cost more than the current coins are marked visibly, the seed picker tags rare crops, and the Glowgrass unlock row names the rare discovery it needs. Toasts and import confirmations are announced to assistive technology, and toasts follow the system reduced-motion preference. The capsule, side tab, leaf entry, and resource chip have complete accessible names; unread reports are exposed on the entry, a quiet completion is announced once, and reduced-motion styles cover the capsule, side-tab, bubble, and time-of-day effects as well as the whale's gentle bobbing and drift. The scene's whale image has descriptive alternative text, with the original “Yunzhou, a little whale carrying a star lantern” for the standard idle, away, and back poses and separate descriptions for the seasonal idle poses and the Ember Spring, Saltmirror Flats, and Highmoor arrival poses. Its capsule badge, side-tab icon, and welcome illustration are decorative and hidden from assistive technology, so the capsule world line is not spoken twice. The plot-season decals are decorative and hidden from assistive technology. In 0.3.2, the dark close button, semantic inks and pills, dark secondary overlay text, and focus ring use accessible local colours; English crop names wrap without truncation, the 320px title and season chip do not overlap, the helper role sits above the status line, and the panel keeps a stable height when tabs change. Missing prerequisites are named, crop cards show their rewards and fit notes, and an upgrade purchase that would leave a seed shortfall asks for confirmation first.

The Wickholm Cape, Ember Spring, Saltmirror Flats, and Highmoor region pages reuse the modal focus trap, Escape handling, and inert background, and their scene and whale artwork are described for assistive technology. The Ember Spring, Saltmirror Flats, and Highmoor pages have no keeper status row; the new pages show twelve cards each. The conditional Mail tab joins the tab bar's arrow-key and Home/End order; reply cards are native radio inputs with an explicit send button, a busy state that disables the choices and button while a reply is being sent, and an inline alert that keeps the chosen reply if sending fails. Waiting for an answer is announced as a status message rather than a countdown, and the archive, thread, and keepsake views move focus to their heading. Background refreshes do not take focus from the page, and reduced-motion styles also calm the region pages' whale arrivals, the seasonal poses, and the new-letter dot. The music block exposes Off and the four track buttons under named “Ambient music” and “Light music” groups with `aria-pressed`, a labelled 0–1 volume slider, Play and Stop controls that use `aria-disabled` when unavailable, and a polite live status for starting, playing, stopped, or off; all controls are keyboard reachable, nothing auto-focuses, and playback never starts automatically. A failed play reports a toast and stops.

## Sound and scene

Rain, Breeze, and Stream are three offline ambient loops with a volume control. They play only after you press play. 0.3.2 adds the separate Music block described above: four offline OGG loops in the Ambient music and Light music groups, Off by default, with its own volume, Play and Stop, and no autoplay. The four OGG files total 3,204,520 bytes. The island scene follows the local date with a hand-drawn spring, summer, autumn, or winter base and matching feature layer, decorative rain or snow, and soft morning, afternoon, dusk, or night light from your local clock; when the Warm Lantern is owned, a small lantern glow joins dusk and night. The 16-file scene family is layered as base, season feature, light, optional glow, and optional weather, with the original island scene as the atomic fallback. The capsule thumbnail picks up the same time-of-day tint. The “Scene atmosphere” setting switches all of this decoration off and on without changing any numbers, and it also controls the 0.3.1 plot-season decals and seasonal whale idle poses.

The capsule can be dragged to a comfortable position, moved to a bottom-left or bottom-right preset, or reset in Settings. Release it with its outer edge less than 10 pixels from the left or right edge to tuck it into a slim side tab; click or activate the tab to bring it back without opening the panel, or drag it out to reposition it. The saved side returns after a reload, and the presets or reset clear it. The side tab is hidden while the capsule is hidden or the window is narrow, and the saved side returns when the capsule does. Hide the capsule or narrow the window to use the small leaf entry.

## Language and DSH integration

The interface and content follow the DSH language setting (Chinese or English). Optional DSH session linking lists recent session titles and open todos in the start sheet so one can be used as the round label; conversation content is never read and session IDs are not saved.

Requires DSH `^0.4.0-rc.1` (verified with `0.4.0-rc.1`) and Node.js 20 or newer. 0.3.1 and 0.3.2 both declare `^0.4.0-rc.1`; the 0.3.0 release declared `^0.3.0-rc.2` and was verified with `0.3.0-rc.4`. The plugin is dependency-free and local-only.

## Agent tool

The read-only `focus_world_status` tool lets a DSH agent check the current focus state, coins, plots, journal progress, and destination. It reports 12 fields and never returns round labels, history, settings, file paths, or mail.

## Privacy

All progress stays in DSH's local data directory. The plugin has no telemetry, makes no network requests, and does not call a model. Letter content is bundled with the plugin; the save records only each sent reply's id and send time, and when the next answer is due.
