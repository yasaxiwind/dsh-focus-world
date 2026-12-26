# DSH upgrade checklist

Use this checklist before changing the declared DSH compatibility range or
telling users that a new DSH release is supported. Focus World is verified with
DSH `0.3.0-rc.4` and currently declares `^0.3.0-rc.2`.

## Save compatibility (schema 5)

Focus World 0.3.0 keeps schema version 5. It adds no save fields, new
migrations, or content ids: 0.2.5 saves load as-is. The 0.2.5 release added the
fourth destination, Wickholm Cape, and its eight discoveries; version 5 itself
adds a top-level `mail` object: the replies you sent (`replyId`, `sentAt`) and
`nextReplyAt`, when the next answer is due. Letter text is bundled with the
plugin, not stored in the save. 0.3.0 only adds visual artwork (postcards,
seasonal scene layers, and Axi's portrait/keepsake band).

Version 5 keeps the 16 plots, six crops, settings, and economy unchanged from
0.2.4. Version 1 through 4 saves and exports are accepted on load and import
and migrate automatically:

- coins, unlocked plots, purchased upgrades, crops, growth, discoveries,
  statistics, and sessions, history, and reports are preserved;
- a version 4 save (the earlier Wickholm Cape preview, which has no mail)
  receives an empty mailbox; no route, discovery, or reply is granted;
- version 3 saves (0.2.3 and 0.2.4) keep their 16 plot slots and
  `settings.autoSeedRare`; migration advances the version through 4 and adds
  an empty mailbox at version 5;
- version 1 and 2 saves pass through version 2 and version 3 first, which
  appends empty plot slots and adds `autoSeedRare: false`, then reach version 5
  with an empty mailbox;
- loading an older save writes a versioned safety copy named for its original
  schema (`state.v1-<timestamp>.json` through `state.v4-<timestamp>.json`)
  before the migrated state replaces it; if the copy cannot be written, the old
  save is left untouched and the migrated state is not loaded. Normal saves
  keep the `.bak` backup, and imports keep their timestamped pre-import backup;
- migration never grants new crops, upgrades, discoveries, or replies;
- imports accept schema versions 1–5 and reject version 6 or later.

Schema version 5 saves and exports cannot be read by 0.2.4 (schema 3) or by a
schema 4 Wickholm Cape preview build. Before upgrading a profile that might
need to roll back, export a JSON save and keep a copy of the old state file or
the older plugin build. Older exports remain importable into 0.3.0 and migrate
on import.

## 1. Back up first

- Export a JSON save from Focus World Settings and keep the file somewhere safe.
- Make a copy of the local save at `$DSH_HOME/focus-world/state.json` while DSH
  is not running (or immediately after a clean shutdown).
- Do not test a new DSH version or plugin build against the only copy of a save
  you care about.
- Loading any schema 1–4 save in 0.3.0 migrates it to schema 5; keep the old
  save and an older build around if you may need to roll back. A 0.2.4 save
  cannot be read again after it has been migrated to v5.

## 2. Use an isolated environment

- Run the candidate DSH version with an independent `DSH_HOME` and a clean
  profile. Do not point the test at the daily-use profile.
- Install the candidate release tarball or npm version into that clean profile.
- Record the DSH version, plugin version, Node.js version, and operating system.

## 3. Verify the public integration points

| Area | What to check |
|---|---|
| Panel | The island capsule appears, opens the panel, and the tab bar/timer remain usable while scrolling. |
| Companion | The panel scene, welcome page, capsule badge, and side-tab icon show the original whale Yunzhou; the scene keeps Xiaotai's role tag and adds no whale name tag. The capsule world line and new copy name Yunzhou, while the 24 existing discovery entries keep their original “traveler” wording. |
| Wickholm Cape | With the Firefly Marsh route, 20 unique discoveries, the rare Firefly Marsh discovery “A Star in the Mud,” and 320 coins, buying the Wickholm Cape route opens the region page once. It shows the lighthouse scene, Yunzhou in the “Hail the Lamp” pose, the unlock story, and the keeper's status; after all eight discoveries it adds a completion page signed “— Yunzhou.” The eight discoveries show their postcard illustrations; since 0.3.0 the original 24 also have postcards, so all 32 discoveries are illustrated. |
| Scene atmosphere | Confirm the four seasonal scene layers and rain/snow/light render as a layered 560×260 family. Toggle “Scene atmosphere” off: the original island scene returns and no numbers change. In reduced motion, transitions calm while the subtle seasonal particles stay visible. |
| Journal postcards | Confirm the journal and a settlement report show full-width postcards for discoveries; check at least one old-route (Edgewood/Windbell/Firefly) and one Wickholm card. All 32 discoveries should have art; repeated discoveries stay text rows and the original “traveler” copy is unchanged. |
| Mail | Before “The Keeper of the Lamp” is found there is no Mail tab or Axi name. After it, the tab order is Island, Journal, Mail, Statistics, Settings. Select a reply and send it explicitly; the waiting card has no countdown; a reply arrives after eight hours (use timestamped saves in an isolated fixture). After the fourth reply's wait the signed keepsake appears, and Correspondence and each letter's thread remain readable. Reset or import a save without the discovery and confirm the tab disappears and the panel returns to Island. In 0.3.0, check Axi's 32 px portrait beside “From Axi” on a letter, the 56 px portrait and keepsake band above the keepsake heading, and the unchanged seal and postmark. |
| Focus flow | Start a fixed session and a Flowtime session; pause, resume, end early, and finish a session; confirm the settlement card and journal/statistics update. |
| Language | Switch between Chinese and English; no missing keys or untranslated key names appear in the panel, start sheet, or toasts. |
| Ambient sound | Play and stop a track through the authenticated asset route; volume control works. |
| Agent tool | `focus_world_status` is registered and returns island state only, with no round labels, history, settings, file paths, or mail. |
| DSH session picker | When session linking is enabled, recent session titles and open todos appear in the start sheet without reading conversation content or saving session IDs. |
| Save compatibility | Load saves or exports created by 0.2.4 (schema 3), 0.2.3 (schema 3), 0.2.2 (schema 2), and a schema 1 save if one is available, in an isolated `DSH_HOME`; confirm migration to schema 5, the `state.v1-*`–`state.v3-*` safety copies, preserved settings/history/journal, and working export/import. If a schema 4 export is available, confirm it migrates to schema 5 with an empty mailbox. Confirm imports of schema 5 are accepted and schema 6 is rejected. |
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
