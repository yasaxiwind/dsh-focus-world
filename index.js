/**
 * 专注小世界 · Host 半边
 *
 * 职责：
 * - 持有唯一可信的世界状态（Host-authoritative），所有奖励/结算只在这里发生。
 * - 通过 DSH 的 connection.fetch 注册走认证链路的 Client 路由：
 *     GET  /api/focus-world/snapshot
 *     POST /api/focus-world/action
 *     GET  /api/focus-world/asset?name=...
 *     GET  /api/focus-world/export
 *     POST /api/focus-world/import
 * - 注册只读 agent 工具 focus_world_status（不 settle、不写盘、不返回标签/历史/设置）。
 * - 将状态保存到当前 profile 数据目录下的 focus-world/state.json
 *   （DSH_PROFILE_DIR/focus-world，临时文件 + rename，保留上一版 .bak）。
 * - 读取旧版（schemaVersion 1–7）存档时先写 state.v<原版本>-<时间>.json
 *   安全副本，再迁移到当前 v8；安全副本写失败则拒绝加载。
 *
 * 不联网、不读工作区、不读会话内容、不调用模型、不注册全局 HTTP 裸路由。
 */

import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  SCHEMA_VERSION,
  createInitialState,
  settle,
  startFocus,
  pauseFocus,
  resumeFocus,
  endFocusEarly,
  skipBreak,
  plant,
  buyUpgrade,
  updateSettings,
  markReportSeen,
  dismissOnboarding,
  getClientSnapshot,
  getToolStatus,
  replyMail,
} from './lib/engine.js'
import {
  AMBIENT_TRACKS,
  MUSIC_TRACKS,
  CAPSULE_DOCK_SIDES,
  DEFAULT_SETTINGS,
  HISTORY_LIMIT,
  MAX_FOCUS_MINUTES,
  MIN_FOCUS_MINUTES,
} from './lib/rules.js'
import { MAIL_LETTERS, MAIL_UNLOCK_DISCOVERY_ID } from './lib/letters.js'

export const name = 'focus-world'
export const inject = ['connection', 'tools']

const STATE_VERSION = SCHEMA_VERSION
const LEGACY_STATE_VERSION = 1
const V2_STATE_VERSION = 2
const V3_STATE_VERSION = 3
const V4_STATE_VERSION = 4
const V5_STATE_VERSION = 5
const V6_STATE_VERSION = 6
const V7_STATE_VERSION = 7
const V8_STATE_VERSION = 8
const APP_VERSION = '0.3.2'
const EXPORT_FORMAT = 'focus-world-save'
const EXPORT_FORMAT_VERSION = 1

const ASSETS_DIR = fileURLToPath(new URL('./assets', import.meta.url))
const ASSET_NAME = /^[a-z0-9-]+\.(svg|wav|ogg)$/
const ASSET_TYPES = Object.freeze({
  svg: 'image/svg+xml; charset=utf-8',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
})
const MAX_ASSET_BYTES = 4 * 1024 * 1024
const MAX_IMPORT_BYTES = 512 * 1024
const PRE_IMPORT_BACKUP_KEEP = 3
const MAX_REPORT_EVENTS = 64
const MAX_SESSION_DISCOVERIES = 2
/** snapshot/export 自动落盘的最小间隔；纯时间推进可由重放恢复，无需每 5 秒写盘。 */
const AUTO_SAVE_INTERVAL_MS = 30_000

/**
 * 历史版本内容集合：完全冻结，不随当前规则新增而漂移。
 * 校验/迁移旧档时只能使用对应版本的集合。
 */
// v1（P0）：2 个目的地、4 项升级、16 条发现、3 种作物、6 格田地。
const V1_DESTINATION_IDS = new Set(['near-forest', 'windbell-valley'])
const V1_UPGRADE_IDS = new Set(['plot-5', 'plot-6', 'star', 'windbell-valley'])
const V1_DISCOVERY_IDS = new Set([
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
])
const V1_CROP_IDS = new Set(['sprout', 'gold', 'star'])
// v2（0.2.2）：3 个目的地、固定 11 项升级（plot-5..8 / star / 两条路线 / 4 个装饰）、
// 24 条发现、3 种作物、8 格田地。新增的 plot-9..16、新作物升级不得泄漏进 v2。
const V2_DESTINATION_IDS = new Set(['near-forest', 'windbell-valley', 'firefly-marsh'])
const V2_UPGRADE_IDS = new Set([
  'plot-5', 'plot-6', 'plot-7', 'plot-8',
  'star', 'windbell-valley', 'firefly-marsh',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
])
const V2_DISCOVERY_IDS = new Set([
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
  'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
  'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
])
const V2_CROP_IDS = new Set(['sprout', 'gold', 'star'])
// v3（0.2.4 冻结）：3 个目的地、22 项升级（12 扩建 + 4 作物 + 2 路线 + 4 装饰）、
// 24 条发现、6 种作物、16 格田地。这里必须用字面量，不能随 3A 新内容漂移。
const V3_DESTINATION_IDS = new Set(['near-forest', 'windbell-valley', 'firefly-marsh'])
const V3_UPGRADE_IDS = new Set([
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass', 'windbell-valley', 'firefly-marsh',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
])
const V3_DISCOVERY_IDS = new Set([
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
  'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
  'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
])
const V3_CROP_IDS = new Set(['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass'])
// v4（3A 冻结）：4 个目的地、23 项升级、32 条发现、6 种作物、16 格田地。
// 3B 起不再从当前规则动态生成，避免未来的新 id 泄漏进 v4 校验。
const V4_DESTINATION_IDS = new Set([
  'near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape',
])
const V4_UPGRADE_IDS = new Set([
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass',
  'windbell-valley', 'firefly-marsh', 'wickholm-cape',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
])
const V4_DISCOVERY_IDS = new Set([
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
  'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
  'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
  'wickholm-cape-01', 'wickholm-cape-02', 'wickholm-cape-03', 'wickholm-cape-04',
  'wickholm-cape-05', 'wickholm-cape-06', 'wickholm-cape-07', 'wickholm-cape-08',
])
const V4_CROP_IDS = new Set(['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass'])
// v5（3B 冻结）：4 个目的地、23 项升级、32 条发现、6 种作物、16 格田地。
// 3C-09 新增 Rainbud 之前先冻结这些字面量，确保新作物/新升级不会泄漏进 v5 校验。
const V5_DESTINATION_IDS = new Set([
  'near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape',
])
const V5_UPGRADE_IDS = new Set([
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass',
  'windbell-valley', 'firefly-marsh', 'wickholm-cape',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
])
const V5_DISCOVERY_IDS = new Set([
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
  'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
  'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
  'wickholm-cape-01', 'wickholm-cape-02', 'wickholm-cape-03', 'wickholm-cape-04',
  'wickholm-cape-05', 'wickholm-cape-06', 'wickholm-cape-07', 'wickholm-cape-08',
])
const V5_CROP_IDS = new Set(['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass'])
// v6（3C-09 冻结，3C-12 起为字面量）：4 个目的地、24 项升级、32 条发现、7 种作物、16 格田地。
// 在加入 Ember Spring（v7）之前先固定为字面量：旧 v6 存档/导出必须永远按 4/24/32/7 校验。
const V6_DESTINATION_IDS = new Set([
  'near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape',
])
const V6_UPGRADE_IDS = new Set([
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass', 'rainbud',
  'windbell-valley', 'firefly-marsh', 'wickholm-cape',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
])
const V6_DISCOVERY_IDS = new Set([
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
  'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
  'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
  'wickholm-cape-01', 'wickholm-cape-02', 'wickholm-cape-03', 'wickholm-cape-04',
  'wickholm-cape-05', 'wickholm-cape-06', 'wickholm-cape-07', 'wickholm-cape-08',
])
const V6_CROP_IDS = new Set(['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass', 'rainbud'])
// v7（3C-12 冻结）：5 个目的地、25 项升级、40 条发现、7 种作物、16 格田地。
// 同样使用字面量：不引用任何当前内容或规则常量。
const V7_DESTINATION_IDS = new Set([
  'near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring',
])
const V7_UPGRADE_IDS = new Set([
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass', 'rainbud',
  'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
])
const V7_DISCOVERY_IDS = new Set([
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
  'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
  'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
  'wickholm-cape-01', 'wickholm-cape-02', 'wickholm-cape-03', 'wickholm-cape-04',
  'wickholm-cape-05', 'wickholm-cape-06', 'wickholm-cape-07', 'wickholm-cape-08',
  'ember-spring-01', 'ember-spring-02', 'ember-spring-03', 'ember-spring-04',
  'ember-spring-05', 'ember-spring-06', 'ember-spring-07', 'ember-spring-08',
])
const V7_CROP_IDS = new Set(['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass', 'rainbud'])
// v8（3D-04 当前）：7 个目的地、27 项升级、64 条发现、7 种作物、16 格田地。
// 同样使用字面量：不引用任何当前内容或规则常量。
const V8_DESTINATION_IDS = new Set([
  'near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring',
  'saltmirror-flats', 'highmoor',
])
const V8_UPGRADE_IDS = new Set([
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass', 'rainbud',
  'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring', 'saltmirror-flats', 'highmoor',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
])
const V8_DISCOVERY_IDS = new Set([
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
  'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
  'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
  'wickholm-cape-01', 'wickholm-cape-02', 'wickholm-cape-03', 'wickholm-cape-04',
  'wickholm-cape-05', 'wickholm-cape-06', 'wickholm-cape-07', 'wickholm-cape-08',
  'ember-spring-01', 'ember-spring-02', 'ember-spring-03', 'ember-spring-04',
  'ember-spring-05', 'ember-spring-06', 'ember-spring-07', 'ember-spring-08',
  'saltmirror-flats-01', 'saltmirror-flats-02', 'saltmirror-flats-03', 'saltmirror-flats-04',
  'saltmirror-flats-05', 'saltmirror-flats-06', 'saltmirror-flats-07', 'saltmirror-flats-08',
  'saltmirror-flats-09', 'saltmirror-flats-10', 'saltmirror-flats-11', 'saltmirror-flats-12',
  'highmoor-01', 'highmoor-02', 'highmoor-03', 'highmoor-04',
  'highmoor-05', 'highmoor-06', 'highmoor-07', 'highmoor-08',
  'highmoor-09', 'highmoor-10', 'highmoor-11', 'highmoor-12',
])
const V8_CROP_IDS = new Set(['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass', 'rainbud'])

