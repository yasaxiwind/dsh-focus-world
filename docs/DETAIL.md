![Focus World: a tiny floating island with a helper, a warm lantern, a treetop birdhouse, a tree swing, and a pathside mailbox](preview.svg)

# Focus World

> Early test build. Many updates are coming soon, so features and details may change frequently.

A quiet focus companion for DeepSeek Harness. Start a focus session from the floating island capsule, and a small island grows alongside your work: Xiaotai tends the fields, Yunzhou the whale — the traveler — sets off on short journeys, discoveries fill the journal, letters from the lighthouse keeper wait in the mail, and your progress adds up in local statistics.

## 0.3.1 at a glance

**0.3.1** (2026-12-27) includes all post-0.3.0 **3C-07 through 3C-12** work. With 0.3.0's 3C-01–3C-06, stages 3C-01–3C-12 are complete. It adds no new setting, currency, plot, or companion.

- **Plot seasons (3C-07):** four 96×72 seasonal decals on unlocked plots only; they follow “Scene atmosphere”.
- **Seasonal whale idle poses (3C-08):** `whale-rain.svg`, `whale-snow.svg`, and `whale-hush.svg` for the main scene's idle pose.
- **Rainbud Shoot (3C-09):** the seventh crop — standard, 15 growth minutes, seed 10 → harvest 34 (24 net), unlocked for 100 coins after Star-Blue Flower.
- **Ember Spring (3C-10–3C-12):** the fifth destination, with eight whale-POV discoveries (six common, two rare), its own route, region page, arrival whale, and postcards.
- **Counts:** 5 destinations, 40 discoveries, 25 upgrades (12 plot / 5 crop / 4 route / 4 decoration), 9 “Growing up” rows (5 seeds + 4 routes), 7 crops, 16 plots, 4 decorations, 13 settings, 16,800 coins to buy every upgrade, dictionary 414 keys.
- **Saves:** schema 7; schema 1–6 migrate; imports accept 1–7 and reject 8 or later. 0.3.0 and earlier (schema ≤5) and the unreleased schema-6 3C-09 development build cannot read schema-7 saves.
- **Compatibility:** DSH `^0.4.0-rc.1`, verified with `0.4.0-rc.1`; Node.js 20 or newer. The 0.3.0 release declared `^0.3.0-rc.2` and was verified with `0.3.0-rc.4`.

## Focus sessions

- Choose a fixed session from 5 to 120 minutes, with 15, 25, and 50 minute presets.
- Or use Flowtime count-up and finish when you are ready; ending after 5 or more focused minutes settles as a completed round, while ending under 5 minutes settles as an early end without discoveries.
- Pause, resume, or end early from the panel; fixed sessions settle by the time actually focused.
- Quick start and the start sheet remember the latest mode, and a fixed session remembers the minutes selected when it starts.
- After a completed session, the island can offer a 5-minute break, or a 10-minute break after a session longer than 25 minutes. Breaks can be skipped; from the settlement card, the remaining break is skipped only when the next round actually starts.
- Optional notifications and a completion chime keep you aware of the session state.

## Companions and quiet completion

Xiaotai appears in the island scene with the small role tag “Xiaotai · tending the fields.” The other companion is Yunzhou the whale (云舟): an original sky-whale, and the name and visible form of the traveler. The design follows a lantern-glider direction: a dusk-teal cloud cap, back, and wings; an oat-cream face and belly; a coral neck ribbon; a hanging gold star lantern; and a gold star-over-wave mark on the back. Yunzhou carries no satchel and uses no DeepSeek or DSH logo. The whale is drawn in three poses on one 160×96 canvas — idle, away while a focus session runs or is paused, and back for a break — with a separate 64×64 icon for the capsule badge and side-tab icon. The four original SVGs ship as `whale-idle.svg`, `whale-away.svg`, `whale-back.svg`, and `whale-icon.svg`. A fifth pose, `whale-hail.svg` (160×96), appears only on the Wickholm Cape region page, where Yunzhou hails the lamp.

