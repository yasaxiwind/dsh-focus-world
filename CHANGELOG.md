# Changelog

## 0.3.2 — 2026-12-29

Early test build update — **0.3.2** combines the 3D update with the accepted post-0.3.1 audit follow-up that was not included in 0.3.1. Both sets of changes ship in this release; the 0.3.1 and earlier records below are unchanged.

### Saltmirror Flats and Highmoor (3D)

- Two new destinations: **Saltmirror Flats** (sixth, a shallow salt lake after rain) and **Highmoor** (seventh, a high meadow above the weather). Each region has twelve discoveries — nine common and three rare — for 24 new discoveries in all. The original five regions keep their eight discoveries each and their 8/8 completion pages.
- **Saltmirror Flats Route:** needs the Ember Spring route, 36 unique discoveries, and 600 coins. **Highmoor Route:** needs the Saltmirror Flats route, 48 unique discoveries, and 780 coins. Neither route has a rare-discovery gate, and both regions use a rare-discovery chance of 0.30. The full seven-region engine simulation completed 20,000 of 20,000 runs, with a mean of 152.8 sessions to all 64 discoveries; 5,000 paired runs of the earlier five regions showed no change.
- Each new region has an original 560×260 scene (`region-saltmirror-flats.svg`, `region-highmoor.svg`), twelve 240×160 postcards, and a region-only arrival pose (`whale-saltmirror.svg`, `whale-highmoor.svg`). Buying a route opens its read-only region page once; the journal heading reopens it. The page shows twelve cards and adds a completion page signed “— Yunzhou” only at 12/12 (11/12 does not complete). There is no keeper row, no Axi, no Mail, and no letter content. Both regions are reachable before “The Keeper of the Lamp”; Mail still unlocks only through that discovery.
- 24 new postcards bring the journal to 64 illustrated discoveries. The 28 new SVGs total 260,580 bytes within the 437 KiB art budget (two scenes, 24 postcards, two arrival poses); the earlier 114 SVGs are unchanged, for 142 SVGs in all. Counts now: 7 destinations, 64 discoveries (48 common, 16 rare), 27 upgrades (12 plot, 5 crop, 6 route, 4 decoration; 18,180 coins in total), 11 “Growing up” rows, 7 crops, 16 plots, 4 decorations, 15 settings, and 485 dictionary keys in each language.

### Music (3D)

- Four original offline OGG Vorbis loops join the three existing ambient WAV loops: **Ambient music** holds Saltmirror Flats (`music-saltmirror.ogg`) and Highmoor (`music-highmoor.ogg`); **Light music** holds Between Pages (`music-between-pages.ogg`) and Evening Lamp (`music-evening-lamp.ogg`). The four OGG files total 3,204,520 bytes within the 3.2 MiB music budget, are 72–80 seconds each, and use original synthesized compositions with no external samples.
- Two new settings bring the total from 13 to 15: `musicTrack` (`off` by default, or one of the four track ids) and `musicVolume` (0–1, default 0.25). The Settings music block offers Off and all four tracks from the start, with a labelled volume slider, Play, and Stop. Nothing plays automatically; choosing a track while stopped only stores the choice, and choosing another track while playing switches immediately. Stop or Off stops playback, and a failed play reports a toast and stops.
- Ambient sound and music have independent players, controls, and volumes and may play together. Playback state is not saved. Closing the panel does not stop music; leaving the page, unmounting, choosing Off, or importing a save does.

### Saves and compatibility