const CONTENT_BY_VERSION = Object.freeze({
  1: Object.freeze({
    destinations: V1_DESTINATION_IDS,
    upgrades: V1_UPGRADE_IDS,
    discoveries: V1_DISCOVERY_IDS,
    crops: V1_CROP_IDS,
    maxPlots: 6,
    plotsLength: 6,
  }),
  2: Object.freeze({
    destinations: V2_DESTINATION_IDS,
    upgrades: V2_UPGRADE_IDS,
    discoveries: V2_DISCOVERY_IDS,
    crops: V2_CROP_IDS,
    maxPlots: 8,
    plotsLength: 8,
  }),
  3: Object.freeze({
    destinations: V3_DESTINATION_IDS,
    upgrades: V3_UPGRADE_IDS,
    discoveries: V3_DISCOVERY_IDS,
    crops: V3_CROP_IDS,
    maxPlots: 16,
    plotsLength: 16,
  }),
  4: Object.freeze({
    destinations: V4_DESTINATION_IDS,
    upgrades: V4_UPGRADE_IDS,
    discoveries: V4_DISCOVERY_IDS,
    crops: V4_CROP_IDS,
    maxPlots: 16,
    plotsLength: 16,
  }),
  5: Object.freeze({
    destinations: V5_DESTINATION_IDS,
    upgrades: V5_UPGRADE_IDS,
    discoveries: V5_DISCOVERY_IDS,
    crops: V5_CROP_IDS,
    maxPlots: 16,
    plotsLength: 16,
  }),
  6: Object.freeze({
    destinations: V6_DESTINATION_IDS,
    upgrades: V6_UPGRADE_IDS,
    discoveries: V6_DISCOVERY_IDS,
    crops: V6_CROP_IDS,
    maxPlots: 16,
    plotsLength: 16,
  }),
  7: Object.freeze({
    destinations: V7_DESTINATION_IDS,
    upgrades: V7_UPGRADE_IDS,
    discoveries: V7_DISCOVERY_IDS,
    crops: V7_CROP_IDS,
    maxPlots: 16,
    plotsLength: 16,
  }),
  8: Object.freeze({
    destinations: V8_DESTINATION_IDS,
    upgrades: V8_UPGRADE_IDS,
    discoveries: V8_DISCOVERY_IDS,
    crops: V8_CROP_IDS,
    maxPlots: 16,
    plotsLength: 16,
  }),
})

// v1–v4 顶层键冻结（不含 mail）；v5–v8 同一键集，都必须带 mail 并由 isValidMail 校验。
const STATE_KEYS_V1_4 = new Set([
  'schemaVersion', 'createdAt', 'lastSettledAt', 'onboardingDone', 'settings', 'world',
  'session', 'expedition', 'history', 'pendingReport',
])
const STATE_KEYS_V5 = new Set([...STATE_KEYS_V1_4, 'mail'])
const MAIL_KEYS = new Set(['replies', 'nextReplyAt'])
const MAIL_REPLY_KEYS = new Set(['replyId', 'sentAt'])
const WORLD_KEYS = new Set([
  'coins', 'plotCount', 'plots', 'unlockedCrops', 'unlockedDestinations',
  'lastDestinationId', 'purchasedUpgrades', 'discoveries', 'stats',
])
const PLOT_KEYS = new Set(['cropId', 'growthMs', 'lastCropId'])
const STAT_KEYS = ['completedFocusCount', 'earlyFocusCount', 'totalFocusMs', 'totalHarvestGold']
const STAT_KEY_SET = new Set(STAT_KEYS)
const DISCOVERY_RECORD_KEYS = new Set(['firstFoundAt', 'lastFoundAt', 'count'])
const SETTINGS_V1_KEYS = new Set([
  'defaultFocusMin', 'autoBreak', 'autoReplant', 'sound', 'notify', 'showCapsule',
])
const SETTINGS_V2_KEYS = new Set([
  ...SETTINGS_V1_KEYS, 'ambientTrack', 'ambientVolume', 'seasonEffects', 'capsulePos', 'capsuleDock', 'linkDshSession',
])
const SETTINGS_V3_KEYS = new Set([...SETTINGS_V2_KEYS, 'autoSeedRare'])
const SETTINGS_V8_KEYS = new Set([
  ...SETTINGS_V3_KEYS, 'musicTrack', 'musicVolume',
])
const P0_SETTING_FLAGS = ['autoBreak', 'autoReplant', 'sound', 'notify', 'showCapsule']
const V2_SETTING_FLAGS = [...P0_SETTING_FLAGS, 'seasonEffects', 'linkDshSession']
const V3_SETTING_FLAGS = [...V2_SETTING_FLAGS, 'autoSeedRare']
const CAPSULE_POS_KEYS = new Set(['x', 'y'])
const EXPEDITION_KEYS = new Set(['id', 'sessionId', 'destinationId', 'startedAt', 'returnsAt'])
const FOCUS_SESSION_KEYS_V1 = new Set([
  'id', 'kind', 'startedAt', 'plannedMs', 'endsAt', 'pausedAt', 'remainingMs', 'elapsedMs', 'label', 'destinationId',
])
const FOCUS_SESSION_KEYS_V2 = new Set([...FOCUS_SESSION_KEYS_V1, 'flow'])
const BREAK_SESSION_KEYS = new Set([
  'id', 'kind', 'startedAt', 'plannedMs', 'endsAt', 'pausedAt', 'remainingMs', 'elapsedMs',
  'label', 'destinationId', 'afterFocusSessionId',
])
const HISTORY_ENTRY_KEYS_V1 = new Set([
  'id', 'kind', 'startedAt', 'endedAt', 'plannedMs', 'focusedMs', 'status', 'label',
  'destinationId', 'harvest', 'harvestGold', 'discoveries', 'duplicateGold',
])
const HISTORY_ENTRY_KEYS_V2 = new Set([...HISTORY_ENTRY_KEYS_V1, 'flow'])
const HARVEST_ITEM_KEYS = new Set(['cropId', 'name', 'count', 'gold'])
const HISTORY_DISCOVERY_KEYS = new Set(['id', 'title', 'rarity', 'isNew', 'duplicate', 'convertedGold'])
const REPORT_KEYS = new Set(['id', 'createdAt', 'events'])
const REPORT_FOCUS_EVENT_KEYS_V1 = new Set([
  'type', 'sessionId', 'label', 'startedAt', 'endedAt', 'plannedMs', 'focusedMs', 'status',
  'destinationId', 'destinationName', 'harvest', 'harvestGold', 'discoveries', 'duplicateGold',
  'autoBreakMs', 'autoBreakEndsAt',
])
const REPORT_FOCUS_EVENT_KEYS_V2 = new Set([...REPORT_FOCUS_EVENT_KEYS_V1, 'flow'])
const REPORT_HARVEST_EVENT_KEYS = new Set(['type', 'at', 'harvest', 'harvestGold'])
const REPORT_DISCOVERY_KEYS = new Set([
  'id', 'title', 'text', 'rarity', 'destinationId', 'isNew', 'duplicate', 'convertedGold',
])
const ENVELOPE_KEYS = new Set(['format', 'formatVersion', 'appVersion', 'exportedAt', 'state'])
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function dshHome() {
  return process.env.DSH_HOME || join(homedir(), '.dsh')
}

function dataDir() {
  // DSH advertises the active profile directory; when it is absent (for
  // example in a plain Node unit test), fall back to the global DSH home.
  if (process.env.DSH_PROFILE_DIR) return join(process.env.DSH_PROFILE_DIR, 'focus-world')
  if (process.env.DSH_PROFILE) return join(dshHome(), 'profiles', process.env.DSH_PROFILE, 'focus-world')
  return join(dshHome(), 'focus-world')
}

function statePaths() {
  const dir = dataDir()
  return {
    dir,
    state: join(dir, 'state.json'),
    backup: join(dir, 'state.json.bak'),
  }
}

function hasOwn(target, key) {
  return Object.prototype.hasOwnProperty.call(target, key)
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.length > 0
}

function hasOnlyKeys(value, allowed) {
  if (!isPlainObject(value)) return false
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) return false
  }
  return true
}

function isUniqueArray(values) {
  return new Set(values).size === values.length
}

/** 递归（迭代实现，避免深嵌套输入爆栈）拒绝原型污染相关键名。 */
function containsDangerousKeys(value) {
  const stack = [value]
  while (stack.length > 0) {
    const current = stack.pop()
    if (!current || typeof current !== 'object') continue
    if (Array.isArray(current)) {
      for (const item of current) {
        if (item && typeof item === 'object') stack.push(item)
      }
      continue
    }
    for (const key of Object.keys(current)) {
      if (DANGEROUS_KEYS.has(key)) return true
      const child = current[key]
      if (child && typeof child === 'object') stack.push(child)
    }
  }
  return false
}

// ---------------------------------------------------------------------------
// 严格校验（v1 = P0 形状，v2 = 0.2.2 形状，v3 = 0.2.4 冻结形状，v4 = 3A 冻结形状，v5 = 3B 冻结形状，v6 = 3C-09 冻结形状，v7 = 3C-12 冻结形状，v8 = 3D-04 当前形状）
// ---------------------------------------------------------------------------

