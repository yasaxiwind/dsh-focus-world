# DSH upgrade checklist

Use this checklist before changing the declared DSH compatibility range or
telling users that a new DSH release is supported. Focus World 0.3.2 is
verified with DSH `0.4.0-rc.1` and currently declares `^0.4.0-rc.1`. The 0.3.1
release also declared `^0.4.0-rc.1` and was verified with `0.4.0-rc.1`; the
0.3.0 release declared `^0.3.0-rc.2` and was verified with `0.3.0-rc.4`. The
declared range changed with 0.3.1 after verification against `0.4.0-rc.1`.

## Save compatibility (schema 8)

Focus World 0.3.2 uses save schema version 8. Version 8 adds content ids for the
sixth and seventh destinations, Saltmirror Flats and Highmoor, their routes, and
their 24 discoveries, plus two settings: `musicTrack` (default `off`) and
`musicVolume` (default 0.25). Version 7 (0.3.1) added Ember Spring, its route,
and its eight discoveries; version 6 (the 3C-09 development build) added Rainbud
Shoot; version 5 (0.2.5 and 0.3.0) added the top-level `mail` object: the
replies you sent (`replyId`, `sentAt`) and `nextReplyAt`, when the next answer
is due. Letter text is bundled with the plugin, not stored in the save. The
top-level fields stay the same: 0.3.2 has 15 settings, 16 plots, and four
decorations, and adds no currency, plot, or companion.

Saves and exports from schema versions 1 through 7 are accepted on load and
import and migrate automatically to version 8:

- coins, unlocked plots, purchased upgrades, crops, growth, discoveries,
  statistics, and sessions, history, and reports are preserved, and mail once
  present is preserved;
- version 7 saves (0.3.1) keep Ember Spring and everything else; v7 → v8 only
  clones the state, changes the version, and adds `musicTrack: 'off'` and
  `musicVolume: 0.25`. It does not grant Saltmirror Flats or Highmoor routes,
  destinations, discoveries, upgrades, or any other new content;
- version 6 saves keep Rainbud Shoot, mail, and everything else and reach v8
  through v6 → v7 → v8; migration grants neither Ember Spring nor Saltmirror
  Flats/Highmoor content;
- version 5 saves (0.2.5 and 0.3.0) keep mail and reach v8 through v5 → v6 → v7
  → v8; migration grants neither Rainbud Shoot, Ember Spring, Saltmirror Flats,
  Highmoor, nor their routes and discoveries;
- a version 4 save (the earlier Wickholm Cape preview, which has no mail)
  receives an empty mailbox at version 5, then continues to version 8; no
  route, discovery, reply, or other new content is granted;
- version 3 saves (0.2.3 and 0.2.4) keep their 16 plot slots and
  `settings.autoSeedRare`; migration adds an empty mailbox at version 5 and
  continues to version 8;
- version 1 and 2 saves pass through versions 2 and 3, which append empty plot
  slots and add `autoSeedRare: false`, then reach version 8 with an empty
  mailbox;
- loading an older save writes a versioned safety copy named for its original
  schema (`state.v1-<timestamp>.json` through `state.v7-<timestamp>.json`)
  before the migrated state replaces it; if the copy cannot be written, the old
  save is left untouched and the migrated state is not loaded. Normal saves
  keep the `.bak` backup, and imports keep their timestamped pre-import backup;
- migration never grants new crops, upgrades, discoveries, routes, or replies;
- imports accept schema versions 1–8 and reject version 9 or later.

Schema version 8 saves and exports cannot be read by 0.3.1 or earlier. Before
upgrading a profile that might need to roll back, export a JSON save and keep a
copy of the old state file or the older plugin build. Older exports remain
importable into 0.3.2 and migrate on import. For historical reference, 0.3.1
used schema 7; 0.3.0 used schema 5 (with earlier releases on schema 3 or older),
and the schema-6 3C-09 development build could not read schema-7 saves.

## 1. Back up first

- Export a JSON save from Focus World Settings and keep the file somewhere safe.
- Make a copy of the local save at `$DSH_HOME/focus-world/state.json` while DSH
  is not running (or immediately after a clean shutdown).