- **Save schema is now version 8.** Version 8 adds the Saltmirror Flats and Highmoor destinations, their routes, 24 discovery ids, and the `musicTrack`/`musicVolume` settings. It raises settings from 13 to 15 while keeping the same top-level save shape, 16 plots, and four decorations; it adds no currency, plot, or companion.
- Saves and exports from schema versions 1–7 migrate automatically on load or import. Existing coins, plots, upgrades, crops, growth, discoveries, statistics, sessions, history, reports, and mail are preserved. **Version 7 to 8 adds only the music defaults (`off` and 0.25) and never grants the new regions, routes, discoveries, upgrades, or other content.**
- Loading an older save writes a versioned safety copy named for its original schema (`state.v1-<timestamp>.json` through `state.v7-<timestamp>.json`); if that copy cannot be written, the old save is left untouched and migration is refused. Normal saves keep their `.bak` backup. Imports accept schema versions 1–8 and reject version 9 or later.
- **Schema 8 saves cannot be read by 0.3.1 or any earlier version.** Export a save before rolling back to an older build; older exports remain importable into 0.3.2 and migrate on import.
- DSH compatibility is unchanged: `^0.4.0-rc.1`, verified with `0.4.0-rc.1` (Node.js 20 or newer). The package remains dependency-free and local-only, with no telemetry, external network requests, or model calls.

### Accepted post-0.3.1 review follow-up

- **Upgrade confirmation and recovery (N1-A, N2-A).** Buying an upgrade that would leave too few coins for next-round auto-seeding under the current empty plots first shows a confirmation with the balance afterward, seed cost, plots planted, and plots left empty; Cancel is the default, direct upgrades without a shortfall stay one click, and plot-expansion boards use the same preview. Unlocked crop rows offer “Plant now” to plant all currently empty, affordable plots with that crop through the existing plant action; they also show a non-blocking unlock notice, rare unlocks explain the default rare-auto-seeding behavior, and the first rare harvest adds a short hint.
- **Truthful guidance and settlement (N7-A, U1, U5-A).** Growth help in the start sheet and field hint explains ×1 focus, ×0.25 break/idle/offline, the 8-hour cap per idle stretch, growth carried across rounds, harvest timing, no auto-replant during breaks or offline time, and Flowtime continuing until ended. Crop rows name the actual missing prerequisites and show harvest time, seed-to-harvest reward, and a fit note; “Growing up” places Rainbud Shoot after Star-Blue Flower and lists the six routes in order. The settlement card reports only this round's new discoveries and coins returned, or a neutral line for zero return, and lists “Journal total” separately; “Keep it” (“Keep it and keep resting” during an automatic break) is the primary action.
- **Notifications and save validation (U2-A, N8).** Notification permission is requested only from explicit actions in Settings, never when a focus session starts; Settings shows the current permission state when notifications are on, and the stored `notify` default remains `true`. Hand-edited saves and manual imports now reject fractional `world.coins`; coin totals must be non-negative integers. Progress remains a local single-player record that trusts the local wall clock, as documented in `SECURITY.md`.
- **Contrast, focus, and layout (U3-A, U4-A).** Local semantic inks and pills, the dark close button, dark secondary overlay text, and the focus ring use accessible colors. English crop names wrap in full, the 320px header no longer overlaps, narrow helper roles sit above the status line, and panel height stays stable across tabs.

### Verification

- Automated tests pass **213/213** (73 engine, 56 host, 84 client helper), and `npm run verify:package` passes **254 checks**. `release:check` and the sync check pass.
- **3D-05 browser QA: PASS**, 0 blockers, 0 major, 1 minor. **3D-06 integration QA: PASS**, 0 blockers, 0 major, no new product defects; independent integration, content, art, and audio reviews returned PASS or PASS WITH MINOR with no blocker or major finding. The known 3D-05 minor asset-route observation remains: the binary asset response lacks `Content-Length` and Range/206 support, so direct audio `duration` reports `Infinity` and `seekable` ends at `Infinity`. Playback, looping, switching, Stop, Off, volume, and error recovery are unaffected, and the UI has no seek bar or duration display.
- A human listening review of the four music tracks is still pending; objective loudness, file integrity, and browser playback checks passed.

## 0.3.1 — 2026-12-27