0.3.1 adds three seasonal idle poses on the same 160×96 canvas: `whale-rain.svg` (Yunzhou holds a broad leaf over the star lantern in rain), `whale-snow.svg` (a snow cap with light snow on its shoulders), and `whale-hush.svg` (folded wings, half-closed eyes, and a lowered lantern on a clear night). They are used only for the main scene's idle pose while “Scene atmosphere” is enabled: rain takes precedence and shows the rain pose; snow in winter shows the snow pose; a clear night shows the hush pose; all other weather, seasons, and times of day keep the standard idle pose. A running or paused focus session (including Flowtime) still shows the away pose, and a break still shows the back pose, whatever the weather. The three poses have their own descriptive alternative text; the existing whale alternative text is unchanged. They introduce no new animation, sound, live region, or saved state.

A separate Ember Spring arrival pose, `whale-ember.svg` (160×96), appears on that region page only. It is not one of the eight `WHALE_ASSETS` entries and is not used on the welcome page, capsule, report, session poses, or anywhere else. If its image fails to load, the overlay is removed rather than falling back to the hail pose.

Yunzhou appears in the panel scene, the welcome page hero, the capsule thumbnail as a small badge, and the side tab as its icon. The scene shows the whale without a visible name tag; the role tag remains Xiaotai's. The start sheet adds no new Yunzhou illustration.

The capsule's world line names the leading crop and what Xiaotai or Yunzhou is doing. It reads “{crop} · Xiaotai by the fields” when idle, with the whale badge always present; “{crop} · Yunzhou in {destination}” during focus and pause; and “{crop} · Yunzhou is back” during a break. The full world line remains available in the capsule's title and accessible name. The capsule's size and docking geometry are unchanged.

The rest of the interface names the pair more clearly. The welcome page's first bullet reads “Start a session: Xiaotai tends the fields, and Yunzhou the whale sets off.” The field hint names Xiaotai in all three states: “Tap an empty plot — Xiaotai will plant the next round,” “Focusing — Xiaotai is tending the fields,” and “Paused — Xiaotai is taking a breather too.” The start sheet asks “Where should Yunzhou go?” and says “Yunzhou will be with you for the whole round.” The short report when a session ends under 5 minutes reads “Under 5 minutes, so Yunzhou came back empty-handed.” The notification body says “The island has received this session, and Yunzhou is back.” The journal introduction reads “Little things the traveler Yunzhou brings back,” the locked-route line reads “Yunzhou hasn’t been to {destination} yet,” and the Glowgrass, Windbell Valley, and Firefly Marsh upgrade descriptions name Yunzhou.

The original 24 discovery entries — titles and bodies, in Chinese and English — keep their original “traveler” wording. They are kept as written rather than rewritten, and the journal introduction bridges the old wording and the name as “the traveler Yunzhou.” New interface copy uses Yunzhou, and the eight Wickholm Cape and eight Ember Spring discoveries are written from Yunzhou's side of the journey.