function isValidPlot(plot, content) {
  if (!isPlainObject(plot) || !hasOnlyKeys(plot, PLOT_KEYS)) return false
  if (plot.cropId !== null && !(typeof plot.cropId === 'string' && content.crops.has(plot.cropId))) return false
  if (plot.lastCropId !== null && !(typeof plot.lastCropId === 'string' && content.crops.has(plot.lastCropId))) return false
  return isFiniteNumber(plot.growthMs) && plot.growthMs >= 0
}

function isValidCapsulePos(value) {
  if (value === null) return true
  if (!isPlainObject(value) || !hasOnlyKeys(value, CAPSULE_POS_KEYS)) return false
  if (Object.keys(value).length !== 2) return false
  return ['x', 'y'].every(key => {
    const coordinate = value[key]
    return typeof coordinate === 'number' && Number.isFinite(coordinate) && coordinate >= 0 && coordinate <= 1
  })
}

/** 贴边停靠状态：null（未贴边）或 'left' / 'right'。 */
function isValidCapsuleDock(value) {
  return value === null || CAPSULE_DOCK_SIDES.includes(value)
}

function isValidSettings(settings, version) {
  if (!isPlainObject(settings)) return false
  const allowed = version === 1
    ? SETTINGS_V1_KEYS
    : version === 2
      ? SETTINGS_V2_KEYS
      : version === V8_STATE_VERSION
        ? SETTINGS_V8_KEYS
        : SETTINGS_V3_KEYS
  if (!hasOnlyKeys(settings, allowed)) return false
  const minutes = settings.defaultFocusMin
  if (!Number.isInteger(minutes) || minutes < MIN_FOCUS_MINUTES || minutes > MAX_FOCUS_MINUTES) return false
  if (version === 1) return P0_SETTING_FLAGS.every(key => typeof settings[key] === 'boolean')
  if (!V2_SETTING_FLAGS.every(key => typeof settings[key] === 'boolean')) return false
  if (typeof settings.ambientTrack !== 'string' || !AMBIENT_TRACKS.includes(settings.ambientTrack)) return false
  if (typeof settings.ambientVolume !== 'number' || !Number.isFinite(settings.ambientVolume)) return false
  if (settings.ambientVolume < 0 || settings.ambientVolume > 1) return false
  if (!isValidCapsulePos(settings.capsulePos)) return false
  // capsuleDock 是 1A 新增字段：0.2.1 的 v2 老档可能没有它，缺省按 null（未贴边）处理。
  // v3/v4 由 v2→v3 迁移补齐该字段，因此必须存在。
  if (version === 2) {
    return !hasOwn(settings, 'capsuleDock') || isValidCapsuleDock(settings.capsuleDock)
  }
  if (!hasOwn(settings, 'capsuleDock') || !isValidCapsuleDock(settings.capsuleDock)) return false
  // autoSeedRare 是 2A 新增字段，v3/v4 必填。
  if (!V3_SETTING_FLAGS.every(key => typeof settings[key] === 'boolean')) return false
  // v8 新增音乐设置：v1–v7 键集不含它们，仍按各自 13 键上限冻结校验。
  if (version === V8_STATE_VERSION) {
    if (typeof settings.musicTrack !== 'string' || !MUSIC_TRACKS.includes(settings.musicTrack)) return false
    if (
      typeof settings.musicVolume !== 'number'
      || !Number.isFinite(settings.musicVolume)
      || settings.musicVolume < 0
      || settings.musicVolume > 1
    ) return false
  }
  return true
}

function isValidWorld(world, version) {
  const content = CONTENT_BY_VERSION[version]
  if (!content) return false
  if (!isPlainObject(world) || !hasOnlyKeys(world, WORLD_KEYS)) return false
  // Normal gameplay only ever produces whole coins. Reject manually edited
  // fractional balances at validation instead of letting float tails reach UI.
  if (!Number.isInteger(world.coins) || world.coins < 0) return false
  if (!Number.isInteger(world.plotCount) || world.plotCount < 1 || world.plotCount > content.maxPlots) return false
  if (!Array.isArray(world.plots) || world.plots.length !== content.plotsLength) return false
  if (!world.plots.every(plot => isValidPlot(plot, content))) return false
  if (!Array.isArray(world.unlockedCrops)) return false
  if (!world.unlockedCrops.every(id => typeof id === 'string' && content.crops.has(id))) return false
  if (!isUniqueArray(world.unlockedCrops)) return false
  if (!Array.isArray(world.unlockedDestinations)) return false
  if (!world.unlockedDestinations.every(id => typeof id === 'string' && content.destinations.has(id))) return false
  if (!isUniqueArray(world.unlockedDestinations)) return false
  if (typeof world.lastDestinationId !== 'string' || !content.destinations.has(world.lastDestinationId)) return false
  if (!Array.isArray(world.purchasedUpgrades)) return false
  if (!world.purchasedUpgrades.every(id => typeof id === 'string' && content.upgrades.has(id))) return false
  if (!isUniqueArray(world.purchasedUpgrades)) return false
  if (!isPlainObject(world.discoveries)) return false
  for (const [id, entry] of Object.entries(world.discoveries)) {
    if (!content.discoveries.has(id)) return false
    if (!isPlainObject(entry) || !hasOnlyKeys(entry, DISCOVERY_RECORD_KEYS)) return false
    if (!isFiniteNumber(entry.firstFoundAt) || !isFiniteNumber(entry.lastFoundAt)) return false
    if (!Number.isInteger(entry.count) || entry.count < 1) return false
  }
  if (!isPlainObject(world.stats) || !hasOnlyKeys(world.stats, STAT_KEY_SET)) return false
  if (!STAT_KEYS.every(key => isFiniteNumber(world.stats[key]) && world.stats[key] >= 0)) return false
  if (!Number.isInteger(world.stats.completedFocusCount) || !Number.isInteger(world.stats.earlyFocusCount)) return false
  return true
}

function isValidFocusSession(session, version) {
  const content = CONTENT_BY_VERSION[version]
  if (!content) return false
  if (!isPlainObject(session) || session.kind !== 'focus') return false
  const allowed = version === 1 ? FOCUS_SESSION_KEYS_V1 : FOCUS_SESSION_KEYS_V2
  if (!hasOnlyKeys(session, allowed)) return false
  // v2/v3/v4 支持 Flowtime；老固定记录可以没有 flow 字段（视为 false）。
  if (version >= 2 && hasOwn(session, 'flow') && typeof session.flow !== 'boolean') return false
  if (!isNonEmptyString(session.id)) return false
  if (!isFiniteNumber(session.startedAt) || !isFiniteNumber(session.elapsedMs) || session.elapsedMs < 0) return false
  if (session.pausedAt !== null && !isFiniteNumber(session.pausedAt)) return false
  if (typeof session.label !== 'string') return false
  if (typeof session.destinationId !== 'string' || !content.destinations.has(session.destinationId)) return false

  const flow = version >= 2 && session.flow === true
  if (flow) {
    // Flowtime：没有 plannedMs/endsAt/remainingMs；elapsedMs 有限且非负。
    return session.plannedMs === null && session.endsAt === null && session.remainingMs === null
  }
  if (!isFiniteNumber(session.plannedMs) || session.plannedMs <= 0) return false
  if (!isFiniteNumber(session.remainingMs) || session.remainingMs < 0) return false
  // 暂停中的固定时长会话 endsAt 为 null（pauseFocus 的 P0 形状）；运行时必须有限。
  if (session.pausedAt != null) return session.endsAt === null
  return isFiniteNumber(session.endsAt)
}

function isValidBreakSession(session) {
  if (!isPlainObject(session) || session.kind !== 'break') return false
  if (!hasOnlyKeys(session, BREAK_SESSION_KEYS)) return false
  if (!isNonEmptyString(session.id)) return false
  if (!isFiniteNumber(session.startedAt) || !isFiniteNumber(session.elapsedMs) || session.elapsedMs < 0) return false
  if (session.pausedAt !== null && !isFiniteNumber(session.pausedAt)) return false
  if (typeof session.label !== 'string') return false
  if (session.destinationId !== null) return false
  if (!isFiniteNumber(session.plannedMs) || session.plannedMs <= 0) return false
  if (!isFiniteNumber(session.remainingMs) || session.remainingMs < 0) return false
  if (!isNonEmptyString(session.afterFocusSessionId)) return false
  if (session.pausedAt != null) return session.endsAt === null
  return isFiniteNumber(session.endsAt)
}

function isValidExpedition(expedition, version) {
  if (expedition === null) return true
  if (!isPlainObject(expedition) || !hasOnlyKeys(expedition, EXPEDITION_KEYS)) return false
  const content = CONTENT_BY_VERSION[version]
  if (!content) return false
  if (!isNonEmptyString(expedition.id) || !isNonEmptyString(expedition.sessionId)) return false
  if (typeof expedition.destinationId !== 'string' || !content.destinations.has(expedition.destinationId)) return false
  if (!isFiniteNumber(expedition.startedAt)) return false
  if (version === 1) return isFiniteNumber(expedition.returnsAt)
  return expedition.returnsAt === null || isFiniteNumber(expedition.returnsAt)
}

function isValidHarvestItems(harvest, version) {
  const content = CONTENT_BY_VERSION[version]
  if (!content) return false
  // 收获条目上限随版本内容冻结：v1 6、v2 8、v3/v4 16；作物 id 也只允许该版本集合。
  if (!Array.isArray(harvest) || harvest.length > content.maxPlots) return false
  return harvest.every(item => {
    if (!isPlainObject(item) || !hasOnlyKeys(item, HARVEST_ITEM_KEYS)) return false
    if (typeof item.cropId !== 'string' || !content.crops.has(item.cropId)) return false
    if (typeof item.name !== 'string') return false
    if (!Number.isInteger(item.count) || item.count < 1) return false
    return isFiniteNumber(item.gold) && item.gold >= 0
  })
}