Early test build update — the post-0.3.0 **3C-07 through 3C-12** work: seasonal plot decals, three seasonal idle poses for Yunzhou, the seventh crop Rainbud Shoot, and the fifth destination Ember Spring. Together with 0.3.0's 3C-01–3C-06, stages 3C-01–3C-12 are complete. No new setting, currency, plot, or companion is added.

### Plot seasons (3C-07)

- Unlocked plots — empty or planted — now draw one of four original 96×72 seasonal decals over the plot base and beneath the crop: spring (moss-green twigs with cream and mint petals), summer (warm ochre tufts with golden points), autumn (amber leaves and a wheat-gold sheaf), and winter (blue-white snow caps, frost bands, and snow dots). Total 5,311 bytes against a 6,144-byte budget.
- Only the season already used by the scene selects the decal. Locked plots and meadow notice boards have none. With “Scene atmosphere” off no decal is drawn at all.
- The decals add no animation, locale key, setting, or save field; crop art, field prices, unlock rules, and replanting are unchanged.

### Seasonal whale idle poses (3C-08)

- `whale-rain.svg` (holds a broad leaf over the star lantern in rain, 6,142 bytes), `whale-snow.svg` (snow cap with light snow on its shoulders, 6,044 bytes), and `whale-hush.svg` (clear night, folded wings, half-closed eyes, lantern lowered, 5,650 bytes); all 160×96, 17,836 bytes in total.
- These poses are idle-only and require Scene atmosphere to be on: rain → rain pose (highest precedence), winter snow → snow pose, clear night → hush pose, everything else → standard idle. A running, paused, or Flowtime session still uses the away pose and a break still uses the back pose. `whale-hail.svg` remains the Wickholm Cape arrival pose.
- The whale asset map grows from five to eight keys. Three new alternative texts describe the seasonal poses; existing whale text is unchanged. No new animation, sound, live region, or saved state is added.

### Rainbud Shoot (3C-09)

- New seventh crop **Rainbud Shoot** (`rainbud`): standard and non-rare, 15 growth minutes, seed 10 coins → harvest 34 coins (24 net). Its “Rainbud Shoot Seeds” upgrade costs 100 coins, requires Star-Blue Flower, and has no discovery gate. The field order by growth time is `sprout, rainbud, radish, gold, berry, star, glowgrass`; in “Growing up” the Rainbud Shoot Seeds row follows Glowgrass.
- It is a **15-minute specialist**: the in-game upgrade description states that longer focus sessions harvest it only once, so a 50-minute round yields one harvest rather than three. After manual planting it acts as a normal standard seed for automatic replanting and is unaffected by “Auto-seed rare seeds too”; it has no rare fallback.
- Three original 48×48 stage SVGs — `crop-rainbud-seed.svg` (2,166 bytes), `crop-rainbud-young.svg` (2,924 bytes), and `crop-rainbud-ripe.svg` (3,390 bytes) — total 8,480 bytes. The original six crops keep their art, values, and order. No new setting or dictionary key is added.

### Ember Spring (3C-10–3C-12)

- New fifth destination **Ember Spring** (`ember-spring`): a sheltered stone hollow with round stone pools, pale steam, frost at the pool rims, warm stone seams, and an old wooden ladle. The **Ember Spring Route** costs 440 coins and needs 28 unique discoveries plus the Wickholm Cape route; there is **no rare discovery gate**. The destination's rare-discovery chance is 0.56.
- Eight new discoveries, all from Yunzhou's side of the journey with no companion id — six common (“The Steam Arrives First”, “The Pool That Never Freezes”, “Warmth in the Seams”, “The Old Ladle”, “Written in Steam”, “Rain Underground”) and two rare (“The Warm-Place Flower” and “Warm Wings”). Each has an original 240×160 postcard; all 40 discoveries now have their own art.
- Buying the route opens a region page once and the journal's new fifth Ember Spring group can reopen it. The page shows the 560×260 stone-hollow scene `region-ember-spring.svg`, Yunzhou in the arrival pose `whale-ember.svg` (used only on this page, with its own alt text, removed rather than falling back to the hail pose if it fails to load), the unlock story “Where the Frost Stops”, and — only after all eight discoveries are found — a completion page signed “— Yunzhou”. There is no keeper row and no substitute row.
- Ember Spring is reachable before “The Keeper of the Lamp” is found and does not involve Axi, Mail, a second companion, a new setting, currency, plot, or decoration. The Mail tab still unlocks only through “The Keeper of the Lamp”. Old Wickholm Cape content, the original 24 entries, Mail, and the 3C-01–3C-06 additions are preserved.
- Seven new dictionary keys bring the dictionary to 414. The ten new art files total 79,636 bytes. Counts now: five destinations, 40 discoveries, 25 upgrades (12 plot / 5 crop / 4 route / 4 decoration), nine “Growing up” rows (five seeds and four routes), seven crops, 16 plots, four decorations, 13 settings, and 16,800 coins for every upgrade.

