# DSH upgrade checklist

Use this checklist before changing the declared DSH compatibility range or
telling users that a new DSH release is supported. Focus World 0.3.1 is
verified with DSH `0.4.0-rc.1` and currently declares `^0.4.0-rc.1`. The 0.3.0
release declared `^0.3.0-rc.2` and was verified with `0.3.0-rc.4`; the declared
range changed with 0.3.1 after verification against `0.4.0-rc.1`.

## Save compatibility (schema 7)

Focus World 0.3.1 uses save schema version 7. Version 7 adds content ids only:
the fifth destination Ember Spring, its route, and its eight discoveries.
Version 6 (the 3C-09 development build) added Rainbud Shoot; version 5 (0.2.5
and 0.3.0) added the top-level `mail` object: the replies you sent (`replyId`,
`sentAt`) and `nextReplyAt`, when the next answer is due. Letter text is bundled
with the plugin, not stored in the save. The save shape stays the same in
0.3.1: same top-level fields, 13 settings, 16 plots, and four decorations.
0.3.1 adds no new setting, currency, plot, or companion.

Saves and exports from schema versions 1 through 6 are accepted on load and
import and migrate automatically to version 7:

- coins, unlocked plots, purchased upgrades, crops, growth, discoveries,
  statistics, and sessions, history, and reports are preserved, and mail once
  present is preserved;
- version 6 saves keep Rainbud Shoot, mail, and everything else; v6 → v7 only
  clones the state and changes the version. No Ember Spring route, destination,
  discovery, or reply is granted;
- version 5 saves (0.2.5 and 0.3.0) keep mail and reach v7 through v5 → v6 → v7;
  migration grants neither Rainbud Shoot nor Ember Spring content;
- a version 4 save (the earlier Wickholm Cape preview, which has no mail)
  receives an empty mailbox at version 5, then continues to version 7; no
  route, discovery, or reply is granted;
- version 3 saves (0.2.3 and 0.2.4) keep their 16 plot slots and
  `settings.autoSeedRare`; migration advances through version 4 and adds an
  empty mailbox at version 5, then continues to version 7;
- version 1 and 2 saves pass through version 2 and version 3 first, which
  appends empty plot slots and adds `autoSeedRare: false`, then reach version 7
  with an empty mailbox;
- loading an older save writes a versioned safety copy named for its original
  schema (`state.v1-<timestamp>.json` through `state.v6-<timestamp>.json`)
  before the migrated state replaces it; if the copy cannot be written, the old
  save is left untouched and the migrated state is not loaded. Normal saves
  keep the `.bak` backup, and imports keep their timestamped pre-import backup;
- migration never grants new crops, upgrades, discoveries, routes, or replies;
- imports accept schema versions 1–7 and reject version 8 or later.

Schema version 7 saves and exports cannot be read by 0.3.0 or earlier (schema 5
or older) or by the schema-6 3C-09 development build. Before upgrading a
profile that might need to roll back, export a JSON save and keep a copy of the
old state file or the older plugin build. Older exports remain importable into
0.3.1 and migrate on import.

## 1. Back up first

- Export a JSON save from Focus World Settings and keep the file somewhere safe.
- Make a copy of the local save at `$DSH_HOME/focus-world/state.json` while DSH
  is not running (or immediately after a clean shutdown).
- Do not test a new DSH version or plugin build against the only copy of a save
  you care about.
- Loading any schema 1–6 save in 0.3.1 migrates it to schema 7; keep the old
  save and an older build around if you may need to roll back. A 0.3.0 (schema
  5) or earlier save cannot be read again after it has been migrated to v7, and
  the schema-6 3C-09 development build cannot read v7 either. Old builds may
  quarantine the main file and fall back to `.bak`, so do not rely on that
  fallback as a backup.

## 2. Use an isolated environment

- Run the candidate DSH version with an independent `DSH_HOME` and a clean
  profile. Do not point the test at the daily-use profile.
- Install the candidate release tarball or npm version into that clean profile.
- Record the DSH version, plugin version, Node.js version, and operating system.

## 3. Verify the public integration points