function isValidDiscoveryFinding(item, content, withText) {
  if (!isPlainObject(item)) return false
  if (!hasOnlyKeys(item, withText ? REPORT_DISCOVERY_KEYS : HISTORY_DISCOVERY_KEYS)) return false
  if (typeof item.id !== 'string' || !content.discoveries.has(item.id)) return false
  if (typeof item.title !== 'string') return false
  if (withText && typeof item.text !== 'string') return false
  if (item.rarity !== 'common' && item.rarity !== 'rare') return false
  if (withText && (typeof item.destinationId !== 'string' || !content.destinations.has(item.destinationId))) return false
  if (typeof item.isNew !== 'boolean' || typeof item.duplicate !== 'boolean') return false
  if (item.isNew === item.duplicate) return false
  return isFiniteNumber(item.convertedGold) && item.convertedGold >= 0
}

function isValidHistoryEntry(entry, version) {
  const content = CONTENT_BY_VERSION[version]
  if (!content) return false
  const allowed = version === 1 ? HISTORY_ENTRY_KEYS_V1 : HISTORY_ENTRY_KEYS_V2
  if (!isPlainObject(entry) || !hasOnlyKeys(entry, allowed)) return false
  if (entry.kind !== 'focus') return false
  if (!isNonEmptyString(entry.id) || typeof entry.label !== 'string') return false
  if (!isFiniteNumber(entry.startedAt) || !isFiniteNumber(entry.endedAt)) return false
  if (entry.status !== 'completed' && entry.status !== 'early') return false
  if (typeof entry.destinationId !== 'string' || !content.destinations.has(entry.destinationId)) return false
  if (!isValidHarvestItems(entry.harvest, version)) return false
  if (!isFiniteNumber(entry.harvestGold) || entry.harvestGold < 0) return false
  if (!Array.isArray(entry.discoveries) || entry.discoveries.length > MAX_SESSION_DISCOVERIES) return false
  if (!entry.discoveries.every(item => isValidDiscoveryFinding(item, content, false))) return false
  if (!isFiniteNumber(entry.duplicateGold) || entry.duplicateGold < 0) return false
  if (!isFiniteNumber(entry.focusedMs) || entry.focusedMs < 0) return false
  if (version >= 2 && hasOwn(entry, 'flow') && typeof entry.flow !== 'boolean') return false
  const flow = version >= 2 && entry.flow === true
  if (flow) return entry.plannedMs === null
  return isFiniteNumber(entry.plannedMs) && entry.plannedMs >= 0
}

function isValidReportEvent(event, version) {
  const content = CONTENT_BY_VERSION[version]
  if (!content) return false
  if (!isPlainObject(event)) return false
  if (event.type === 'harvest') {
    if (!hasOnlyKeys(event, REPORT_HARVEST_EVENT_KEYS)) return false
    if (!isFiniteNumber(event.at)) return false
    if (!isValidHarvestItems(event.harvest, version)) return false
    return isFiniteNumber(event.harvestGold) && event.harvestGold >= 0
  }
  if (event.type !== 'focus') return false
  if (!hasOnlyKeys(event, version === 1 ? REPORT_FOCUS_EVENT_KEYS_V1 : REPORT_FOCUS_EVENT_KEYS_V2)) return false
  if (!isNonEmptyString(event.sessionId) || typeof event.label !== 'string') return false
  if (!isFiniteNumber(event.startedAt) || !isFiniteNumber(event.endedAt)) return false
  if (event.status !== 'completed' && event.status !== 'early') return false
  if (typeof event.destinationId !== 'string' || !content.destinations.has(event.destinationId)) return false
  if (typeof event.destinationName !== 'string') return false
  if (!isValidHarvestItems(event.harvest, version)) return false
  if (!isFiniteNumber(event.harvestGold) || event.harvestGold < 0) return false
  if (!Array.isArray(event.discoveries) || event.discoveries.length > MAX_SESSION_DISCOVERIES) return false
  if (!event.discoveries.every(item => isValidDiscoveryFinding(item, content, true))) return false
  if (!isFiniteNumber(event.duplicateGold) || event.duplicateGold < 0) return false
  if (!isFiniteNumber(event.focusedMs) || event.focusedMs < 0) return false
  if (event.autoBreakMs !== null && !(isFiniteNumber(event.autoBreakMs) && event.autoBreakMs >= 0)) return false
  if (event.autoBreakEndsAt !== null && !isFiniteNumber(event.autoBreakEndsAt)) return false
  if (version >= 2 && hasOwn(event, 'flow') && typeof event.flow !== 'boolean') return false
  const flow = version >= 2 && event.flow === true
  if (flow) return event.plannedMs === null
  return isFiniteNumber(event.plannedMs) && event.plannedMs >= 0
}

function isValidReport(report, version) {
  if (report === null) return true
  if (!isPlainObject(report) || !hasOnlyKeys(report, REPORT_KEYS)) return false
  if (!isNonEmptyString(report.id) || !isFiniteNumber(report.createdAt)) return false
  if (!Array.isArray(report.events) || report.events.length > MAX_REPORT_EVENTS) return false
  return report.events.every(event => isValidReportEvent(event, version))
}

/**
 * 3B v5 顶层 mail 的严格校验：
 * - 恰为 { replies, nextReplyAt }；每条回复恰为 { replyId, sentAt }，不存 letterId 副本。
 * - replies 最多 4 条，按信序；第 i 条的 replyId 必须属于 MAIL_LETTERS[i]。
 * - sentAt 为有限非负数，随序列非递减。
 * - 无回复时 nextReplyAt 必须为 null；有回复时为有限数且 >= 最后一条 sentAt。
 */
function isValidMail(mail) {
  if (!isPlainObject(mail) || !hasOnlyKeys(mail, MAIL_KEYS)) return false
  if (Object.keys(mail).length !== MAIL_KEYS.size) return false
  const { replies, nextReplyAt } = mail
  if (!Array.isArray(replies) || replies.length > MAIL_LETTERS.length) return false
  let lastSentAt = -Infinity
  for (let index = 0; index < replies.length; index += 1) {
    const item = replies[index]
    const letter = MAIL_LETTERS[index]
    if (!isPlainObject(item) || !hasOnlyKeys(item, MAIL_REPLY_KEYS)) return false
    if (Object.keys(item).length !== MAIL_REPLY_KEYS.size) return false
    if (typeof item.replyId !== 'string' || !letter.replies.some(reply => reply.id === item.replyId)) return false
    if (!isFiniteNumber(item.sentAt) || item.sentAt < 0 || item.sentAt < lastSentAt) return false
    lastSentAt = item.sentAt
  }
  if (replies.length === 0) return nextReplyAt === null
  return isFiniteNumber(nextReplyAt) && nextReplyAt >= lastSentAt
}

function isValidStateWithVersion(value, version) {
  if (!CONTENT_BY_VERSION[version]) return false
  // v5–v8 共用同一顶层键集（v6–v8 不新增任何 state 字段，只扩展内容 id）。
  const stateKeys = version >= V5_STATE_VERSION ? STATE_KEYS_V5 : STATE_KEYS_V1_4
  if (!isPlainObject(value) || !hasOnlyKeys(value, stateKeys)) return false
  if (value.schemaVersion !== version) return false
  if (!isFiniteNumber(value.createdAt) || !isFiniteNumber(value.lastSettledAt)) return false
  if (typeof value.onboardingDone !== 'boolean') return false
  if (!isValidSettings(value.settings, version)) return false
  if (!isValidWorld(value.world, version)) return false
  if (!(value.session === null || isValidFocusSession(value.session, version) || isValidBreakSession(value.session))) {
    return false
  }
  if (!isValidExpedition(value.expedition, version)) return false
  if (!Array.isArray(value.history) || value.history.length > HISTORY_LIMIT) return false
  if (!value.history.every(entry => isValidHistoryEntry(entry, version))) return false
  if (!isValidReport(value.pendingReport, version)) return false
  if (version >= V5_STATE_VERSION) {
    if (!isValidMail(value.mail)) return false
    // 回过信就必然见过阿汐；发现不会被移除（除非重置/导入别的档）。
    if (value.mail.replies.length > 0 && !value.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID]) return false
  }
  return true
}

function isValidStateV1(value) {
  return isValidStateWithVersion(value, LEGACY_STATE_VERSION)
}

/** 历史 v2（0.2.2）状态：只按冻结的 v2 内容校验。 */
function isValidStateV2(value) {
  return isValidStateWithVersion(value, V2_STATE_VERSION)
}

/** 历史 v3（0.2.4）状态：只按冻结的 v3 内容校验（不接受 3A 新 id）。 */
function isValidStateV3(value) {
  return isValidStateWithVersion(value, V3_STATE_VERSION)
}

/** 历史 v4（3A）状态的显式校验（冻结，不含 mail）。 */
function isValidStateV4(value) {
  return isValidStateWithVersion(value, V4_STATE_VERSION)
}

/** 历史 v5（3B）状态的显式校验：固定按 v5 内容校验，不接受 v6 的 rainbud 或 v7 的 Ember Spring。 */
function isValidStateV5(value) {
  return isValidStateWithVersion(value, V5_STATE_VERSION)
}

/** 历史 v6（3C-09）状态的显式校验：固定按 v6 内容校验，不接受 Ember Spring（v7）。 */
function isValidStateV6(value) {
  return isValidStateWithVersion(value, V6_STATE_VERSION)
}

/** 历史 v7（3C-12）状态的显式校验（冻结，不接受 Saltmirror / Highmoor / 音乐设置）。 */
function isValidStateV7(value) {
  return isValidStateWithVersion(value, V7_STATE_VERSION)
}

/** 当前 v8（3D-04）状态的显式校验。 */
function isValidStateV8(value) {
  return isValidStateWithVersion(value, V8_STATE_VERSION)
}

/** 当前版本的完整状态（isValidStateV8 的当前版本别名）。 */
function isValidState(value) {
  return isValidStateWithVersion(value, STATE_VERSION)
}

function emptyPlot() {
  return { cropId: null, growthMs: 0, lastCropId: null }
}