### Saves and compatibility

- **Saves and exports now use schema version 7.** Version 7 adds the Ember Spring destination, route, and eight discovery ids; version 6 added Rainbud Shoot; version 5 (0.2.5 and 0.3.0) added the top-level `mail` object. The save shape stays the same, and no new setting, plot, or currency is added in 0.3.1.
- Schema versions 1–6 migrate automatically to version 7. Coins, plots, upgrades, crops, growth, discoveries, statistics, and sessions, history, and reports are preserved, as is mail once a save has it (a schema-4 Wickholm Cape preview receives an empty mailbox at version 5). Version 5 to 6 and version 6 to 7 only advance the version number: migration never grants Rainbud Shoot, the Ember Spring route or discoveries, replies, or any other new content.
- Loading an older save writes a versioned safety copy named for its original schema (`state.v1-<timestamp>.json` through `state.v6-<timestamp>.json`); normal saves keep their `.bak` backup. Imports accept schema versions 1–7 and reject version 8 or later.
- Schema 7 saves cannot be read by 0.3.0 or earlier (schema 5 or older) or by the unreleased schema-6 3C-09 development build. Export a save before returning to an older build.
- DSH compatibility is now `^0.4.0-rc.1`, verified with `0.4.0-rc.1` (0.3.0 declared `^0.3.0-rc.2`, verified with `0.3.0-rc.4`). Node.js 20 or newer is required. The package remains dependency-free and local-only, with no telemetry, external network requests, or model calls.
- The automated suite covers **177 tests** (67 engine, 51 host, 59 client helper); the full suite was run three times and the host suite five times. Browser QA passed with no open 3C-07, 3C-08, 3C-09, or 3C-12 product defects; independent content, art, and code reviews passed with at most minor findings and no blocker or major finding. The 3C-07/08 code review's initial revision request concerned missing Panel SSR tests and documentation only; the tests were added and the re-review passed.

## 0.3.0 — 2026-12-26

Early test build update — **3C “The Lantern Almanac” / 岁时灯册**. The island gains hand-drawn seasonal scene layers and weather, all 32 discoveries now have their own postcards, and Axi gets a small adult portrait and a keepsake band. No new destination, crop, setting, reward, or save field is added.

### Discovery postcards — all 32 illustrated

- The original 24 discoveries now have original 240×160 flat postcard illustrations (24 new SVG files): **Edgewood Trail** in fern-paper greens, **Windbell Valley** in oat-paper with air blue and bell gold, and **Firefly Marsh** in reed-mist paper with framed dusk-pond windows on the four night scenes. Six common and two rare cards per route; rare cards use the deeper dusk field.
- Each card shows the object, place, or small moment named in its discovery text — a wind chime under the eaves, blue vines on a wall, a moon reflection, a driftwood bridge, a star-filled shard in the mud, and so on. There are no people, readable writing, logos, or cross-region motifs.
- All 32 discoveries now carry a valid `art` file and mapping: the eight Wickholm Cape postcards from 0.2.5, the eight Edgewood, eight Windbell, and eight Firefly postcards added here. **Original titles, bodies, rarity, and order are unchanged**, including the old “traveler” wording. Postcards appear full-width in the journal and settlement report; repeated discoveries remain text rows.
- Test locks cover every postcard's dimensions, file budget, flat-SVG safety, common/rare field colours, mapping, asset route, and the frozen original 24 titles and bodies.