- Do not test a new DSH version or plugin build against the only copy of a save
  you care about.
- Loading any schema 1–7 save in 0.3.2 migrates it to schema 8; keep the old
  save and an older build around if you may need to roll back. A 0.3.1 (schema
  7) or earlier save cannot be read again after it has been migrated to v8.
  Old builds may quarantine the main file and fall back to `.bak`, so do not
  rely on that fallback as a backup.

## 2. Use an isolated environment

- Run the candidate DSH version with an independent `DSH_HOME` and a clean
  profile. Do not point the test at the daily-use profile.
- Install the candidate release tarball or npm version into that clean profile.
- Record the DSH version, plugin version, Node.js version, and operating system.

## 3. Verify the public integration points

| Area | What to check |
|---|---|
| Panel | The island capsule appears, opens the panel, and the tab bar/timer remain usable while scrolling. |
| Companion | The panel scene, welcome page, capsule badge, and side-tab icon show the original whale Yunzhou; the scene keeps Xiaotai's role tag and adds no whale name tag. Confirm the seasonal idle poses: rain shows the leaf umbrella, winter snow shows the snow cap, a clear night shows the folded-wing hush pose, a clear day or dusk stays idle, and a running/paused/Flowtime session shows away while a break shows back. The seasonal poses are off with “Scene atmosphere” off, and the capsule/welcome/report art does not change. |
| Ember Spring | With the Wickholm Cape route, 28 unique discoveries, and 440 coins — and **without** the rare Wickholm discovery or “The Keeper of the Lamp” — the Ember Spring Route becomes available; 27 discoveries, 439 coins, or no Wickholm route must explain why. Buying it opens the region page once, and the journal's fifth Ember Spring group (“Open this page”) reopens it. Confirm the stone-hollow scene, the arrival whale `whale-ember.svg` (only on this page), the unlock story, the eight new postcards, no keeper row or substitute row, and a completion page signed “— Yunzhou” only at 8/8. A whale image failure must remove the overlay rather than falling back to the hail pose. Confirm no Axi, Mail, or Wickholm references appear before “The Keeper of the Lamp” is found, and buying Ember Spring grants no discoveries or replies. |
| Saltmirror Flats and Highmoor | With the Ember Spring route, 36 unique discoveries, and 600 coins — with no rare-discovery requirement — the Saltmirror Flats Route becomes available; the Highmoor Route needs the Saltmirror Flats route, 48 unique discoveries, and 780 coins. Check the boundaries (35/36 discoveries, 599/600 coins, 47/48 discoveries, 779/780 coins) and missing-prerequisite explanations. Buying either route opens its read-only 12-card region page once, and the journal heading reopens it; it adds a completion page signed “— Yunzhou” only at 12/12, with no completion page at 11/12. Confirm no keeper row, Axi, Mail, or letter content, that both regions are reachable before “The Keeper of the Lamp,” and that `whale-saltmirror.svg` and `whale-highmoor.svg` fail closed rather than falling back to the hail pose. Buying a route grants no discoveries or replies. |
| Wickholm Cape | With the Firefly Marsh route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the Mud,” and 320 coins, buying the Wickholm Cape route opens the region page once. It shows the lighthouse scene, Yunzhou in the “Hail the Lamp” pose, the unlock story, and the keeper's status; after all eight discoveries it adds a completion page signed “— Yunzhou.” The eight discoveries show their postcard illustrations, and the original 24 also have postcards, so all 64 discoveries are illustrated. |
| Plot seasons | Confirm unlocked plots (empty or planted) show the matching spring, summer, autumn, or winter decal beneath the crop; locked plots/notice boards have none; toggling “Scene atmosphere” off removes all decals, and toggling it on restores them. No field numbers change. |
| Rainbud Shoot | Confirm the seven-crop table shows Rainbud Shoot (100 coins after Star-Blue Flower, 15 growth minutes, seed 10 → harvest 34). The upgrade description says longer focus sessions harvest it only once. Check a 15-minute round harvests once (+34) and a 50-minute round also harvests once (+34); after manual planting it auto-replants like a standard seed regardless of “Auto-seed rare seeds too.” |
| Scene atmosphere | Confirm the four seasonal scene layers and rain/snow/light render as a layered 560×260 family. Toggle “Scene atmosphere” off: the original island scene returns, the plot-season decals and seasonal idle poses disappear, and no numbers change. In reduced motion, transitions calm while the subtle seasonal particles stay visible. |
| Journal postcards | Confirm the journal and a settlement report show full-width postcards for discoveries; check at least one old-route (Edgewood/Windbell/Firefly), Wickholm, Ember Spring, Saltmirror Flats, and Highmoor card. All 64 discoveries should have art; the journal shows seven groups with the five earlier regions at 8/8 and the two new regions at 12/12; repeated discoveries stay text rows, and the original “traveler” copy is unchanged. |
| Mail | Before “The Keeper of the Lamp” is found there is no Mail tab or Axi name; Ember Spring, Saltmirror Flats, and Highmoor do not unlock Mail. After that discovery, the tab order is Island, Journal, Mail, Statistics, Settings. Select a reply and send it explicitly; the waiting card has no countdown; a reply arrives after eight hours (use timestamped saves in an isolated fixture). After the fourth reply's wait the signed keepsake appears, and Correspondence and each letter's thread remain readable. Reset or import a save without the discovery and confirm the tab disappears and the panel returns to Island. Check Axi's 32 px portrait beside “From Axi” on a letter, the 56 px portrait and keepsake band above the keepsake heading, and the unchanged seal and postmark. |
| Focus flow | Start a fixed session and a Flowtime session; pause, resume, end early, and finish a session; confirm the settlement card and journal/statistics update. |
| Language | Switch between Chinese and English; no missing keys or untranslated key names appear in the panel, start sheet, region pages, music labels, or toasts. |
| Ambient sound | Play and stop a track through the authenticated asset route; volume control works. Ambient sound and music play together with separate volumes and separate Stop controls. |
| Music | Confirm 15 settings and the music block: Ambient music (Saltmirror Flats, Highmoor) and Light music (Between Pages, Evening Lamp), Off by default, and all four tracks available from the start. Check Play/Stop, volume 0–1 default 0.25, no autoplay, choosing while stopped only stores the choice, switching while playing changes immediately, Off/Stop stops playback, independent volumes, and no persisted playing state. Closing the panel does not stop playback; leaving the page, unmounting, choosing Off, or importing a save stops it. Verify `musicTrack` and `musicVolume` persist, a failed play reports a toast and stops, and there are no external requests. |
| Assets and MIME | Confirm the authenticated asset route serves the new SVG and OGG files with `image/svg+xml` and `audio/ogg` content types (and the existing WAV/SVG types), HTTP 200, and bytes matching disk. Direct streaming may report `HTMLAudioElement.duration` as `Infinity` because the route has no `Content-Length` or Range/206 support; playback, looping, switching, Stop, Off, and volume must still work, and there is no seek UI. |
| Agent tool | `focus_world_status` is registered and returns island state only (12 fields), with no round labels, history, settings, file paths, or mail. |
| DSH session picker | When session linking is enabled, recent session titles and open todos appear in the start sheet without reading conversation content or saving session IDs. |
| Save compatibility | Load a schema-5 save (0.2.5 or 0.3.0), a genuine schema-6 3C-09 save with Rainbud Shoot and mail, schema-4/3/2/1 saves if available, a schema-7 save (0.3.1), and a schema-8 save (0.3.2). Confirm migration to schema 8 and the `state.v1-*`–`state.v7-*` safety copies, preserved settings/history/journal/mail, and no new grants beyond what the saved version already contained. In particular, v7→v8 adds only `musicTrack: 'off'` and `musicVolume: 0.25` and no Saltmirror Flats or Highmoor destination, route, discovery, or upgrade; earlier chains also grant no new content. Confirm imports accept schema 1–8, reject 9 or later without changing the save, and — when an older build is available — that 0.3.1 rejects schema 8. Export a save before rolling back. |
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