/**
 * P0（v1）→ 0.2.2（v2）：保留所有用户数据，只补 v2 设置、补 2 个空地块、升级版本号。
 * 目标始终是真实的 v2 形状（8 格、无 autoSeedRare），不随当前 MAX_PLOT_COUNT 变化。
 */
function migrateV1ToV2(v1) {
  const missingPlots = CONTENT_BY_VERSION[2].plotsLength - v1.world.plots.length
  return {
    schemaVersion: 2,
    createdAt: v1.createdAt,
    lastSettledAt: v1.lastSettledAt,
    onboardingDone: v1.onboardingDone,
    settings: {
      defaultFocusMin: v1.settings.defaultFocusMin,
      autoBreak: v1.settings.autoBreak,
      autoReplant: v1.settings.autoReplant,
      sound: v1.settings.sound,
      notify: v1.settings.notify,
      showCapsule: v1.settings.showCapsule,
      ambientTrack: DEFAULT_SETTINGS.ambientTrack,
      ambientVolume: DEFAULT_SETTINGS.ambientVolume,
      seasonEffects: DEFAULT_SETTINGS.seasonEffects,
      capsulePos: DEFAULT_SETTINGS.capsulePos,
      capsuleDock: DEFAULT_SETTINGS.capsuleDock,
      linkDshSession: DEFAULT_SETTINGS.linkDshSession,
    },
    world: {
      coins: v1.world.coins,
      plotCount: v1.world.plotCount,
      plots: [
        ...v1.world.plots.map(plot => ({
          cropId: plot.cropId,
          growthMs: plot.growthMs,
          lastCropId: plot.lastCropId,
        })),
        ...Array.from({ length: Math.max(0, missingPlots) }, emptyPlot),
      ],
      unlockedCrops: [...v1.world.unlockedCrops],
      unlockedDestinations: [...v1.world.unlockedDestinations],
      lastDestinationId: v1.world.lastDestinationId,
      purchasedUpgrades: [...v1.world.purchasedUpgrades],
      discoveries: structuredClone(v1.world.discoveries),
      stats: { ...v1.world.stats },
    },
    session: v1.session === null ? null : structuredClone(v1.session),
    expedition: v1.expedition === null ? null : structuredClone(v1.expedition),
    history: structuredClone(v1.history),
    pendingReport: v1.pendingReport === null ? null : structuredClone(v1.pendingReport),
  }
}

/**
 * v2（0.2.2）→ v3（2A）：8 → 16 格补空地块；保留 plotCount、已购升级、金币、发现、
 * 会话/探险/历史/报告/统计等全部用户数据；补 autoSeedRare:false 与缺失的 capsuleDock
 * 等 v2 设置默认值。不会给旧档添加新作物或新升级。
 */
function migrateV2ToV3(v2) {
  const missingPlots = CONTENT_BY_VERSION[3].plotsLength - v2.world.plots.length
  const settings = v2.settings
  return {
    schemaVersion: 3,
    createdAt: v2.createdAt,
    lastSettledAt: v2.lastSettledAt,
    onboardingDone: v2.onboardingDone,
    settings: {
      defaultFocusMin: settings.defaultFocusMin,
      autoBreak: settings.autoBreak,
      autoReplant: settings.autoReplant,
      autoSeedRare: DEFAULT_SETTINGS.autoSeedRare,
      sound: settings.sound,
      notify: settings.notify,
      showCapsule: settings.showCapsule,
      ambientTrack: settings.ambientTrack,
      ambientVolume: settings.ambientVolume,
      seasonEffects: settings.seasonEffects,
      capsulePos: settings.capsulePos === null
        ? null
        : { x: settings.capsulePos.x, y: settings.capsulePos.y },
      // 0.2.1 的 v2 老档可能没有 capsuleDock，按默认值 null（未贴边）补齐。
      capsuleDock: hasOwn(settings, 'capsuleDock') ? settings.capsuleDock : DEFAULT_SETTINGS.capsuleDock,
      linkDshSession: settings.linkDshSession,
    },
    world: {
      coins: v2.world.coins,
      plotCount: v2.world.plotCount,
      plots: [
        ...v2.world.plots.map(plot => ({
          cropId: plot.cropId,
          growthMs: plot.growthMs,
          lastCropId: plot.lastCropId,
        })),
        ...Array.from({ length: Math.max(0, missingPlots) }, emptyPlot),
      ],
      unlockedCrops: [...v2.world.unlockedCrops],
      unlockedDestinations: [...v2.world.unlockedDestinations],
      lastDestinationId: v2.world.lastDestinationId,
      purchasedUpgrades: [...v2.world.purchasedUpgrades],
      discoveries: structuredClone(v2.world.discoveries),
      stats: { ...v2.world.stats },
    },
    session: v2.session === null ? null : structuredClone(v2.session),
    expedition: v2.expedition === null ? null : structuredClone(v2.expedition),
    history: structuredClone(v2.history),
    pendingReport: v2.pendingReport === null ? null : structuredClone(v2.pendingReport),
  }
}

/**
 * v3（0.2.4）→ v4（3A）：仅深拷贝并把 schemaVersion 改为 4，其它字段完全不变。
 * 不补新设置、不授予新路线/发现/作物，也不改动会话/探险/历史/报告。
 */
function migrateV3ToV4(v3) {
  const next = structuredClone(v3)
  next.schemaVersion = 4
  return next
}

/**
 * v4（3A）→ v5（3B）：深拷贝 + schemaVersion: 5 + 空 mail。
 * 其余字段（设置/世界/会话/探险/历史/报告）逐字节形状不变；不授予发现/升级/回信。
 */
function migrateV4ToV5(v4) {
  const next = structuredClone(v4)
  next.schemaVersion = 5
  next.mail = { replies: [], nextReplyAt: null }
  return next
}

/**
 * v5（3B）→ v6（3C-09）：仅深拷贝并把 schemaVersion 改为 6，其它字段（含 mail）完全不变。
 * 不授予新作物/新升级/发现/回信，也不补任何字段。
 */
function migrateV5ToV6(v5) {
  const next = structuredClone(v5)
  next.schemaVersion = 6
  return next
}

/**
 * v6（3C-09）→ v7（3C-12）：仅深拷贝并把 schemaVersion 改为 7，其它字段完全不变。
 * 不授予 Ember Spring 的路线/发现/新内容，也不补任何字段。
 */
function migrateV6ToV7(v6) {
  const next = structuredClone(v6)
  next.schemaVersion = 7
  return next
}

/**
 * v7（3C-12）→ v8（3D-04）：仅深拷贝 + schemaVersion: 8 + 在 settings 补
 * musicTrack:'off' / musicVolume:0.25（若缺失）。其余字段（设置/世界/会话/探险/
 * 历史/报告/mail）完全不变；不授予新区域、路线、发现或升级，不补任何其他字段。
 */
function migrateV7ToV8(v7) {
  const next = structuredClone(v7)
  next.schemaVersion = 8
  if (!hasOwn(next.settings, 'musicTrack')) next.settings.musicTrack = DEFAULT_SETTINGS.musicTrack
  if (!hasOwn(next.settings, 'musicVolume')) next.settings.musicVolume = DEFAULT_SETTINGS.musicVolume
  return next
}

/**
 * 校验任意来源的状态：v1 → v2 → v3 → v4 → v5 → v6 → v7 → v8；v2 → … → v8；
 * v3 → … → v8；v4 → v5 → v6 → v7 → v8；v5 → v6 → v7 → v8；v6 → v7 → v8；
 * v7 → v8；有效 v8 原样返回（深拷贝）；其余拒绝。
 * 返回值 migratedFrom 为原版本（1 / 2 / 3 / 4 / 5 / 6 / 7 / 8）。
 * @param {unknown} value - 候选状态。
 * @returns {{ok: true, state: object, migratedFrom: 1|2|3|4|5|6|7|8} | {ok: false}} 结果。
 */
function validateAndMigrateState(value) {
  if (!isPlainObject(value)) return { ok: false }
  if (value.schemaVersion === LEGACY_STATE_VERSION) {
    if (!isValidStateV1(value)) return { ok: false }
    return {
      ok: true,
      state: migrateV7ToV8(migrateV6ToV7(migrateV5ToV6(migrateV4ToV5(migrateV3ToV4(migrateV2ToV3(migrateV1ToV2(value))))))),
      migratedFrom: LEGACY_STATE_VERSION,
    }
  }
  if (value.schemaVersion === V2_STATE_VERSION) {
    if (!isValidStateV2(value)) return { ok: false }
    return {
      ok: true,
      state: migrateV7ToV8(migrateV6ToV7(migrateV5ToV6(migrateV4ToV5(migrateV3ToV4(migrateV2ToV3(value)))))),
      migratedFrom: V2_STATE_VERSION,
    }
  }
  if (value.schemaVersion === V3_STATE_VERSION) {
    if (!isValidStateV3(value)) return { ok: false }
    return {
      ok: true,
      state: migrateV7ToV8(migrateV6ToV7(migrateV5ToV6(migrateV4ToV5(migrateV3ToV4(value))))),
      migratedFrom: V3_STATE_VERSION,
    }
  }
  if (value.schemaVersion === V4_STATE_VERSION) {
    if (!isValidStateV4(value)) return { ok: false }
    return {
      ok: true,
      state: migrateV7ToV8(migrateV6ToV7(migrateV5ToV6(migrateV4ToV5(value)))),
      migratedFrom: V4_STATE_VERSION,
    }
  }
  if (value.schemaVersion === V5_STATE_VERSION) {
    if (!isValidStateV5(value)) return { ok: false }
    return {
      ok: true,
      state: migrateV7ToV8(migrateV6ToV7(migrateV5ToV6(value))),
      migratedFrom: V5_STATE_VERSION,
    }
  }
  if (value.schemaVersion === V6_STATE_VERSION) {
    if (!isValidStateV6(value)) return { ok: false }
    return { ok: true, state: migrateV7ToV8(migrateV6ToV7(value)), migratedFrom: V6_STATE_VERSION }
  }
  if (value.schemaVersion === V7_STATE_VERSION) {
    if (!isValidStateV7(value)) return { ok: false }
    return { ok: true, state: migrateV7ToV8(value), migratedFrom: V7_STATE_VERSION }
  }
  if (value.schemaVersion === V8_STATE_VERSION) {
    if (!isValidStateV8(value)) return { ok: false }
    return { ok: true, state: structuredClone(value), migratedFrom: V8_STATE_VERSION }
  }
  return { ok: false }
}