### Seasonal scene layers and weather

- The island now uses a family of **16 original 560×260 SVGs** — four seasonal bases (spring blossoms, summer shade, autumn gold, winter snow), four matching feature layers, rain and snow overlays, four time-of-day light veils, and two optional glow layers — layered in order: base → season feature → time light → public window/star-path lights at dusk/night (the Warm Lantern glow only when owned and at dusk/night) → rain or snow weather.
- The existing **Scene atmosphere** setting still switches all atmosphere decoration off and on without changing any numbers. With it off, the original island scene is used. If a base or light layer cannot load, the scene falls back to the original island with both legacy time/season tints instead of leaving missing art.
- Winter snow combines its snow-covered feature with a static snow layer; the existing gentle seasonal particles remain subtle and stay visible in reduced-motion mode. Rainy weather hides the flying seasonal particles. The Warm Lantern's glow appears only at dusk/night when that decoration is owned.
- No route, discovery, crop, upgrade, timer, coin, or save changes are made by this atmosphere work.

### Axi's portrait and keepsake band

- **Axi portrait** (`portrait-axi.svg`, 96×96, 3,883 bytes): a bust of the same adult Axi met in Wickholm Cape — ochre oilskin hat with a short crown and narrow drooping brim, short dark fringe with a pale temple strand, warm tan face, straight brows, level eyes, a small closed half-smile, coral neckerchief, storm-indigo coat, cream collar, and sea-glass pin — inside a small cream stamp medallion with a warm cocoa rim. No lamp, envelope, letter prop, or other extra character appears in it.
- The portrait sits at **32×32 px** beside the live “From Axi / 阿汐” sender text on every full letter sheet, and at **56×56 px** at the top of the friendship keepsake. It is decorative (`alt=""`, hidden from assistive technology). The keepsake also gains **`letter-keepsake-band.svg`** (320×48, 2,399 bytes): a quiet tide-stitch strip with two wave rows, three gold lamp ticks, one smaller pale glimmer, and small cream cup accents at its ends. It is used once above the keepsake heading and scales down to fit narrow layouts.
- The two existing stationery files, `mail-postmark.svg` and `mail-seal.svg`, are byte-for-byte unchanged and remain the only `mail-*` assets. The new artwork is mapped separately by `MAIL_ART` / `MAIL_ART_ASSETS`. The optional cup stamp was deliberately not added.
- Letters, replies, opener variants, the 8-hour wait, archive/thread/keepsake flow, and all mail copy are unchanged. The first four letters still use the same sender text and history; only decorative artwork and a small amount of layout room are added.

### Saves and compatibility

- **Save schema stays at version 5.** No new save fields, migrations, or content ids are added; 0.2.5 saves load without migration. Version 1–4 saves and exports still migrate automatically as before (with versioned safety copies); imports still accept 1–5 and reject 6 or later.
- Schema 5 saves cannot be read by 0.2.4 (schema 3) or a schema-4 Wickholm Cape preview build. Export a save before rolling back. Older exports remain importable into 0.3.0.
- DSH compatibility remains `^0.3.0-rc.2`, verified with `0.3.0-rc.4`; Node.js 20 or newer is required. The package remains dependency-free and local-only, with no telemetry, external network requests, or model calls.
- The automated suite covers **148 tests** (60 engine, 43 host, 45 client helper). Browser QA passed the final build with no open product defects: 48 Mail state cells across 320/430, Chinese/English, light/dark and reduced motion; a 32-discovery illustrated matrix; shared-scene coexistence; and a reduced-motion pass. Independent code and art reviews returned **PASS WITH MINOR** with no blocker or major findings.