The whale companion itself adds no gameplay, settings, save fields, economy changes, or discovery content of its own. The field rules now cover 16 plots and seven crops with their existing prices. Wickholm Cape and Mail are 0.2.5 additions, described below, and when released in 0.2.5 they used save schema 5. The 0.3.0 visual additions (postcards for the original 24, seasonal scene layers, and Axi's portrait and keepsake band) are described under “The Lantern Almanac.” The 0.3.1 additions (plot-season decals, seasonal idle poses, Rainbud Shoot, Ember Spring, and schema 7) are described in the island, Ember Spring, and saves sections below; they add no new destination beyond Ember Spring, no setting, and no new companion.

When a session finishes while the panel is closed, a small completion bubble appears beside the capsule, its side tab, or the leaf entry instead of opening a report over what you are doing. Focus stays where it was and the rest of the page remains usable. The bubble says “Focus complete” when the report includes a completed session and falls back to a neutral news message otherwise; it is announced once to screen readers, pauses its remaining time while hovered or focused, fades after about 10 seconds, and leaves an unread dot on the entry. Clicking the bubble, capsule, or leaf entry opens the panel and the existing report card; activating a side tab first brings the capsule back. When the panel is already open, the report still appears directly, and Escape only marks a report as read while that card is actually shown.

## The island

A 4×4 field holds up to 16 plots; a new island starts with 4, and 12 sequential expansions take it to 16. Crops keep growing: at full speed during focus, at a quarter speed during breaks and while idle or offline (one idle stretch counts up to 8 hours), and not at all while paused.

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

- **Rainbud Shoot (0.3.1)** is a standard, non-rare crop with no discovery, season, or weather gate. Its unlock is the “Rainbud Shoot Seeds” upgrade: 100 coins after Star-Blue Flower. Seed 10 coins and harvest 34 coins give a net of 24. It is a **15-minute specialist**: the upgrade description states that 15 growth minutes fit a 15-minute focus and that a longer focus session still harvests it only once. After a first manual planting it behaves like the other standard seeds for automatic replanting and is unaffected by “Auto-seed rare seeds too”; it is not a rare fallback. The crop table lists it in growth-minute order between Morning Sprout and Dew Radish, while the “Growing up” upgrade row follows Glowgrass. It adds no new setting or dictionary key.
- Locked plots are meadow notice boards painted with their expansion cost. Selecting a board opens a confirmation dialog with the expansion description, cost, and current coins, plus whichever availability note applies: a shortfall, the missing prerequisite by name, or the focus-mode note; the dialog traps focus, starts on Cancel, and returns focus to the board when closed, and it cannot be dismissed while a purchase is in progress. The 12 expansions cost 80, 160, 280, 480, 650, 850, 1100, 1400, 1750, 2150, 2600, and 3100 coins. Plots are expanded only from the boards; the “Growing up” list keeps nine rows — Star-Blue Seeds, Dew Radish Seeds, Wild Berry Seeds, Glowgrass Seeds, Rainbud Shoot Seeds, Windbell Valley Route, Firefly Marsh Route, Wickholm Cape Route, and Ember Spring Route — and decorations have their own section.
- **Plot-season decals (0.3.1).** Unlocked plots, empty or planted, draw a small seasonal decal over the plot base and beneath the crop: `plot-season-spring.svg` (moss-green twigs with cream and mint petals), `plot-season-summer.svg` (warm ochre tufts with golden points), `plot-season-autumn.svg` (amber leaves and a wheat-gold sheaf), and `plot-season-winter.svg` (blue-white snow caps, frost bands, and snow dots). All four are original 96×72 flat SVGs (5,311 bytes in total). Locked plots and notice boards show no decal. The decal follows the same season as the scene, and with “Scene atmosphere” off none is drawn. The decals add no weather or time layer, animation, locale key, setting, or save field, and no crop, plot, economy, unlock, or replanting rule changes.
- Before a round starts, the start sheet and island view preview the automatic replanting plan: crops, counts, growth minutes, total cost, and plots left empty when coins are short. Automatic replanting fills empty plots only. Rare seeds are not auto-seeded unless “Auto-seed rare seeds too” is on (off by default): while it is off, an empty plot whose last crop was rare is replanted with Morning Sprout, the preview shows the seeds actually being bought and adds a note when a rare plot falls back to Morning Sprout, and the remembered last crop is kept so turning the setting on restores rare auto-seeding. Once a rare crop is unlocked, the seed picker tags it and shows a short hint while rare auto-seeding is off. Unlocked rare crops can still be planted by hand.
- Coins unlock seeds, the Windbell Valley, Firefly Marsh, Wickholm Cape, and Ember Spring routes, and four decorations: Warm Lantern, Treetop Birdhouse, Tree Swing, and Pathside Mailbox. Dew Radish and Wild Berry need Star-Blue Flower first; Glowgrass needs Dew Radish and Wild Berry plus the rare Windbell Valley discovery “Luminous Seeds.” The Wickholm Cape Route needs the Firefly Marsh route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the Mud,” and 320 coins. The Ember Spring Route needs the Wickholm Cape route, 28 unique discoveries, and 440 coins; it has no rare discovery requirement.
- Send Yunzhou to Edgewood Trail, Windbell Valley, Firefly Marsh, Wickholm Cape, or Ember Spring. Each route has its own 8 local discoveries (40 in all); the original 24 entries keep their original “traveler” wording, while Wickholm Cape and Ember Spring are written from Yunzhou's side. The journal has five groups and lists only collected discoveries, with no progress counts or unknown placeholder cards; repeated discoveries read “Met it again.” without a number. Once every current discovery on a route has been found, a keepsake page appears above that route's cards. One settlement never draws the same discovery twice, completed sessions bring discoveries with a new-discovery guarantee for the first two, and duplicate discoveries turn into coins. Fixed sessions ended early after 5 or more focused minutes bring one discovery; ending under 5 minutes brings none.

## Wickholm Cape

Wickholm Cape is the fourth destination: a sea-mist cape with a lighthouse, the keeper's cottage, and stone steps down to the water. It needs the Firefly Marsh route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the Mud,” and 320 coins.

Its eight discoveries are six common and two rare: “The Lamp in the Mist,” “The Steps the Tide Writes,” “The Postbox Facing the Sea,” “The Second Cup,” “A Letter Without an Address,” “Dusk in the Lamp,” “The Keeper’s Log,” and “The Keeper of the Lamp.” Each has an original 240×160 postcard illustration, shown full width when you find it in the journal or the settlement report. Since 0.3.0 the original 24 discoveries also have their own postcards, so all 32 discoveries then known were illustrated; 0.3.1 adds Ember Spring's eight, so all 40 are illustrated (see “Ember Spring”). The rare “The Keeper of the Lamp” is where you first meet Axi, the Lamp Keeper.

![Wickholm Cape region page with the lighthouse scene and Yunzhou hailing the lamp](screenshots/region.png)

Once the route is unlocked, the journal's Wickholm Cape heading offers “Open this page”; buying the route opens the region page once. The page shows the 560×260 lighthouse scene with Yunzhou in the fifth pose, “Hail the Lamp,” the unlock story, and the keeper's status: “Lamp Keeper · Not met yet” before the eighth discovery, “Axi, Lamp Keeper · Met” after it. Once all eight discoveries are found, the page adds a completion page signed “— Yunzhou.” Completing the route does not open the page by itself, and closing it does not mark it as seen. The new art at that release consisted of ten original SVGs — the region scene, eight postcard illustrations, and the whale pose — and the earlier whale poses are unchanged. Reduced motion shows the whale's entrance as a still frame.

Wickholm Cape's route gate, region page, keeper row, eight postcards, and the letters it leads to are preserved in 0.3.1. The current counts are five destinations, 40 discoveries, nine entries in “Growing up” (five seeds and four routes), seven crops, and 16 plots; the 0.2.5 release had four destinations, 32 discoveries, seven rows, and six crops.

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

Ember Spring does not involve Axi, Mail, a second companion, a new setting, currency, plot, or decoration. Before “The Keeper of the Lamp” is found it is still reachable once its route requirements are met, and its page does not mention Axi, Wickholm Cape, or Mail. The Mail tab is still unlocked only by “The Keeper of the Lamp.” Ember Spring adds seven dictionary keys (414 in all): `regionUnlockEmberSpringTitle`, `regionUnlockEmberSpring`, `regionSceneAltEmberSpring`, `whaleAltEmber`, `journalCompleteEmberSpringEyebrow`, `journalCompleteEmberSpring`, and `journalCompleteEmberSpringSign`. Its ten new art files — the region scene, eight postcards, and the arrival whale — total 79,636 bytes.

## Mail and Axi

Once “The Keeper of the Lamp” has been found, a fifth tab, **Mail**, sits between Journal and Statistics (Island, Journal, Mail, Statistics, Settings). Before that discovery there is no Mail tab or page and Axi is not named. If a reset or import removes the discovery while Mail is open, the panel returns to the Island tab. Ember Spring does not change this rule.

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

0.3.1 adds Ember Spring's eight postcards on top of this set, so all 40 discoveries are now illustrated.

## Panel, statistics, and saves

The panel has four tabs by default: Island, Journal, Statistics, and Settings. After “The Keeper of the Lamp” is found, a fifth tab, Mail, appears between Journal and Statistics (see above). The journal has five discovery groups. The resource chip and settlement summary read “Recorded {found}” without a denominator. Statistics summarize the most recent 50 rounds, including focus time, average session length, completion and early-end counts, mode and destination, discoveries, and harvests; route and seed unlock requirements on the Island tab still show the numbers needed to act.

Export the island as a JSON save, import it later, or reset the island from Settings. Saves and exports use schema version 7. Version 7 adds content ids only — the Ember Spring destination, its route, and eight discoveries. Version 6 added Rainbud Shoot; version 5 (0.2.5 and 0.3.0) added the top-level `mail` field — the replies you have sent and the time the next answer is due. The save shape stays the same in 0.3.1: same top-level fields, 13 settings, 16 plots, and four decorations. Schema versions 1–6 saves and exports load and import automatically: coins, unlocked plots, purchased upgrades, crops, growth, discoveries, statistics, and sessions, history, and reports are preserved, and mail is preserved once a save has it (a version 4 Wickholm Cape preview receives an empty mailbox at version 5). Version 5 to 6 and version 6 to 7 only advance the version number: migration grants no Rainbud Shoot, Ember Spring route, discovery, reply, or other new content. Loading an older save writes a versioned safety copy named for its original schema (`state.v1-<timestamp>.json` through `state.v6-<timestamp>.json`) before the migrated state replaces it, and the normal `.bak` backup remains. Schema 7 saves cannot be read by 0.3.0 or earlier (schema 5 or older) or by the schema-6 3C-09 development build, so export a save first if you may return to an older build. Imports accept schema versions 1–7 and reject version 8 or later.

| Saved version | Where it came from | What 0.3.1 does on load or import |
|---|---|---|
| 1 | 0.1.0-era save | Migrates through versions 2 and 3, which append empty plot slots and add `autoSeedRare: false`, then continues through versions 4–7. No new crops, routes, discoveries, or replies are granted. |
| 2 | Early 0.2.x save (0.2.2 and similar) | Passes through version 3's 16-plot and rare-seed defaults, then through versions 4–7; no new content is granted. |
| 3 | 0.2.3 and 0.2.4 | Keeps its 16 plot slots and `settings.autoSeedRare`; version 4 → 5 adds an empty mailbox; continues to version 7 without new content. |
| 4 | Schema-4 Wickholm Cape preview | Receives an empty mailbox at version 5; continues through versions 6 and 7 without new content. |
| 5 | 0.2.5 and 0.3.0 | Keeps mail, crops, upgrades, and discoveries; v5 → v6 → v7 only advances the version. Never grants Rainbud Shoot or Ember Spring content. |
| 6 | 3C-09 development build (schema 6) | Keeps Rainbud Shoot, mail, and everything else; v6 → v7 only advances the version. Never grants the Ember Spring route or discoveries. |
| 7 | 0.3.1 | Loaded as-is. |
| 8 or later | Not released | Rejected on import; load validation fails. |

Actions, imports, and resets are saved before they are applied, and progress from a running timer auto-saves about every 30 seconds. The previous save is kept as an atomic backup; if an automatic save fails, the current state can still be read and exported.

## Accessibility and interface

The timer and tab bar stay visible while scrolling, changing tabs returns to the top, and the seed picker scrolls into view and manages focus. Meadow notice board dialogs trap focus, start on Cancel, return focus to the board (or the new plot after a purchase), and cannot be dismissed while a purchase is in progress. Empty plots and upgrades that are unavailable during a focus session say why, seed options that cost more than the current coins are marked visibly, the seed picker tags rare crops, and the Glowgrass unlock row names the rare discovery it needs. Toasts and import confirmations are announced to assistive technology, and toasts follow the system reduced-motion preference. The capsule, side tab, leaf entry, and resource chip have complete accessible names; unread reports are exposed on the entry, a quiet completion is announced once, and reduced-motion styles cover the capsule, side-tab, bubble, and time-of-day effects as well as the whale's gentle bobbing and drift. The scene's whale image has descriptive alternative text, with the original “Yunzhou, a little whale carrying a star lantern” for the standard idle, away, and back poses and separate descriptions for the seasonal idle poses and the Ember Spring arrival pose. Its capsule badge, side-tab icon, and welcome illustration are decorative and hidden from assistive technology, so the capsule world line is not spoken twice. The plot-season decals are decorative and hidden from assistive technology.

The Wickholm Cape and Ember Spring region pages reuse the modal focus trap, Escape handling, and inert background, and their scene and whale artwork are described for assistive technology. The Ember Spring page has no keeper status row. The conditional Mail tab joins the tab bar's arrow-key and Home/End order; reply cards are native radio inputs with an explicit send button, a busy state that disables the choices and button while a reply is being sent, and an inline alert that keeps the chosen reply if sending fails. Waiting for an answer is announced as a status message rather than a countdown, and the archive, thread, and keepsake views move focus to their heading. Background refreshes do not take focus from the page, and reduced-motion styles also calm the region pages' whale arrivals, the seasonal poses, and the new-letter dot.

## Sound and scene

Rain, Breeze, and Stream are three offline ambient loops with a volume control. They play only after you press play. The island scene follows the local date with a hand-drawn spring, summer, autumn, or winter base and matching feature layer, decorative rain or snow, and soft morning, afternoon, dusk, or night light from your local clock; when the Warm Lantern is owned, a small lantern glow joins dusk and night. The 16-file scene family is layered as base, season feature, light, optional glow, and optional weather, with the original island scene as the atomic fallback. The capsule thumbnail picks up the same time-of-day tint. The “Scene atmosphere” setting switches all of this decoration off and on without changing any numbers, and it also controls the 0.3.1 plot-season decals and seasonal whale idle poses.

The capsule can be dragged to a comfortable position, moved to a bottom-left or bottom-right preset, or reset in Settings. Release it with its outer edge less than 10 pixels from the left or right edge to tuck it into a slim side tab; click or activate the tab to bring it back without opening the panel, or drag it out to reposition it. The saved side returns after a reload, and the presets or reset clear it. The side tab is hidden while the capsule is hidden or the window is narrow, and the saved side returns when the capsule does. Hide the capsule or narrow the window to use the small leaf entry.

## Language and DSH integration

The interface and content follow the DSH language setting (Chinese or English). Optional DSH session linking lists recent session titles and open todos in the start sheet so one can be used as the round label; conversation content is never read and session IDs are not saved.

Requires DSH `^0.4.0-rc.1` (verified with `0.4.0-rc.1`) and Node.js 20 or newer. The 0.3.0 release declared `^0.3.0-rc.2` and was verified with `0.3.0-rc.4`. The plugin is dependency-free and local-only.

## Agent tool

The read-only `focus_world_status` tool lets a DSH agent check the current focus state, coins, plots, journal progress, and destination. It reports 12 fields and never returns round labels, history, settings, file paths, or mail.

## Privacy

All progress stays in DSH's local data directory. The plugin has no telemetry, makes no network requests, and does not call a model. Letter content is bundled with the plugin; the save records only each sent reply's id and send time, and when the next answer is due.