// ---------------------------------------------------------------------------
// 存档导出 / 导入（纯逻辑）
// ---------------------------------------------------------------------------

function compactStamp(now = Date.now()) {
  const date = new Date(now)
  const pad = (value, width = 2) => String(value).padStart(width, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

function formatFileStamp(now = Date.now()) {
  const date = new Date(now)
  const pad = (value, width = 2) => String(value).padStart(width, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`
}

/** 导出 envelope（不含无关内容；文件格式稳定，不随界面变化）。 */
function buildExportEnvelope(state, now = Date.now()) {
  const current = Number.isFinite(Number(now)) ? Number(now) : Date.now()
  return {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date(current).toISOString(),
    state,
  }
}

/** 严格校验导入 envelope（只接受 formatVersion 1 的 focus-world-save）。 */
function validateImportEnvelope(value) {
  if (!hasOnlyKeys(value, ENVELOPE_KEYS)) return { ok: false, error: 'invalid-import' }
  if (value.format !== EXPORT_FORMAT || value.formatVersion !== EXPORT_FORMAT_VERSION) {
    return { ok: false, error: 'invalid-import' }
  }
  if (!isNonEmptyString(value.appVersion)) return { ok: false, error: 'invalid-import' }
  if (typeof value.exportedAt !== 'string' || !Number.isFinite(Date.parse(value.exportedAt))) {
    return { ok: false, error: 'invalid-import' }
  }
  if (!hasOwn(value, 'state')) return { ok: false, error: 'invalid-import' }
  if (containsDangerousKeys(value.state)) return { ok: false, error: 'invalid-import' }
  const result = validateAndMigrateState(value.state)
  if (!result.ok) return { ok: false, error: 'invalid-import' }
  return { ok: true, state: result.state, migratedFrom: result.migratedFrom }
}

/** 解析并校验导入文本；纯函数，供路由与测试共用。 */
function parseImportText(text) {
  if (typeof text !== 'string') return { ok: false, error: 'invalid-import' }
  if (Buffer.byteLength(text, 'utf8') > MAX_IMPORT_BYTES) return { ok: false, error: 'import-too-large' }
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  let parsed
  try {
    parsed = JSON.parse(source)
  } catch {
    return { ok: false, error: 'invalid-import' }
  }
  return validateImportEnvelope(parsed)
}

/**
 * 有大小上限地读取导入请求体。超限时尽快停止读取，不把超大请求读进内存。
 * @param {Request} request - fetch 风格请求。
 * @param {number} [limitBytes] - 上限字节数。
 * @returns {Promise<{ok: true, text: string} | {ok: false, error: 'import-too-large'|'invalid-import'}>} 结果。
 */
async function readImportText(request, limitBytes = MAX_IMPORT_BYTES) {
  let declared
  try {
    declared = request.headers.get('content-length')
  } catch {
    declared = null
  }
  if (declared !== null) {
    const size = Number(declared)
    if (Number.isFinite(size) && size > limitBytes) return { ok: false, error: 'import-too-large' }
  }
  let bytes
  try {
    if (!request.body) {
      bytes = new Uint8Array(0)
    } else {
      const reader = request.body.getReader()
      const chunks = []
      let total = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value) continue
        total += value.byteLength
        if (total > limitBytes) {
          try { await reader.cancel() } catch { /* best effort */ }
          return { ok: false, error: 'import-too-large' }
        }
        chunks.push(value)
      }
      bytes = new Uint8Array(total)
      let offset = 0
      for (const chunk of chunks) {
        bytes.set(chunk, offset)
        offset += chunk.byteLength
      }
    }
  } catch {
    return { ok: false, error: 'invalid-import' }
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return { ok: true, text }
  } catch {
    return { ok: false, error: 'invalid-import' }
  }
}

// ---------------------------------------------------------------------------
// 资产解析
// ---------------------------------------------------------------------------

/** 资产 MIME（仅 svg/wav/ogg）；名字不合法时返回 null。 */
function assetContentType(name) {
  if (typeof name !== 'string') return null
  const match = ASSET_NAME.exec(name)
  if (!match) return null
  return ASSET_TYPES[match[1]] || null
}

/**
 * 解析资产名到 assets 目录内的真实文件；仅允许 `^[a-z0-9-]+\.(svg|wav|ogg)$`。
 * @param {string} name - 资产文件名。
 * @param {string} [dir] - 资产目录（测试可注入）。
 * @param {number} [maxBytes] - 单文件大小上限。
 * @returns {string|null} 绝对路径或 null。
 */
function resolveAsset(name, dir = ASSETS_DIR, maxBytes = MAX_ASSET_BYTES) {
  if (typeof name !== 'string' || !ASSET_NAME.test(name)) return null
  const target = resolve(dir, name)
  const rel = relative(dir, target)
  if (rel.startsWith('..') || rel.includes(`..${sep}`) || rel === '' || rel.includes(sep)) return null
  if (!existsSync(target)) return null
  try {
    const stat = statSync(target)
    if (!stat.isFile() || stat.size > maxBytes) return null
  } catch {
    return null
  }
  return target
}

// ---------------------------------------------------------------------------
// 持久化（含 v1 迁移备份 / 导入前置备份）
// ---------------------------------------------------------------------------

function serializeJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`
}

/**
 * 写一个受校验的备份文件：先写同目录临时文件并 fsync，再 rename 到唯一
 * 目标名，最后读回比对字节并解析。任何一步失败都会抛出，且不留下目标文件。
 * @param {string} file - 目标文件（调用方保证尚不存在）。
 * @param {object} value - 要写入的状态。
 * @returns {string} 已校验的文件路径。
 */
function writeJsonFileVerified(file, value) {
  const content = serializeJson(value)
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  let fd
  let renamed = false
  try {
    fd = openSync(tmp, 'w')
    writeFileSync(fd, content, 'utf8')
    fsyncSync(fd)
    closeSync(fd)
    fd = undefined
    renameSync(tmp, file)
    renamed = true
    const written = readFileSync(file, 'utf8')
    if (written !== content) throw new Error('backup byte verification failed')
    JSON.parse(written)
    return file
  } catch (error) {
    if (fd !== undefined) {
      try { closeSync(fd) } catch { /* already closed */ }
    }
    try { unlinkSync(tmp) } catch { /* temp may never have been created */ }
    if (renamed) {
      try { unlinkSync(file) } catch { /* nothing more we can do */ }
    }
    throw error
  }
}

function uniqueBackupPath(dir, prefix, now) {
  const stamp = formatFileStamp(now)
  for (let sequence = 0; sequence < 1000; sequence += 1) {
    const candidate = join(dir, `${prefix}${stamp}-${String(sequence).padStart(3, '0')}.json`)
    if (!existsSync(candidate)) return candidate
  }
  return join(dir, `${prefix}${stamp}-${Date.now()}.json`)
}

/** 写 <原版本> 状态副本（在任何覆盖发生之前调用）；成功返回路径。 */
function writeMigrationSafetyCopy(original, version, now = Date.now()) {
  const paths = statePaths()
  mkdirSync(paths.dir, { recursive: true })
  const file = uniqueBackupPath(paths.dir, `state.v${version}-`, now)
  return writeJsonFileVerified(file, original)
}

function pruneBackups(dir, pattern, keep) {
  try {
    const names = readdirSync(dir).filter(name => pattern.test(name)).sort()
    const excess = names.length - keep
    for (let index = 0; index < excess; index += 1) {
      try {
        unlinkSync(join(dir, names[index]))
      } catch {
        // Pruning is housekeeping only; never fail an import over it.
      }
    }
  } catch {
    // Ignore unreadable directories.
  }
}

/** 导入前把当前存档写成带时间戳的前置备份，保留最近 3 份，避免无限增长。 */
function writePreImportBackup(currentState, now = Date.now()) {
  const paths = statePaths()
  mkdirSync(paths.dir, { recursive: true })
  const file = uniqueBackupPath(paths.dir, 'state.pre-import-', now)
  writeJsonFileVerified(file, currentState)
  pruneBackups(paths.dir, /^state\.pre-import-.*\.json$/, PRE_IMPORT_BACKUP_KEEP)
  return file
}

/**
 * 读取存档。解析失败或结构非法时尝试 .bak；若是首次运行则创建新存档。
 * 不静默清空：损坏文件会另存为 state.corrupt-<time>.json 供排查。
 * v1–v7 存档会先写 state.v<原版本>-<时间>.json 安全副本，再迁移成 v8 返回；
 * 安全副本写失败时抛出，拒绝加载迁移后的状态（原文件保持不动）。
 * @returns {{ state: object, loadedFrom: string, migratedFrom: number|null }}
 */
function loadState() {
  const paths = statePaths()
  mkdirSync(paths.dir, { recursive: true })
  for (const [kind, file] of [['state', paths.state], ['backup', paths.backup]]) {
    if (!existsSync(file)) continue
    let parsed
    try {
      parsed = JSON.parse(readFileSync(file, 'utf8'))
    } catch (error) {
      console.warn(`[focus-world] failed to parse state file: ${kind}: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (parsed !== undefined) {
      const result = validateAndMigrateState(parsed)
      if (result.ok) {
        if (typeof result.migratedFrom === 'number' && result.migratedFrom < STATE_VERSION) {
          // Mandatory: if the verified copy cannot be written, refuse to load
          // the migrated state. Throwing here leaves the original old-version file
          // untouched on disk instead of risking a migration without backup.
          const copy = writeMigrationSafetyCopy(parsed, result.migratedFrom)
          console.info(`[focus-world] migrated v${result.migratedFrom} state (${kind}); safety copy at ${copy}`)
        }
        return { state: result.state, loadedFrom: kind, migratedFrom: result.migratedFrom }
      }
      console.warn(`[focus-world] ignoring invalid state file: ${kind}`)
    }
    if (kind === 'state') {
      // Move a broken primary file aside so the next save does not overwrite
      // a still-valid .bak with it. Best-effort; never block plugin startup.
      try {
        renameSync(file, join(paths.dir, `state.corrupt-${Date.now()}.json`))
      } catch {
        // Keep going with backup/new state.
      }
    }
  }
  return { state: createInitialState(Date.now()), loadedFrom: 'new', migratedFrom: null }
}

/**
 * 把主档当前字节原子地写成 .bak：读主档 → 同目录临时文件 → fsync → rename。
 * 失败时清理临时文件并抛出，由调用方决定降级或中止。
 * @param {string} source - 当前主档路径。
 * @param {string} backup - .bak 目标路径。
 */
function writeBackupAtomically(source, backup) {
  const bytes = readFileSync(source)
  // A directory at the backup path can never be replaced by rename; fail
  // before creating a temp file (also avoids transient Windows cleanup flakes).
  try {
    if (statSync(backup).isDirectory()) throw new Error(`backup target is a directory: ${backup}`)
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
  const tmpBackup = `${backup}.${process.pid}.${Date.now()}.tmp`
  let fd
  try {
    fd = openSync(tmpBackup, 'w')
    writeFileSync(fd, bytes)
    fsyncSync(fd)
    closeSync(fd)
    fd = undefined
    renameSync(tmpBackup, backup)
  } catch (error) {
    if (fd !== undefined) {
      try { closeSync(fd) } catch { /* already closed */ }
    }
    try { unlinkSync(tmpBackup) } catch { /* temp may never have been created or was renamed */ }
    throw error
  }
}

/**
 * 原子落盘：先写临时文件，再替换正式文件；成功解析过的旧档在替换前原子地留一份 .bak。
 * @param {object} state - 要保存的状态。
 * @param {{requireBackup?: boolean}} [options] - requireBackup 为 true 时，若主档存在而 .bak 写入失败，会在替换主档前中止并抛出。
 */
function saveState(state, options = {}) {
  const requireBackup = options.requireBackup === true
  const paths = statePaths()
  mkdirSync(paths.dir, { recursive: true })
  const tmp = join(paths.dir, `state.${process.pid}.${Date.now()}.tmp`)
  const content = serializeJson(state)
  let fd
  try {
    fd = openSync(tmp, 'w')
    writeFileSync(fd, content, 'utf8')
    fsyncSync(fd)
    closeSync(fd)
    fd = undefined
    if (existsSync(paths.state)) {
      try {
        // .bak 内容语义仍是“本次覆盖前的主档字节”，只是改为临时文件 + fsync + rename 原子替换。
        writeBackupAtomically(paths.state, paths.backup)
      } catch (error) {
        if (requireBackup) throw error
        console.warn('[focus-world] .bak update failed (save continues):', error instanceof Error ? error.message : String(error))
      }
    }
    renameSync(tmp, paths.state)
  } finally {
    if (fd !== undefined) {
      try { closeSync(fd) } catch { /* already closed */ }
    }
    try { unlinkSync(tmp) } catch { /* renamed or never created */ }
  }
}

// ---------------------------------------------------------------------------
// HTTP 路由辅助
// ---------------------------------------------------------------------------

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

const ERROR_MESSAGES = {
  'focus-active': '已经有一轮专注在进行中。',
  'no-active-focus': '现在没有进行中的专注。',
  'no-active-break': '现在没有正在进行的休息。',
  'invalid-minutes': '专注时长需要在 5–120 分钟之间。',
  'invalid-mode': '专注模式不合法。',
  'invalid-destination': '没有这个目的地。',
  'destination-locked': '这个目的地还没有解锁。',
  'plot-unavailable': '这块地还没有解锁。',
  'plot-occupied': '这块地已经种下作物了。',
  'invalid-crop': '没有这种作物。',
  'crop-locked': '这种作物还没有解锁。',
  'insufficient-gold': '金币还不够。',
  'invalid-upgrade': '没有这项解锁。',
  'upgrade-owned': '已经解锁过了。',
  'upgrade-locked': '需要先完成前面的解锁。',
  'discovery-required': '还没遇见解锁它的稀有发现。',
  'insufficient-discoveries': '收集的独特发现还不够。',
  'mail-locked': '这里还没有你的信。',
  'mail-complete': '这些信已经写到了最后一页。',
  'mail-waiting': '回信还在路上，过一阵再来看看。',
  'mail-not-current': '这封信已经不在等你回信了。',
  'invalid-mail-reply': '这封回信没能寄出。',
  'invalid-settings': '设置的值不合法。',
  'invalid-request': '请求格式不正确。',
  'unknown-action': '这个操作不存在。',
  'import-too-large': '导入文件不能超过 512 KiB。',
  'invalid-import': '导入文件格式不正确，或者里面不是有效的专注小世界存档。',
  'import-failed': '导入时保存存档失败，当前存档没有改变。',
  'internal': '小岛暂时出了点问题，请稍后再试。',
}

function errorFor(code) {
  return { code, message: ERROR_MESSAGES[code] || '操作没有完成，请再试一次。' }
}

function clientSnapshot(state, now) {
  return getClientSnapshot(state, now)
}

/**
 * @param {import('node:http').IncomingMessage | Request} request - fetch 风格 Request。
 * @returns {Promise<object>} 解析后的 JSON。
 */
async function readJson(request) {
  try {
    const value = await request.json()
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object')
    return value
  } catch {
    throw new Error('invalid-request')
  }
}

function applyAction(state, action, now) {
  switch (action.type) {
    case 'startFocus':
      return startFocus(state, now, {
        minutes: action.minutes,
        mode: action.mode,
        label: action.label,
        destinationId: action.destinationId,
      })
    case 'pauseFocus': return pauseFocus(state, now)
    case 'resumeFocus': return resumeFocus(state, now)
    case 'endFocusEarly': return endFocusEarly(state, now)
    case 'skipBreak': return skipBreak(state, now)
    case 'plant': return plant(state, now, { plotIndex: action.plotIndex, cropId: action.cropId })
    case 'buyUpgrade': return buyUpgrade(state, now, action.upgradeId)
    case 'updateSettings': return updateSettings(state, action.patch)
    case 'markReportSeen': return markReportSeen(state)
    case 'dismissOnboarding': return dismissOnboarding(state)
    case 'replyMail': return replyMail(state, now, { letterId: action.letterId, replyId: action.replyId })
    default: return { ok: false, error: 'unknown-action' }
  }
}

/**
 * 提交一次导入的固定顺序：先结算新状态并生成快照，再写入并校验旧状态备份，
 * 最后以 requireBackup 模式落盘新状态。任一步抛错时调用方不得替换内存状态。
 * io 参数仅供测试注入故障，不改变正常路径的行为。
 * @param {object} current - 当前内存状态。
 * @param {object} next - 已通过严格校验的新状态。
 * @param {number} now - 结算时间。
 * @param {{backup?: Function, save?: Function}} [io] - 可注入的备份/保存实现。
 * @returns {object} 新状态在 now 时刻的客户端快照。
 */
function prepareImport(current, next, now, io = {}) {
  const backup = io.backup || writePreImportBackup
  const save = io.save || saveState
  settle(next, now)
  const snapshot = clientSnapshot(next, now)
  backup(current, now)
  save(next, { requireBackup: true })
  return snapshot
}

/**
 * Local tool-definition helper. Bare `@deepseek-ai/*` specifiers do not resolve
 * from a linked workspace plugin, so the registry-ready shape is produced here
 * (same shape dsh-branch-studio uses).
 * @param {object} options - tool definition fields.
 * @returns {object} registry-ready definition.
 */
function defineTool(options) {
  return {
    name: options.name,
    description: options.description,
    parameters: options.parameters,
    output: options.output,
    async execute(args, exec) {
      return await options.execute(args, exec)
    },
  }
}

/**
 * Host 插件入口。
 * @param {object} ctx - Cordis 上下文。
 */
export function apply(ctx) {
  mountHost(ctx)
}

/**
 * 挂载 Host 路由与只读工具。`io` 仅用于测试注入时钟与持久化实现；
 * 正常 DSH/Cordis 调用经 apply(ctx) 使用默认值（Date.now / saveState），行为不变。
 * @param {object} ctx - Cordis 上下文。
 * @param {{ now?: () => number, saveState?: (state: object, options?: object) => void }} [io] - 可注入依赖。
 */
export function mountHost(ctx, io = {}) {
  const hooks = io && typeof io === 'object' ? io : {}
  const nowFn = typeof hooks.now === 'function' ? hooks.now : Date.now
  const persist = typeof hooks.saveState === 'function' ? hooks.saveState : saveState

  const loaded = loadState()
  let state = loaded.state
  console.info(`[focus-world] state ready (schema v${state.schemaVersion}) at ${statePaths().state}`)

  // 首次载入/重载时立即给一次时间结算；不安装任何全局计时器，
  // 后续由请求、重启窗口和客户端的到期刷新驱动结算。
  const initialNow = nowFn()
  let lastPersistAt = initialNow
  let unsaved = false
  // 时钟回拨发生时只补写一次：避免回拨期间每 5 秒轮询都尝试写盘，
  // 也避免同一段回拨区间在未落盘状态下被反复重放。
  let rollbackObserved = false
  {
    const changed = settle(state, initialNow)
    // Also restore the primary when we recovered from .bak (the corrupt
    // primary was moved aside), create it on first run, and persist any
    // v1–v7 → v8 migration even when there was nothing to settle.
    const migrated = typeof loaded.migratedFrom === 'number' && loaded.migratedFrom < STATE_VERSION
    if (changed || loaded.loadedFrom !== 'state' || migrated) {
      try {
        persist(state)
      } catch (error) {
        unsaved = true
        // 下一次自动保存窗口立即重试，而不是等满 30s 节流。
        lastPersistAt = 0
        console.warn('[focus-world] initial save failed:', error)
      }
    }
  }

  /**
   * 崩溃一致性模型：只有会改变用户意图/会话状态的操作（action、import、resetSave）
   * 在确认成功前同步落盘；单调时钟下的纯时间推进（settle）是可确定性重放的——
   * 会话的起止时间戳、地块生长与 lastSettledAt 都已在最近一次成功落盘中，下次加载时
   * 按当前时间重放 settle 会得到相同的收获与发现（发现种子由会话 id、目的地与 startedAt
   * 决定）。时钟回拨后这一前提不再成立（重放会提前把未来进度算进旧档），所以检测到
   * 尚未落盘的进度遇到回拨时立即补写一次；成功或失败后都回到 30s 节流，不会轮询写盘。
   * 因此 snapshot/export 的自动保存按 AUTO_SAVE_INTERVAL_MS 节流：即使某次自动保存
   * 失败或进程在两次写入之间退出（时钟未回拨），丢失的也只是可从旧档重放得到的时间
   * 推进，不会丢失或重复奖励。自动保存尝试后（无论成败）都更新 lastPersistAt，避免
   * 每 5 秒轮询重试写盘。
   */
  const autoPersistAfterSettle = now => {
    const rolledBack = now < state.lastSettledAt
    const force = rolledBack && unsaved && !rollbackObserved
    rollbackObserved = rolledBack
    if (!unsaved) return
    // 时钟回拨（now < lastPersistAt）时按一次处理，之后重新按 30s 节流。
    if (!force && now >= lastPersistAt && now - lastPersistAt < AUTO_SAVE_INTERVAL_MS) return
    lastPersistAt = now
    try {
      persist(state)
      unsaved = false
    } catch (error) {
      // 自动落盘失败只降级为 warning：内存里的时间推进与快照/导出结果仍然有效。
      console.warn(
        '[focus-world] auto-save failed (continuing with in-memory state):',
        error instanceof Error ? error.message : String(error),
      )
    }
  }

  const route = handler => async request => {
    try {
      const result = await handler(request)
      // Handlers may return a ready Response (for explicit failures, export
      // envelopes and non-JSON asset responses) or a plain object to wrap as
      // { ok: true }. Export must NOT be wrapped, so it returns a Response.
      if (result instanceof Response) return result
      return json(200, { ok: true, ...result })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (message === 'invalid-request') {
        return json(400, { ok: false, error: errorFor('invalid-request') })
      }
      console.warn('[focus-world] route error:', message)
      return json(500, { ok: false, error: errorFor('internal') })
    }
  }

  const routes = [
    {
      path: '/api/focus-world/snapshot',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: route(async () => {
        const now = nowFn()
        if (settle(state, now)) unsaved = true
        autoPersistAfterSettle(now)
        return { snapshot: clientSnapshot(state, now) }
      }),
    },
    {
      path: '/api/focus-world/action',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: route(async request => {
        const action = await readJson(request)
        if (typeof action.type !== 'string' || !action.type) {
          return json(400, { ok: false, error: errorFor('invalid-request') })
        }
        const now = nowFn()

        if (action.type === 'resetSave') {
          const next = createInitialState(now)
          // 先保存新状态成功，再提交到内存。
          try {
            persist(next)
          } catch (error) {
            throw new Error('reset-save-failed', { cause: error })
          }
          state = next
          lastPersistAt = now
          unsaved = false
          rollbackObserved = false
          return json(200, { ok: true, snapshot: clientSnapshot(state, now) })
        }

        // 动作自身也会 settle；这里先推进一次，确保即使动作被拒绝，
        // 因时间经过而完成的会话也不会丢失结算（结算结果留在内存，由成功提交
        // 或之后的自动保存落盘）。
        if (settle(state, now)) unsaved = true

        // 在克隆上执行动作，只有动作成功且新状态成功落盘后才替换内存状态；
        // 保存失败时不得把该动作的修改留在内存（最多保留上面 settle 的推进）。
        const next = structuredClone(state)
        const result = applyAction(next, action, now)
        if (!result.ok) {
          // 被拒绝的动作不改状态，但动作前的时间推进 + 回拨可能需要补写一次
          // 未落盘进度（正常无回拨时仍遵循 30s 节流）。
          autoPersistAfterSettle(now)
          return json(400, { ok: false, error: errorFor(result.error), done: false })
        }
        try {
          persist(next)
        } catch (error) {
          console.warn(
            '[focus-world] action save failed (action not applied):',
            error instanceof Error ? error.message : String(error),
          )
          // 交给外层 route 统一返回 500 internal；用固定消息包装，避免注入的
          // 保存错误消息恰好为 'invalid-request' 时被外层误判为 400。
          throw new Error('action-save-failed', { cause: error })
        }
        state = next
        lastPersistAt = now
        unsaved = false
        return json(200, { ok: true, snapshot: clientSnapshot(state, now), result })
      }),
    },
    {
      path: '/api/focus-world/export',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: route(async () => {
        const now = nowFn()
        if (settle(state, now)) unsaved = true
        autoPersistAfterSettle(now)
        const body = JSON.stringify(buildExportEnvelope(state, now))
        return new Response(body, {
          status: 200,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'content-disposition': `attachment; filename="focus-world-save-${compactStamp(now)}.json"`,
            'cache-control': 'no-store',
          },
        })
      }),
    },
    {
      path: '/api/focus-world/import',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          const read = await readImportText(request)
          if (!read.ok) {
            const status = read.error === 'import-too-large' ? 413 : 400
            return json(status, { ok: false, error: errorFor(read.error) })
          }
          const parsed = parseImportText(read.text)
          if (!parsed.ok) {
            const status = parsed.error === 'import-too-large' ? 413 : 400
            return json(status, { ok: false, error: errorFor(parsed.error) })
          }

          const now = nowFn()
          const next = parsed.state
          try {
            // A verified timestamped backup of the current state is mandatory;
            // the strict save also aborts if the pre-replace .bak copy fails.
            // Any failure leaves the live state and state.json untouched.
            const snapshot = prepareImport(state, next, now, { save: persist })
            state = next
            lastPersistAt = now
            unsaved = false
            rollbackObserved = false
            return json(200, { ok: true, snapshot })
          } catch (error) {
            console.warn('[focus-world] import failed while replacing state:', error)
            return json(500, { ok: false, error: errorFor('import-failed') })
          }
        } catch (error) {
          console.warn('[focus-world] import route error:', error)
          return json(500, { ok: false, error: errorFor('internal') })
        }
      },
    },
    {
      path: '/api/focus-world/asset',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async request => {
        const url = new URL(request.url)
        const name = url.searchParams.get('name')
        const asset = resolveAsset(name)
        if (!asset) {
          return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })
        }
        try {
          const bytes = readFileSync(asset)
          return new Response(bytes, {
            status: 200,
            headers: {
              'content-type': assetContentType(name),
              'cache-control': 'no-store',
            },
          })
        } catch {
          return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })
        }
      },
    },
  ]

  for (const definition of routes) {
    ctx.effect(() => ctx.connection.fetch.register(definition), `focus-world: ${definition.path}`)
  }

  // Read-only agent tool. It only formats the pure getToolStatus() result from
  // the in-memory state: no settle, no save, no game actions, no labels/history.
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'focus_world_status',
    description: 'Read-only snapshot of the user\'s Focus World island: mode (idle/focus/break), whether the session is paused, whether Flowtime is active, remaining/elapsed seconds, coins, plots, unlocked crops/destinations, journal progress, current (or last) destination, and whether a fixed session is past its end but not yet settled. It never changes the save, never advances time, and never returns task labels, history entries, settings, or file paths.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: value }] },
    async execute() {
      return JSON.stringify(getToolStatus(state, nowFn()))
    },
  })), 'focus-world: tool focus_world_status')

  ctx.effect(() => () => {
    // No timers or subprocesses to release today. Kept as an explicit cleanup
    // point so future additions do not accidentally outlive the plugin.
  }, 'focus-world: cleanup')
}