## 0.2.5 — 2026-12-23

Early test build update: a fourth destination, Wickholm Cape, brings a lighthouse, eight illustrated discoveries, and Axi the Lamp Keeper. Meeting Axi opens the Mail tab, where four letters become a quiet, eight-hour-at-a-time correspondence.

### Wickholm Cape

- New fourth destination **Wickholm Cape**: a sea-mist cape with a lighthouse and the lamp keeper's cottage. It unlocks with the Firefly Marsh route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the Mud,” and 320 coins.
- Eight new discoveries (`wickholm-cape-01` through `wickholm-cape-08`): six common and two rare — “Dusk in the Lamp” and “The Keeper of the Lamp.” The rare eighth discovery is where you meet **Axi**, the Lamp Keeper. The original 24 discovery entries are unchanged.
- Eight original 240×160 postcard illustrations appear full-width for the new discoveries; the original 24 remain text-only. The route also adds a 560×260 region scene and a fifth whale pose, “Hail the Lamp” (`whale-hail.svg`), shown only on the region page. Reduced motion shows the pose as a still frame.
- The region page opens once after buying the route and can be reopened from the journal's Wickholm Cape heading (“Open this page”). It holds the unlock story, the keeper's status (“Lamp Keeper · Not met yet” before, “Axi, Lamp Keeper · Met” after), the scene with Yunzhou, and a signed completion page once all eight discoveries are found. Completion does not open a modal by itself.
- Counts now: four destinations, 32 discoveries, seven “Growing up” rows, six crops, and 16 plots.

### Mail and Axi

- A conditional fifth **Mail** tab appears only after “The Keeper of the Lamp” has been found. Before that discovery there is no Mail tab or Mail page, and Axi is not named. Once unlocked, the tab order is Island, Journal, Mail, Statistics, Settings; resetting or importing a save without the discovery removes the tab again.
- Four letters from Axi arrive in order. Each has two fixed replies; both can be sent, and neither is marked right or recommended. Choose one and press “Send it with Yunzhou” to send it. There is no confirmation dialog and no undo. The sent reply stays with the letter and is quoted in the next letter's opening lines or the keepsake.
- After each reply, the next answer waits a fixed eight hours of real time. There is no countdown, deadline, or date; the answer appears the next time the plugin is opened or refreshed (or on an existing background refresh while the panel is open). After the fourth reply's wait, the correspondence ends with a signed friendship keepsake, “For a Friend on the Island.” There is no fifth letter. All four letters and the keepsake remain readable under “Correspondence,” as a list or as a single-letter thread.
- A small new-letter dot appears on the Mail tab for the current panel session only. It is not stored, counted, or announced by sound or notification.
- No new crops, plots, settings, economy, upgrades, statistics, or world content ids are added. No rewards, daily tasks, or KPI tracking are added. `focus_world_status` keeps its 12 fields and does not expose mail. Two stationery SVGs, `mail-postmark.svg` and `mail-seal.svg`, join the artwork.

### Saves and compatibility

- Saves and exports now use **schema version 5**. A top-level `mail` object holds `replies` (`replyId`, `sentAt`) and `nextReplyAt`; it stores no letter text, unread state, or completion flag. Mail progress, friendship, and the new-letter state are derived.
- Version 1 through 4 saves and exports migrate automatically to v5. A version 4 save (the earlier Wickholm Cape preview) gains an empty mailbox; version 3 (0.2.3 and 0.2.4) keeps its 16 plot slots and `autoSeedRare`. Coins, crops, upgrades, discoveries, statistics, history, and reports are preserved; earlier saves pass through the earlier versions that add the 16 plot slots and `autoSeedRare`. Migration grants no new route, discovery, crop, upgrade, or reply.
- Loading a v1–v4 save writes a versioned safety copy named for the save's original schema (`state.v1-<timestamp>.json` through `state.v4-<timestamp>.json`) before the migrated state replaces the save; normal saves keep their `.bak` backup. Imports accept schema versions 1–5 and reject version 6 or later.
- Schema version 5 saves and exports cannot be read by 0.2.4 (schema 3) or the schema-4 Wickholm Cape preview build. Export or keep a save copy before returning to an older build.
- DSH compatibility remains `^0.3.0-rc.2`, verified with `0.3.0-rc.4`. Node.js 20 or newer is required. The package remains dependency-free and local-only, with no network requests or model calls.
- The automated suite covers 135 tests (60 engine, 37 host, 38 client helper). Browser QA passed the final build with no open defects; independent code and art reviews returned PASS WITH MINOR with no blocker or major findings.