| Area | What to check |
|---|---|
| Panel | The island capsule appears, opens the panel, and the tab bar/timer remain usable while scrolling. |
| Companion | The panel scene, welcome page, capsule badge, and side-tab icon show the original whale Yunzhou; the scene keeps Xiaotai's role tag and adds no whale name tag. In 0.3.1, confirm the seasonal idle poses: rain shows the leaf umbrella, winter snow shows the snow cap, a clear night shows the folded-wing hush pose, a clear day or dusk stays idle, and a running/paused/Flowtime session shows away while a break shows back. The seasonal poses are off with “Scene atmosphere” off, and the capsule/welcome/report art does not change. |
| Ember Spring | With the Wickholm Cape route, 28 unique discoveries, and 440 coins — and **without** the rare Wickholm discovery or “The Keeper of the Lamp” — the Ember Spring Route becomes available; 27 discoveries, 439 coins, or no Wickholm route must explain why. Buying it opens the region page once, and the journal's fifth Ember Spring group (“Open this page”) reopens it. Confirm the stone-hollow scene, the arrival whale `whale-ember.svg` (only on this page), the unlock story, the eight new postcards, no keeper row or substitute row, and a completion page signed “— Yunzhou” only at 8/8. A whale image failure must remove the overlay rather than falling back to the hail pose. Confirm no Axi, Mail, or Wickholm references appear before “The Keeper of the Lamp” is found, and buying Ember Spring grants no discoveries or replies. |
| Wickholm Cape | With the Firefly Marsh route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the Mud,” and 320 coins, buying the Wickholm Cape route opens the region page once. It shows the lighthouse scene, Yunzhou in the “Hail the Lamp” pose, the unlock story, and the keeper's status; after all eight discoveries it adds a completion page signed “— Yunzhou.” The eight discoveries show their postcard illustrations, and the original 24 also have postcards, so all 40 discoveries are illustrated. |
| Plot seasons | In 0.3.1, unlocked plots (empty or planted) show the matching spring, summer, autumn, or winter decal beneath the crop; locked plots/notice boards have none; toggling “Scene atmosphere” off removes all decals, and toggling it on restores them. No field numbers change. |
| Rainbud Shoot | Confirm the seven-crop table shows Rainbud Shoot (100 coins after Star-Blue Flower, 15 growth minutes, seed 10 → harvest 34). The upgrade description says longer focus sessions harvest it only once. Check a 15-minute round harvests once (+34) and a 50-minute round also harvests once (+34); after manual planting it auto-replants like a standard seed regardless of “Auto-seed rare seeds too.” |
| Scene atmosphere | Confirm the four seasonal scene layers and rain/snow/light render as a layered 560×260 family. Toggle “Scene atmosphere” off: the original island scene returns, the plot-season decals and seasonal idle poses disappear, and no numbers change. In reduced motion, transitions calm while the subtle seasonal particles stay visible. |
| Journal postcards | Confirm the journal and a settlement report show full-width postcards for discoveries; check at least one old-route (Edgewood/Windbell/Firefly), Wickholm, and Ember Spring card. All 40 discoveries should have art; the journal shows five groups, repeated discoveries stay text rows, and the original “traveler” copy is unchanged. |
| Mail | Before “The Keeper of the Lamp” is found there is no Mail tab or Axi name; Ember Spring does not unlock Mail. After that discovery, the tab order is Island, Journal, Mail, Statistics, Settings. Select a reply and send it explicitly; the waiting card has no countdown; a reply arrives after eight hours (use timestamped saves in an isolated fixture). After the fourth reply's wait the signed keepsake appears, and Correspondence and each letter's thread remain readable. Reset or import a save without the discovery and confirm the tab disappears and the panel returns to Island. Check Axi's 32 px portrait beside “From Axi” on a letter, the 56 px portrait and keepsake band above the keepsake heading, and the unchanged seal and postmark. |
| Focus flow | Start a fixed session and a Flowtime session; pause, resume, end early, and finish a session; confirm the settlement card and journal/statistics update. |
| Language | Switch between Chinese and English; no missing keys or untranslated key names appear in the panel, start sheet, Ember Spring/Wickholm pages, or toasts. |
| Ambient sound | Play and stop a track through the authenticated asset route; volume control works. |
| Agent tool | `focus_world_status` is registered and returns island state only (12 fields), with no round labels, history, settings, file paths, or mail. |
| DSH session picker | When session linking is enabled, recent session titles and open todos appear in the start sheet without reading conversation content or saving session IDs. |
| Save compatibility | Load a schema-5 save (0.2.5 or 0.3.0), a genuine schema-6 3C-09 save with Rainbud Shoot and mail, schema-4/3/2/1 saves if available, and a schema-7 save. Confirm migration to schema 7, the `state.v1-*`–`state.v6-*` safety copies, preserved settings/history/journal/mail, and no new grants beyond what the saved version already contained (a schema-6 save keeps Rainbud Shoot; no Ember Spring content is granted). Confirm schema-7 imports are accepted and schema 8 is rejected without changing the save. |
| Failure paths | Confirm an invalid import is rejected without changing the current save, and a failed action does not apply. |

## 4. Update together

If all checks pass, update these together in one change:

- `package.json` → `engines.dsh`
- `index.js` / `client.js` → only if the integration itself changed
- `README.md` and `README.zh.md` → compatibility statement
- `docs/DETAIL.md`, `docs/DETAIL.zh.md`, `UPGRADING.md`, `RELEASE.md`, and
  `VERIFICATION.md` → compatibility/verified-version text
- `.github/workflows/release.yml` → the verified DSH version named in release notes
- `locale/en.json` and `locale/zh.json` → feature descriptions
- `market/index.json` → rebuild with `npm run market:build`
- `scripts/verify-package.mjs` → required files for any new assets or screenshots
- `VERIFICATION.md` → record the DSH version and checks performed

Run `npm run release:check` and `npm pack --dry-run` before publishing a release.

If any check fails, do not raise the supported range; keep the previous range
and document the failure in the next release verification.