// Exported for unit-level checks and future maintenance. Not used by DSH itself.
export const __testing = {
  mountHost,
  AUTO_SAVE_INTERVAL_MS,
  statePaths,
  loadState,
  saveState,
  isValidState,
  isValidStateV1,
  isValidStateV2,
  isValidStateV3,
  isValidStateV4,
  isValidStateV5,
  isValidStateV6,
  isValidStateV7,
  isValidStateV8,
  isValidMail,
  validateAndMigrateState,
  migrateV1ToV2,
  migrateV2ToV3,
  migrateV3ToV4,
  migrateV4ToV5,
  migrateV5ToV6,
  migrateV6ToV7,
  migrateV7ToV8,
  validateImportEnvelope,
  parseImportText,
  readImportText,
  buildExportEnvelope,
  resolveAsset,
  assetContentType,
  writeMigrationSafetyCopy,
  writePreImportBackup,
  prepareImport,
  errorFor,
  ERROR_MESSAGES,
  ASSET_NAME,
  ASSET_TYPES,
  MAX_ASSET_BYTES,
  MAX_IMPORT_BYTES,
  STATE_VERSION,
  APP_VERSION,
  EXPORT_FORMAT,
  EXPORT_FORMAT_VERSION,
  PRE_IMPORT_BACKUP_KEEP,
  CONTENT_BY_VERSION,
  STATE_KEYS_V1_4,
  STATE_KEYS_V5,
  MAIL_KEYS,
  MAIL_REPLY_KEYS,
}