## 0.2.4 — 2026-12-17

Early test build update: an original sky-whale companion, Yunzhou (云舟), joins the island, and the traveler now has a name and a face. This release is presentation and copy only, with no new gameplay, settings, or save changes.

### Companion

- New original companion Yunzhou the whale (云舟), following a lantern-glider direction: a dusk-teal cloud cap, back, and wings; an oat-cream face and belly; a coral neck ribbon; a hanging gold star lantern; and a gold star-over-wave mark on the back. The design carries no satchel and uses no DeepSeek or DSH logo.
- Three scene poses share a 160×96 canvas — idle, away while a focus session runs or is paused, and back for a break — plus a 64×64 icon: `whale-idle.svg`, `whale-away.svg`, `whale-back.svg`, and `whale-icon.svg`.
- Yunzhou appears in the island panel scene, the welcome page hero, as a small badge on the capsule thumbnail, and as the side-tab/dock icon. The scene adds no visible name tag for the whale; the role tag stays “Xiaotai · tending the fields.” The start sheet, the settlement report, and the journal pages add no new illustration.
- The capsule keeps its size and docking geometry. Its world line reads “{crop} · Xiaotai by the fields” when idle (with the whale badge always present), “{crop} · Yunzhou in {destination}” during focus and pause, and “{crop} · Yunzhou is back” during a break.
- The scene's whale image has descriptive alternative text, “Yunzhou, a little whale carrying a star lantern”; its capsule badge, side-tab icon, and welcome illustration are decorative and hidden from assistive technology. Reduced-motion styles also calm the whale's gentle bobbing and drift.

### Clearer roles and copy

- Xiaotai's field role is clearer: the role tag remains “Xiaotai · tending the fields,” and the welcome page's first bullet now reads “Start a session: Xiaotai tends the fields, and Yunzhou the whale sets off.” Field hints name Xiaotai while idle, focusing, and paused.
- The start sheet asks “Where should Yunzhou go?” and says “Yunzhou will be with you for the whole round.” The short report under 5 minutes, the system notification, the journal introduction and locked-route line, and the Glowgrass, Windbell Valley, and Firefly Marsh upgrade descriptions name Yunzhou.
- The 24 existing discovery entries keep their original titles and “traveler” wording. The journal introduction bridges the old wording and the name as “the traveler Yunzhou”; new interface copy uses Yunzhou, and older journal entries are not rewritten.

### Unchanged

- No new gameplay, settings, save fields, or scoring. Saves remain schema version 3 (16 plot slots and `settings.autoSeedRare`); 0.2.3 saves load without migration, and no new save migration is added. The 24 discoveries across three destinations, 16 plots, six crops, growth and focus rates, and coin economy are unchanged; no daily tasks, rewards, or KPI tracking are added.
- The DSH compatibility range remains `^0.3.0-rc.2` (verified with `0.3.0-rc.2`); Node.js 20 or newer is required. The package remains dependency-free and local-only.
- The automated suite covers 90 tests, including the whale pose and asset mapping and the frozen 24 discovery entries.

## 0.2.3 — 2026-12-17

Early test build update: the island's field now spans a 4×4 grid of 16 plots with six crops, rare-seed automation gains a switch, and older saves migrate to schema version 3 without losing progress.

### Field and crops

- The field is now a 4×4 grid of up to 16 plots; a new island still starts with 4. Twelve sequential expansions take the field to 16 plots and cost 80, 160, 280, 480, 650, 850, 1100, 1400, 1750, 2150, 2600, and 3100 coins.
- Three new crops join Morning Sprout, Golden Ear, and Star-Blue Flower: Dew Radish (20 growth minutes; 16-coin seed; 52-coin harvest; 100-coin unlock after Star-Blue Flower), Wild Berry (35; 20; 90; 180 after Star-Blue Flower), and rare Glowgrass (80; 40; 200; 260-coin unlock after Dew Radish and Wild Berry, and only once the rare Windbell Valley discovery “Luminous Seeds” has been found). Each new crop has seed, young, and ripe art: nine new original SVGs.
- Locked plots are meadow notice boards painted with their expansion cost, and plots are expanded only through them. The “Growing up” list no longer shows plot rows: it keeps Star-Blue Seeds, Dew Radish Seeds, Wild Berry Seeds, Glowgrass Seeds, Windbell Valley Route, and Firefly Marsh Route (six rows), while decorations remain in their own section.
- The three destinations, 24 discoveries, discovery rules, and the 5-minute completed-round rule are unchanged.

### Growth and automation

- Idle and offline growth is now ×0.25 (previously ×0.5); break growth remains ×0.25 and focus remains ×1.0. The offline cap stays at 8 hours per idle stretch, and pausing still freezes growth.
- New setting “Auto-seed rare seeds too” (`autoSeedRare`, off by default). When it is off, an empty plot whose last crop was rare is auto-seeded with Morning Sprout instead; the start sheet and island preview show the seeds actually being bought and add a note about the substitution. The plot's last crop is remembered, so turning the setting on restores rare auto-seeding on the next replant. The switch only applies while auto-seeding is on.
- Unlocked rare seeds can still be planted by hand. Once one is unlocked, the seed picker marks it with a “Rare” tag and shows a short hint while rare auto-seeding is off.

### Saves and compatibility

- Saves and exports now use schema version 3 (16 plot slots and the new setting). Version 1 and 2 saves and exports, including those written by 0.2.2, are accepted and migrated automatically on load and import: coins, unlocked plots, purchased upgrades, crops, discoveries, statistics, and sessions, history, and reports are preserved; empty plot slots are appended and `autoSeedRare:false` is added. Version 1 saves pass through version 2 first.
- Loading an older save writes a versioned safety copy (`state.v1-<timestamp>.json` or `state.v2-<timestamp>.json`) before the migrated state replaces it; normal saves keep their `.bak` backup. Migration never grants new crops or upgrades to older saves.
- Schema version 3 saves and exports cannot be read by 0.2.2 or earlier builds; export or keep a copy of an older save before upgrading if you may need to roll back. Older exports remain importable and migrate.
- The DSH compatibility range remains `^0.3.0-rc.2` (verified with `0.3.0-rc.2`); Node.js 20 or newer is required. The package remains dependency-free and local-only.

### Interface and accessibility

- Selecting a meadow notice board opens a confirmation dialog showing the expansion's description, cost, and current coins, plus any shortfall, the missing prerequisite by name, or the focus-mode note. Confirm is disabled when the purchase is unavailable; while a purchase is in progress, Cancel, the close button, Escape, and the backdrop cannot close the dialog. Cancel, close, Escape, and the backdrop close it and return focus to the board, or to its new plot after a successful purchase.
- The dialog traps focus and starts on Cancel. The 4-column field fits all 16 plot cards and their labels without horizontal overflow.
- Glowgrass's unlock row names the required rare discovery when it has not been found, alongside any unmet prerequisite, so the discovery gate is visible before the crop prerequisites are complete. Once a rare crop is unlocked, the seed picker tags it and explains that rare seeds are not auto-seeded while that setting is off.
- Import rejection for an unknown or newer save version now says that the save may be from a newer version, instead of implying the file is not a Focus World save.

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
