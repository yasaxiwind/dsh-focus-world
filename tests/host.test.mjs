/**
 * 专注小世界 · Host 纯逻辑与路由集成测试（3D-04，schema v8）
 *
 * 运行方式（在 focus-world 目录下）：
 *   node --test tests/host.test.mjs
 *
 * 覆盖：
 * - v1–v7 → v8 迁移与 v1–v8 严格校验（冻结的历史内容集、v3–v7 冻结、autoSeedRare、mail、
 *   Flowtime、历史/报告、原型污染、3C-09 rainbud、3C-12 Ember Spring、3D-04 两区与音乐设置）
 * - 存档导出 envelope、导入 envelope/大小限制、导入失败的原子性（不改变当前存档）
 * - 资产名/MIME/大小限制、目录 containment
 * - loadState/saveState 的 v1–v7 安全副本、.bak 恢复、损坏隔离
 * - 通过假 ctx 调用 apply()：路由注册、只读 agent 工具、action 透传、export/import 路由端到端
 *
 * 不联网、不访问真实 DSH profile（DSH_PROFILE_DIR 指向临时目录并在测试后清理）。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { apply, inject, __testing as T } from '../index.js'
import * as engine from '../lib/engine.js'
import {
  AMBIENT_TRACKS,
  COMPANIONS,
  CROPS,
  CROP_ORDER,
  DEFAULT_SETTINGS,
  DESTINATIONS,
  DESTINATION_ORDER,
  MAIL_REPLY_DELAY_MS,
  MAX_PLOT_COUNT,
  MINUTE_MS,
  MUSIC_TRACKS,
  UPGRADE_ORDER,
} from '../lib/rules.js'
import { DISCOVERIES } from '../lib/discoveries.js'
import { EN_CONTENT } from '../lib/content-en.js'
import {
  MAIL_COMPANION_ID,
  MAIL_KEEPSAKE,
  MAIL_LETTERS,
  MAIL_UNLOCK_DISCOVERY_ID,
} from '../lib/letters.js'

const T0 = 1_800_000_000_000
const MIN = MINUTE_MS
const EMPTY_PLOT = { cropId: null, growthMs: 0, lastCropId: null }

// 冻结的历史内容集（与 index.js CONTENT_BY_VERSION 独立维护，防止漂移）。
const V1_UPGRADE_IDS = ['plot-5', 'plot-6', 'star', 'windbell-valley']
const V1_CROP_IDS = ['sprout', 'gold', 'star']
const V2_DESTINATION_IDS = ['near-forest', 'windbell-valley', 'firefly-marsh']
const V2_UPGRADE_IDS = [
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'star', 'windbell-valley', 'firefly-marsh',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
]
const V2_CROP_IDS = ['sprout', 'gold', 'star']
// 0.2.4（v3）冻结的 3 个目的地、22 项升级、24 条发现、6 种作物、16 格田地。
const V3_DESTINATION_IDS = ['near-forest', 'windbell-valley', 'firefly-marsh']
const V3_UPGRADE_IDS = [
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass', 'windbell-valley', 'firefly-marsh',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
]
const OLD_DISCOVERY_IDS = [
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
  'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
  'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
]
const V3_DISCOVERY_IDS = OLD_DISCOVERY_IDS
const V3_CROP_IDS = ['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass']
const WICKHOLM_DISCOVERY_IDS = [
  'wickholm-cape-01', 'wickholm-cape-02', 'wickholm-cape-03', 'wickholm-cape-04',
  'wickholm-cape-05', 'wickholm-cape-06', 'wickholm-cape-07', 'wickholm-cape-08',
]
// 3A（v4）冻结内容：4 个目的地、23 项升级、32 条发现、6 种作物、16 格田地。
const V4_DESTINATION_IDS = ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape']
const V4_UPGRADE_IDS = [...V3_UPGRADE_IDS, 'wickholm-cape']
const V4_DISCOVERY_IDS = [...OLD_DISCOVERY_IDS, ...WICKHOLM_DISCOVERY_IDS]
const V4_CROP_IDS = [...V3_CROP_IDS]
// 3B（v5）冻结内容：与 v4 同为 4/23/32/6/16，不含 3C-09 的 rainbud。
const V5_DESTINATION_IDS = [...V4_DESTINATION_IDS]
const V5_UPGRADE_IDS = [...V4_UPGRADE_IDS]
const V5_UPGRADE_COUNT = 12 + 4 + 3 + 4
const V5_DISCOVERY_IDS = [...V4_DISCOVERY_IDS]
const V5_CROP_IDS = [...V4_CROP_IDS]
// 3C-09（v6）当前内容：4 个目的地、24 项升级、32 条发现、7 种作物、16 格田地。
const V6_UPGRADE_IDS = [
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass', 'rainbud',
  'windbell-valley', 'firefly-marsh', 'wickholm-cape',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
]
const V6_CROP_IDS = ['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass', 'rainbud']
// 3C-12：v6 冻结集合（4 目的地 / 24 升级 / 32 发现 / 7 作物）显式列出；v7 在其上追加 ember-spring 的三类新 id。
const V6_DESTINATION_IDS = ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape']
const V6_DISCOVERY_IDS = [...OLD_DISCOVERY_IDS, ...WICKHOLM_DISCOVERY_IDS]
const V6_DESTINATION_COUNT = 4
const V6_UPGRADE_COUNT = 12 + 5 + 3 + 4
const V6_DISCOVERY_COUNT = 32
const V6_CROP_COUNT = 7
const EMBER_SPRING_DISCOVERY_IDS = [
  'ember-spring-01', 'ember-spring-02', 'ember-spring-03', 'ember-spring-04',
  'ember-spring-05', 'ember-spring-06', 'ember-spring-07', 'ember-spring-08',
]
const V7_DESTINATION_IDS = [...V6_DESTINATION_IDS, 'ember-spring']
const V7_UPGRADE_IDS = [
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass', 'rainbud',
  'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
]
const V7_DISCOVERY_IDS = [...V6_DISCOVERY_IDS, ...EMBER_SPRING_DISCOVERY_IDS]
const V7_CROP_IDS = [...V6_CROP_IDS]
const SALT_MIRROR_DISCOVERY_IDS = [
  'saltmirror-flats-01', 'saltmirror-flats-02', 'saltmirror-flats-03', 'saltmirror-flats-04',
  'saltmirror-flats-05', 'saltmirror-flats-06', 'saltmirror-flats-07', 'saltmirror-flats-08',
  'saltmirror-flats-09', 'saltmirror-flats-10', 'saltmirror-flats-11', 'saltmirror-flats-12',
]
const HIGHMOOR_DISCOVERY_IDS = [
  'highmoor-01', 'highmoor-02', 'highmoor-03', 'highmoor-04',
  'highmoor-05', 'highmoor-06', 'highmoor-07', 'highmoor-08',
  'highmoor-09', 'highmoor-10', 'highmoor-11', 'highmoor-12',
]
// 3D-04（v8）冻结内容：7 个目的地、27 项升级、64 条发现、7 种作物、16 格田地。
const V7_DESTINATION_COUNT = 5
const V7_UPGRADE_COUNT = 12 + 5 + 4 + 4
const V7_DISCOVERY_COUNT = 40
const V7_CROP_COUNT = 7
const V8_DESTINATION_IDS = [...V7_DESTINATION_IDS, 'saltmirror-flats', 'highmoor']
const V8_UPGRADE_IDS = [
  'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
  'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'star', 'radish', 'berry', 'glowgrass', 'rainbud',
  'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring', 'saltmirror-flats', 'highmoor',
  'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
]
const V8_DISCOVERY_IDS = [...V7_DISCOVERY_IDS, ...SALT_MIRROR_DISCOVERY_IDS, ...HIGHMOOR_DISCOVERY_IDS]
const V8_CROP_IDS = [...V7_CROP_IDS]
const V8_DESTINATION_COUNT = 7
const V8_UPGRADE_COUNT = 12 + 5 + 6 + 4
const V8_DISCOVERY_COUNT = 64
const V8_CROP_COUNT = 7
const NEW_ART_NAMES = [
  'region-wickholm-cape.svg',
  'discovery-wickholm-01.svg', 'discovery-wickholm-02.svg', 'discovery-wickholm-03.svg',
  'discovery-wickholm-04.svg', 'discovery-wickholm-05.svg', 'discovery-wickholm-06.svg',
  'discovery-wickholm-07.svg', 'discovery-wickholm-08.svg',
]
// 3A 新美术资产契约：画布尺寸与字节预算（规格 §5：场景 560×260 ≤50 KB，
// 发现插画 240×160 每张 ≤16 KB，候灯鲸鱼 160×96 ≤6.5 KB）。
const NEW_ART_BUDGETS = Object.freeze({
  'region-wickholm-cape.svg': { width: 560, height: 260, maxBytes: 50 * 1024 },
  'discovery-wickholm-01.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-wickholm-02.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-wickholm-03.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-wickholm-04.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-wickholm-05.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-wickholm-06.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-wickholm-07.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-wickholm-08.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'whale-hail.svg': { width: 160, height: 96, maxBytes: 6.5 * 1024 },
})
// 3C-09 雨前笋三阶段作物 SVG：48×48，单张 ≤5 KiB、合计 ≤15 KiB。
const RAINBUD_ART_BUDGETS = Object.freeze({
  'crop-rainbud-seed.svg': { width: 48, height: 48, maxBytes: 5 * 1024 },
  'crop-rainbud-young.svg': { width: 48, height: 48, maxBytes: 5 * 1024 },
  'crop-rainbud-ripe.svg': { width: 48, height: 48, maxBytes: 5 * 1024 },
})
// 既有 6 种作物 × 3 阶段共 18 张 SVG 的 SHA-256 冻结（3C-09 不得修改旧作物素材）。
const OLD_CROP_ASSET_SHA256 = Object.freeze({
  'crop-sprout-seed.svg': '429fc52787efa44dcbe1d2cf2248e8e635c78b6a9e37952819c689570ff17cf0',
  'crop-sprout-young.svg': 'd9e0b974ae57d1aa3f3883a5b94ba823c2467dcc8ee29b174f8d823732af2bf5',
  'crop-sprout-ripe.svg': 'f99a7e8bbd8b53f283c2f392418f33482370436355c3a8021acda155ba305ae3',
  'crop-gold-seed.svg': '34ab1944f02f528933eccbf6370ca0a576ef13c60294d2cb4f66a5eb560cace1',
  'crop-gold-young.svg': '7aa3e1634649a0a5541536b770b1ae43301a5b7afe0ca5396078c4aed14665d4',
  'crop-gold-ripe.svg': 'ae6102c74df268ecef96c9ee1549b64be95c198f47784b4502f70d4c19d02894',
  'crop-star-seed.svg': 'ee05f0d368c49372c4306cd80f9dfae4dd9a6748ceea12e58d3144e611d9eb8e',
  'crop-star-young.svg': 'fd7b0eabff32fa85a674020abc0a8bf1a19ffb2e08f9ab2933dd9f0b7f0a3ecc',
  'crop-star-ripe.svg': '7fd5f422947e44d76d5dac8e32be1646f6e39d00716ff0b5be1044149def4d18',
  'crop-radish-seed.svg': '860c1a445ccd3b5196583d6a4f434ffc7008ce615913402f411df7d58f3b0a5f',
  'crop-radish-young.svg': '2edff76495d781b6dec5330c6807f4936e03a342b99b40c3ce6056b6bd68feca',
  'crop-radish-ripe.svg': '8e9c179d9586ba221b2c67ec5898e589799744b648ac8927572bd39c15b8e1d8',
  'crop-berry-seed.svg': '03f430f730ddb3e13e3d2baea38fdb8523618cb833b5d9bf3333c882a2ea97f6',
  'crop-berry-young.svg': '63b2cfcfc1b97ceb6f0a3a167dbbdd48217a14f26347a803713301af1776eb15',
  'crop-berry-ripe.svg': '4b7a26d7511a1a1de2ea1aebe2a57b6097ad2f063b4bb0b26fb27630b0d8a731',
  'crop-glowgrass-seed.svg': '37b6ed5190fcf020c62bc7f1d3a9af0329cc38860b9cb9e1a7313830154525ee',
  'crop-glowgrass-young.svg': 'dc094db7beb7b2ebd2c8e87ee9cfa7171557f71627b4dd2c5754bcdac523c2d9',
  'crop-glowgrass-ripe.svg': 'b3f8dd337268b3dd2bcd67b93bfee6e433d68ab2a24197a6650812a591241dbb',
})
// 3C-01 光影/灯火家族：6 张 560×260 flat static SVG，总 ≤18 KiB。
const SCENE_LIGHT_BUDGETS = Object.freeze({
  'island-light-morning.svg': { width: 560, height: 260, maxBytes: 3 * 1024 },
  'island-light-afternoon.svg': { width: 560, height: 260, maxBytes: 3 * 1024 },
  'island-light-dusk.svg': { width: 560, height: 260, maxBytes: 3 * 1024 },
  'island-light-night.svg': { width: 560, height: 260, maxBytes: 3 * 1024 },
  'island-glow-lights.svg': { width: 560, height: 260, maxBytes: 3.5 * 1024 },
  'island-glow-lantern.svg': { width: 560, height: 260, maxBytes: 2.5 * 1024 },
})
// 3C-02 近郊林径 8 张旧发现邮片：6 普通（≤12 KiB）+ 2 稀有（≤16 KiB），整批 ≤120 KiB。
const NEAR_FOREST_ART_BUDGETS = Object.freeze({
  'discovery-near-forest-01.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-near-forest-02.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-near-forest-03.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-near-forest-04.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-near-forest-05.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-near-forest-06.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-near-forest-07.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-near-forest-08.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
})
// 3C-04 风铃谷 8 张旧发现邮片：6 普通（≤12 KiB）+ 2 稀有（≤16 KiB），整批 ≤120 KiB。
const WINDBELL_ART_BUDGETS = Object.freeze({
  'discovery-windbell-valley-01.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-windbell-valley-02.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-windbell-valley-03.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-windbell-valley-04.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-windbell-valley-05.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-windbell-valley-06.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-windbell-valley-07.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-windbell-valley-08.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
})
// 3C-05 萤火湿地 8 张旧发现邮片（旧 24 收尾批）：6 普通（≤12 KiB）+ 2 稀有（≤16 KiB），整批 ≤120 KiB。
const FIREFLY_ART_BUDGETS = Object.freeze({
  'discovery-firefly-marsh-01.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-firefly-marsh-02.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-firefly-marsh-03.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-firefly-marsh-04.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-firefly-marsh-05.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-firefly-marsh-06.svg': { width: 240, height: 160, maxBytes: 12 * 1024 },
  'discovery-firefly-marsh-07.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
  'discovery-firefly-marsh-08.svg': { width: 240, height: 160, maxBytes: 16 * 1024 },
})
// 3C-03 四季底图 + 季节特征 + 天气叠层：10 张新 560×260 SVG，与 3C-01 六张组成 16 张场景家族。
const SCENE_WAVE1_BUDGETS = Object.freeze({
  'island-base-spring.svg': { role: 'base', width: 560, height: 260, maxBytes: 28 * 1024 },
  'island-base-summer.svg': { role: 'base', width: 560, height: 260, maxBytes: 28 * 1024 },
  'island-base-autumn.svg': { role: 'base', width: 560, height: 260, maxBytes: 28 * 1024 },
  'island-base-winter.svg': { role: 'base', width: 560, height: 260, maxBytes: 28 * 1024 },
  'island-feature-spring.svg': { role: 'feature', width: 560, height: 260, maxBytes: 4 * 1024 },
  'island-feature-summer.svg': { role: 'feature', width: 560, height: 260, maxBytes: 4 * 1024 },
  'island-feature-autumn.svg': { role: 'feature', width: 560, height: 260, maxBytes: 4 * 1024 },
  'island-feature-winter.svg': { role: 'feature', width: 560, height: 260, maxBytes: 4 * 1024 },
  'island-weather-rain.svg': { role: 'weather', width: 560, height: 260, maxBytes: 3 * 1024 },
  'island-weather-snow.svg': { role: 'weather', width: 560, height: 260, maxBytes: 3 * 1024 },
})
// 2B 已发布的 4 个鲸鱼 SVG 冻结：SHA-256 与公开仓 7fda44f（v0.2.4）字节一致。
const OLD_WHALE_ASSETS = Object.freeze({
  'whale-idle.svg': {
    width: 160, height: 96, maxBytes: 6 * 1024,
    sha256: '022e2872435bffa2e2355f170aa2c58a3820136a5d1a04a79a913ce884829b4a',
  },
  'whale-away.svg': {
    width: 160, height: 96, maxBytes: 6 * 1024,
    sha256: 'fcb74e48926c05d51e7575d586734dac1b17aa6134619f5420b0bd8d1a2ae7d6',
  },
  'whale-back.svg': {
    width: 160, height: 96, maxBytes: 6 * 1024,
    sha256: '39abdd1c4c4fe2a86f0a52d408198937ff384f816c8dc7f74199e8835999600f',
  },
  'whale-icon.svg': {
    width: 64, height: 64, maxBytes: 2 * 1024,
    sha256: '7630b9c912e0a892f55d802e117c89defd38725b0eb2be737810be6789c0e70a',
  },
})
const V2_SETTING_KEYS = [
  'defaultFocusMin', 'autoBreak', 'autoReplant', 'sound', 'notify', 'showCapsule',
  'ambientTrack', 'ambientVolume', 'seasonEffects', 'capsulePos', 'capsuleDock', 'linkDshSession',
]
const V3_NEW_UPGRADE_IDS = [
  'plot-9', 'plot-10', 'plot-11', 'plot-12', 'plot-13', 'plot-14', 'plot-15', 'plot-16',
  'radish', 'berry', 'glowgrass',
]
const V3_NEW_CROPS = ['radish', 'berry', 'glowgrass']
// 0.2.4（v3）冻结的升级总数：12 个地块 + 4 个种子 + 2 条路线 + 4 个装饰。
const V3_UPGRADE_COUNT = 12 + 4 + 2 + 4
// 当前 3D-04（v8）升级总数：12 个地块 + 5 个种子 + 6 条路线 + 4 个装饰。
const CURRENT_UPGRADE_COUNT = 12 + 5 + 6 + 4
// 当前 3D-04（v8）内容总数。
const CURRENT_DESTINATION_COUNT = 7
const CURRENT_DISCOVERY_COUNT = 64
const CURRENT_CROP_COUNT = 7
// 2B 鲸鱼伙伴的四个正式 SVG（3 个场景姿态 + 1 个胶囊/贴边把手图标）。
const WHALE_ASSET_NAMES = ['whale-idle.svg', 'whale-away.svg', 'whale-back.svg', 'whale-icon.svg']

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/** 完整的 P0（v1）存档 fixture：旧设置、6 块地、旧升级/发现、固定专注、历史与报告。 */
function makeV1State(now = T0) {
  const past = now - 2 * 24 * 60 * 60 * 1000
  return {
    schemaVersion: 1,
    createdAt: now - 1000,
    lastSettledAt: now - 500,
    onboardingDone: true,
    settings: {
      defaultFocusMin: 15,
      autoBreak: false,
      autoReplant: false,
      sound: false,
      notify: false,
      showCapsule: false,
    },
    world: {
      coins: 123,
      plotCount: 6,
      plots: [
        { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' },
        { cropId: null, growthMs: 0, lastCropId: 'sprout' },
        { cropId: 'gold', growthMs: 120000, lastCropId: 'gold' },
        { cropId: null, growthMs: 0, lastCropId: null },
        { cropId: 'star', growthMs: 500000, lastCropId: 'star' },
        { cropId: null, growthMs: 0, lastCropId: null },
      ],
      unlockedCrops: ['sprout', 'gold', 'star'],
      unlockedDestinations: ['near-forest', 'windbell-valley'],
      lastDestinationId: 'windbell-valley',
      purchasedUpgrades: ['plot-5', 'plot-6', 'star', 'windbell-valley'],
      discoveries: {
        'near-forest-01': { firstFoundAt: past, lastFoundAt: past, count: 1 },
        'windbell-valley-02': { firstFoundAt: now - 3600000, lastFoundAt: now - 3600000, count: 2 },
      },
      stats: { completedFocusCount: 3, earlyFocusCount: 2, totalFocusMs: 3 * 25 * MIN, totalHarvestGold: 200 },
    },
    session: {
      id: 'focus-legacy-1',
      kind: 'focus',
      startedAt: now - 5 * MIN,
      plannedMs: 25 * MIN,
      endsAt: now + 20 * MIN,
      pausedAt: null,
      remainingMs: 25 * MIN,
      elapsedMs: 5 * MIN,
      label: '旧存档',
      destinationId: 'windbell-valley',
    },
    expedition: {
      id: 'expedition-legacy-1',
      sessionId: 'focus-legacy-1',
      destinationId: 'windbell-valley',
      startedAt: now - 5 * MIN,
      returnsAt: now + 20 * MIN,
    },
    history: [
      {
        id: 'hist-legacy-1',
        kind: 'focus',
        startedAt: past,
        endedAt: past + 25 * MIN,
        plannedMs: 25 * MIN,
        focusedMs: 25 * MIN,
        status: 'completed',
        label: '旧固定轮',
        destinationId: 'near-forest',
        harvest: [{ cropId: 'sprout', name: '晨芽', count: 2, gold: 24 }],
        harvestGold: 24,
        discoveries: [
          { id: 'near-forest-01', title: '卷起的蕨', rarity: 'common', isNew: true, duplicate: false, convertedGold: 0 },
        ],
        duplicateGold: 0,
      },
    ],
    pendingReport: {
      id: 'report-legacy-1',
      createdAt: past + 25 * MIN,
      events: [
        {
          type: 'focus',
          sessionId: 'hist-legacy-1',
          label: '旧固定轮',
          startedAt: past,
          endedAt: past + 25 * MIN,
          plannedMs: 25 * MIN,
          focusedMs: 25 * MIN,
          status: 'completed',
          destinationId: 'near-forest',
          destinationName: '近郊林径',
          harvest: [{ cropId: 'sprout', name: '晨芽', count: 2, gold: 24 }],
          harvestGold: 24,
          discoveries: [
            {
              id: 'near-forest-01',
              title: '卷起的蕨',
              text: '林径边的蕨芽还卷着。',
              rarity: 'common',
              destinationId: 'near-forest',
              isNew: true,
              duplicate: false,
              convertedGold: 0,
            },
          ],
          duplicateGold: 0,
          autoBreakMs: null,
          autoBreakEndsAt: null,
        },
      ],
    },
  }
}

/** 按冻结的 v2 键集从当前 DEFAULT_SETTINGS 取默认值（不含 2A 的 autoSeedRare）。 */
function v2Defaults(overrides = {}) {
  const settings = {}
  for (const key of V2_SETTING_KEYS) settings[key] = structuredClone(DEFAULT_SETTINGS[key])
  return { ...settings, ...overrides }
}

/**
 * 完整的 0.2.2（v2）存档 fixture：8 格地、3 个目的地、固定 11 项升级、24 条发现、
 * 3 种作物、v2 设置（无 autoSeedRare）、Flowtime 兼容记录、会话/探险/历史/报告。
 */
function makeV2State(now = T0) {
  const past = now - 2 * 24 * 60 * 60 * 1000
  return {
    schemaVersion: 2,
    createdAt: now - 3000,
    lastSettledAt: now - 1000,
    onboardingDone: true,
    settings: v2Defaults({
      defaultFocusMin: 25,
      autoBreak: true,
      autoReplant: true,
      sound: false,
      notify: true,
      showCapsule: false,
      ambientTrack: 'rain',
      ambientVolume: 0.5,
      seasonEffects: false,
      capsulePos: { x: 0.25, y: 0.75 },
      capsuleDock: 'left',
      linkDshSession: true,
    }),
    world: {
      coins: 555,
      plotCount: 8,
      plots: [
        { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' },
        { cropId: null, growthMs: 0, lastCropId: 'gold' },
        { cropId: 'gold', growthMs: 120000, lastCropId: 'gold' },
        { cropId: 'star', growthMs: 500000, lastCropId: 'star' },
        { cropId: null, growthMs: 0, lastCropId: null },
        { cropId: null, growthMs: 0, lastCropId: null },
        { cropId: 'sprout', growthMs: 1000, lastCropId: 'sprout' },
        { cropId: null, growthMs: 0, lastCropId: null },
      ],
      unlockedCrops: [...V2_CROP_IDS],
      unlockedDestinations: ['near-forest', 'windbell-valley', 'firefly-marsh'],
      lastDestinationId: 'firefly-marsh',
      purchasedUpgrades: [...V2_UPGRADE_IDS],
      discoveries: Object.fromEntries(
        OLD_DISCOVERY_IDS.map(id => [id, { firstFoundAt: past, lastFoundAt: past, count: 1 }]),
      ),
      stats: { completedFocusCount: 7, earlyFocusCount: 1, totalFocusMs: 7 * 25 * MIN + 3 * MIN, totalHarvestGold: 900 },
    },
    session: {
      id: 'focus-v2-1',
      kind: 'focus',
      startedAt: now - 5 * MIN,
      plannedMs: 25 * MIN,
      endsAt: now + 20 * MIN,
      pausedAt: null,
      remainingMs: 25 * MIN,
      elapsedMs: 5 * MIN,
      label: 'v2 存档',
      destinationId: 'windbell-valley',
      flow: false,
    },
    expedition: {
      id: 'expedition-v2-1',
      sessionId: 'focus-v2-1',
      destinationId: 'windbell-valley',
      startedAt: now - 5 * MIN,
      returnsAt: now + 20 * MIN,
    },
    history: [
      {
        id: 'hist-v2-1',
        kind: 'focus',
        startedAt: past,
        endedAt: past + 25 * MIN,
        plannedMs: 25 * MIN,
        focusedMs: 25 * MIN,
        status: 'completed',
        label: 'v2 固定轮',
        destinationId: 'firefly-marsh',
        harvest: [{ cropId: 'star', name: '星蓝花', count: 1, gold: 85 }],
        harvestGold: 85,
        discoveries: [
          { id: 'firefly-marsh-01', title: '水面灯河', rarity: 'common', isNew: true, duplicate: false, convertedGold: 0 },
        ],
        duplicateGold: 0,
        flow: false,
      },
    ],
    pendingReport: {
      id: 'report-v2-1',
      createdAt: past + 25 * MIN,
      events: [
        {
          type: 'focus',
          sessionId: 'hist-v2-1',
          label: 'v2 固定轮',
          startedAt: past,
          endedAt: past + 25 * MIN,
          plannedMs: 25 * MIN,
          focusedMs: 25 * MIN,
          status: 'completed',
          destinationId: 'firefly-marsh',
          destinationName: '萤火湿地',
          harvest: [{ cropId: 'star', name: '星蓝花', count: 1, gold: 85 }],
          harvestGold: 85,
          discoveries: [
            {
              id: 'firefly-marsh-01',
              title: '水面灯河',
              text: '天刚擦黑，水面就亮起一条断断续续的光带。',
              rarity: 'common',
              destinationId: 'firefly-marsh',
              isNew: true,
              duplicate: false,
              convertedGold: 0,
            },
          ],
          duplicateGold: 0,
          autoBreakMs: null,
          autoBreakEndsAt: null,
          flow: false,
        },
      ],
    },
  }
}

/**
 * 完整的 0.2.4（v3）存档 fixture：16 格地、3 个目的地、22 项升级、24 条发现、
 * 6 种作物、v3 设置（含 autoSeedRare）、Flowtime 记录、会话/探险/历史/报告。
 * 所有内容 id 都来自冻结的 v3 集合，绝不使用 3A 的 wickholm-cape 内容。
 */
function makeV3State(now = T0) {
  const past = now - 2 * 24 * 60 * 60 * 1000
  const plots = ['radish', 'berry', 'glowgrass', 'star', 'gold', 'sprout'].map((cropId, index) => ({
    cropId,
    growthMs: index * 1000,
    lastCropId: cropId,
  }))
  while (plots.length < 16) plots.push({ ...EMPTY_PLOT })
  return {
    schemaVersion: 3,
    createdAt: now - 3000,
    lastSettledAt: now - 1000,
    onboardingDone: true,
    // v3 设置键集显式写死（13 个键），不随 DEFAULT_SETTINGS 漂移。
    settings: {
      defaultFocusMin: 50,
      autoBreak: true,
      autoReplant: true,
      autoSeedRare: true,
      sound: true,
      notify: true,
      showCapsule: true,
      ambientTrack: 'rain',
      ambientVolume: 0.45,
      seasonEffects: false,
      capsulePos: { x: 0.3, y: 0.6 },
      capsuleDock: 'right',
      linkDshSession: true,
    },
    world: {
      coins: 888,
      plotCount: 16,
      plots,
      unlockedCrops: [...V3_CROP_IDS],
      unlockedDestinations: [...V3_DESTINATION_IDS],
      lastDestinationId: 'firefly-marsh',
      purchasedUpgrades: [...V3_UPGRADE_IDS],
      discoveries: Object.fromEntries(
        V3_DISCOVERY_IDS.map((id, index) => [
          id,
          { firstFoundAt: past + index, lastFoundAt: past + index, count: 1 },
        ]),
      ),
      stats: {
        completedFocusCount: 9,
        earlyFocusCount: 2,
        totalFocusMs: 9 * 25 * MIN + 3 * MIN,
        totalHarvestGold: 1200,
      },
    },
    session: {
      id: 'focus-v3-1',
      kind: 'focus',
      startedAt: now - 5 * MIN,
      plannedMs: 25 * MIN,
      endsAt: now + 20 * MIN,
      pausedAt: null,
      remainingMs: 25 * MIN,
      elapsedMs: 5 * MIN,
      label: 'v3 存档',
      destinationId: 'firefly-marsh',
      flow: false,
    },
    expedition: {
      id: 'expedition-v3-1',
      sessionId: 'focus-v3-1',
      destinationId: 'firefly-marsh',
      startedAt: now - 5 * MIN,
      returnsAt: now + 20 * MIN,
    },
    history: [
      {
        id: 'hist-v3-1',
        kind: 'focus',
        startedAt: past,
        endedAt: past + 25 * MIN,
        plannedMs: 25 * MIN,
        focusedMs: 25 * MIN,
        flow: false,
        status: 'completed',
        label: 'v3 固定轮',
        destinationId: 'firefly-marsh',
        harvest: [{ cropId: 'glowgrass', name: '夜光草', count: 1, gold: 200 }],
        harvestGold: 200,
        discoveries: [
          { id: 'firefly-marsh-08', title: '沉在泥里的星', rarity: 'rare', isNew: true, duplicate: false, convertedGold: 0 },
        ],
        duplicateGold: 0,
      },
    ],
    pendingReport: {
      id: 'report-v3-1',
      createdAt: past + 25 * MIN,
      events: [
        {
          type: 'focus',
          sessionId: 'hist-v3-1',
          label: 'v3 固定轮',
          startedAt: past,
          endedAt: past + 25 * MIN,
          plannedMs: 25 * MIN,
          focusedMs: 25 * MIN,
          flow: false,
          status: 'completed',
          destinationId: 'firefly-marsh',
          destinationName: '萤火湿地',
          harvest: [{ cropId: 'glowgrass', name: '夜光草', count: 1, gold: 200 }],
          harvestGold: 200,
          discoveries: [
            {
              id: 'firefly-marsh-08',
              title: '沉在泥里的星',
              text: '浅滩的泥里嵌着一粒亮晶晶的碎片。',
              rarity: 'rare',
              destinationId: 'firefly-marsh',
              isNew: true,
              duplicate: false,
              convertedGold: 0,
            },
          ],
          duplicateGold: 0,
          autoBreakMs: null,
          autoBreakEndsAt: null,
        },
      ],
    },
  }
}

/**
 * 完整的 3A（v4）存档 fixture：4 个目的地、23 项升级、32 条发现（含 08）、6 种作物、
 * 16 格田地、13 个设置键、会话/探险/历史/报告；无 mail 字段（v4 顶层键冻结）。
 */
function makeV4State(now = T0) {
  const past = now - 2 * 24 * 60 * 60 * 1000
  const plots = ['gold', 'radish', 'berry', 'glowgrass', 'star', 'sprout'].map((cropId, index) => ({
    cropId,
    growthMs: index * 1000,
    lastCropId: cropId,
  }))
  while (plots.length < 16) plots.push({ ...EMPTY_PLOT })
  return {
    schemaVersion: 4,
    createdAt: now - 3000,
    lastSettledAt: now - 1000,
    onboardingDone: true,
    settings: {
      defaultFocusMin: 50,
      autoBreak: true,
      autoReplant: true,
      autoSeedRare: true,
      sound: true,
      notify: true,
      showCapsule: true,
      ambientTrack: 'rain',
      ambientVolume: 0.45,
      seasonEffects: false,
      capsulePos: { x: 0.3, y: 0.6 },
      capsuleDock: 'right',
      linkDshSession: true,
    },
    world: {
      coins: 600,
      plotCount: 16,
      plots,
      unlockedCrops: [...V4_CROP_IDS],
      unlockedDestinations: [...V4_DESTINATION_IDS],
      lastDestinationId: 'wickholm-cape',
      purchasedUpgrades: [...V4_UPGRADE_IDS],
      discoveries: Object.fromEntries(
        V4_DISCOVERY_IDS.map((id, index) => [
          id,
          { firstFoundAt: past + index, lastFoundAt: past + index, count: 1 },
        ]),
      ),
      stats: {
        completedFocusCount: 9,
        earlyFocusCount: 2,
        totalFocusMs: 9 * 25 * MIN + 3 * MIN,
        totalHarvestGold: 1200,
      },
    },
    session: {
      id: 'focus-v4-1',
      kind: 'focus',
      startedAt: now - 5 * MIN,
      plannedMs: 25 * MIN,
      endsAt: now + 20 * MIN,
      pausedAt: null,
      remainingMs: 25 * MIN,
      elapsedMs: 5 * MIN,
      label: 'v4 存档',
      destinationId: 'wickholm-cape',
      flow: false,
    },
    expedition: {
      id: 'expedition-v4-1',
      sessionId: 'focus-v4-1',
      destinationId: 'wickholm-cape',
      startedAt: now - 5 * MIN,
      returnsAt: now + 20 * MIN,
    },
    history: [
      {
        id: 'hist-v4-1',
        kind: 'focus',
        startedAt: past,
        endedAt: past + 25 * MIN,
        plannedMs: 25 * MIN,
        focusedMs: 25 * MIN,
        flow: false,
        status: 'completed',
        label: 'v4 固定轮',
        destinationId: 'wickholm-cape',
        harvest: [{ cropId: 'glowgrass', name: '夜光草', count: 1, gold: 200 }],
        harvestGold: 200,
        discoveries: [
          { id: 'wickholm-cape-08', title: '守灯的人', rarity: 'rare', isNew: true, duplicate: false, convertedGold: 0 },
        ],
        duplicateGold: 0,
      },
    ],
    pendingReport: {
      id: 'report-v4-1',
      createdAt: past + 25 * MIN,
      events: [
        {
          type: 'focus',
          sessionId: 'hist-v4-1',
          label: 'v4 固定轮',
          startedAt: past,
          endedAt: past + 25 * MIN,
          plannedMs: 25 * MIN,
          focusedMs: 25 * MIN,
          flow: false,
          status: 'completed',
          destinationId: 'wickholm-cape',
          destinationName: '潮灯岬',
          harvest: [{ cropId: 'glowgrass', name: '夜光草', count: 1, gold: 200 }],
          harvestGold: 200,
          discoveries: [
            {
              id: 'wickholm-cape-08',
              title: '守灯的人',
              text: '天快亮时，木廊上站着一个披着海雾色旧外套的人。',
              rarity: 'rare',
              destinationId: 'wickholm-cape',
              isNew: true,
              duplicate: false,
              convertedGold: 0,
            },
          ],
          duplicateGold: 0,
          autoBreakMs: null,
          autoBreakEndsAt: null,
        },
      ],
    },
  }
}

/**
 * 完整的 3B（v5）存档 fixture：内容与 v4 完全相同（4/23/32/6/16），
 * 顶层新增 mail；不含 3C-09 的 rainbud。用于验证 v5 校验器与迁移边界保持冻结。
 */
function makeV5State(now = T0) {
  const v5 = structuredClone(makeV4State(now))
  v5.schemaVersion = 5
  v5.mail = { replies: [], nextReplyAt: null }
  return v5
}

/** 3C-09 冻结的 v6 内容（4/24/32/7）fixture：v4 内容 + 空 mail + schemaVersion 6。 */
function makeV6State(now = T0) {
  const v6 = structuredClone(makeV5State(now))
  v6.schemaVersion = 6
  return v6
}

/** 3C-12 冻结的 v7 内容（5/25/40/7，13 项旧设置）fixture：v6 内容 + 空 mail + schemaVersion 7。 */
function makeV7State(now = T0) {
  const v7 = structuredClone(makeV6State(now))
  v7.schemaVersion = 7
  return v7
}

/** 把引擎生成的当前（v8）状态转换为内容等价的 v6 状态（去掉 Ember/Saltmirror/Highmoor 与音乐设置）。 */
function toV6(state) {
  const v6 = structuredClone(state)
  v6.schemaVersion = 6
  delete v6.settings.musicTrack
  delete v6.settings.musicVolume
  const scrubDestination = value => {
    if (value === 'ember-spring' || value === 'saltmirror-flats' || value === 'highmoor') return 'near-forest'
    return value
  }
  const scrubList = (list, predicate) => (Array.isArray(list) ? list.filter(item => !predicate(item)) : list)
  const isFutureUpgrade = value => value === 'ember-spring' || value === 'saltmirror-flats' || value === 'highmoor'
  const isEmberDiscovery = value => typeof value === 'string' && (
    value.startsWith('ember-spring-') || value.startsWith('saltmirror-flats-') || value.startsWith('highmoor-')
  )
  if (v6.world) {
    v6.world.unlockedDestinations = scrubList(v6.world.unlockedDestinations, id => isFutureUpgrade(id))
    v6.world.purchasedUpgrades = scrubList(v6.world.purchasedUpgrades, id => isFutureUpgrade(id))
    v6.world.lastDestinationId = scrubDestination(v6.world.lastDestinationId)
    for (const id of Object.keys(v6.world.discoveries || {})) {
      if (isEmberDiscovery(id)) delete v6.world.discoveries[id]
    }
  }
  if (v6.session && v6.session.destinationId !== null) v6.session.destinationId = scrubDestination(v6.session.destinationId)
  if (v6.expedition) v6.expedition.destinationId = scrubDestination(v6.expedition.destinationId)
  for (const entry of v6.history || []) {
    entry.destinationId = scrubDestination(entry.destinationId)
    entry.discoveries = (entry.discoveries || []).filter(item => !isEmberDiscovery(item.id))
  }
  for (const event of v6.pendingReport?.events || []) {
    event.destinationId = scrubDestination(event.destinationId)
    event.discoveries = (event.discoveries || []).filter(item => !isEmberDiscovery(item.id))
  }
  return v6
}

/** 把引擎生成的当前（v8）状态转换为内容等价的 v7 状态（去掉 Saltmirror/Highmoor 与音乐设置）。 */
function toV7(state) {
  const v7 = structuredClone(state)
  v7.schemaVersion = 7
  delete v7.settings.musicTrack
  delete v7.settings.musicVolume
  const newDestinations = new Set(['saltmirror-flats', 'highmoor'])
  const scrubDestination = value => (newDestinations.has(value) ? 'near-forest' : value)
  const isNewDiscovery = value => typeof value === 'string' && (
    value.startsWith('saltmirror-flats-') || value.startsWith('highmoor-')
  )
  if (v7.world) {
    v7.world.unlockedDestinations = (v7.world.unlockedDestinations || []).filter(id => !newDestinations.has(id))
    v7.world.purchasedUpgrades = (v7.world.purchasedUpgrades || []).filter(id => !newDestinations.has(id))
    v7.world.lastDestinationId = scrubDestination(v7.world.lastDestinationId)
    for (const id of Object.keys(v7.world.discoveries || {})) {
      if (isNewDiscovery(id)) delete v7.world.discoveries[id]
    }
  }
  if (v7.session && v7.session.destinationId !== null) v7.session.destinationId = scrubDestination(v7.session.destinationId)
  if (v7.expedition) v7.expedition.destinationId = scrubDestination(v7.expedition.destinationId)
  for (const entry of v7.history || []) {
    entry.destinationId = scrubDestination(entry.destinationId)
    entry.discoveries = (entry.discoveries || []).filter(item => !isNewDiscovery(item.id))
  }
  for (const event of v7.pendingReport?.events || []) {
    event.destinationId = scrubDestination(event.destinationId)
    event.discoveries = (event.discoveries || []).filter(item => !isNewDiscovery(item.id))
  }
  return v7
}

/** 把引擎生成的当前（v7）状态转换为内容等价的 v5 状态（去掉 rainbud / Ember Spring 内容 id）。 */
function toV5(state) {
  // 先用 toV6 去掉全部 Ember Spring 字段（world/会话/历史/报告），再降为 v5 并去掉 rainbud。
  const v5 = toV6(state)
  v5.schemaVersion = 5
  if (v5.world) {
    v5.world.unlockedCrops = (v5.world.unlockedCrops || []).filter(id => V5_CROP_IDS.includes(id))
    v5.world.purchasedUpgrades = (v5.world.purchasedUpgrades || []).filter(id => V5_UPGRADE_IDS.includes(id))
    v5.world.unlockedDestinations = (v5.world.unlockedDestinations || []).filter(id => V5_DESTINATION_IDS.includes(id))
    if (!V5_DESTINATION_IDS.includes(v5.world.lastDestinationId)) v5.world.lastDestinationId = 'near-forest'
    for (const plot of v5.world.plots || []) {
      if (plot.cropId && !V5_CROP_IDS.includes(plot.cropId)) plot.cropId = null
      if (plot.lastCropId && !V5_CROP_IDS.includes(plot.lastCropId)) plot.lastCropId = null
    }
  }
  return v5
}

/**
 * 把引擎生成的当前（v7）状态转换为内容等价的 v2 状态，用于验证 v2 校验器接受
 * Flowtime 等历史形状。只保留 v2 合法内容：8 格地、3 种作物、11 项升级、v2 设置。
 */
function toV2(state) {
  const v2 = structuredClone(state)
  v2.schemaVersion = 2
  delete v2.mail
  const settings = {}
  for (const key of V2_SETTING_KEYS) {
    if (Object.hasOwn(v2.settings, key)) settings[key] = v2.settings[key]
  }
  v2.settings = settings
  v2.world.plots = v2.world.plots.slice(0, 8)
  v2.world.plotCount = Math.min(v2.world.plotCount, 8)
  v2.world.unlockedCrops = v2.world.unlockedCrops.filter(id => V2_CROP_IDS.includes(id))
  v2.world.unlockedDestinations = v2.world.unlockedDestinations.filter(id => V2_DESTINATION_IDS.includes(id))
  v2.world.purchasedUpgrades = v2.world.purchasedUpgrades.filter(id => V2_UPGRADE_IDS.includes(id))
  return v2
}

/** 0.2.1 era 的 v2 状态：合法 v2，但 settings 缺少 capsuleDock。 */
function makeOldV21V2State(now = T0) {
  const state = makeV2State(now)
  delete state.settings.capsuleDock
  return state
}

function makeFixedBase() {
  const state = engine.createInitialState(T0)
  engine.startFocus(state, T0, { minutes: 25 })
  return state
}

function makeFlowBase() {
  const state = engine.createInitialState(T0)
  engine.startFocus(state, T0, { mode: 'flow', label: 'flow-test' })
  return state
}

function makeCompletedBase() {
  const state = engine.createInitialState(T0)
  engine.startFocus(state, T0, { minutes: 25 })
  engine.settle(state, T0 + 25 * MIN)
  return state
}

function makeFlowCompletedBase() {
  const state = engine.createInitialState(T0)
  engine.startFocus(state, T0, { mode: 'flow', label: 'flow-test' })
  engine.settle(state, T0 + 20 * MIN)
  engine.endFocusEarly(state, T0 + 20 * MIN)
  return state
}

function rejectV2(label, base, mutate) {
  const state = structuredClone(base)
  mutate(state)
  assert.equal(T.isValidStateV2(state), false, `v2 应拒绝：${label}`)
  assert.equal(T.validateAndMigrateState(state).ok, false, `validateAndMigrateState 应拒绝：${label}`)
}

/** 当前 v8 状态的拒绝断言。 */
function rejectCurrent(label, base, mutate) {
  const state = structuredClone(base)
  mutate(state)
  assert.equal(T.isValidStateV8(state), false, `v8 应拒绝：${label}`)
  assert.equal(T.isValidState(state), false, `isValidState 应拒绝：${label}`)
  assert.equal(T.validateAndMigrateState(state).ok, false, `validateAndMigrateState 应拒绝：${label}`)
}

/** 冻结 v7（3C-12）状态的拒绝断言：v7 校验失败，且不会被迁移链放行。 */
function rejectV7(label, base, mutate) {
  const state = structuredClone(base)
  mutate(state)
  assert.equal(T.isValidStateV7(state), false, `v7 应拒绝：${label}`)
  assert.equal(T.validateAndMigrateState(state).ok, false, `validateAndMigrateState 应拒绝：${label}`)
}

/** 冻结 v6（3C-09）状态的拒绝断言：v6 校验失败，且不会被迁移链放行。 */
function rejectV6(label, base, mutate) {
  const state = structuredClone(base)
  mutate(state)
  assert.equal(T.isValidStateV6(state), false, `v6 应拒绝：${label}`)
  assert.equal(T.validateAndMigrateState(state).ok, false, `validateAndMigrateState 应拒绝：${label}`)
}

/** 冻结 v5（3B）状态的拒绝断言：v5 校验失败，且不会被迁移链放行。 */
function rejectV5(label, base, mutate) {
  const state = structuredClone(base)
  mutate(state)
  assert.equal(T.isValidStateV5(state), false, `v5 应拒绝：${label}`)
  assert.equal(T.validateAndMigrateState(state).ok, false, `validateAndMigrateState 应拒绝：${label}`)
}

/** 冻结 v4（3A）状态的拒绝断言：v4 校验失败，且不会被迁移链放行。 */
function rejectV4(label, base, mutate) {
  const state = structuredClone(base)
  mutate(state)
  assert.equal(T.isValidStateV4(state), false, `v4 应拒绝：${label}`)
  assert.equal(T.validateAndMigrateState(state).ok, false, `validateAndMigrateState 应拒绝：${label}`)
}

/** 冻结 v3（0.2.4）状态的拒绝断言：v3 校验失败，且不会被迁移链放行。 */
function rejectV3(label, base, mutate) {
  const state = structuredClone(base)
  mutate(state)
  assert.equal(T.isValidStateV3(state), false, `v3 应拒绝：${label}`)
  assert.equal(T.validateAndMigrateState(state).ok, false, `validateAndMigrateState 应拒绝：${label}`)
}

function writeJsonFile(file, value) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

function listFiles(dir, pattern) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(name => pattern.test(name)).sort()
}

/** 2B 鲸鱼 SVG 静态安全检查：无脚本/事件/外部嵌入/文字/动画/外部字体。 */
function assertSafeWhaleSvg(name, source) {
  assert.doesNotMatch(source, /<(?:\w+:)?script\b/i, `${name} 不应含 <script>`)
  assert.doesNotMatch(source, /(?:\s|\/)on[a-z]+\s*=/i, `${name} 不应含事件属性`)
  assert.doesNotMatch(source, /<(?:\w+:)?foreignObject\b/i, `${name} 不应含 <foreignObject>`)
  assert.doesNotMatch(source, /<(?:\w+:)?image\b/i, `${name} 不应含位图 <image>`)
  assert.doesNotMatch(source, /<!DOCTYPE|<!ENTITY/i, `${name} 不应含 DOCTYPE/ENTITY`)

  // 所有 href/xlink:href 只能是内部 #id；外部 URL、协议相对、data: 与 javascript: 一律拒绝。
  const hrefValues = [...source.matchAll(/\b(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)]
    .map(match => match[1] ?? match[2] ?? match[3])
  for (const href of hrefValues) {
    assert.match(href, /^#/, `${name} 的 href 只允许内部 #id 引用：${href}`)
  }
  assert.doesNotMatch(
    source,
    /(?:xlink:)?href\s*=\s*["']?\s*(?:https?:|\/\/|data:)/i,
    `${name} 不应含外部或内嵌 href`,
  )
  assert.doesNotMatch(
    source,
    /url\(\s*["']?\s*(?:https?:|\/\/|data:)/i,
    `${name} 不应含外部或内嵌 url() 资源`,
  )

  // 无文字、无嵌入动画（SMIL/CSS）、无外部字体或样式导入。
  assert.doesNotMatch(source, /<(?:\w+:)?text\b/i, `${name} 不应含 <text>`)
  assert.doesNotMatch(
    source,
    /<(?:\w+:)?(?:animate|animateMotion|animateTransform|animateColor|set|discard)\b/i,
    `${name} 不应含 SMIL 动画`,
  )
  assert.doesNotMatch(source, /@keyframes\b|\banimation(?:-name)?\s*:/i, `${name} 不应含 CSS 动画`)
  assert.doesNotMatch(source, /@font-face\b|@import\b/i, `${name} 不应含外部字体或样式导入`)
}

// 3A 扁平 SVG 只允许这些元素与属性（无脚本/文字/位图/滤镜/渐变/遮罩/图案/动画/事件/CSS）。
const FLAT_SVG_TAGS = new Set([
  'svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'use',
])
const FLAT_SVG_ATTRS = new Set([
  'xmlns', 'width', 'height', 'viewbox', 'role', 'aria-label', 'fill', 'stroke',
  'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'd', 'x', 'y', 'rx', 'ry',
  'cx', 'cy', 'r', 'transform', 'id', 'href', 'xlink:href', 'points', 'fill-rule', 'clip-rule',
])
const FLAT_SVG_PAINT = /^(?:#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|none|transparent|currentColor)$/
// 实用检查：名称/标识中不得出现官方或第三方品牌（不检查像素级 logo）。
const OFFICIAL_BRAND_PATTERN = /deepseek|\bdsh\b|openai|chatgpt|claude|anthropic|gemini|github|gitlab|figma|discord|twitter|instagram|facebook|youtube|slack|notion|深度求索|官方|品牌/i

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function parseSvgRootAttributes(source) {
  const match = source.match(/<svg\b([^>]*)>/)
  assert.ok(match, '应能找到根 <svg> 开始标签')
  const attrs = {}
  for (const attr of match[1].matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*"([^"]*)"/g)) attrs[attr[1]] = attr[2]
  return attrs
}

/**
 * 3A 美术 SVG 静态安全与结构契约：仅扁平 SVG 标签/属性与平涂颜色，无文字、
 * 无脚本/事件/外链/位图/样式/滤镜/渐变/遮罩/图案/SMIL/CSS 动画/DOCTYPE/实体，
 * 标签外无可读文本，根元素带 role="img" 与非空 aria-label，引用仅限内部 #id。
 */
function assertSafeFlatSvg(name, source) {
  assert.equal(typeof source, 'string', `${name} 应为文本 SVG`)
  assert.equal(source.includes('\uFFFD'), false, `${name} 不应含替换字符（编码损坏）`)
  const markup = source.replace(/<!--[\s\S]*?-->/g, '')
  assert.match(markup.trimStart(), /^<svg\s/, `${name} 应以 <svg> 根元素开头`)
  assert.match(markup.trimEnd(), /<\/svg>$/, `${name} 应以 </svg> 结束`)

  // DOCTYPE / ENTITY / CDATA / 处理指令一律拒绝。
  assert.doesNotMatch(markup, /<!(?:DOCTYPE|ENTITY|\[CDATA\[)/i, `${name} 不应含 DOCTYPE/ENTITY/CDATA`)
  assert.doesNotMatch(markup, /<\?/, `${name} 不应含处理指令`)
  // 只允许 SVG 命名空间这一处 http URL；其余外链、内嵌资源与脚本协议拒绝。
  const withoutNamespace = markup.replace(/\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '')
  assert.doesNotMatch(withoutNamespace, /(?:https?:)?\/\/[^\s"']/i, `${name} 不应含外部 URL`)
  assert.doesNotMatch(markup, /\b(?:javascript|data|vbscript)\s*:/i, `${name} 不应含内嵌或脚本协议`)
  assert.doesNotMatch(markup, /\burl\s*\(/i, `${name} 不应含 url() 引用`)
  assert.doesNotMatch(markup, /(?:\s|\/)on[a-z]+\s*=/i, `${name} 不应含事件处理属性`)
  assert.doesNotMatch(markup, /\bopacity\b/i, `${name} 不应使用 opacity`)
  assert.doesNotMatch(
    markup,
    /@(?:keyframes|import|font-face)\b|\banimation(?:-name)?\s*:|\bexpression\s*\(/i,
    `${name} 不应含 CSS 动画/导入/表达式`,
  )
  // 显式禁用元素（清晰报错；下面的标签白名单还会兜底拒绝任何未知标签）。
  assert.doesNotMatch(
    markup,
    /<\s*\/?\s*(?:text|tspan|script|style|image|foreignObject|filter|linearGradient|radialGradient|mask|pattern|animate|animateMotion|animateTransform|animateColor|set|discard|iframe|object|embed|audio|video)\b/i,
    `${name} 不应含禁用 SVG 元素`,
  )

  const tagPattern = /<(\/?)([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g
  const tags = []
  for (const match of markup.matchAll(tagPattern)) {
    const [, closing, rawName, attrText, selfClosing] = match
    const tagName = rawName.toLowerCase()
    assert.ok(FLAT_SVG_TAGS.has(tagName), `${name} 只允许扁平 SVG 元素，出现：<${rawName}>`)
    assert.equal(
      closing === '/' && (attrText.trim() !== '' || selfClosing === '/'),
      false,
      `${name} 的闭合标签格式异常：${match[0]}`,
    )
    const attrs = new Map()
    if (closing !== '/') {
      let consumed = attrText
      for (const attr of attrText.matchAll(/\s*([A-Za-z_:][\w:.-]*)\s*=\s*"([^"]*)"/g)) {
        const attrName = attr[1].toLowerCase()
        assert.ok(FLAT_SVG_ATTRS.has(attrName), `${name} 不允许属性：${attr[1]}`)
        assert.equal(attrs.has(attrName), false, `${name} 属性重复：${attr[1]}`)
        attrs.set(attrName, attr[2])
        consumed = consumed.replace(attr[0], '')
      }
      assert.equal(consumed.trim(), '', `${name} 属性格式不受支持（仅允许双引号属性）：<${rawName}${attrText}>`)
      for (const attrName of ['fill', 'stroke']) {
        if (attrs.has(attrName)) {
          assert.match(attrs.get(attrName), FLAT_SVG_PAINT, `${name} 的 ${attrName} 只允许平涂颜色：${attrs.get(attrName)}`)
        }
      }
      for (const attrName of ['href', 'xlink:href']) {
        if (attrs.has(attrName)) {
          assert.match(attrs.get(attrName), /^#[A-Za-z][\w-]*$/, `${name} 的 ${attrName} 只能是文件内 #id 引用`)
        }
      }
      if (attrs.has('aria-label')) assert.ok(attrs.get('aria-label').trim().length > 0, `${name} 的 aria-label 不应为空`)
    }
    tags.push({ tagName, closing: closing === '/', attrs, selfClosing: selfClosing === '/' })
  }
  // 标签之外不得有任何可读文本（注释已移除）。
  assert.equal(markup.replace(tagPattern, '').trim(), '', `${name} 标签外不应有文本内容`)

  const root = tags[0]
  assert.ok(root && root.tagName === 'svg' && !root.closing, `${name} 根元素应为 <svg>`)
  assert.equal(root.attrs.get('xmlns'), 'http://www.w3.org/2000/svg', `${name} 应声明 SVG 命名空间`)
  assert.equal(root.attrs.get('role'), 'img', `${name} 根元素应带 role="img"`)
  assert.ok((root.attrs.get('aria-label') || '').trim().length > 0, `${name} 根元素应有非空 aria-label`)
  assert.equal(tags.filter(tag => tag.tagName === 'svg' && !tag.closing).length, 1, `${name} 只应有一个根 <svg>`)

  // 内部引用：id 唯一、格式安全；所有 href/xlink:href 必须指向本文件内 id。
  const ids = new Set()
  for (const tag of tags) {
    if (!tag.attrs.has('id')) continue
    const id = tag.attrs.get('id')
    assert.match(id, /^[A-Za-z][\w-]*$/, `${name} 的 id 应为简单标识：${id}`)
    assert.equal(ids.has(id), false, `${name} 的 id 重复：${id}`)
    ids.add(id)
  }
  for (const tag of tags) {
    for (const attrName of ['href', 'xlink:href']) {
      if (!tag.attrs.has(attrName)) continue
      const target = tag.attrs.get(attrName).slice(1)
      assert.ok(ids.has(target), `${name} 的 ${attrName} 只能引用文件内已定义 id：${target}`)
    }
  }
  // 无官方/第三方品牌或 logo 线索（实用检查）。
  assert.doesNotMatch(source, OFFICIAL_BRAND_PATTERN, `${name} 不应含官方/第三方品牌标识或名称`)
}

function firstRectFill(source) {
  const markup = source.replace(/<!--[\s\S]*?-->/g, '')
  const match = markup.match(/<rect\b[^>]*\bfill="(#[0-9a-fA-F]{3,6})"[^>]*>/)
  return match ? match[1].toLowerCase() : null
}

/** Windows 上临时目录/文件偶发被扫描器短暂占用，递归删除需要重试。 */
function removePath(target) {
  rmSync(target, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
}

/**
 * Windows 上临时文件删除偶有短暂滞后；轮询确认没有以 .tmp 结尾的文件，
 * 避免把文件系统过滤器的瞬时条目当作应用遗留。
 */
async function assertNoTempFiles(dir, message) {
  let remaining = []
  for (let attempt = 0; attempt < 15; attempt += 1) {
    remaining = listFiles(dir, /\.tmp$/i)
    if (remaining.length === 0) return
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  assert.deepEqual(remaining, [], message)
}

/** 在临时 profile 目录内运行异步回调；结束后恢复环境并删除目录。 */
async function withProfile(fn) {
  const root = mkdtempSync(join(tmpdir(), 'focus-world-host-'))
  const previousDir = process.env.DSH_PROFILE_DIR
  const previousProfile = process.env.DSH_PROFILE
  process.env.DSH_PROFILE_DIR = root
  delete process.env.DSH_PROFILE
  try {
    return await fn({ root, dataDir: join(root, 'focus-world') })
  } finally {
    if (previousDir === undefined) delete process.env.DSH_PROFILE_DIR
    else process.env.DSH_PROFILE_DIR = previousDir
    if (previousProfile === undefined) delete process.env.DSH_PROFILE
    else process.env.DSH_PROFILE = previousProfile
    removePath(root)
  }
}

/** 用假 ctx 运行 apply()/mountHost(io)，捕获注册的路由、工具与 effect。 */
function createHost(io) {
  const routes = new Map()
  const tools = []
  const effectLabels = []
  const ctx = {
    effect(fn, label) {
      effectLabels.push(label)
      const dispose = fn()
      return dispose
    },
    connection: {
      fetch: {
        register(route) {
          routes.set(route.path, route)
          return () => {
            routes.delete(route.path)
          }
        },
      },
    },
    tools: {
      register(tool) {
        tools.push(tool)
        return () => {
          const index = tools.indexOf(tool)
          if (index >= 0) tools.splice(index, 1)
        }
      },
    },
  }
  if (io) T.mountHost(ctx, io)
  else apply(ctx)
  return { routes, tools, effectLabels }
}

async function callRoute(host, method, path, body, headers = {}) {
  const url = new URL(`http://localhost${path}`)
  const route = host.routes.get(url.pathname)
  assert.notEqual(route, undefined, `路由应已注册：${url.pathname}`)
  assert.equal(route.methods.includes(method), true, `${url.pathname} 应支持 ${method}`)
  const init = { method, headers: { ...headers } }
  if (body !== undefined) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body)
    if (!('content-type' in init.headers)) init.headers['content-type'] = 'application/json'
  }
  const response = await route.fetch(new Request(url, init))
  const text = await response.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = undefined
  }
  return { response, text, json }
}

const postAction = (host, action) => callRoute(host, 'POST', '/api/focus-world/action', action)
const getSnapshot = host => callRoute(host, 'GET', '/api/focus-world/snapshot')
const getExport = host => callRoute(host, 'GET', '/api/focus-world/export')
const postImportText = (host, text) => callRoute(host, 'POST', '/api/focus-world/import', text)

// ---------------------------------------------------------------------------
// 1. 校验与迁移（正向）：v7 当前、v6→v7、v5→v6→v7、v4→v5→…→v7、v3/v2/v1 → v7
// ---------------------------------------------------------------------------

test('1. 校验与迁移：v8 当前通过；v7→v8 仅补音乐默认值；v1–v6 链式迁移到 v8 保留全部用户数据并补齐 16 格与音乐默认值', () => {
  assert.equal(T.STATE_VERSION, 8)
  assert.equal(T.APP_VERSION, '0.3.2')
  assert.equal(MAX_PLOT_COUNT, 16)
  const current = engine.createInitialState(T0)
  assert.equal(current.schemaVersion, 8)
  assert.equal(current.world.plots.length, 16)
  assert.deepEqual(current.mail, { replies: [], nextReplyAt: null })
  assert.equal(T.isValidStateV8(current), true)
  assert.equal(T.isValidStateV7(current), false, 'v7 校验器必须拒绝 v8 状态')
  assert.equal(T.isValidStateV6(current), false, 'v6 校验器必须拒绝 v8 状态')
  assert.equal(T.isValidStateV5(current), false, 'v5 校验器必须拒绝 v8 状态')
  assert.equal(T.isValidStateV4(current), false)
  assert.equal(T.isValidStateV3(current), false)
  assert.equal(T.isValidStateV2(current), false)
  assert.equal(T.isValidStateV1(current), false)
  assert.equal(T.isValidState(current), true)
  assert.equal(Object.keys(current.settings).length, 15)
  assert.equal(current.settings.musicTrack, 'off')
  assert.equal(current.settings.musicVolume, 0.25)

  // 有效 v8 状态：identity 返回深拷贝，不共享引用，不修改输入
  const currentBefore = structuredClone(current)
  const currentResult = T.validateAndMigrateState(current)
  assert.equal(currentResult.ok, true)
  assert.equal(currentResult.migratedFrom, 8)
  assert.deepEqual(currentResult.state, currentBefore)
  assert.notEqual(currentResult.state, current)
  assert.deepEqual(current, currentBefore)

  // --- v7（3C-12 冻结）→ v8：仅深拷贝 + schemaVersion 8 + 缺省时补两个音乐设置 ---
  const v7 = makeV7State(T0)
  assert.equal(T.isValidStateV7(v7), true)
  assert.equal(T.isValidStateV8(v7), false)
  assert.equal(T.isValidState(v7), false)
  const v7Original = structuredClone(v7)
  const v7Result = T.validateAndMigrateState(v7)
  assert.equal(v7Result.ok, true)
  assert.equal(v7Result.migratedFrom, 7)
  assert.deepEqual(v7, v7Original, 'v7 校验/迁移不应修改输入')
  const migratedV7 = v7Result.state
  assert.notEqual(migratedV7, v7)
  const expectedV7ToV8 = {
    ...v7Original,
    schemaVersion: 8,
    settings: { ...v7Original.settings, musicTrack: 'off', musicVolume: 0.25 },
  }
  assert.deepEqual(migratedV7, expectedV7ToV8)
  assert.equal(Object.keys(migratedV7.settings).length, 15)
  assert.equal(T.isValidStateV7(migratedV7), false)
  assert.equal(T.isValidStateV8(migratedV7), true)
  assert.deepEqual(migratedV7.mail, v7Original.mail)
  assert.deepEqual(migratedV7.world, v7Original.world)
  assert.deepEqual(migratedV7.session, v7Original.session)
  assert.deepEqual(migratedV7.expedition, v7Original.expedition)
  assert.deepEqual(migratedV7.history, v7Original.history)
  assert.deepEqual(migratedV7.pendingReport, v7Original.pendingReport)
  assert.equal(Object.keys(migratedV7.world.discoveries).length, 32)
  assert.equal(migratedV7.world.unlockedDestinations.includes('saltmirror-flats'), false, 'v7→v8 不赠送盐镜原')
  assert.equal(migratedV7.world.unlockedDestinations.includes('highmoor'), false, 'v7→v8 不赠送云上坪')
  assert.equal(
    Object.keys(migratedV7.world.discoveries).some(id => id.startsWith('saltmirror-flats-') || id.startsWith('highmoor-')),
    false,
  )
  // 直接 helper：独立深拷贝、不修改输入、只改版本号并补缺失的两个音乐设置。
  const directV7ToV8 = T.migrateV7ToV8(v7)
  assert.deepEqual(directV7ToV8, expectedV7ToV8)
  assert.notEqual(directV7ToV8, v7)
  assert.notEqual(directV7ToV8.world, v7.world)
  assert.notEqual(directV7ToV8.world.plots, v7.world.plots)
  assert.notEqual(directV7ToV8.mail, v7.mail)
  assert.notEqual(directV7ToV8.settings, v7.settings)
  assert.deepEqual(v7, v7Original, 'migrateV7ToV8 不应修改输入')
  // helper 对已存在的音乐值不覆盖（只补“缺失”的键）。
  const v7Custom = structuredClone(v7)
  v7Custom.settings.musicTrack = 'saltmirror'
  v7Custom.settings.musicVolume = 0.6
  const customMigrated = T.migrateV7ToV8(v7Custom)
  assert.equal(customMigrated.settings.musicTrack, 'saltmirror')
  assert.equal(customMigrated.settings.musicVolume, 0.6)
  // 已是 v8 再走当前版本深拷贝路径。
  const againV7 = T.validateAndMigrateState(migratedV7)
  assert.equal(againV7.ok, true)
  assert.equal(againV7.migratedFrom, 8)
  assert.deepEqual(againV7.state, migratedV7)
  assert.notEqual(againV7.state, migratedV7)

  // --- v6（3C-09 冻结）→ v7 → v8：不赠 Ember Spring 内容，mail 原样，仅多两个音乐默认值 ---
  const v6 = makeV6State(T0)
  assert.equal(T.isValidStateV6(v6), true)
  assert.equal(T.isValidStateV7(v6), false)
  assert.equal(T.isValidState(v6), false)
  const v6Original = structuredClone(v6)
  const v6Result = T.validateAndMigrateState(v6)
  assert.equal(v6Result.ok, true)
  assert.equal(v6Result.migratedFrom, 6)
  assert.deepEqual(v6, v6Original, 'v6 校验/迁移不应修改输入')
  const migratedV6 = v6Result.state
  assert.notEqual(migratedV6, v6)
  assert.deepEqual(migratedV6, {
    ...v6Original,
    schemaVersion: 8,
    settings: { ...v6Original.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  assert.equal(T.isValidStateV6(migratedV6), false)
  assert.equal(T.isValidStateV7(migratedV6), false)
  assert.equal(T.isValidStateV8(migratedV6), true)
  assert.deepEqual(migratedV6.mail, v6Original.mail)
  assert.deepEqual(migratedV6.world, v6Original.world)
  assert.deepEqual(migratedV6.history, v6Original.history)
  assert.equal(migratedV6.world.unlockedDestinations.includes('ember-spring'), false, 'v6→v8 不赠送暖泉坳')
  assert.equal(migratedV6.world.purchasedUpgrades.includes('ember-spring'), false)
  assert.equal(migratedV6.world.unlockedDestinations.includes('saltmirror-flats'), false)
  assert.equal(Object.keys(migratedV6.world.discoveries).some(id => id.startsWith('ember-spring-')), false)
  assert.equal(Object.keys(migratedV6.world.discoveries).length, 32)
  // 直接 helper：v6→v7 只改版本号；再 v7→v8 只补音乐默认值。
  const directV6ToV7 = T.migrateV6ToV7(v6)
  assert.deepEqual(directV6ToV7, { ...v6Original, schemaVersion: 7 })
  assert.notEqual(directV6ToV7, v6)
  assert.notEqual(directV6ToV7.world, v6.world)
  assert.notEqual(directV6ToV7.world.plots, v6.world.plots)
  assert.notEqual(directV6ToV7.mail, v6.mail)
  assert.deepEqual(v6, v6Original, 'migrateV6ToV7 不应修改输入')
  const directV6ToV8 = T.migrateV7ToV8(directV6ToV7)
  assert.deepEqual(directV6ToV8, {
    ...v6Original,
    schemaVersion: 8,
    settings: { ...v6Original.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  assert.equal(T.isValidStateV8(directV6ToV8), true)
  assert.equal(T.isValidStateV7(directV6ToV8), false)

  // --- v5（3B）→ v6 → v7 → v8：mail 与其余字段形状完全不变，只多两个音乐默认值 ---
  const v5 = makeV5State(T0)
  assert.equal(T.isValidStateV5(v5), true)
  assert.equal(T.isValidStateV7(v5), false)
  assert.equal(T.isValidState(v5), false)
  const v5Original = structuredClone(v5)
  const v5Result = T.validateAndMigrateState(v5)
  assert.equal(v5Result.ok, true)
  assert.equal(v5Result.migratedFrom, 5)
  assert.deepEqual(v5, v5Original, 'v5 校验/迁移不应修改输入')
  const migratedV5 = v5Result.state
  assert.notEqual(migratedV5, v5)
  assert.deepEqual(migratedV5, {
    ...v5Original,
    schemaVersion: 8,
    settings: { ...v5Original.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  assert.equal(T.isValidStateV5(migratedV5), false)
  assert.equal(T.isValidStateV8(migratedV5), true)
  assert.deepEqual(migratedV5.mail, v5Original.mail)
  assert.deepEqual(migratedV5.world, v5Original.world)
  assert.equal(migratedV5.world.unlockedCrops.includes('rainbud'), false, 'v5→v6 不授予雨前笋')
  assert.equal(migratedV5.world.purchasedUpgrades.includes('rainbud'), false)
  // 直接 helper：独立深拷贝且不修改输入
  const directV5ToV6 = T.migrateV5ToV6(v5)
  assert.deepEqual(directV5ToV6, { ...v5Original, schemaVersion: 6 })
  assert.notEqual(directV5ToV6, v5)
  assert.notEqual(directV5ToV6.world, v5.world)
  assert.notEqual(directV5ToV6.world.plots, v5.world.plots)
  assert.notEqual(directV5ToV6.mail, v5.mail)
  assert.deepEqual(v5, v5Original, 'migrateV5ToV6 不应修改输入')
  const directV5ToV7 = T.migrateV6ToV7(directV5ToV6)
  assert.deepEqual(directV5ToV7, { ...v5Original, schemaVersion: 7 })
  assert.equal(T.isValidStateV7(directV5ToV7), true)
  assert.equal(T.isValidStateV6(directV5ToV7), false)
  const directV5ToV8 = T.migrateV7ToV8(directV5ToV7)
  assert.equal(T.isValidStateV8(directV5ToV8), true)
  assert.equal(directV5ToV8.settings.musicTrack, 'off')
  assert.equal(directV5ToV8.settings.musicVolume, 0.25)
  // 幂等：已是 v8，走当前版本深拷贝路径
  const againV5 = T.validateAndMigrateState(migratedV5)
  assert.equal(againV5.ok, true)
  assert.equal(againV5.migratedFrom, 8)
  assert.deepEqual(againV5.state, migratedV5)
  assert.notEqual(againV5.state, migratedV5)

  // --- v4（3A）→ v5 → v6 → v7 → v8：空 mail、两个音乐默认值；其余字段形状不变 ---
  const v4 = makeV4State(T0)
  assert.equal(T.isValidStateV4(v4), true)
  assert.equal(T.isValidStateV5(v4), false)
  assert.equal(T.isValidStateV7(v4), false)
  assert.equal(T.isValidStateV3(v4), false)
  assert.equal(T.isValidState(v4), false)
  const v4Original = structuredClone(v4)
  const v4Result = T.validateAndMigrateState(v4)
  assert.equal(v4Result.ok, true)
  assert.equal(v4Result.migratedFrom, 4)
  assert.deepEqual(v4, v4Original, 'v4 校验/迁移不应修改输入')
  const migratedV4 = v4Result.state
  assert.notEqual(migratedV4, v4)
  assert.deepEqual(migratedV4, {
    ...v4Original,
    schemaVersion: 8,
    mail: { replies: [], nextReplyAt: null },
    settings: { ...v4Original.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  assert.equal(T.isValidStateV4(migratedV4), false)
  assert.equal(T.isValidStateV5(migratedV4), false)
  assert.equal(T.isValidStateV8(migratedV4), true)
  assert.deepEqual(migratedV4.world.discoveries, v4.world.discoveries)
  assert.deepEqual(migratedV4.session, v4.session)
  assert.deepEqual(migratedV4.history, v4.history)
  // v4 已见 08：迁移后第 1 封立即可读（纯派生，不写回复/等待）。
  assert.deepEqual(engine.getMailView(migratedV4, T0), {
    unlocked: true,
    deliveredLetterIds: ['axi-1'],
    currentLetterId: 'axi-1',
    waiting: false,
    friends: false,
    nextReplyAt: null,
  })
  assert.deepEqual(migratedV4.mail, { replies: [], nextReplyAt: null })
  // v4 顶层键冻结：带 mail 的 v4 一律拒绝。
  assert.equal(T.isValidStateV4({ ...v4Original, mail: { replies: [], nextReplyAt: null } }), false)
  assert.equal(T.validateAndMigrateState({ ...v4Original, mail: { replies: [], nextReplyAt: null } }).ok, false)
  // 直接 helper：独立深拷贝且不修改输入。
  const directV4ToV5 = T.migrateV4ToV5(v4)
  assert.deepEqual(directV4ToV5, {
    ...v4Original,
    schemaVersion: 5,
    mail: { replies: [], nextReplyAt: null },
  })
  assert.notEqual(directV4ToV5, v4)
  assert.notEqual(directV4ToV5.world, v4.world)
  assert.notEqual(directV4ToV5.world.plots, v4.world.plots)
  assert.equal(v4.schemaVersion, 4)
  assert.equal('mail' in v4, false)
  assert.deepEqual(v4, v4Original, 'migrateV4ToV5 不应修改输入')
  const directV4ToV6 = T.migrateV5ToV6(directV4ToV5)
  assert.deepEqual(directV4ToV6, {
    ...v4Original,
    schemaVersion: 6,
    mail: { replies: [], nextReplyAt: null },
  })
  assert.deepEqual(directV4ToV6.mail, directV4ToV5.mail)
  assert.notEqual(directV4ToV6.mail, directV4ToV5.mail, 'migrateV5ToV6 应深拷贝 mail')
  assert.notEqual(directV4ToV6, directV4ToV5)
  const directV4ToV7 = T.migrateV6ToV7(directV4ToV6)
  assert.deepEqual(directV4ToV7, {
    ...v4Original,
    schemaVersion: 7,
    mail: { replies: [], nextReplyAt: null },
  })
  assert.equal(T.isValidStateV7(directV4ToV7), true)
  assert.equal(T.isValidStateV6(directV4ToV7), false)
  const directV4ToV8 = T.migrateV7ToV8(directV4ToV7)
  assert.deepEqual(directV4ToV8, migratedV4)
  // v4 未遇 08：迁移后仍锁定，mail 为空。
  const v4NoAxi = structuredClone(v4)
  delete v4NoAxi.world.discoveries['wickholm-cape-08']
  assert.equal(T.isValidStateV4(v4NoAxi), true)
  const v4NoAxiResult = T.validateAndMigrateState(v4NoAxi)
  assert.equal(v4NoAxiResult.ok, true)
  assert.equal(v4NoAxiResult.migratedFrom, 4)
  assert.deepEqual(v4NoAxiResult.state.mail, { replies: [], nextReplyAt: null })
  assert.equal(engine.getMailView(v4NoAxiResult.state, T0).unlocked, false)
  // 幂等：已是 v8，走当前版本深拷贝路径。
  const againV4 = T.validateAndMigrateState(migratedV4)
  assert.equal(againV4.ok, true)
  assert.equal(againV4.migratedFrom, 8)
  assert.deepEqual(againV4.state, migratedV4)

  // --- v3（0.2.4）→ v4 → v5 → v6 → v7 → v8：仅改版本号 + 空 mail + 两个音乐默认值 ---
  const v3 = makeV3State(T0)
  assert.equal(T.isValidStateV3(v3), true)
  assert.equal(T.isValidStateV4(v3), false)
  assert.equal(T.isValidStateV5(v3), false)
  assert.equal(T.isValidState(v3), false)
  const v3Original = structuredClone(v3)
  const v3Result = T.validateAndMigrateState(v3)
  assert.equal(v3Result.ok, true)
  assert.equal(v3Result.migratedFrom, 3)
  assert.deepEqual(v3, v3Original, 'v3 校验/迁移不应修改输入')
  const migratedV3 = v3Result.state
  assert.notEqual(migratedV3, v3)
  assert.equal(migratedV3.schemaVersion, 8)
  assert.deepEqual(migratedV3.mail, { replies: [], nextReplyAt: null })
  assert.equal(T.isValidStateV3(migratedV3), false)
  assert.equal(T.isValidStateV5(migratedV3), false)
  assert.equal(T.isValidStateV8(migratedV3), true)
  const expectedV3Body = structuredClone(v3)
  delete expectedV3Body.schemaVersion
  const actualV3Body = structuredClone(migratedV3)
  delete actualV3Body.schemaVersion
  assert.deepEqual(actualV3Body.mail, { replies: [], nextReplyAt: null })
  delete actualV3Body.mail
  assert.deepEqual(actualV3Body.settings, {
    ...expectedV3Body.settings,
    musicTrack: 'off',
    musicVolume: 0.25,
  })
  delete actualV3Body.settings
  delete expectedV3Body.settings
  assert.deepEqual(actualV3Body, expectedV3Body, 'v3→v8 只应改变 schemaVersion、新增空 mail 与两个音乐默认值')
  // 不补新设置/新路线/新发现/新目的地：旧设置键集、世界、会话、历史、报告全部原样
  assert.deepEqual(
    Object.keys(migratedV3.settings).sort(),
    [...Object.keys(v3.settings), 'musicTrack', 'musicVolume'].sort(),
  )
  assert.equal(migratedV3.world.coins, 888)
  assert.equal(Object.keys(migratedV3.world.discoveries).length, 24)
  assert.deepEqual(migratedV3.world.unlockedDestinations, V3_DESTINATION_IDS)
  assert.deepEqual(migratedV3.world.purchasedUpgrades, V3_UPGRADE_IDS)
  assert.equal(migratedV3.world.unlockedDestinations.includes('wickholm-cape'), false)
  assert.equal(migratedV3.world.purchasedUpgrades.includes('wickholm-cape'), false)
  assert.equal(migratedV3.world.discoveries['wickholm-cape-01'], undefined)
  assert.equal('metCompanions' in migratedV3, false)
  assert.deepEqual(migratedV3.session, v3.session)
  assert.deepEqual(migratedV3.history, v3.history)
  assert.deepEqual(migratedV3.pendingReport, v3.pendingReport)
  // 幂等：已是 v8，走当前版本深拷贝路径
  const againV3 = T.validateAndMigrateState(migratedV3)
  assert.equal(againV3.ok, true)
  assert.equal(againV3.migratedFrom, 8)
  assert.deepEqual(againV3.state, migratedV3)
  // 直接 helper：返回独立深拷贝且不改输入
  const directV3ToV4 = T.migrateV3ToV4(v3)
  assert.equal(directV3ToV4.schemaVersion, 4)
  const directBody = structuredClone(directV3ToV4)
  delete directBody.schemaVersion
  const directExpected = structuredClone(v3)
  delete directExpected.schemaVersion
  assert.deepEqual(directBody, directExpected)
  assert.notEqual(directV3ToV4, v3)
  assert.notEqual(directV3ToV4.world, v3.world)
  assert.notEqual(directV3ToV4.world.plots, v3.world.plots)
  assert.notEqual(directV3ToV4.settings.capsulePos, v3.settings.capsulePos)
  assert.deepEqual(v3, v3Original, 'migrateV3ToV4 不应修改输入')
  assert.equal('mail' in directV3ToV4, false)
  const chainedV3ToV5 = T.migrateV4ToV5(directV3ToV4)
  assert.equal(T.isValidStateV5(chainedV3ToV5), true)
  const chainedV3ToV6 = T.migrateV5ToV6(chainedV3ToV5)
  assert.equal(chainedV3ToV6.schemaVersion, 6)
  assert.equal(T.isValidStateV6(chainedV3ToV6), true)
  const chainedV3ToV7 = T.migrateV6ToV7(chainedV3ToV6)
  assert.equal(chainedV3ToV7.schemaVersion, 7)
  assert.equal(T.isValidStateV7(chainedV3ToV7), true)
  const chainedV3ToV8 = T.migrateV7ToV8(chainedV3ToV7)
  assert.deepEqual(chainedV3ToV8, migratedV3)
  assert.equal(chainedV3ToV8.schemaVersion, 8)
  assert.equal(T.isValidStateV8(chainedV3ToV8), true)

  // --- v2（0.2.2）→ v8 ---
  const v2 = makeV2State(T0)
  assert.equal(T.isValidStateV2(v2), true)
  assert.equal(T.isValidStateV3(v2), false)
  assert.equal(T.isValidState(v2), false)
  const v2Original = structuredClone(v2)
  const v2Result = T.validateAndMigrateState(v2)
  assert.equal(v2Result.ok, true)
  assert.equal(v2Result.migratedFrom, 2)
  assert.deepEqual(v2, v2Original, 'v2 校验/迁移不应修改输入')
  const migratedV2 = v2Result.state
  assert.notEqual(migratedV2, v2)
  assert.equal(migratedV2.schemaVersion, 8)
  assert.deepEqual(migratedV2.mail, { replies: [], nextReplyAt: null })
  assert.equal(T.isValidStateV5(migratedV2), false)
  assert.equal(T.isValidStateV8(migratedV2), true)
  assert.equal(T.isValidStateV2(migratedV2), false)
  assert.equal(T.isValidStateV3(migratedV2), false)

  // 8 → 16 格：保留原 8 格数据，补齐 8 个空地块
  assert.equal(migratedV2.world.plots.length, 16)
  assert.deepEqual(migratedV2.world.plots.slice(0, 8), v2.world.plots)
  for (let index = 8; index < 16; index += 1) {
    assert.deepEqual(migratedV2.world.plots[index], EMPTY_PLOT)
  }
  // 保留 plotCount、金币、已购升级、作物、目的地、发现、统计
  assert.equal(migratedV2.world.plotCount, 8)
  assert.equal(migratedV2.world.coins, 555)
  assert.deepEqual(migratedV2.world.purchasedUpgrades, V2_UPGRADE_IDS)
  assert.deepEqual(migratedV2.world.unlockedCrops, V2_CROP_IDS)
  assert.deepEqual(migratedV2.world.unlockedDestinations, ['near-forest', 'windbell-valley', 'firefly-marsh'])
  assert.equal(migratedV2.world.lastDestinationId, 'firefly-marsh')
  assert.deepEqual(migratedV2.world.discoveries, v2.world.discoveries)
  assert.equal(Object.keys(migratedV2.world.discoveries).length, 24)
  assert.deepEqual(migratedV2.world.stats, v2.world.stats)
  // 设置：v2 值保留 + autoSeedRare:false + 两个音乐默认值
  assert.deepEqual(migratedV2.settings, {
    ...v2.settings,
    autoSeedRare: false,
    musicTrack: 'off',
    musicVolume: 0.25,
  })
  assert.equal(migratedV2.settings.autoSeedRare, false)
  assert.equal(migratedV2.settings.capsuleDock, 'left')
  // 未获得新作物 / 新升级
  for (const cropId of V3_NEW_CROPS) {
    assert.equal(migratedV2.world.unlockedCrops.includes(cropId), false)
    assert.equal(
      migratedV2.world.plots.some(plot => plot.cropId === cropId || plot.lastCropId === cropId),
      false,
    )
  }
  for (const upgradeId of V3_NEW_UPGRADE_IDS) {
    assert.equal(migratedV2.world.purchasedUpgrades.includes(upgradeId), false)
  }
  // 3A/3C/3D 的新路线/新目的地/新发现也不会被迁移赠送
  for (const upgradeId of ['wickholm-cape', 'ember-spring', 'saltmirror-flats', 'highmoor']) {
    assert.equal(migratedV2.world.purchasedUpgrades.includes(upgradeId), false)
    assert.equal(migratedV2.world.unlockedDestinations.includes(upgradeId), false)
  }
  assert.equal(migratedV2.world.discoveries['wickholm-cape-08'], undefined)
  assert.equal(migratedV2.world.discoveries['saltmirror-flats-01'], undefined)
  assert.equal(migratedV2.world.discoveries['highmoor-01'], undefined)
  assert.equal(Object.hasOwn(migratedV2.world, 'companions'), false)
  // 会话/探险/历史/报告保留
  assert.deepEqual(migratedV2.session, v2.session)
  assert.deepEqual(migratedV2.expedition, v2.expedition)
  assert.deepEqual(migratedV2.history, v2.history)
  assert.deepEqual(migratedV2.pendingReport, v2.pendingReport)
  // 幂等
  const againV2 = T.validateAndMigrateState(migratedV2)
  assert.equal(againV2.ok, true)
  assert.equal(againV2.migratedFrom, 8)
  assert.deepEqual(againV2.state, migratedV2)
  // 迁移结果与输入不共享可变对象
  migratedV2.world.plots[0].cropId = null
  migratedV2.world.discoveries['firefly-marsh-01'].count = 99
  migratedV2.history[0].harvest[0].count = 77
  migratedV2.settings.capsulePos.x = 0.9
  assert.equal(v2.world.plots[0].cropId, 'sprout')
  assert.equal(v2.world.discoveries['firefly-marsh-01'].count, 1)
  assert.equal(v2.history[0].harvest[0].count, 1)
  assert.equal(v2.settings.capsulePos.x, 0.25)

  // 0.2.1 的 v2 缺 capsuleDock：校验通过；迁移补 null、autoSeedRare:false 与音乐默认值
  const oldV2 = makeOldV21V2State(T0)
  assert.equal(T.isValidStateV2(oldV2), true)
  assert.equal(Object.hasOwn(oldV2.settings, 'capsuleDock'), false)
  const oldV2Result = T.validateAndMigrateState(oldV2)
  assert.equal(oldV2Result.ok, true)
  assert.equal(oldV2Result.migratedFrom, 2)
  assert.equal(oldV2Result.state.schemaVersion, 8)
  assert.deepEqual(oldV2Result.state.mail, { replies: [], nextReplyAt: null })
  assert.equal(oldV2Result.state.settings.capsuleDock, null)
  assert.equal(oldV2Result.state.settings.autoSeedRare, false)
  assert.equal(oldV2Result.state.settings.musicTrack, 'off')
  assert.equal(oldV2Result.state.settings.musicVolume, 0.25)
  assert.equal(oldV2Result.state.world.plots.length, 16)
  assert.deepEqual(oldV2Result.state.world.plots.slice(0, 8), oldV2.world.plots)
  assert.equal(T.isValidStateV8(oldV2Result.state), true)

  // 直接迁移 helper：v1→v2→v3→v4→v5→v6→v7→v8，每一级都是各自真实形状
  const v1 = makeV1State(T0)
  const v1ToV2 = T.migrateV1ToV2(v1)
  assert.equal(v1ToV2.schemaVersion, 2)
  assert.equal(v1ToV2.world.plots.length, 8)
  assert.equal(Object.hasOwn(v1ToV2.settings, 'autoSeedRare'), false)
  assert.equal(T.isValidStateV2(v1ToV2), true)
  const v2ToV3 = T.migrateV2ToV3(v1ToV2)
  assert.equal(v2ToV3.schemaVersion, 3)
  assert.equal(v2ToV3.world.plots.length, 16)
  assert.equal(v2ToV3.settings.autoSeedRare, false)
  assert.equal(T.isValidStateV3(v2ToV3), true)
  const v3ToV4 = T.migrateV3ToV4(v2ToV3)
  assert.equal(v3ToV4.schemaVersion, 4)
  assert.equal(T.isValidStateV4(v3ToV4), true)
  const v3ToV4Body = structuredClone(v3ToV4)
  delete v3ToV4Body.schemaVersion
  const v2ToV3Body = structuredClone(v2ToV3)
  delete v2ToV3Body.schemaVersion
  assert.deepEqual(v3ToV4Body, v2ToV3Body)
  const v4ToV5Chain = T.migrateV4ToV5(v3ToV4)
  assert.equal(v4ToV5Chain.schemaVersion, 5)
  assert.deepEqual(v4ToV5Chain.mail, { replies: [], nextReplyAt: null })
  assert.equal(T.isValidStateV5(v4ToV5Chain), true)
  const v5ToV6Chain = T.migrateV5ToV6(v4ToV5Chain)
  assert.equal(v5ToV6Chain.schemaVersion, 6)
  assert.deepEqual(v5ToV6Chain.mail, { replies: [], nextReplyAt: null })
  assert.equal(T.isValidStateV6(v5ToV6Chain), true)
  assert.equal(T.isValidStateV5(v5ToV6Chain), false)
  const v6ToV7Chain = T.migrateV6ToV7(v5ToV6Chain)
  assert.equal(v6ToV7Chain.schemaVersion, 7)
  assert.equal(T.isValidStateV7(v6ToV7Chain), true)
  const v7ToV8Chain = T.migrateV7ToV8(v6ToV7Chain)
  assert.equal(v7ToV8Chain.schemaVersion, 8)
  assert.equal(v7ToV8Chain.settings.musicTrack, 'off')
  assert.equal(v7ToV8Chain.settings.musicVolume, 0.25)
  assert.equal(T.isValidStateV8(v7ToV8Chain), true)

  // --- v1（P0）→ v2 → v3 → v4 → v5 → v6 → v7 → v8 ---
  assert.equal(T.isValidStateV1(v1), true)
  assert.equal(T.isValidStateV2(v1), false)
  assert.equal(T.isValidStateV3(v1), false)
  assert.equal(T.isValidStateV4(v1), false)
  const original = structuredClone(v1)
  const result = T.validateAndMigrateState(v1)
  assert.equal(result.ok, true)
  assert.equal(result.migratedFrom, 1)
  assert.deepEqual(v1, original, '校验/迁移不应修改输入')
  const migrated = result.state
  assert.notEqual(migrated, v1)
  assert.equal(migrated.schemaVersion, 8)
  assert.deepEqual(migrated.mail, { replies: [], nextReplyAt: null })
  assert.equal(migrated.createdAt, v1.createdAt)
  assert.equal(migrated.lastSettledAt, v1.lastSettledAt)
  assert.equal(migrated.onboardingDone, v1.onboardingDone)

  // 设置：P0 字段原样保留 + v2 默认值 + autoSeedRare:false + 两个音乐默认值
  assert.deepEqual(migrated.settings, {
    defaultFocusMin: 15,
    autoBreak: false,
    autoReplant: false,
    autoSeedRare: false,
    sound: false,
    notify: false,
    showCapsule: false,
    ambientTrack: DEFAULT_SETTINGS.ambientTrack,
    ambientVolume: DEFAULT_SETTINGS.ambientVolume,
    musicTrack: DEFAULT_SETTINGS.musicTrack,
    musicVolume: DEFAULT_SETTINGS.musicVolume,
    seasonEffects: DEFAULT_SETTINGS.seasonEffects,
    capsulePos: DEFAULT_SETTINGS.capsulePos,
    capsuleDock: DEFAULT_SETTINGS.capsuleDock,
    linkDshSession: DEFAULT_SETTINGS.linkDshSession,
  })
  assert.equal(Object.keys(migrated.settings).length, 15)
  assert.equal(migrated.settings.musicTrack, 'off')
  assert.equal(migrated.settings.musicVolume, 0.25)
  assert.equal(migrated.settings.ambientTrack, 'off')
  assert.equal(migrated.settings.ambientVolume, 0.35)
  assert.equal(migrated.settings.seasonEffects, true)
  assert.equal(migrated.settings.capsulePos, null)
  assert.equal(migrated.settings.capsuleDock, null)
  assert.equal(migrated.settings.linkDshSession, false)
  assert.equal(migrated.settings.autoSeedRare, false)

  // 世界：金币/作物/发现/升级/统计全部保留；plots 补齐到 16 格（v1 6 格 → 10 个空地块）
  assert.equal(migrated.world.coins, v1.world.coins)
  assert.equal(migrated.world.plotCount, 6)
  assert.equal(migrated.world.plots.length, 16)
  assert.deepEqual(migrated.world.plots.slice(0, 6), original.world.plots)
  for (let index = 6; index < 16; index += 1) {
    assert.deepEqual(migrated.world.plots[index], EMPTY_PLOT)
  }
  assert.deepEqual(migrated.world.unlockedCrops, original.world.unlockedCrops)
  assert.deepEqual(migrated.world.unlockedDestinations, original.world.unlockedDestinations)
  assert.equal(migrated.world.unlockedDestinations.includes('wickholm-cape'), false)
  assert.equal(migrated.world.unlockedDestinations.includes('saltmirror-flats'), false)
  assert.equal(migrated.world.unlockedDestinations.includes('highmoor'), false)
  assert.equal(migrated.world.lastDestinationId, original.world.lastDestinationId)
  assert.deepEqual(migrated.world.purchasedUpgrades, original.world.purchasedUpgrades)
  assert.equal(migrated.world.purchasedUpgrades.includes('wickholm-cape'), false)
  assert.deepEqual(migrated.world.discoveries, original.world.discoveries)
  assert.deepEqual(migrated.world.stats, original.world.stats)

  // 进行中的固定专注、探险、历史、待展示报告保留；老记录没有 flow 字段（视为 fixed）
  assert.deepEqual(migrated.session, original.session)
  assert.equal('flow' in migrated.session, false)
  assert.deepEqual(migrated.expedition, original.expedition)
  assert.deepEqual(migrated.history, original.history)
  assert.equal('flow' in migrated.history[0], false)
  assert.deepEqual(migrated.pendingReport, original.pendingReport)
  assert.equal('flow' in migrated.pendingReport.events[0], false)

  // 迁移结果通过 v8 严格校验（不是 v5/v6/v7），且可再次通过（幂等）
  assert.equal(T.isValidStateV8(migrated), true)
  assert.equal(T.isValidStateV7(migrated), false)
  assert.equal(T.isValidStateV5(migrated), false)
  const again = T.validateAndMigrateState(migrated)
  assert.equal(again.ok, true)
  assert.equal(again.migratedFrom, 8)
  assert.deepEqual(again.state, migrated)

  // 迁移结果与输入不共享可变对象
  migrated.world.plots[0].cropId = null
  migrated.world.discoveries['near-forest-01'].count = 99
  migrated.history[0].harvest[0].count = 77
  migrated.settings.ambientTrack = 'rain'
  assert.equal(v1.world.plots[0].cropId, 'sprout')
  assert.equal(v1.world.discoveries['near-forest-01'].count, 1)
  assert.equal(v1.history[0].harvest[0].count, 2)
  assert.equal(v1.settings.ambientTrack, undefined)

  // P0 暂停中的固定专注：pauseFocus 会把 endsAt 置 null（expedition.returnsAt 仍保留原值）
  const pausedV1 = makeV1State(T0)
  pausedV1.session.pausedAt = T0 - 1000
  pausedV1.session.remainingMs = 20 * MIN
  pausedV1.session.endsAt = null
  assert.equal(T.isValidStateV1(pausedV1), true)
  const pausedMigrated = T.validateAndMigrateState(pausedV1)
  assert.equal(pausedMigrated.ok, true)
  assert.equal(pausedMigrated.migratedFrom, 1)
  assert.equal(pausedMigrated.state.session.endsAt, null)
  assert.equal(pausedMigrated.state.session.pausedAt, T0 - 1000)
  assert.equal(pausedMigrated.state.session.remainingMs, 20 * MIN)
  assert.equal(pausedMigrated.state.expedition.returnsAt, T0 + 20 * MIN)
  assert.equal(T.isValidStateV8(pausedMigrated.state), true)

  // 暂停的 flow 会话：v8 直接通过；转换为 v2 形状后 v2 也通过并迁移保留 flow
  const flowPaused = makeFlowBase()
  engine.settle(flowPaused, T0 + 6 * MIN)
  engine.pauseFocus(flowPaused, T0 + 6 * MIN)
  assert.equal(T.isValidStateV8(flowPaused), true)
  assert.equal(T.validateAndMigrateState(flowPaused).ok, true)
  const flowV2 = toV2(flowPaused)
  assert.equal(T.isValidStateV2(flowV2), true)
  const flowV2Result = T.validateAndMigrateState(flowV2)
  assert.equal(flowV2Result.ok, true)
  assert.equal(flowV2Result.migratedFrom, 2)
  assert.equal(flowV2Result.state.session.flow, true)
  assert.equal(flowV2Result.state.world.plots.length, 16)
  assert.equal(T.isValidStateV8(flowV2Result.state), true)

  // 未知 schemaVersion（9、0、小数、字符串、null/undefined）一律拒绝；
  // v8 状态改标 v7、v7 状态改标 v8 也因形状/冻结键集不匹配被拒绝。
  for (const base of [makeV1State(T0), makeV2State(T0), makeV3State(T0), makeV4State(T0), makeV5State(T0), makeV6State(T0), makeV7State(T0), structuredClone(current)]) {
    const unknown = { ...base, schemaVersion: 9 }
    assert.equal(T.validateAndMigrateState(unknown).ok, false)
    assert.equal(T.isValidState(unknown), false)
  }
  for (const bad of [0, 6.5, '8', null, undefined, -1]) {
    assert.equal(T.validateAndMigrateState({ ...structuredClone(current), schemaVersion: bad }).ok, false)
  }
  assert.equal(T.validateAndMigrateState({ ...structuredClone(current), schemaVersion: 7 }).ok, false)
  assert.equal(T.validateAndMigrateState({ ...structuredClone(v7), schemaVersion: 8 }).ok, false)
})

// 1b. v3（0.2.4）、v4（3A）、v5（3B）内容冻结；v6（3C-09）当前内容
// ---------------------------------------------------------------------------

test('1b. 内容表冻结：v3=3/22/24/6/16，v4/v5=4/23/32/6/16（字面量）；v6=4/24/32/7/16、v7=5/25/40/7/16 冻结；v8 当前 7/27/64/7/16；旧版本不泄漏 rainbud/Ember/Saltmirror/Highmoor', () => {
  // 内容表：v3 冻结为 3/22/24/6/16，v4/v5 冻结为 4/23/32/6/16，v6 冻结为 4/24/32/7/16，v7 冻结为 5/25/40/7/16，v8 当前为 7/27/64/7/16。
  const v3Content = T.CONTENT_BY_VERSION[3]
  assert.equal(v3Content.destinations.size, 3)
  assert.equal(v3Content.upgrades.size, V3_UPGRADE_COUNT)
  assert.equal(v3Content.discoveries.size, 24)
  assert.equal(v3Content.crops.size, 6)
  assert.equal(v3Content.maxPlots, 16)
  assert.equal(v3Content.plotsLength, 16)
  assert.deepEqual([...v3Content.destinations].sort(), [...V3_DESTINATION_IDS].sort())
  assert.deepEqual([...v3Content.upgrades].sort(), [...V3_UPGRADE_IDS].sort())
  assert.deepEqual([...v3Content.discoveries].sort(), [...V3_DISCOVERY_IDS].sort())
  assert.deepEqual([...v3Content.crops].sort(), [...V3_CROP_IDS].sort())
  assert.equal(v3Content.destinations.has('wickholm-cape'), false)
  assert.equal(v3Content.upgrades.has('wickholm-cape'), false)
  assert.equal(v3Content.discoveries.has('wickholm-cape-08'), false)

  const v4Content = T.CONTENT_BY_VERSION[4]
  assert.equal(v4Content.destinations.size, 4)
  assert.equal(v4Content.upgrades.size, 23)
  assert.equal(v4Content.discoveries.size, 32)
  assert.equal(v4Content.crops.size, 6)
  assert.equal(v4Content.maxPlots, 16)
  assert.equal(v4Content.plotsLength, 16)
  assert.deepEqual([...v4Content.destinations].sort(), [...V4_DESTINATION_IDS].sort())
  assert.deepEqual([...v4Content.upgrades].sort(), [...V4_UPGRADE_IDS].sort())
  assert.deepEqual([...v4Content.discoveries].sort(), [...V4_DISCOVERY_IDS].sort())
  assert.deepEqual([...v4Content.crops].sort(), [...V4_CROP_IDS].sort())
  assert.equal(v4Content.destinations.has('wickholm-cape'), true)
  assert.equal(v4Content.upgrades.has('wickholm-cape'), true)
  assert.equal(v4Content.discoveries.has('wickholm-cape-08'), true)

  const v5Content = T.CONTENT_BY_VERSION[5]
  assert.equal(v5Content.destinations.size, 4)
  assert.equal(v5Content.upgrades.size, V5_UPGRADE_COUNT)
  assert.equal(v5Content.upgrades.size, 23)
  assert.equal(v5Content.discoveries.size, 32)
  assert.equal(v5Content.crops.size, 6)
  assert.equal(v5Content.maxPlots, 16)
  assert.equal(v5Content.plotsLength, 16)
  assert.deepEqual([...v5Content.destinations].sort(), [...V5_DESTINATION_IDS].sort())
  assert.deepEqual([...v5Content.upgrades].sort(), [...V5_UPGRADE_IDS].sort())
  assert.deepEqual([...v5Content.discoveries].sort(), [...V5_DISCOVERY_IDS].sort())
  assert.deepEqual([...v5Content.crops].sort(), [...V5_CROP_IDS].sort())
  // v5 冻结内容绝不含 3C-09 的 rainbud 与 3C-12 的 Ember Spring id
  assert.equal(v5Content.crops.has('rainbud'), false)
  assert.equal(v5Content.upgrades.has('rainbud'), false)
  assert.equal(v5Content.destinations.has('ember-spring'), false)
  assert.equal(v5Content.upgrades.has('ember-spring'), false)
  for (const id of EMBER_SPRING_DISCOVERY_IDS) assert.equal(v5Content.discoveries.has(id), false)
  // 3B 不新增世界内容 id：v5 与冻结 v4 的集合一致，但对象各自独立。
  for (const key of ['destinations', 'upgrades', 'discoveries', 'crops']) {
    assert.deepEqual([...v5Content[key]].sort(), [...v4Content[key]].sort(), `v5 与 v4 的 ${key} 应一致`)
    assert.notEqual(v5Content[key], v4Content[key], `v5 的 ${key} 应为独立集合`)
  }

  // v6（3C-09）已冻结：4 目的地 / 24 升级 / 32 发现 / 7 作物；绝不含 Ember Spring 的新 id。
  const v6Content = T.CONTENT_BY_VERSION[6]
  assert.equal(v6Content.destinations.size, V6_DESTINATION_COUNT)
  assert.equal(v6Content.upgrades.size, V6_UPGRADE_COUNT)
  assert.equal(v6Content.upgrades.size, 24)
  assert.equal(v6Content.discoveries.size, V6_DISCOVERY_COUNT)
  assert.equal(v6Content.crops.size, V6_CROP_COUNT)
  assert.equal(v6Content.crops.size, 7)
  assert.equal(v6Content.maxPlots, 16)
  assert.equal(v6Content.plotsLength, 16)
  assert.deepEqual([...v6Content.destinations].sort(), [...V6_DESTINATION_IDS].sort())
  assert.deepEqual([...v6Content.upgrades].sort(), [...V6_UPGRADE_IDS].sort())
  assert.deepEqual([...v6Content.discoveries].sort(), [...V6_DISCOVERY_IDS].sort())
  assert.deepEqual([...v6Content.crops].sort(), [...V6_CROP_IDS].sort())
  assert.equal(v6Content.crops.has('rainbud'), true)
  assert.equal(v6Content.upgrades.has('rainbud'), true)
  assert.equal(v6Content.destinations.has('ember-spring'), false, 'v6 不得含 Ember 目的地')
  assert.equal(v6Content.upgrades.has('ember-spring'), false, 'v6 不得含 Ember 路线')
  for (const id of EMBER_SPRING_DISCOVERY_IDS) assert.equal(v6Content.discoveries.has(id), false, `v6 不得含 ${id}`)
  assert.notDeepEqual([...v6Content.upgrades].sort(), [...UPGRADE_ORDER].sort(), 'v6 升级集不再等于当前（v7）顺序')
  assert.equal(v6Content.crops.size, v5Content.crops.size + 1)
  assert.equal(v6Content.upgrades.size, v5Content.upgrades.size + 1)
  assert.equal(v6Content.destinations.size, v5Content.destinations.size)
  assert.equal(v6Content.discoveries.size, v5Content.discoveries.size)

  // v7（3C-12 冻结）：5/25/40/7，是 v6 的严格超集，三个 id 族只新增 1 目的地 + 1 路线 + 8 发现。
  const v7Content = T.CONTENT_BY_VERSION[7]
  assert.equal(v7Content.destinations.size, V7_DESTINATION_COUNT)
  assert.equal(v7Content.destinations.size, 5)
  assert.equal(v7Content.upgrades.size, V7_UPGRADE_COUNT)
  assert.equal(v7Content.upgrades.size, 25)
  assert.equal(v7Content.discoveries.size, V7_DISCOVERY_COUNT)
  assert.equal(v7Content.discoveries.size, 40)
  assert.equal(v7Content.crops.size, V7_CROP_COUNT)
  assert.equal(v7Content.crops.size, 7)
  assert.equal(v7Content.maxPlots, 16)
  assert.equal(v7Content.plotsLength, 16)
  assert.deepEqual([...v7Content.destinations].sort(), [...V7_DESTINATION_IDS].sort())
  assert.deepEqual([...v7Content.upgrades].sort(), [...V7_UPGRADE_IDS].sort())
  assert.deepEqual([...v7Content.discoveries].sort(), [...V7_DISCOVERY_IDS].sort())
  assert.deepEqual([...v7Content.crops].sort(), [...V7_CROP_IDS].sort())
  assert.equal(v7Content.destinations.has('ember-spring'), true)
  assert.equal(v7Content.upgrades.has('ember-spring'), true)
  assert.equal(v7Content.destinations.has('saltmirror-flats'), false, 'v7 不得含盐镜原目的地')
  assert.equal(v7Content.destinations.has('highmoor'), false, 'v7 不得含云上坪目的地')
  assert.equal(v7Content.upgrades.has('saltmirror-flats'), false)
  assert.equal(v7Content.upgrades.has('highmoor'), false)
  for (const id of [...SALT_MIRROR_DISCOVERY_IDS, ...HIGHMOOR_DISCOVERY_IDS]) {
    assert.equal(v7Content.discoveries.has(id), false, `v7 不得含 ${id}`)
  }
  for (const id of EMBER_SPRING_DISCOVERY_IDS) assert.equal(v7Content.discoveries.has(id), true)
  assert.equal(v7Content.crops.has('rainbud'), true)
  assert.equal(v7Content.upgrades.has('rainbud'), true)
  assert.equal(v7Content.destinations.size, v6Content.destinations.size + 1)
  assert.equal(v7Content.upgrades.size, v6Content.upgrades.size + 1)
  assert.equal(v7Content.discoveries.size, v6Content.discoveries.size + 8)
  assert.equal(v7Content.crops.size, v6Content.crops.size)
  for (const key of ['destinations', 'upgrades', 'discoveries', 'crops']) {
    assert.notEqual(v7Content[key], v6Content[key], `v7 的 ${key} 应为独立集合`)
  }

  // v8（3D-04 当前）：7/27/64/7/16，是 v7 的严格超集：
  // 只新增 2 目的地 + 2 路线 + 24 发现（旧 40 不动）、7 种作物不变。
  const v8Content = T.CONTENT_BY_VERSION[8]
  assert.equal(v8Content.destinations.size, CURRENT_DESTINATION_COUNT)
  assert.equal(v8Content.destinations.size, 7)
  assert.equal(v8Content.upgrades.size, CURRENT_UPGRADE_COUNT)
  assert.equal(v8Content.upgrades.size, 27)
  assert.equal(v8Content.discoveries.size, CURRENT_DISCOVERY_COUNT)
  assert.equal(v8Content.discoveries.size, 64)
  assert.equal(v8Content.crops.size, CURRENT_CROP_COUNT)
  assert.equal(v8Content.crops.size, 7)
  assert.equal(v8Content.maxPlots, 16)
  assert.equal(v8Content.plotsLength, 16)
  assert.deepEqual([...v8Content.destinations].sort(), [...V8_DESTINATION_IDS].sort())
  assert.deepEqual([...v8Content.upgrades].sort(), [...V8_UPGRADE_IDS].sort())
  assert.deepEqual([...v8Content.discoveries].sort(), [...V8_DISCOVERY_IDS].sort())
  assert.deepEqual([...v8Content.crops].sort(), [...V8_CROP_IDS].sort())
  assert.deepEqual([...v8Content.upgrades].sort(), [...UPGRADE_ORDER].sort())
  assert.deepEqual([...v8Content.crops].sort(), [...CROP_ORDER].sort())
  assert.equal(v8Content.destinations.has('saltmirror-flats'), true)
  assert.equal(v8Content.destinations.has('highmoor'), true)
  assert.equal(v8Content.upgrades.has('saltmirror-flats'), true)
  assert.equal(v8Content.upgrades.has('highmoor'), true)
  for (const id of SALT_MIRROR_DISCOVERY_IDS) assert.equal(v8Content.discoveries.has(id), true)
  for (const id of HIGHMOOR_DISCOVERY_IDS) assert.equal(v8Content.discoveries.has(id), true)
  assert.equal(v8Content.destinations.size, v7Content.destinations.size + 2)
  assert.equal(v8Content.upgrades.size, v7Content.upgrades.size + 2)
  assert.equal(v8Content.discoveries.size, v7Content.discoveries.size + 24)
  assert.equal(v8Content.crops.size, v7Content.crops.size)
  for (const key of ['destinations', 'upgrades', 'discoveries', 'crops']) {
    assert.notEqual(v8Content[key], v7Content[key], `v8 的 ${key} 应为独立集合`)
  }
  assert.equal(DESTINATION_ORDER.length, CURRENT_DESTINATION_COUNT)
  assert.equal(UPGRADE_ORDER.length, CURRENT_UPGRADE_COUNT)
  assert.equal(DISCOVERIES.length, CURRENT_DISCOVERY_COUNT)
  assert.equal(CROP_ORDER.length, CURRENT_CROP_COUNT)

  // v3/v4/v5/v6/v7 设置键完全一致（13 键）；v8 只新增 musicTrack / musicVolume（15 键）。
  const v3SettingKeys = Object.keys(makeV3State(T0).settings).sort()
  const v4SettingKeys = Object.keys(makeV4State(T0).settings).sort()
  const v7SettingKeys = Object.keys(makeV7State(T0).settings).sort()
  const currentSettingKeys = Object.keys(engine.createInitialState(T0).settings).sort()
  assert.deepEqual(v3SettingKeys, v7SettingKeys)
  assert.deepEqual(v4SettingKeys, v7SettingKeys)
  assert.equal(v7SettingKeys.length, 13)
  assert.equal(currentSettingKeys.length, 15)
  assert.deepEqual(currentSettingKeys, [...v7SettingKeys, 'musicTrack', 'musicVolume'].sort())
  assert.equal(currentSettingKeys.includes('autoSeedRare'), true)
  assert.equal(currentSettingKeys.includes('musicTrack'), true)
  assert.equal(currentSettingKeys.includes('musicVolume'), true)
  assert.equal(currentSettingKeys.some(key => /companion|letter|post/i.test(key)), false)
  for (const id of WICKHOLM_DISCOVERY_IDS) {
    assert.equal(v4Content.discoveries.has(id), true)
    assert.equal(v3Content.discoveries.has(id), false)
  }
  for (const id of EMBER_SPRING_DISCOVERY_IDS) {
    assert.equal(v7Content.discoveries.has(id), true)
    assert.equal(v6Content.discoveries.has(id), false)
  }
  for (const id of [...SALT_MIRROR_DISCOVERY_IDS, ...HIGHMOOR_DISCOVERY_IDS]) {
    assert.equal(v8Content.discoveries.has(id), true)
    assert.equal(v7Content.discoveries.has(id), false)
  }
  // 旧 24 仍与冻结集合一致；新 8（Wickholm）与 Ember 8 不与旧 24 冲突
  assert.equal(V3_DISCOVERY_IDS.length, 24)
  assert.equal(new Set([...OLD_DISCOVERY_IDS, ...WICKHOLM_DISCOVERY_IDS]).size, 32)
  assert.equal(new Set([...V6_DISCOVERY_IDS, ...EMBER_SPRING_DISCOVERY_IDS]).size, 40)
  for (const id of OLD_DISCOVERY_IDS) assert.ok(DISCOVERIES.some(item => item.id === id), `旧发现应保留：${id}`)
  for (const id of WICKHOLM_DISCOVERY_IDS) assert.ok(DISCOVERIES.some(item => item.id === id), `新发现应存在：${id}`)
  for (const id of EMBER_SPRING_DISCOVERY_IDS) assert.ok(DISCOVERIES.some(item => item.id === id), `Ember 发现应存在：${id}`)

  // 有效 v3 旧档：identity 迁移到 v4，再到 v5 → v6 → v7 → v8；旧内容在各版本下也有效。
  const v3 = makeV3State(T0)
  assert.equal(T.isValidStateV3(v3), true)
  const migrated = T.migrateV3ToV4(v3)
  assert.equal(T.isValidStateV4(migrated), true)
  assert.equal(T.validateAndMigrateState(v3).migratedFrom, 3)
  const migratedV5 = T.migrateV4ToV5(migrated)
  assert.equal(T.isValidStateV5(migratedV5), true)
  assert.equal(T.isValidStateV4(migratedV5), false)
  assert.equal(T.isValidStateV7(migratedV5), false)
  const migratedV6 = T.migrateV5ToV6(migratedV5)
  assert.equal(T.isValidStateV6(migratedV6), true)
  assert.equal(T.isValidStateV7(migratedV6), false)
  assert.equal(T.isValidStateV5(migratedV6), false)
  const migratedV7 = T.migrateV6ToV7(migratedV6)
  assert.equal(T.isValidStateV7(migratedV7), true)
  assert.equal(T.isValidStateV6(migratedV7), false)
  const migratedV8 = T.migrateV7ToV8(migratedV7)
  assert.equal(T.isValidStateV8(migratedV8), true)
  assert.equal(T.isValidStateV7(migratedV8), false)

  // v3 含任一 3A 新 id：v3 校验与迁移链全部拒绝（不泄漏进旧档）
  const v3Cases = [
    ['解锁潮灯岬目的地', state => { state.world.unlockedDestinations.push('wickholm-cape') }],
    ['lastDestinationId 为潮灯岬', state => { state.world.lastDestinationId = 'wickholm-cape' }],
    ['拥有潮灯岬路线', state => { state.world.purchasedUpgrades.push('wickholm-cape') }],
    ['发现潮灯岬-01', state => {
      state.world.discoveries['wickholm-cape-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['发现潮灯岬-08（伙伴）', state => {
      state.world.discoveries['wickholm-cape-08'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['会话目的地为潮灯岬', state => { state.session.destinationId = 'wickholm-cape' }],
    ['探险目的地为潮灯岬', state => { state.expedition.destinationId = 'wickholm-cape' }],
    ['历史目的地为潮灯岬', state => { state.history[0].destinationId = 'wickholm-cape' }],
    ['历史发现为潮灯岬-01', state => {
      state.history[0].discoveries[0] = { ...state.history[0].discoveries[0], id: 'wickholm-cape-01', title: '雾里的灯' }
    }],
    ['报告目的地为潮灯岬', state => { state.pendingReport.events[0].destinationId = 'wickholm-cape' }],
    ['报告发现为潮灯岬-08', state => {
      state.pendingReport.events[0].discoveries[0] = {
        ...state.pendingReport.events[0].discoveries[0],
        id: 'wickholm-cape-08',
        title: '守灯的人',
        text: '……',
        destinationId: 'wickholm-cape',
      }
    }],
    ['设置新增伙伴字段', state => { state.settings.metCompanions = ['axi'] }],
    ['顶层新增伙伴字段', state => { state.metCompanions = ['axi'] }],
    ['世界新增伙伴字段', state => { state.world.metCompanions = ['axi'] }],
  ]
  for (const [label, mutate] of v3Cases) rejectV3(label, v3, mutate)

  // v5/v6/v7/v8 不新增伙伴状态字段：伙伴是否遇见只由发现记录推导
  const forbiddenKeys = [
    ['设置不得新增伙伴字段', state => { state.settings.metCompanions = ['axi'] }],
    ['顶层不得新增伙伴字段', state => { state.metCompanions = ['axi'] }],
    ['世界不得新增伙伴字段', state => { state.world.metCompanions = ['axi'] }],
    ['设置不得新增 unlockedCompanions', state => { state.settings.unlockedCompanions = ['axi'] }],
  ]
  for (const [label, mutate] of forbiddenKeys) {
    rejectV5(`v5 ${label}`, migratedV5, mutate)
    rejectV6(`v6 ${label}`, migratedV6, mutate)
    rejectV7(`v7 ${label}`, migratedV7, mutate)
    rejectCurrent(`v8 ${label}`, migratedV8, mutate)
  }

  // 同一批 3A 新内容放进 v4 形状（迁移后的旧档）应被接受
  const v4WithNew = structuredClone(migrated)
  v4WithNew.world.unlockedDestinations.push('wickholm-cape')
  v4WithNew.world.lastDestinationId = 'wickholm-cape'
  v4WithNew.world.purchasedUpgrades.push('wickholm-cape')
  v4WithNew.world.discoveries['wickholm-cape-08'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  v4WithNew.session.destinationId = 'wickholm-cape'
  v4WithNew.expedition.destinationId = 'wickholm-cape'
  v4WithNew.history[0].destinationId = 'wickholm-cape'
  v4WithNew.pendingReport.events[0].destinationId = 'wickholm-cape'
  assert.equal(T.isValidStateV4(v4WithNew), true)
  assert.equal(T.isValidStateV3(v4WithNew), false)
  assert.equal(T.validateAndMigrateState(v4WithNew).ok, true)
  assert.equal(T.validateAndMigrateState(v4WithNew).migratedFrom, 4)
  const v5WithNew = T.migrateV4ToV5(v4WithNew)
  assert.equal(T.isValidStateV5(v5WithNew), true)
  assert.deepEqual(v5WithNew.mail, { replies: [], nextReplyAt: null })
  const v6WithNew = T.migrateV5ToV6(v5WithNew)
  assert.equal(T.isValidStateV6(v6WithNew), true)
  assert.equal(T.isValidStateV5(v6WithNew), false)
  const v7WithNew = T.migrateV6ToV7(v6WithNew)
  assert.equal(T.isValidStateV7(v7WithNew), true)
  assert.equal(T.isValidStateV6(v7WithNew), false)
  const v8WithNew = T.migrateV7ToV8(v7WithNew)
  assert.equal(T.isValidStateV8(v8WithNew), true)
  assert.equal(T.isValidStateV7(v8WithNew), false)

  // v4 接受全部 32 条 v4 发现记录；v3 只接受旧 24 条（声明全部 40 条会被 v4 拒绝：Ember 是 v7 内容）。
  const v4All = structuredClone(migrated)
  v4All.world.discoveries = Object.fromEntries(
    V4_DISCOVERY_IDS.map(id => [id, { firstFoundAt: T0, lastFoundAt: T0, count: 1 }]),
  )
  assert.equal(Object.keys(v4All.world.discoveries).length, 32)
  assert.equal(T.isValidStateV4(v4All), true)
  assert.equal(T.isValidStateV3(v4All), false)
  const v4WithEmber = structuredClone(migrated)
  v4WithEmber.world.discoveries['ember-spring-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(T.isValidStateV4(v4WithEmber), false)
  const v6All = structuredClone(makeV6State(T0))
  v6All.world.discoveries = Object.fromEntries(
    V7_DISCOVERY_IDS.map(id => [id, { firstFoundAt: T0, lastFoundAt: T0, count: 1 }]),
  )
  assert.equal(T.isValidStateV6(v6All), false, 'v6 不得接受 Ember 发现记录')
})

// ---------------------------------------------------------------------------
// 2. v1 严格拒绝
// ---------------------------------------------------------------------------

test('2. v1 严格校验：非 P0 形状、v2/v3/v4/v5 新内容、缺字段或多余字段一律拒绝', () => {
  const cases = [
    ['缺少 schemaVersion', state => { delete state.schemaVersion }],
    ['schemaVersion 未知', state => { state.schemaVersion = 8 }],
    ['plots 已补齐到 8（不是 v1 形状）', state => { state.world.plots.push(structuredClone(EMPTY_PLOT), structuredClone(EMPTY_PLOT)) }],
    ['plots 只有 5 块', state => { state.world.plots.pop() }],
    ['plotCount 为 7', state => { state.world.plotCount = 7 }],
    ['含新设置 ambientTrack', state => { state.settings.ambientTrack = 'off' }],
    ['含 2A 设置 autoSeedRare', state => { state.settings.autoSeedRare = false }],
    ['设置缺 showCapsule', state => { delete state.settings.showCapsule }],
    ['含新作物 radish（unlockedCrops）', state => { state.world.unlockedCrops.push('radish') }],
    ['含新作物 glowgrass（地块）', state => { state.world.plots[1].cropId = 'glowgrass' }],
    ['含萤火湿地发现', state => { state.world.discoveries['firefly-marsh-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 } }],
    ['含 firefly-marsh 升级', state => { state.world.purchasedUpgrades.push('firefly-marsh') }],
    ['含 plot-7 升级', state => { state.world.purchasedUpgrades.push('plot-7') }],
    ['含 plot-9 升级', state => { state.world.purchasedUpgrades.push('plot-9') }],
    ['含 radish 升级', state => { state.world.purchasedUpgrades.push('radish') }],
    ['含 berry 升级', state => { state.world.purchasedUpgrades.push('berry') }],
    ['含 glowgrass 升级', state => { state.world.purchasedUpgrades.push('glowgrass') }],
    ['含潮灯岬路线升级', state => { state.world.purchasedUpgrades.push('wickholm-cape') }],
    ['含潮灯岬发现', state => {
      state.world.discoveries['wickholm-cape-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['解锁潮灯岬目的地', state => { state.world.unlockedDestinations.push('wickholm-cape') }],
    ['lastDestinationId 为潮灯岬', state => { state.world.lastDestinationId = 'wickholm-cape' }],
    ['含装饰升级', state => { state.world.purchasedUpgrades.push('deco-lantern') }],
    ['解锁了 firefly-marsh 目的地', state => { state.world.unlockedDestinations.push('firefly-marsh') }],
    ['lastDestinationId 为 firefly-marsh', state => { state.world.lastDestinationId = 'firefly-marsh' }],
    ['历史收获含新作物', state => { state.history[0].harvest[0].cropId = 'radish' }],
    ['历史收获超过 6 条', state => { state.history[0].harvest = Array.from({ length: 7 }, () => ({ cropId: 'sprout', name: '晨芽', count: 1, gold: 12 })) }],
    ['历史记录带 flow 字段', state => { state.history[0].flow = false }],
    ['会话带 flow 字段', state => { state.session.flow = false }],
    ['报告事件带 flow 字段', state => { state.pendingReport.events[0].flow = false }],
    ['含 v5 mail 字段', state => { state.mail = { replies: [], nextReplyAt: null } }],
    ['会话 kind 未知', state => { state.session.kind = 'nap' }],
    ['多一个顶层字段', state => { state.extra = true }],
    ['暂停但 endsAt 非 null', state => { state.session.pausedAt = T0; state.session.endsAt = T0 + MIN }],
    ['会话缺 label', state => { delete state.session.label }],
    ['未知目的地', state => { state.world.unlockedDestinations.push('moon') }],
    ['未知发现 id', state => { state.world.discoveries['near-forest-99'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 } }],
  ]
  for (const [label, mutate] of cases) {
    const state = makeV1State(T0)
    mutate(state)
    assert.equal(T.isValidStateV1(state), false, `v1 应拒绝：${label}`)
    assert.equal(T.validateAndMigrateState(state).ok, false, `validateAndMigrateState 应拒绝：${label}`)
  }
  for (const value of [null, undefined, 42, 'x', [], {}, { schemaVersion: 1 }]) {
    assert.equal(T.validateAndMigrateState(value).ok, false)
  }
  // 未修改的 fixture 仍有效，证明上面的拒绝不是 fixture 本身坏了
  assert.equal(T.isValidStateV1(makeV1State(T0)), true)
})

// ---------------------------------------------------------------------------
// 3. v7 正向：引擎生命周期 / 老记录 / 全部当前 id
// ---------------------------------------------------------------------------

test('3. v8 正向：引擎全生命周期状态、缺省 flow 的老记录、全部当前升级/目的地/作物/发现 id 与 15 项设置均通过', () => {
  const states = []
  const initial = engine.createInitialState(T0)
  states.push(['initial', structuredClone(initial)])
  const fixed = makeFixedBase()
  states.push(['fixed active', structuredClone(fixed)])
  engine.settle(fixed, T0 + 10 * MIN)
  engine.pauseFocus(fixed, T0 + 10 * MIN)
  states.push(['fixed paused', structuredClone(fixed)])
  engine.resumeFocus(fixed, T0 + 20 * MIN)
  engine.settle(fixed, T0 + 35 * MIN)
  states.push(['fixed completed + break', structuredClone(fixed)])
  const flow = makeFlowBase()
  states.push(['flow active', structuredClone(flow)])
  engine.settle(flow, T0 + 6 * MIN)
  engine.pauseFocus(flow, T0 + 6 * MIN)
  states.push(['flow paused', structuredClone(flow)])
  engine.resumeFocus(flow, T0 + 20 * MIN)
  engine.settle(flow, T0 + 30 * MIN)
  engine.endFocusEarly(flow, T0 + 31 * MIN)
  states.push(['flow completed + break', structuredClone(flow)])
  const flowEarly = engine.createInitialState(T0)
  engine.startFocus(flowEarly, T0, { mode: 'flow' })
  engine.endFocusEarly(flowEarly, T0 + 3 * MIN)
  states.push(['flow early', structuredClone(flowEarly)])
  const flowLong = engine.createInitialState(T0)
  engine.startFocus(flowLong, T0, { mode: 'flow' })
  engine.settle(flowLong, T0 + 30 * MIN)
  engine.endFocusEarly(flowLong, T0 + 30 * MIN)
  states.push(['flow long break', structuredClone(flowLong)])

  for (const [label, state] of states) {
    assert.equal(T.isValidStateV8(state), true, `引擎状态应通过 v8 校验：${label}`)
    assert.equal(T.isValidStateV7(state), false, `v7 校验器应拒绝 v8 引擎状态：${label}`)
    assert.equal(T.isValidStateV5(state), false, `v7 引擎状态不应通过 v5 校验：${label}`)
    assert.equal(T.isValidState(state), true, `isValidState 应通过：${label}`)
    assert.equal(T.isValidStateV4(state), false, `v7 引擎状态不应通过 v4 校验：${label}`)
    assert.equal(T.isValidStateV3(state), false, `v7 引擎状态不应通过 v3 校验：${label}`)
    assert.equal(T.isValidStateV2(state), false, `v7 引擎状态不应通过 v2 校验：${label}`)
    const result = T.validateAndMigrateState(state)
    assert.equal(result.ok, true, `validateAndMigrateState：${label}`)
    assert.equal(result.migratedFrom, 8, `当前版本应报告 migratedFrom 8：${label}`)
  }

  // v5 中缺省 flow 的历史/报告（老 P0/P1 记录）仍按 fixed 处理
  const legacyRecords = makeCompletedBase()
  delete legacyRecords.history[0].flow
  delete legacyRecords.pendingReport.events[0].flow
  assert.equal('flow' in legacyRecords.history[0], false)
  assert.equal('flow' in legacyRecords.pendingReport.events[0], false)
  assert.equal(T.isValidStateV8(legacyRecords), true)

  // 固定会话 flow:false 与缺省 flow 都有效
  const fixedNoFlow = makeFixedBase()
  delete fixedNoFlow.session.flow
  assert.equal(T.isValidStateV8(fixedNoFlow), true)

  // v6 设置必填 capsuleDock 与 autoSeedRare（0.2.1 缺 capsuleDock 的 v2 由迁移补齐，见测试 1）
  for (const key of ['capsuleDock', 'autoSeedRare', 'musicTrack', 'musicVolume']) {
    const missing = engine.createInitialState(T0)
    delete missing.settings[key]
    assert.equal(T.isValidStateV8(missing), false, `v8 应要求设置 ${key}`)
    assert.equal(T.validateAndMigrateState(missing).ok, false)
  }
  // 0.2.1 的 v2 状态经 updateSettings 补上 capsuleDock 后仍通过 v2 校验
  const oldV2Docked = makeOldV21V2State(T0)
  assert.equal(T.isValidStateV2(oldV2Docked), true)
  assert.deepEqual(engine.updateSettings(oldV2Docked, { capsuleDock: 'left' }), { ok: true })
  assert.equal(oldV2Docked.settings.capsuleDock, 'left')
  assert.equal(T.isValidStateV2(oldV2Docked), true)
  assert.equal(T.isValidStateV5(oldV2Docked), false)
  assert.equal(T.isValidStateV8(oldV2Docked), false)

  // 2A 设置 autoSeedRare：引擎 updateSettings 接受布尔值、拒绝非布尔
  const settingsState = engine.createInitialState(T0)
  assert.equal(settingsState.settings.autoSeedRare, false)
  assert.equal(T.isValidStateV8(settingsState), true)
  assert.deepEqual(engine.updateSettings(settingsState, { autoSeedRare: true }), { ok: true })
  assert.equal(settingsState.settings.autoSeedRare, true)
  assert.equal(T.isValidStateV8(settingsState), true)
  assert.deepEqual(engine.updateSettings(settingsState, { autoSeedRare: 'yes' }), { ok: false, error: 'invalid-settings' })
  assert.equal(settingsState.settings.autoSeedRare, true, '非法设置不应产生部分更新')

  // 全部当前升级（27）、7 个目的地、7 种作物、64 条发现与 15 项设置
  const full = engine.createInitialState(T0)
  full.world.plotCount = 16
  full.world.unlockedCrops = [...CROP_ORDER]
  assert.deepEqual([...full.world.unlockedCrops].sort(), Object.keys(CROPS).sort())
  assert.equal(CROP_ORDER.length, 7)
  full.world.unlockedDestinations = [...DESTINATION_ORDER]
  full.world.lastDestinationId = 'highmoor'
  full.world.purchasedUpgrades = [...UPGRADE_ORDER]
  full.world.plots[0] = { cropId: 'radish', growthMs: 0, lastCropId: 'radish' }
  full.world.plots[1] = { cropId: 'berry', growthMs: 0, lastCropId: 'berry' }
  full.world.plots[2] = { cropId: 'glowgrass', growthMs: 0, lastCropId: 'glowgrass' }
  full.world.plots[3] = { cropId: 'star', growthMs: 0, lastCropId: 'star' }
  full.world.discoveries = Object.fromEntries(
    DISCOVERIES.map(discovery => [discovery.id, { firstFoundAt: T0, lastFoundAt: T0, count: 1 }]),
  )
  full.settings = {
    ...DEFAULT_SETTINGS,
    ambientTrack: 'stream',
    ambientVolume: 0,
    musicTrack: 'highmoor',
    musicVolume: 0.5,
    seasonEffects: false,
    capsulePos: { x: 0, y: 1 },
    capsuleDock: 'right',
    linkDshSession: true,
    autoSeedRare: true,
  }
  assert.equal(full.world.purchasedUpgrades.length, CURRENT_UPGRADE_COUNT)
  assert.equal(UPGRADE_ORDER.length, CURRENT_UPGRADE_COUNT)
  assert.equal(full.world.unlockedDestinations.length, CURRENT_DESTINATION_COUNT)
  assert.equal(Object.keys(full.world.discoveries).length, CURRENT_DISCOVERY_COUNT)
  assert.equal(full.world.plots.length, 16)
  assert.equal(Object.keys(full.settings).length, 15)
  assert.equal(T.isValidStateV8(full), true)
  assert.equal(T.isValidStateV7(full), false)
  assert.equal(T.isValidStateV5(full), false)
  assert.equal(T.validateAndMigrateState(full).migratedFrom, 8)
  assert.equal(full.world.unlockedDestinations.includes('wickholm-cape'), true)
  assert.equal(full.world.purchasedUpgrades.includes('wickholm-cape'), true)
  assert.equal(full.world.unlockedDestinations.includes('saltmirror-flats'), true)
  assert.equal(full.world.unlockedDestinations.includes('highmoor'), true)
  assert.equal(full.world.purchasedUpgrades.includes('saltmirror-flats'), true)
  assert.equal(full.world.purchasedUpgrades.includes('highmoor'), true)
  assert.equal(full.world.purchasedUpgrades.includes('rainbud'), true)
  assert.equal(full.world.unlockedCrops.includes('rainbud'), true)
  assert.ok(full.world.discoveries['wickholm-cape-08'])
  assert.ok(full.world.discoveries['saltmirror-flats-12'])
  assert.ok(full.world.discoveries['highmoor-12'])

  // v6 历史/报告允许新作物（含 rainbud）与 16 条收获（每个已解锁地块一条）
  const allCrops = structuredClone(makeCompletedBase())
  const allCropEntries = CROP_ORDER.map((cropId, index) => ({
    cropId,
    name: CROPS[cropId].name,
    count: index + 1,
    gold: (index + 1) * CROPS[cropId].harvestGold,
  }))
  assert.equal(allCropEntries.some(item => item.cropId === 'rainbud'), true)
  const sixteenHarvest = Array.from({ length: 16 }, (_, index) => ({ ...allCropEntries[index % allCropEntries.length] }))
  assert.equal(sixteenHarvest.some(item => item.cropId === 'rainbud'), true)
  allCrops.history[0].harvest = structuredClone(sixteenHarvest)
  allCrops.pendingReport.events[0].harvest = structuredClone(sixteenHarvest)
  const sixteenGold = sixteenHarvest.reduce((sum, item) => sum + item.gold, 0)
  allCrops.history[0].harvestGold = sixteenGold
  allCrops.pendingReport.events[0].harvestGold = sixteenGold
  assert.equal(T.isValidStateV8(allCrops), true)
  assert.equal(T.validateAndMigrateState(allCrops).ok, true)

  // 暂停的固定会话（endsAt null）在 v6 中有效
  const pausedFixed = makeFixedBase()
  engine.settle(pausedFixed, T0 + 5 * MIN)
  engine.pauseFocus(pausedFixed, T0 + 5 * MIN)
  assert.equal(pausedFixed.session.endsAt, null)
  assert.equal(T.isValidStateV8(pausedFixed), true)

  // 暂停的 flow 与 flow 目的地 firefly-marsh 有效
  const fireflyFlow = engine.createInitialState(T0)
  fireflyFlow.world.unlockedDestinations.push('firefly-marsh')
  engine.startFocus(fireflyFlow, T0, { mode: 'flow', destinationId: 'firefly-marsh' })
  engine.pauseFocus(fireflyFlow, T0 + MIN)
  assert.equal(T.isValidStateV8(fireflyFlow), true)

  // v2 校验器同样支持 Flowtime（v2 形状、flow 字段与旧记录缺省 flow）
  const v2Flow = toV2(makeFlowBase())
  assert.equal(T.isValidStateV2(v2Flow), true)
  assert.equal(T.validateAndMigrateState(v2Flow).migratedFrom, 2)
  const v2FlowLegacy = toV2(makeCompletedBase())
  delete v2FlowLegacy.history[0].flow
  delete v2FlowLegacy.pendingReport.events[0].flow
  assert.equal(T.isValidStateV2(v2FlowLegacy), true)
})

// ---------------------------------------------------------------------------
// 4. v8 严格拒绝（设置 / 世界 / 地块）与 v2/v3 历史内容冻结
// ---------------------------------------------------------------------------

test('4. v8 严格校验（设置/世界/地块）：缺失、未知枚举、越界、未知 id、多余字段全部拒绝；v2/v3 拒绝新内容', () => {
  const initial = engine.createInitialState(T0)

  // --- 设置 ---
  for (const key of ['ambientTrack', 'ambientVolume', 'musicTrack', 'musicVolume', 'seasonEffects', 'capsulePos', 'capsuleDock', 'linkDshSession', 'autoSeedRare']) {
    rejectCurrent(`设置缺 ${key}`, initial, state => { delete state.settings[key] })
  }
  const settingsCases = [
    ['autoSeedRare 非布尔（字符串）', state => { state.settings.autoSeedRare = 'true' }],
    ['autoSeedRare 非布尔（数字）', state => { state.settings.autoSeedRare = 1 }],
    ['autoSeedRare 非布尔（null）', state => { state.settings.autoSeedRare = null }],
    ['ambientTrack 未知', state => { state.settings.ambientTrack = 'metal' }],
    ['ambientTrack 非字符串', state => { state.settings.ambientTrack = null }],
    ['ambientVolume 小于 0', state => { state.settings.ambientVolume = -0.01 }],
    ['ambientVolume 大于 1', state => { state.settings.ambientVolume = 1.01 }],
    ['ambientVolume 字符串', state => { state.settings.ambientVolume = '0.5' }],
    ['ambientVolume NaN', state => { state.settings.ambientVolume = Number.NaN }],
    ['ambientVolume Infinity', state => { state.settings.ambientVolume = Number.POSITIVE_INFINITY }],
    ['musicTrack 未知枚举', state => { state.settings.musicTrack = 'rain' }],
    ['musicTrack 空字符串', state => { state.settings.musicTrack = '' }],
    ['musicTrack 大写', state => { state.settings.musicTrack = 'Saltmirror' }],
    ['musicTrack 非字符串', state => { state.settings.musicTrack = null }],
    ['musicTrack 数字', state => { state.settings.musicTrack = 1 }],
    ['musicTrack 数组', state => { state.settings.musicTrack = ['off'] }],
    ['musicVolume 小于 0', state => { state.settings.musicVolume = -0.01 }],
    ['musicVolume 大于 1', state => { state.settings.musicVolume = 1.01 }],
    ['musicVolume 字符串', state => { state.settings.musicVolume = '0.25' }],
    ['musicVolume NaN', state => { state.settings.musicVolume = Number.NaN }],
    ['musicVolume Infinity', state => { state.settings.musicVolume = Number.POSITIVE_INFINITY }],
    ['musicVolume null', state => { state.settings.musicVolume = null }],
    ['seasonEffects 非布尔', state => { state.settings.seasonEffects = 1 }],
    ['linkDshSession 字符串', state => { state.settings.linkDshSession = 'false' }],
    ['capsuleDock 未知枚举', state => { state.settings.capsuleDock = 'center' }],
    ['capsuleDock 大写', state => { state.settings.capsuleDock = 'LEFT' }],
    ['capsuleDock 大小写混合', state => { state.settings.capsuleDock = 'Right' }],
    ['capsuleDock 空字符串', state => { state.settings.capsuleDock = '' }],
    ['capsuleDock 带空白', state => { state.settings.capsuleDock = ' left' }],
    ['capsuleDock 数字', state => { state.settings.capsuleDock = 0 }],
    ['capsuleDock 布尔', state => { state.settings.capsuleDock = true }],
    ['capsuleDock 数组', state => { state.settings.capsuleDock = ['left'] }],
    ['capsuleDock 对象', state => { state.settings.capsuleDock = { side: 'left' } }],
    ['capsulePos 非对象', state => { state.settings.capsulePos = 'corner' }],
    ['capsulePos 数组', state => { state.settings.capsulePos = [] }],
    ['capsulePos 缺 y', state => { state.settings.capsulePos = { x: 0.5 } }],
    ['capsulePos 多余嵌套字段', state => { state.settings.capsulePos = { x: 0.5, y: 0.5, z: 0 } }],
    ['capsulePos x 越界', state => { state.settings.capsulePos = { x: -0.01, y: 0.5 } }],
    ['capsulePos y 越界', state => { state.settings.capsulePos = { x: 0.5, y: 1.01 } }],
    ['capsulePos 坐标字符串', state => { state.settings.capsulePos = { x: '0.5', y: 0.5 } }],
    ['capsulePos 坐标 NaN', state => { state.settings.capsulePos = { x: Number.NaN, y: 0.5 } }],
    ['defaultFocusMin 太小', state => { state.settings.defaultFocusMin = 4 }],
    ['defaultFocusMin 太大', state => { state.settings.defaultFocusMin = 121 }],
    ['defaultFocusMin 非整数', state => { state.settings.defaultFocusMin = 25.5 }],
    ['autoBreak 非布尔', state => { state.settings.autoBreak = 1 }],
    ['设置多一个键', state => { state.settings.extra = true }],
    ['设置是数组', state => { state.settings = [] }],
    ['设置缺 P0 字段', state => { delete state.settings.sound }],
  ]
  for (const [label, mutate] of settingsCases) rejectCurrent(label, initial, mutate)

  // --- 世界 / 地块 / 发现 ---
  const worldCases = [
    ['未知顶层字段', state => { state.world.extra = 1 }],
    ['金币为负', state => { state.world.coins = -1 }],
    ['金币非整数', state => { state.world.coins = 30.5 }],
    ['金币是字符串', state => { state.world.coins = '30' }],
    ['金币 NaN', state => { state.world.coins = Number.NaN }],
    ['plotCount 为 0', state => { state.world.plotCount = 0 }],
    ['plotCount 为 17', state => { state.world.plotCount = 17 }],
    ['plotCount 非整数', state => { state.world.plotCount = 4.5 }],
    ['plots 长度 15', state => { state.world.plots.pop() }],
    ['plots 长度 17', state => { state.world.plots.push(structuredClone(EMPTY_PLOT)) }],
    ['plots 非数组', state => { state.world.plots = {} }],
    ['地块多字段', state => { state.world.plots[2].extra = 1 }],
    ['地块未知作物', state => { state.world.plots[2].cropId = 'tomato' }],
    ['地块 growthMs 为负', state => { state.world.plots[2].growthMs = -1 }],
    ['地块 growthMs 是字符串', state => { state.world.plots[2].growthMs = '0' }],
    ['地块 lastCropId 未知', state => { state.world.plots[2].lastCropId = 'tomato' }],
    ['地块为 null', state => { state.world.plots[2] = null }],
    ['unlockedCrops 未知', state => { state.world.unlockedCrops.push('tomato') }],
    ['unlockedCrops 重复', state => { state.world.unlockedCrops.push('sprout') }],
    ['unlockedCrops 非数组', state => { state.world.unlockedCrops = 'sprout' }],
    ['unlockedDestinations 未知', state => { state.world.unlockedDestinations.push('moon') }],
    ['unlockedDestinations 重复', state => { state.world.unlockedDestinations.push('near-forest') }],
    ['lastDestinationId 未知', state => { state.world.lastDestinationId = 'moon' }],
    ['lastDestinationId 为 null', state => { state.world.lastDestinationId = null }],
    ['purchasedUpgrades 未知', state => { state.world.purchasedUpgrades.push('plot-17') }],
    ['purchasedUpgrades 不是当前升级', state => { state.world.purchasedUpgrades.push('tomato-seeds') }],
    ['purchasedUpgrades 重复', state => { state.world.purchasedUpgrades = ['plot-5', 'plot-5'] }],
    ['purchasedUpgrades 未解锁的装饰名', state => { state.world.purchasedUpgrades.push('deco-unknown') }],
    ['discoveries 非对象', state => { state.world.discoveries = [] }],
    ['discoveries 未知 id', state => { state.world.discoveries['near-forest-99'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 } }],
    ['discoveries 未知新区域 id', state => { state.world.discoveries['wickholm-cape-09'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 } }],
    ['discoveries count 为 0', state => { state.world.discoveries['near-forest-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 0 } }],
    ['discoveries count 非整数', state => { state.world.discoveries['near-forest-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1.5 } }],
    ['discoveries 缺 lastFoundAt', state => { state.world.discoveries['near-forest-01'] = { firstFoundAt: T0, count: 1 } }],
    ['discoveries 多字段', state => { state.world.discoveries['near-forest-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1, extra: 1 } }],
    ['discoveries 时间字符串', state => { state.world.discoveries['near-forest-01'] = { firstFoundAt: 'x', lastFoundAt: T0, count: 1 } }],
    ['stats 缺键', state => { delete state.world.stats.totalFocusMs }],
    ['stats 多键', state => { state.world.stats.extra = 0 }],
    ['stats 为负', state => { state.world.stats.totalFocusMs = -1 }],
    ['stats completedFocusCount 非整数', state => { state.world.stats.completedFocusCount = 1.5 }],
    ['stats earlyFocusCount 非整数', state => { state.world.stats.earlyFocusCount = 0.5 }],
    ['stats 字符串', state => { state.world.stats.totalHarvestGold = '0' }],
    ['stats 非对象', state => { state.world.stats = null }],
  ]
  for (const [label, mutate] of worldCases) rejectCurrent(label, initial, mutate)

  // 未知顶层/缺失顶层字段
  for (const [label, mutate] of [
    ['顶层多字段', state => { state.extra = 1 }],
    ['缺 onboardingDone', state => { delete state.onboardingDone }],
    ['createdAt 字符串', state => { state.createdAt = 'x' }],
    ['lastSettledAt NaN', state => { state.lastSettledAt = Number.NaN }],
    ['schemaVersion 9（未知）', state => { state.schemaVersion = 9 }],
    ['schemaVersion 7（v8 形状含音乐设置）', state => { state.schemaVersion = 7 }],
    ['schemaVersion 4（v7 形状）', state => { state.schemaVersion = 4 }],
    ['schemaVersion 2（v7 形状）', state => { state.schemaVersion = 2 }],
    ['schemaVersion 1（v7 形状）', state => { state.schemaVersion = 1 }],
    ['session 字符串', state => { state.session = 'none' }],
    ['history 非数组', state => { state.history = {} }],
    ['pendingReport 数组', state => { state.pendingReport = [] }],
    ['expedition 数组', state => { state.expedition = [] }],
    ['expedition 缺字段', state => { state.expedition = { id: 'e' } }],
    ['onboardingDone 非布尔', state => { state.onboardingDone = 1 }],
  ]) {
    rejectCurrent(label, initial, mutate)
  }

  // --- v2 历史内容集冻结：v2 不接受 2A 新增升级、新作物、16 格或 autoSeedRare ---
  const v2Base = makeV2State(T0)
  assert.equal(T.isValidStateV2(v2Base), true)
  assert.equal(T.isValidStateV5(v2Base), false)
  for (const upgradeId of V3_NEW_UPGRADE_IDS) {
    rejectV2(`v2 含新升级 ${upgradeId}`, v2Base, state => { state.world.purchasedUpgrades.push(upgradeId) })
  }
  for (const cropId of V3_NEW_CROPS) {
    rejectV2(`v2 unlockedCrops 含新作物 ${cropId}`, v2Base, state => { state.world.unlockedCrops.push(cropId) })
    rejectV2(`v2 地块 cropId 为新作物 ${cropId}`, v2Base, state => { state.world.plots[1].cropId = cropId })
    rejectV2(`v2 地块 lastCropId 为新作物 ${cropId}`, v2Base, state => { state.world.plots[1].lastCropId = cropId })
  }
  rejectV2('v2 plotCount 为 9', v2Base, state => { state.world.plotCount = 9 })
  rejectV2('v2 plotCount 为 16', v2Base, state => { state.world.plotCount = 16 })
  rejectV2('v2 plots 长度 16', v2Base, state => {
    state.world.plots.push(...Array.from({ length: 8 }, () => structuredClone(EMPTY_PLOT)))
  })
  rejectV2('v2 plots 长度 7', v2Base, state => { state.world.plots.pop() })
  rejectV2('v2 设置含 autoSeedRare', v2Base, state => { state.settings.autoSeedRare = false })
  rejectV2('v2 设置缺 capsuleDock 之外的新键', v2Base, state => { state.settings.extra = true })
  rejectV2('v2 含潮灯岬路线升级', v2Base, state => { state.world.purchasedUpgrades.push('wickholm-cape') })
  rejectV2('v2 含潮灯岬发现', v2Base, state => {
    state.world.discoveries['wickholm-cape-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  })
  rejectV2('v2 解锁潮灯岬目的地', v2Base, state => { state.world.unlockedDestinations.push('wickholm-cape') })
  // v2 接受自己的全部升级/发现/目的地/缺 capsuleDock（0.2.1 老档）
  const v2NoDock = makeOldV21V2State(T0)
  assert.equal(Object.hasOwn(v2NoDock.settings, 'capsuleDock'), false)
  assert.equal(T.isValidStateV2(v2NoDock), true)
  assert.equal(T.validateAndMigrateState(v2NoDock).migratedFrom, 2)
  for (const upgradeId of ['plot-8', 'star', 'windbell-valley', 'firefly-marsh', 'deco-lantern', 'deco-mailbox']) {
    assert.equal(V2_UPGRADE_IDS.includes(upgradeId), true)
    assert.equal(v2Base.world.purchasedUpgrades.includes(upgradeId), true)
  }
  // 历史内容表本身：v1–v7 冻结，v8 对应当前规则
  assert.deepEqual([...T.CONTENT_BY_VERSION[1].upgrades].sort(), [...V1_UPGRADE_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[1].maxPlots, 6)
  assert.equal(T.CONTENT_BY_VERSION[1].plotsLength, 6)
  assert.deepEqual([...T.CONTENT_BY_VERSION[1].crops].sort(), [...V1_CROP_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[1].crops.has('radish'), false)
  assert.deepEqual([...T.CONTENT_BY_VERSION[2].upgrades].sort(), [...V2_UPGRADE_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[2].maxPlots, 8)
  assert.equal(T.CONTENT_BY_VERSION[2].plotsLength, 8)
  assert.deepEqual([...T.CONTENT_BY_VERSION[2].crops].sort(), [...V2_CROP_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[2].crops.has('radish'), false)
  assert.equal(T.CONTENT_BY_VERSION[2].upgrades.has('plot-9'), false)
  assert.equal(T.CONTENT_BY_VERSION[2].upgrades.has('glowgrass'), false)
  assert.equal(T.CONTENT_BY_VERSION[3].maxPlots, 16)
  assert.equal(T.CONTENT_BY_VERSION[3].plotsLength, 16)
  assert.deepEqual([...T.CONTENT_BY_VERSION[3].upgrades].sort(), [...V3_UPGRADE_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[3].crops].sort(), [...V3_CROP_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[3].crops.has('glowgrass'), true)
  assert.deepEqual([...T.CONTENT_BY_VERSION[3].discoveries].sort(), [...V3_DISCOVERY_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[3].destinations].sort(), [...V3_DESTINATION_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[3].destinations.has('wickholm-cape'), false)
  assert.equal(T.CONTENT_BY_VERSION[3].upgrades.has('wickholm-cape'), false)
  assert.equal(T.CONTENT_BY_VERSION[3].discoveries.has('wickholm-cape-01'), false)
  assert.equal(T.CONTENT_BY_VERSION[4].maxPlots, 16)
  assert.equal(T.CONTENT_BY_VERSION[4].plotsLength, 16)
  assert.deepEqual([...T.CONTENT_BY_VERSION[4].upgrades].sort(), [...V4_UPGRADE_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[4].discoveries].sort(), [...V4_DISCOVERY_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[4].crops].sort(), [...V4_CROP_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[4].destinations].sort(), [...V4_DESTINATION_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[4].upgrades.has('wickholm-cape'), true)
  assert.equal(T.CONTENT_BY_VERSION[4].destinations.has('wickholm-cape'), true)
  assert.equal(T.CONTENT_BY_VERSION[4].upgrades.has('rainbud'), false)
  assert.equal(T.CONTENT_BY_VERSION[4].crops.has('rainbud'), false)
  // v5 冻结（3B）：4/23/32/6/16，不含 rainbud
  assert.equal(T.CONTENT_BY_VERSION[5].maxPlots, 16)
  assert.equal(T.CONTENT_BY_VERSION[5].plotsLength, 16)
  assert.equal(T.CONTENT_BY_VERSION[5].destinations.size, 4)
  assert.equal(T.CONTENT_BY_VERSION[5].upgrades.size, 23)
  assert.equal(T.CONTENT_BY_VERSION[5].discoveries.size, 32)
  assert.equal(T.CONTENT_BY_VERSION[5].crops.size, 6)
  assert.deepEqual([...T.CONTENT_BY_VERSION[5].upgrades].sort(), [...V5_UPGRADE_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[5].discoveries].sort(), [...V5_DISCOVERY_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[5].crops].sort(), [...V5_CROP_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[5].destinations].sort(), [...V5_DESTINATION_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[5].upgrades.has('rainbud'), false)
  assert.equal(T.CONTENT_BY_VERSION[5].crops.has('rainbud'), false)
  // v6（3C-09 冻结）：4/24/32/7/16，包含 rainbud，但绝不含 Ember Spring 内容。
  assert.equal(T.CONTENT_BY_VERSION[6].maxPlots, 16)
  assert.equal(T.CONTENT_BY_VERSION[6].plotsLength, 16)
  assert.equal(T.CONTENT_BY_VERSION[6].destinations.size, V6_DESTINATION_COUNT)
  assert.equal(T.CONTENT_BY_VERSION[6].upgrades.size, V6_UPGRADE_COUNT)
  assert.equal(T.CONTENT_BY_VERSION[6].discoveries.size, V6_DISCOVERY_COUNT)
  assert.equal(T.CONTENT_BY_VERSION[6].crops.size, V6_CROP_COUNT)
  assert.deepEqual([...T.CONTENT_BY_VERSION[6].destinations].sort(), [...V6_DESTINATION_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[6].upgrades].sort(), [...V6_UPGRADE_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[6].discoveries].sort(), [...V6_DISCOVERY_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[6].crops].sort(), [...V6_CROP_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[6].upgrades.has('rainbud'), true)
  assert.equal(T.CONTENT_BY_VERSION[6].crops.has('rainbud'), true)
  assert.equal(T.CONTENT_BY_VERSION[6].destinations.has('ember-spring'), false)
  assert.equal(T.CONTENT_BY_VERSION[6].upgrades.has('ember-spring'), false)
  for (const id of EMBER_SPRING_DISCOVERY_IDS) assert.equal(T.CONTENT_BY_VERSION[6].discoveries.has(id), false)

  // v7 冻结（3C-12）：5/25/40/7/16，包含 rainbud 与 Ember Spring 内容；绝不含 3D-04 新内容。
  assert.equal(T.CONTENT_BY_VERSION[7].maxPlots, 16)
  assert.equal(T.CONTENT_BY_VERSION[7].plotsLength, 16)
  assert.equal(T.CONTENT_BY_VERSION[7].destinations.size, V7_DESTINATION_COUNT)
  assert.equal(T.CONTENT_BY_VERSION[7].upgrades.size, V7_UPGRADE_COUNT)
  assert.equal(T.CONTENT_BY_VERSION[7].discoveries.size, V7_DISCOVERY_COUNT)
  assert.equal(T.CONTENT_BY_VERSION[7].crops.size, V7_CROP_COUNT)
  assert.deepEqual([...T.CONTENT_BY_VERSION[7].destinations].sort(), [...V7_DESTINATION_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[7].upgrades].sort(), [...V7_UPGRADE_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[7].discoveries].sort(), [...V7_DISCOVERY_IDS].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[7].crops].sort(), [...V7_CROP_IDS].sort())
  assert.equal(T.CONTENT_BY_VERSION[7].destinations.has('ember-spring'), true)
  assert.equal(T.CONTENT_BY_VERSION[7].upgrades.has('ember-spring'), true)
  assert.equal(T.CONTENT_BY_VERSION[7].destinations.has('saltmirror-flats'), false)
  assert.equal(T.CONTENT_BY_VERSION[7].destinations.has('highmoor'), false)
  assert.equal(T.CONTENT_BY_VERSION[7].upgrades.has('saltmirror-flats'), false)
  assert.equal(T.CONTENT_BY_VERSION[7].upgrades.has('highmoor'), false)
  assert.equal(T.CONTENT_BY_VERSION[7].discoveries.has('saltmirror-flats-01'), false)
  assert.equal(T.CONTENT_BY_VERSION[7].discoveries.has('highmoor-01'), false)

  // v8 当前（3D-04）：7/27/64/7/16，包含 7 个目的地、27 项升级、64 条发现。
  assert.equal(T.CONTENT_BY_VERSION[8].maxPlots, 16)
  assert.equal(T.CONTENT_BY_VERSION[8].plotsLength, 16)
  assert.equal(T.CONTENT_BY_VERSION[8].destinations.size, CURRENT_DESTINATION_COUNT)
  assert.equal(T.CONTENT_BY_VERSION[8].upgrades.size, CURRENT_UPGRADE_COUNT)
  assert.equal(T.CONTENT_BY_VERSION[8].discoveries.size, CURRENT_DISCOVERY_COUNT)
  assert.equal(T.CONTENT_BY_VERSION[8].crops.size, CURRENT_CROP_COUNT)
  assert.deepEqual([...T.CONTENT_BY_VERSION[8].destinations].sort(), [...DESTINATION_ORDER].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[8].upgrades].sort(), [...UPGRADE_ORDER].sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[8].discoveries].sort(), DISCOVERIES.map(item => item.id).sort())
  assert.deepEqual([...T.CONTENT_BY_VERSION[8].crops].sort(), [...CROP_ORDER].sort())
  assert.equal(T.CONTENT_BY_VERSION[8].destinations.has('saltmirror-flats'), true)
  assert.equal(T.CONTENT_BY_VERSION[8].destinations.has('highmoor'), true)
  assert.equal(T.CONTENT_BY_VERSION[8].upgrades.has('saltmirror-flats'), true)
  assert.equal(T.CONTENT_BY_VERSION[8].upgrades.has('highmoor'), true)

  // v2 历史/报告同样不接受新作物或超过 8 条收获
  const v2Completed = toV2(makeCompletedBase())
  assert.equal(T.isValidStateV2(v2Completed), true)
  for (const cropId of V3_NEW_CROPS) {
    rejectV2(`v2 历史收获含新作物 ${cropId}`, v2Completed, state => { state.history[0].harvest[0].cropId = cropId })
    rejectV2(`v2 报告收获含新作物 ${cropId}`, v2Completed, state => {
      state.pendingReport.events[0].harvest[0].cropId = cropId
    })
  }
  const nineHarvest = Array.from({ length: 9 }, () => ({ cropId: 'sprout', name: '晨芽', count: 1, gold: 12 }))
  const eightHarvest = nineHarvest.slice(0, 8)
  rejectV2('v2 历史收获 9 条', v2Completed, state => { state.history[0].harvest = structuredClone(nineHarvest) })
  rejectV2('v2 报告收获 9 条', v2Completed, state => {
    state.pendingReport.events[0].harvest = structuredClone(nineHarvest)
  })
  const v2Eight = structuredClone(v2Completed)
  v2Eight.history[0].harvest = structuredClone(eightHarvest)
  v2Eight.pendingReport.events[0].harvest = structuredClone(eightHarvest)
  assert.equal(T.isValidStateV2(v2Eight), true, 'v2 允许 8 条收获')
})

// ---------------------------------------------------------------------------
// 5. v5 严格拒绝：会话 / 探险（v2 Flowtime 形状同样校验）
// ---------------------------------------------------------------------------

test('5. v7 严格校验（会话/探险）：flow 允许 null 形状，fixed/break 仍要求有限数字且禁止未知枚举；v2 flow 形状同样支持', () => {
  const fixedActive = makeFixedBase()
  const fixedPausedState = makeFixedBase()
  engine.settle(fixedPausedState, T0 + 5 * MIN)
  engine.pauseFocus(fixedPausedState, T0 + 5 * MIN)
  const flowActive = makeFlowBase()
  const flowPausedState = makeFlowBase()
  engine.settle(flowPausedState, T0 + 6 * MIN)
  engine.pauseFocus(flowPausedState, T0 + 6 * MIN)
  const breakState = makeCompletedBase()
  assert.equal(breakState.session.kind, 'break')

  // --- 固定专注（运行中/暂停）---
  for (const [label, mutate] of [
    ['plannedMs 为 null', state => { state.session.plannedMs = null }],
    ['plannedMs 为 0', state => { state.session.plannedMs = 0 }],
    ['plannedMs 字符串', state => { state.session.plannedMs = '1500000' }],
    ['运行中 endsAt 为 null', state => { state.session.endsAt = null }],
    ['运行中 endsAt 字符串', state => { state.session.endsAt = String(state.session.endsAt) }],
    ['remainingMs 为 null', state => { state.session.remainingMs = null }],
    ['remainingMs 为负', state => { state.session.remainingMs = -1 }],
    ['elapsedMs 为负', state => { state.session.elapsedMs = -1 }],
    ['elapsedMs 字符串', state => { state.session.elapsedMs = '0' }],
    ['startedAt 缺失', state => { delete state.session.startedAt }],
    ['id 为空', state => { state.session.id = '' }],
    ['label 非字符串', state => { state.session.label = 1 }],
    ['destinationId 未知', state => { state.session.destinationId = 'moon' }],
    ['session 多余字段', state => { state.session.extra = 1 }],
    ['kind 未知', state => { state.session.kind = 'nap' }],
    ['flow 非布尔', state => { state.session.flow = 'false' }],
    ['flow=true 但形状仍是固定时长', state => {
      state.session.flow = true
      state.session.plannedMs = 25 * MIN
      state.session.endsAt = T0 + 25 * MIN
      state.session.remainingMs = 25 * MIN
    }],
    ['flow=false 但 plannedMs 为 null', state => {
      state.session.flow = false
      state.session.plannedMs = null
    }],
    ['pausedAt 字符串', state => { state.session.pausedAt = 'now' }],
    ['startedAt 非数字', state => { state.session.startedAt = String(state.session.startedAt) }],
  ]) rejectCurrent(label, fixedActive, mutate)

  for (const [label, mutate] of [
    ['暂停但 endsAt 非 null', state => { state.session.endsAt = T0 + 25 * MIN }],
    ['暂停但 endsAt 缺失', state => { delete state.session.endsAt }],
    ['暂停但 remainingMs 为 null', state => { state.session.remainingMs = null }],
    ['暂停但 pausedAt 为 null（运行中却没有 endsAt）', state => { state.session.pausedAt = null }],
    ['暂停但 pausedAt 字符串', state => { state.session.pausedAt = 'x' }],
    ['暂停时 flow=true 但保留数值字段', state => {
      state.session.flow = true
      state.session.plannedMs = 25 * MIN
      state.session.remainingMs = 20 * MIN
    }],
  ]) rejectCurrent(label, fixedPausedState, mutate)

  // --- Flowtime 专注 ---
  for (const [label, mutate] of [
    ['plannedMs 为数字', state => { state.session.plannedMs = 25 * MIN }],
    ['endsAt 为数字', state => { state.session.endsAt = T0 + 25 * MIN }],
    ['remainingMs 为数字', state => { state.session.remainingMs = 25 * MIN }],
    ['elapsedMs 为负', state => { state.session.elapsedMs = -1 }],
    ['elapsedMs 字符串', state => { state.session.elapsedMs = '0' }],
    ['缺少 flow 字段', state => { delete state.session.flow }],
    ['flow 为字符串', state => { state.session.flow = 'true' }],
    ['flow 为 false（变成非法固定会话）', state => { state.session.flow = false }],
    ['session 多余字段', state => { state.session.extra = 1 }],
    ['label 为 null', state => { state.session.label = null }],
    ['destinationId 未知', state => { state.session.destinationId = 'moon' }],
    ['pausedAt 为字符串', state => { state.session.pausedAt = 'x' }],
    ['kind 为 break', state => { state.session.kind = 'break' }],
    ['id 不是字符串', state => { state.session.id = 42 }],
  ]) rejectCurrent(label, flowActive, mutate)

  for (const [label, mutate] of [
    ['暂停 flow 但 plannedMs 为数字', state => { state.session.plannedMs = 0 }],
    ['暂停 flow 但 flow=false', state => { state.session.flow = false }],
    ['暂停 flow 但 pausedAt 缺失', state => { delete state.session.pausedAt }],
    ['暂停 flow 但 elapsedMs 为负', state => { state.session.elapsedMs = -1 }],
  ]) rejectCurrent(label, flowPausedState, mutate)

  // --- 休息会话 ---
  for (const [label, mutate] of [
    ['destinationId 非 null', state => { state.session.destinationId = 'near-forest' }],
    ['缺 afterFocusSessionId', state => { delete state.session.afterFocusSessionId }],
    ['afterFocusSessionId 为空', state => { state.session.afterFocusSessionId = '' }],
    ['afterFocusSessionId 非字符串', state => { state.session.afterFocusSessionId = 1 }],
    ['plannedMs 为 null', state => { state.session.plannedMs = null }],
    ['endsAt 为 null（未暂停）', state => { state.session.endsAt = null }],
    ['暂停但 endsAt 仍为数字', state => { state.session.pausedAt = T0 + 25 * MIN }],
    ['flow=true（break 不允许 flow 字段）', state => { state.session.flow = true }],
    ['remainingMs 字符串', state => { state.session.remainingMs = 'x' }],
    ['elapsedMs 为负', state => { state.session.elapsedMs = -1 }],
    ['label 非字符串', state => { state.session.label = 1 }],
    ['kind 为 idle', state => { state.session.kind = 'idle' }],
    ['多余字段', state => { state.session.extra = 1 }],
    ['缺 label', state => { delete state.session.label }],
  ]) rejectCurrent(label, breakState, mutate)

  // --- 探险 ---
  for (const [label, mutate] of [
    ['expedition 多余字段', state => { state.expedition.extra = 1 }],
    ['returnsAt 字符串', state => { state.expedition.returnsAt = 'x' }],
    ['destinationId 未知', state => { state.expedition.destinationId = 'moon' }],
    ['sessionId 为空', state => { state.expedition.sessionId = '' }],
    ['id 为空', state => { state.expedition.id = '' }],
    ['startedAt 字符串', state => { state.expedition.startedAt = 'x' }],
    ['缺 returnsAt', state => { delete state.expedition.returnsAt }],
  ]) rejectCurrent(label, fixedActive, mutate)

  // --- v2 形状：Flowtime 与缺省 flow 的固定会话同样有效；畸形 flow 仍拒绝 ---
  const flowV2 = toV2(flowActive)
  assert.equal(T.isValidStateV2(flowV2), true)
  rejectV2('v2 flow 会话缺少 flow', flowV2, state => { delete state.session.flow })
  rejectV2('v2 flow 会话 plannedMs 为数字', flowV2, state => { state.session.plannedMs = 25 * MIN })
  rejectV2('v2 flow 会话 remainingMs 为数字', flowV2, state => { state.session.remainingMs = 25 * MIN })
  rejectV2('v2 flow 会话 flow=false', flowV2, state => { state.session.flow = false })
  rejectV2('v2 flow 会话 flow 非布尔', flowV2, state => { state.session.flow = 'true' })
  const flowPausedV2 = toV2(flowPausedState)
  assert.equal(T.isValidStateV2(flowPausedV2), true)
  rejectV2('v2 暂停 flow 缺 pausedAt', flowPausedV2, state => { delete state.session.pausedAt })
  const fixedV2 = toV2(fixedActive)
  assert.equal(T.isValidStateV2(fixedV2), true)
  const fixedV2NoFlow = structuredClone(fixedV2)
  delete fixedV2NoFlow.session.flow
  assert.equal(T.isValidStateV2(fixedV2NoFlow), true)
  // v5 中 flow 的 returnsAt 为 null 有效（已在测试 3 覆盖）
})

// ---------------------------------------------------------------------------
// 6. v5 严格拒绝：历史 / 报告 / 原型污染
// ---------------------------------------------------------------------------

test('6. v8 严格校验（历史/报告/原型污染）：畸形条目被拒绝，不接受任意对象；新作物与 16 条收获上限', () => {
  const completed = makeCompletedBase()
  const flowCompleted = makeFlowCompletedBase()
  const fixedEntry = completed.history[0]
  assert.ok(fixedEntry.harvest.length >= 1)
  assert.ok(fixedEntry.discoveries.length >= 1)
  assert.equal(flowCompleted.history[0].flow, true)
  assert.equal(flowCompleted.history[0].plannedMs, null)

  // v6 接受 2A 新作物（radish/berry/glowgrass）、3C-09 rainbud 与 16 条收获
  const newCropHarvest = [
    { cropId: 'radish', name: CROPS.radish.name, count: 1, gold: 30 },
    { cropId: 'berry', name: CROPS.berry.name, count: 2, gold: 168 },
    { cropId: 'glowgrass', name: CROPS.glowgrass.name, count: 1, gold: 200 },
    { cropId: 'star', name: CROPS.star.name, count: 1, gold: 85 },
    { cropId: 'rainbud', name: CROPS.rainbud.name, count: 1, gold: 34 },
  ]
  const withNewCrops = structuredClone(completed)
  withNewCrops.history[0].harvest = structuredClone(newCropHarvest)
  withNewCrops.history[0].harvestGold = 517
  withNewCrops.pendingReport.events[0].harvest = structuredClone(newCropHarvest)
  withNewCrops.pendingReport.events[0].harvestGold = 517
  assert.equal(T.isValidStateV8(withNewCrops), true, 'v8 历史/报告应接受新作物')
  assert.equal(T.validateAndMigrateState(withNewCrops).ok, true)
  // 冻结的 v5 校验器必须拒绝同一份含 rainbud 的历史/报告，但接受不含新作物的 v5
  const v5WithRainbudHarvest = structuredClone(withNewCrops)
  v5WithRainbudHarvest.schemaVersion = 5
  v5WithRainbudHarvest.world.unlockedCrops = V5_CROP_IDS.filter(id => v5WithRainbudHarvest.world.unlockedCrops.includes(id))
  v5WithRainbudHarvest.world.purchasedUpgrades = V5_UPGRADE_IDS.filter(id => v5WithRainbudHarvest.world.purchasedUpgrades.includes(id))
  assert.equal(T.isValidStateV5(v5WithRainbudHarvest), false, 'v5 历史/报告不得接受 rainbud')
  assert.equal(T.validateAndMigrateState(v5WithRainbudHarvest).ok, false)
  const v5OldCompleted = toV5(completed)
  assert.equal(T.isValidStateV5(v5OldCompleted), true, 'v5 历史/报告仍接受旧作物')
  const sixteenHarvest = Array.from({ length: 16 }, (_, index) => ({
    cropId: CROP_ORDER[index % CROP_ORDER.length],
    name: CROPS[CROP_ORDER[index % CROP_ORDER.length]].name,
    count: 1,
    gold: 10,
  }))
  const withSixteen = structuredClone(completed)
  withSixteen.history[0].harvest = structuredClone(sixteenHarvest)
  withSixteen.pendingReport.events[0].harvest = structuredClone(sixteenHarvest)
  assert.equal(T.isValidStateV8(withSixteen), true, 'v8 允许 16 条收获（每格一条）')

  // --- 历史 ---
  for (const [label, mutate] of [
    ['历史条目多余字段', state => { state.history[0].extra = 1 }],
    ['status 未知', state => { state.history[0].status = 'failed' }],
    ['kind 非 focus', state => { state.history[0].kind = 'break' }],
    ['固定记录 plannedMs 为 null', state => { state.history[0].plannedMs = null }],
    ['flow=true 但 plannedMs 为数字', state => { state.history[0].flow = true }],
    ['flow 非布尔', state => { state.history[0].flow = 'false' }],
    ['flow=false 但 plannedMs 为 null', state => { state.history[0].flow = false; state.history[0].plannedMs = null }],
    ['focusedMs 为负', state => { state.history[0].focusedMs = -1 }],
    ['harvest 非数组', state => { state.history[0].harvest = 'none' }],
    ['harvest 未知作物', state => { state.history[0].harvest[0].cropId = 'tomato' }],
    ['harvest 超过 16 条', state => {
      state.history[0].harvest = Array.from({ length: 17 }, () => ({ cropId: 'sprout', name: '晨芽', count: 1, gold: 12 }))
    }],
    ['harvest count 为 0', state => { state.history[0].harvest[0].count = 0 }],
    ['harvest gold 为负', state => { state.history[0].harvest[0].gold = -1 }],
    ['harvest 多余字段', state => { state.history[0].harvest[0].extra = 1 }],
    ['discoveries 非数组', state => { state.history[0].discoveries = 'x' }],
    ['discoveries 超过 2 条', state => {
      state.history[0].discoveries = [structuredClone(fixedEntry.discoveries[0]), structuredClone(fixedEntry.discoveries[0]), structuredClone(fixedEntry.discoveries[0])]
    }],
    ['发现 id 未知', state => { state.history[0].discoveries[0].id = 'unknown-01' }],
    ['发现 rarity 未知', state => { state.history[0].discoveries[0].rarity = 'legendary' }],
    ['发现 isNew 非布尔', state => { state.history[0].discoveries[0].isNew = 'yes' }],
    ['发现 isNew/duplicate 同时为 true', state => { state.history[0].discoveries[0].isNew = true; state.history[0].discoveries[0].duplicate = true }],
    ['发现 convertedGold 为负', state => { state.history[0].discoveries[0].convertedGold = -1 }],
    ['发现 title 非字符串', state => { state.history[0].discoveries[0].title = 3 }],
    ['发现多余字段', state => { state.history[0].discoveries[0].extra = 1 }],
    ['duplicateGold 为负', state => { state.history[0].duplicateGold = -1 }],
    ['harvestGold 为负', state => { state.history[0].harvestGold = -1 }],
    ['历史 destinationId 未知', state => { state.history[0].destinationId = 'moon' }],
    ['label 非字符串', state => { state.history[0].label = null }],
    ['历史超过 50 条', state => { state.history = Array.from({ length: 51 }, () => structuredClone(fixedEntry)) }],
    ['历史条目非对象', state => { state.history = ['not-an-object'] }],
    ['历史缺 discoveries', state => { delete state.history[0].discoveries }],
  ]) rejectCurrent(label, completed, mutate)

  for (const [label, mutate] of [
    ['flow 历史 plannedMs 为数字', state => { state.history[0].plannedMs = 20 * MIN }],
    ['flow 历史 flow=false', state => { state.history[0].flow = false }],
    ['flow 历史 status 未知', state => { state.history[0].status = 'done' }],
  ]) rejectCurrent(label, flowCompleted, mutate)
  assert.equal(T.isValidStateV8(flowCompleted), true)

  // --- 报告 ---
  for (const [label, mutate] of [
    ['报告多余字段', state => { state.pendingReport.extra = 1 }],
    ['报告 id 为空', state => { state.pendingReport.id = '' }],
    ['报告 events 非数组', state => { state.pendingReport.events = 'x' }],
    ['报告事件类型未知', state => { state.pendingReport.events[0].type = 'other' }],
    ['报告事件多余字段', state => { state.pendingReport.events[0].extra = 1 }],
    ['报告事件 sessionId 为空', state => { state.pendingReport.events[0].sessionId = '' }],
    ['报告 label 非字符串', state => { state.pendingReport.events[0].label = 1 }],
    ['报告 status 未知', state => { state.pendingReport.events[0].status = 'failed' }],
    ['报告 destinationId 未知', state => { state.pendingReport.events[0].destinationId = 'moon' }],
    ['报告 destinationName 非字符串', state => { state.pendingReport.events[0].destinationName = 1 }],
    ['报告 harvest 畸形', state => { state.pendingReport.events[0].harvest = [{ cropId: 'tomato', name: 'x', count: 1, gold: 1 }] }],
    ['报告 harvest 超过 16 条', state => {
      state.pendingReport.events[0].harvest = Array.from({ length: 17 }, () => ({ cropId: 'sprout', name: '晨芽', count: 1, gold: 12 }))
    }],
    ['报告 discoveries 非数组', state => { state.pendingReport.events[0].discoveries = {} }],
    ['报告发现 text 缺失', state => { delete state.pendingReport.events[0].discoveries[0].text }],
    ['报告发现 destinationId 未知', state => { state.pendingReport.events[0].discoveries[0].destinationId = 'moon' }],
    ['报告发现多余字段', state => { state.pendingReport.events[0].discoveries[0].extra = 1 }],
    ['报告发现 id 未知', state => { state.pendingReport.events[0].discoveries[0].id = 'unknown-01' }],
    ['报告 duplicateGold 为负', state => { state.pendingReport.events[0].duplicateGold = -1 }],
    ['报告 autoBreakMs 为负', state => { state.pendingReport.events[0].autoBreakMs = -1 }],
    ['报告 autoBreakEndsAt 非数字', state => { state.pendingReport.events[0].autoBreakEndsAt = 'x' }],
    ['报告 focusedMs 为负', state => { state.pendingReport.events[0].focusedMs = -1 }],
    ['报告事件超过 64 条', state => {
      state.pendingReport.events = Array.from({ length: 65 }, () => ({ type: 'harvest', at: T0, harvest: [], harvestGold: 0 }))
    }],
    ['报告 harvest 事件畸形', state => {
      state.pendingReport.events = [{ type: 'harvest', at: 'x', harvest: [], harvestGold: 0 }]
    }],
    ['报告 harvest 事件多余字段', state => {
      state.pendingReport.events = [{ type: 'harvest', at: T0, harvest: [], harvestGold: 0, extra: 1 }]
    }],
    ['报告 harvest 事件缺字段', state => {
      state.pendingReport.events = [{ type: 'harvest', at: T0, harvest: [] }]
    }],
    ['报告缺 pendingReport', state => { delete state.pendingReport }],
  ]) rejectCurrent(label, completed, mutate)

  for (const [label, mutate] of [
    ['flow 报告 plannedMs 为数字', state => { state.pendingReport.events[0].plannedMs = 20 * MIN }],
    ['flow 报告 flow=false', state => { state.pendingReport.events[0].flow = false }],
    ['flow 报告 flow 非布尔', state => { state.pendingReport.events[0].flow = 'yes' }],
  ]) rejectCurrent(label, flowCompleted, mutate)
  assert.equal(T.isValidStateV8(flowCompleted), true)

  // 固定记录缺省 flow 的 v8 状态有效（测试 3 已覆盖），flow=false 也有效
  const fixedWithFalse = makeCompletedBase()
  assert.equal(fixedWithFalse.history[0].flow, false)
  assert.equal(fixedWithFalse.pendingReport.events[0].flow, false)
  assert.equal(T.isValidStateV8(fixedWithFalse), true)

  // --- v2 形状的 flow 历史/报告同样支持；老记录缺省 flow 仍有效 ---
  const flowCompletedV2 = toV2(flowCompleted)
  assert.equal(T.isValidStateV2(flowCompletedV2), true)
  for (const [label, mutate] of [
    ['v2 flow 历史 plannedMs 为数字', state => { state.history[0].plannedMs = 20 * MIN }],
    ['v2 flow 历史 flow=false', state => { state.history[0].flow = false }],
    ['v2 flow 报告 plannedMs 为数字', state => { state.pendingReport.events[0].plannedMs = 20 * MIN }],
    ['v2 flow 报告 flow=false', state => { state.pendingReport.events[0].flow = false }],
    ['v2 flow 报告 flow 非布尔', state => { state.pendingReport.events[0].flow = 'yes' }],
  ]) rejectV2(label, flowCompletedV2, mutate)
  const legacyV2 = toV2(completed)
  delete legacyV2.history[0].flow
  delete legacyV2.pendingReport.events[0].flow
  assert.equal(T.isValidStateV2(legacyV2), true)
  // v2 历史/报告拒绝新作物
  for (const cropId of V3_NEW_CROPS) {
    rejectV2(`v2 历史含新作物 ${cropId}`, legacyV2, state => { state.history[0].harvest[0].cropId = cropId })
    rejectV2(`v2 报告含新作物 ${cropId}`, legacyV2, state => { state.pendingReport.events[0].harvest[0].cropId = cropId })
  }

  // --- 原型污染键：JSON.parse 产生的自有 __proto__/constructor/prototype 必须被拒绝 ---
  const serialized = JSON.stringify(engine.createInitialState(T0))
  const injected = [
    serialized.replace('"onboardingDone":', '"__proto__":{"polluted":true},"onboardingDone":'),
    serialized.replace('"ambientVolume":0.35', '"ambientVolume":0.35,"constructor":{"prototype":{"polluted":true}}'),
    serialized.replace('"plotCount":4', '"plotCount":4,"prototype":{"polluted":true}'),
  ]
  for (const text of injected) {
    const parsed = JSON.parse(text)
    assert.equal(T.isValidStateV8(parsed), false, '带原型污染键的状态应被拒绝')
    assert.equal(T.validateAndMigrateState(parsed).ok, false)
    assert.equal(({}).polluted, undefined)
    assert.equal(Object.prototype.polluted, undefined)
  }
  // 正常 JSON 往返仍有效
  assert.equal(T.isValidStateV8(JSON.parse(serialized)), true)
})

// ---------------------------------------------------------------------------
// 7. 持久化：v1–v5 迁移备份 / .bak 恢复 / 损坏隔离
// ---------------------------------------------------------------------------

test('7. 持久化：v1–v7 读取迁移前先写 state.v<版本>-* 安全副本；.bak 可恢复旧版/当前版；损坏主文件被隔离', async () => {
  await withProfile(async ({ dataDir }) => {
    const paths = T.statePaths()
    assert.equal(paths.dir, dataDir)
    const resetDir = () => {
      removePath(dataDir)
      mkdirSync(dataDir, { recursive: true })
    }

    // (a) 首次运行：新 v6 存档（16 格，空 mail）
    const first = T.loadState()
    assert.equal(first.loadedFrom, 'new')
    assert.equal(first.migratedFrom, null)
    assert.equal(first.state.schemaVersion, 8)
    assert.deepEqual(first.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(first.state.world.plots.length, 16)
    assert.equal(T.isValidStateV8(first.state), true)
    assert.equal(T.isValidStateV5(first.state), false)
    T.saveState(first.state)
    assert.equal(T.isValidStateV8(JSON.parse(readFileSync(paths.state, 'utf8'))), true)
    assert.equal(existsSync(paths.backup), false)
    resetDir()

    // (b) v1 主文件：loadState 迁移 + 写 v1 安全副本，但此刻不覆盖原 state.json
    const v1 = makeV1State(T0)
    writeJsonFile(paths.state, v1)
    const loadedV1 = T.loadState()
    assert.equal(loadedV1.loadedFrom, 'state')
    assert.equal(loadedV1.migratedFrom, 1)
    assert.equal(loadedV1.state.schemaVersion, 8)
    assert.deepEqual(loadedV1.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(loadedV1.state.world.plots.length, 16)
    assert.equal(loadedV1.state.world.plotCount, 6)
    assert.equal(loadedV1.state.world.coins, v1.world.coins)
    const v1Backups = listFiles(dataDir, /^state\.v1-.*\.json$/)
    assert.equal(v1Backups.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v1Backups[0]), 'utf8')), v1)
    assert.deepEqual(JSON.parse(readFileSync(paths.state, 'utf8')), v1, 'loadState 不应在写备份前覆盖原 v1 文件')
    assert.equal(listFiles(dataDir, /^state\.v2-.*\.json$/).length, 0)

    // saveState 后：主文件 v6；.bak 是覆盖前的 v1；安全副本仍在
    T.saveState(loadedV1.state)
    const savedFromV1 = JSON.parse(readFileSync(paths.state, 'utf8'))
    assert.equal(T.isValidStateV8(savedFromV1), true)
    assert.equal(T.isValidStateV5(savedFromV1), false)
    assert.equal(savedFromV1.schemaVersion, 8)
    assert.deepEqual(savedFromV1.mail, { replies: [], nextReplyAt: null })
    assert.equal(savedFromV1.world.plots.length, 16)
    assert.equal(savedFromV1.world.plotCount, 6)
    assert.equal(savedFromV1.settings.autoSeedRare, false)
    assert.equal(savedFromV1.settings.capsuleDock, null)
    assert.equal(savedFromV1.world.discoveries['windbell-valley-02'].count, 2)
    assert.equal(T.isValidStateV1(JSON.parse(readFileSync(paths.backup, 'utf8'))), true)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 1)
    resetDir()

    // (c) v2 主文件：loadState 迁移 + 写 v2 安全副本，但此刻不覆盖原 state.json
    const v2 = makeV2State(T0)
    writeJsonFile(paths.state, v2)
    const loadedV2 = T.loadState()
    assert.equal(loadedV2.loadedFrom, 'state')
    assert.equal(loadedV2.migratedFrom, 2)
    assert.equal(loadedV2.state.schemaVersion, 8)
    assert.deepEqual(loadedV2.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(loadedV2.state.world.plots.length, 16)
    assert.equal(loadedV2.state.world.plotCount, 8)
    assert.equal(loadedV2.state.world.coins, 555)
    assert.deepEqual(loadedV2.state.world.plots.slice(0, 8), v2.world.plots)
    for (let index = 8; index < 16; index += 1) {
      assert.deepEqual(loadedV2.state.world.plots[index], EMPTY_PLOT)
    }
    assert.deepEqual(loadedV2.state.world.purchasedUpgrades, V2_UPGRADE_IDS)
    assert.deepEqual(loadedV2.state.world.unlockedCrops, V2_CROP_IDS)
    assert.equal(Object.keys(loadedV2.state.world.discoveries).length, 24)
    assert.deepEqual(loadedV2.state.world.stats, v2.world.stats)
    assert.deepEqual(loadedV2.state.settings, {
      ...v2.settings,
      autoSeedRare: false,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    assert.equal(loadedV2.state.settings.autoSeedRare, false)
    assert.equal(loadedV2.state.settings.capsuleDock, 'left')
    assert.equal(loadedV2.state.settings.ambientTrack, 'rain')
    assert.deepEqual(loadedV2.state.session, v2.session)
    assert.deepEqual(loadedV2.state.expedition, v2.expedition)
    assert.deepEqual(loadedV2.state.history, v2.history)
    assert.deepEqual(loadedV2.state.pendingReport, v2.pendingReport)
    const v2Backups = listFiles(dataDir, /^state\.v2-.*\.json$/)
    assert.equal(v2Backups.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v2Backups[0]), 'utf8')), v2)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 0)
    assert.deepEqual(JSON.parse(readFileSync(paths.state, 'utf8')), v2, 'loadState 不应在写备份前覆盖原 v2 文件')

    // saveState 后：主文件 v6；.bak 是覆盖前的 v2；安全副本仍在
    T.saveState(loadedV2.state)
    const savedFromV2 = JSON.parse(readFileSync(paths.state, 'utf8'))
    assert.equal(T.isValidStateV8(savedFromV2), true)
    assert.equal(savedFromV2.schemaVersion, 8)
    assert.equal(savedFromV2.world.plots.length, 16)
    const v2Bak = JSON.parse(readFileSync(paths.backup, 'utf8'))
    assert.equal(T.isValidStateV2(v2Bak), true)
    assert.equal(v2Bak.schemaVersion, 2)
    assert.deepEqual(v2Bak, v2)
    assert.equal(listFiles(dataDir, /^state\.v2-.*\.json$/).length, 1)
    resetDir()

    // (c2) 0.2.1 的 v2 主文件缺 capsuleDock：迁移补齐为 null；安全副本保留原样
    const oldV2 = makeOldV21V2State(T0)
    writeJsonFile(paths.state, oldV2)
    const loadedOldV2 = T.loadState()
    assert.equal(loadedOldV2.loadedFrom, 'state')
    assert.equal(loadedOldV2.migratedFrom, 2)
    assert.equal(loadedOldV2.state.settings.capsuleDock, null)
    assert.equal(loadedOldV2.state.settings.autoSeedRare, false)
    assert.equal(loadedOldV2.state.world.plots.length, 16)
    const oldV2Backups = listFiles(dataDir, /^state\.v2-.*\.json$/)
    assert.equal(oldV2Backups.length, 1)
    const oldV2Backup = JSON.parse(readFileSync(join(dataDir, oldV2Backups[0]), 'utf8'))
    assert.equal(Object.hasOwn(oldV2Backup.settings, 'capsuleDock'), false)
    assert.deepEqual(oldV2Backup, oldV2)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 0)
    // 升级后第一次设置贴边即可持久化该字段
    assert.deepEqual(engine.updateSettings(loadedOldV2.state, { capsuleDock: 'left' }), { ok: true })
    T.saveState(loadedOldV2.state)
    const savedDock = JSON.parse(readFileSync(paths.state, 'utf8'))
    assert.equal(savedDock.settings.capsuleDock, 'left')
    assert.equal(T.isValidStateV8(savedDock), true)
    resetDir()

    // (d) 主文件损坏 + .bak 为有效 v1：隔离损坏主文件，从 .bak 迁移并写 v1 安全副本
    writeFileSync(paths.state, '{not valid json', 'utf8')
    const backupV1 = makeV1State(T0)
    writeJsonFile(paths.backup, backupV1)
    const recovered = T.loadState()
    assert.equal(recovered.loadedFrom, 'backup')
    assert.equal(recovered.migratedFrom, 1)
    assert.equal(recovered.state.schemaVersion, 8)
    assert.equal(recovered.state.world.plots.length, 16)
    assert.equal(recovered.state.world.coins, backupV1.world.coins)
    const corrupt = listFiles(dataDir, /^state\.corrupt-.*\.json$/)
    assert.equal(corrupt.length, 1)
    assert.equal(readFileSync(join(dataDir, corrupt[0]), 'utf8'), '{not valid json')
    assert.equal(existsSync(paths.state), false, '损坏主文件已被移走')
    const recoveryV1Copy = listFiles(dataDir, /^state\.v1-.*\.json$/)
    assert.equal(recoveryV1Copy.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, recoveryV1Copy[0]), 'utf8')), backupV1)
    T.saveState(recovered.state)
    assert.equal(T.isValidStateV8(JSON.parse(readFileSync(paths.state, 'utf8'))), true)
    assert.equal(T.isValidStateV1(JSON.parse(readFileSync(paths.backup, 'utf8'))), true)
    resetDir()

    // (e) 主文件损坏 + .bak 为有效 v2：隔离损坏主文件，从 .bak 迁移并写 v2 安全副本
    writeFileSync(paths.state, '{not valid json', 'utf8')
    const backupV2 = makeV2State(T0)
    backupV2.world.coins = 4321
    writeJsonFile(paths.backup, backupV2)
    const recoveredV2 = T.loadState()
    assert.equal(recoveredV2.loadedFrom, 'backup')
    assert.equal(recoveredV2.migratedFrom, 2)
    assert.equal(recoveredV2.state.schemaVersion, 8)
    assert.equal(recoveredV2.state.world.plots.length, 16)
    assert.equal(recoveredV2.state.world.plotCount, 8)
    assert.equal(recoveredV2.state.world.coins, 4321)
    assert.deepEqual(recoveredV2.state.world.plots.slice(0, 8), backupV2.world.plots)
    assert.deepEqual(recoveredV2.state.session, backupV2.session)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 1)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 0)
    const recoveryV2Copy = listFiles(dataDir, /^state\.v2-.*\.json$/)
    assert.equal(recoveryV2Copy.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, recoveryV2Copy[0]), 'utf8')), backupV2)
    assert.equal(existsSync(paths.state), false)
    T.saveState(recoveredV2.state)
    assert.equal(T.isValidStateV8(JSON.parse(readFileSync(paths.state, 'utf8'))), true)
    assert.equal(T.isValidStateV2(JSON.parse(readFileSync(paths.backup, 'utf8'))), true)
    resetDir()

    // (f) 主文件是 schema 非法（JSON 可解析）+ .bak 为当前 v6：回退当前版，不写旧版安全副本
    writeJsonFile(paths.state, { schemaVersion: 3, broken: true })
    const backupCurrent = engine.createInitialState(T0)
    backupCurrent.world.coins = 4321
    writeJsonFile(paths.backup, backupCurrent)
    const recoveredCurrent = T.loadState()
    assert.equal(recoveredCurrent.loadedFrom, 'backup')
    assert.equal(recoveredCurrent.migratedFrom, 8)
    assert.deepEqual(recoveredCurrent.state, backupCurrent)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 1)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v2-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v3-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v4-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v5-.*\.json$/).length, 0)
    assert.equal(existsSync(paths.state), false)
    resetDir()

    // (g) 主文件无效且 .bak 也损坏：新 v6 存档，且两者都被隔离/保留
    writeFileSync(paths.state, 'garbage', 'utf8')
    writeFileSync(paths.backup, 'also garbage', 'utf8')
    const none = T.loadState()
    assert.equal(none.loadedFrom, 'new')
    assert.equal(none.state.schemaVersion, 8)
    assert.equal(none.state.world.plots.length, 16)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 1)
    assert.equal(readFileSync(paths.backup, 'utf8'), 'also garbage')
    resetDir()

    // (h) 有效 v6 主文件：直接读取，不迁移、不写安全副本
    const currentV6 = engine.createInitialState(T0)
    currentV6.world.coins = 777
    writeJsonFile(paths.state, currentV6)
    const loadedCurrent = T.loadState()
    assert.equal(loadedCurrent.loadedFrom, 'state')
    assert.equal(loadedCurrent.migratedFrom, 8)
    assert.deepEqual(loadedCurrent.state, currentV6)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v2-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v3-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v4-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v5-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 0)
    resetDir()

    // (i) 有效 v3（0.2.4）主文件：先写 state.v3-* 安全副本，再迁移为 v6
    const v3Save = makeV3State(T0)
    writeJsonFile(paths.state, v3Save)
    const loadedV3 = T.loadState()
    assert.equal(loadedV3.loadedFrom, 'state')
    assert.equal(loadedV3.migratedFrom, 3)
    assert.equal(loadedV3.state.schemaVersion, 8)
    assert.deepEqual(loadedV3.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(T.isValidStateV8(loadedV3.state), true)
    const expectedV3 = structuredClone(v3Save)
    delete expectedV3.schemaVersion
    const actualV3 = structuredClone(loadedV3.state)
    delete actualV3.schemaVersion
    assert.deepEqual(actualV3.mail, { replies: [], nextReplyAt: null })
    delete actualV3.mail
    assert.deepEqual(actualV3.settings, {
      ...expectedV3.settings,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    delete actualV3.settings
    delete expectedV3.settings
    assert.deepEqual(actualV3, expectedV3)
    const v3Backups = listFiles(dataDir, /^state\.v3-.*\.json$/)
    assert.equal(v3Backups.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v3Backups[0]), 'utf8')), v3Save)
    assert.deepEqual(JSON.parse(readFileSync(paths.state, 'utf8')), v3Save, 'loadState 不应在写备份前覆盖原 v3 文件')
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v2-.*\.json$/).length, 0)
    // saveState 后：主文件 v6；.bak 是覆盖前的 v3；安全副本仍在
    T.saveState(loadedV3.state)
    const savedFromV3 = JSON.parse(readFileSync(paths.state, 'utf8'))
    assert.equal(savedFromV3.schemaVersion, 8)
    assert.equal(T.isValidStateV8(savedFromV3), true)
    assert.deepEqual(savedFromV3, loadedV3.state)
    assert.equal(T.isValidStateV3(JSON.parse(readFileSync(paths.backup, 'utf8'))), true)
    assert.equal(listFiles(dataDir, /^state\.v3-.*\.json$/).length, 1)
    resetDir()

    // (j) v3 主文件含 3A 新 id：v3 校验拒绝（不被迁移），隔离后新建 v6 存档且不写 v3 安全副本
    const invalidV3 = makeV3State(T0)
    invalidV3.world.unlockedDestinations.push('wickholm-cape')
    writeJsonFile(paths.state, invalidV3)
    const rejectedV3 = T.loadState()
    assert.equal(rejectedV3.loadedFrom, 'new')
    assert.equal(rejectedV3.migratedFrom, null)
    assert.equal(rejectedV3.state.schemaVersion, 8)
    assert.equal(listFiles(dataDir, /^state\.v3-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 1)
    assert.equal(existsSync(paths.state), false, '无效 v3 主文件已被移走')
    resetDir()

    // (k) 有效 v4（3A）主文件：先写 state.v4-* 安全副本（与原档逐字节同义），
    //     再迁移为 v6；已见 08 时第 1 封立即可读；.bak 保留迁移前的 v4。
    const v4Save = makeV4State(T0)
    writeJsonFile(paths.state, v4Save)
    const loadedV4 = T.loadState()
    assert.equal(loadedV4.loadedFrom, 'state')
    assert.equal(loadedV4.migratedFrom, 4)
    assert.equal(loadedV4.state.schemaVersion, 8)
    assert.deepEqual(loadedV4.state.mail, { replies: [], nextReplyAt: null })
    assert.deepEqual(loadedV4.state, {
      ...v4Save,
      schemaVersion: 8,
      mail: { replies: [], nextReplyAt: null },
      settings: { ...v4Save.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
    assert.equal(T.isValidStateV8(loadedV4.state), true)
    assert.equal(engine.getMailView(loadedV4.state, T0).currentLetterId, 'axi-1')
    const v4Backups = listFiles(dataDir, /^state\.v4-.*\.json$/)
    assert.equal(v4Backups.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v4Backups[0]), 'utf8')), v4Save)
    assert.deepEqual(JSON.parse(readFileSync(paths.state, 'utf8')), v4Save, 'loadState 不应在写 v4 备份前覆盖原 v4 文件')
    assert.equal(listFiles(dataDir, /^state\.v3-.*\.json$/).length, 0)
    T.saveState(loadedV4.state)
    const savedFromV4 = JSON.parse(readFileSync(paths.state, 'utf8'))
    assert.equal(savedFromV4.schemaVersion, 8)
    assert.equal(T.isValidStateV8(savedFromV4), true)
    assert.equal(T.isValidStateV4(savedFromV4), false)
    assert.deepEqual(savedFromV4, loadedV4.state)
    const v4Bak = JSON.parse(readFileSync(paths.backup, 'utf8'))
    assert.equal(v4Bak.schemaVersion, 4)
    assert.equal(T.isValidStateV4(v4Bak), true)
    assert.deepEqual(v4Bak, v4Save)
    // 再次读取已是 v6 的主档：不再写任何 v4 安全副本。
    const reloadedV5FromV4 = T.loadState()
    assert.equal(reloadedV5FromV4.migratedFrom, 8)
    assert.equal(listFiles(dataDir, /^state\.v4-.*\.json$/).length, 1)
    resetDir()

    // (l) v4 未遇 08：迁移后 mail 为空且邮局仍锁定（不伪造第一封）。
    const v4NoAxi = makeV4State(T0)
    delete v4NoAxi.world.discoveries['wickholm-cape-08']
    writeJsonFile(paths.state, v4NoAxi)
    const loadedV4NoAxi = T.loadState()
    assert.equal(loadedV4NoAxi.migratedFrom, 4)
    assert.deepEqual(loadedV4NoAxi.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(engine.getMailView(loadedV4NoAxi.state, T0).unlocked, false)
    assert.equal(listFiles(dataDir, /^state\.v4-.*\.json$/).length, 1)
    resetDir()

    // (m) 有效 v5（3B）主文件：先写 state.v5-* 安全副本（含 mail），迁移为 v6；
    //     不授予 rainbud；saveState 后主档 v6、.bak 为迁移前 v5；再次读取不再写副本。
    const v5Save = makeV5State(T0)
    v5Save.world.coins = 4321
    writeJsonFile(paths.state, v5Save)
    const loadedV5 = T.loadState()
    assert.equal(loadedV5.loadedFrom, 'state')
    assert.equal(loadedV5.migratedFrom, 5)
    assert.equal(loadedV5.state.schemaVersion, 8)
    assert.deepEqual(loadedV5.state, {
      ...v5Save,
      schemaVersion: 8,
      settings: { ...v5Save.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
    assert.deepEqual(loadedV5.state.mail, v5Save.mail)
    assert.equal(loadedV5.state.world.unlockedCrops.includes('rainbud'), false)
    assert.equal(loadedV5.state.world.purchasedUpgrades.includes('rainbud'), false)
    assert.equal(T.isValidStateV8(loadedV5.state), true)
    assert.equal(T.isValidStateV5(loadedV5.state), false)
    const v5Backups = listFiles(dataDir, /^state\.v5-.*\.json$/)
    assert.equal(v5Backups.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v5Backups[0]), 'utf8')), v5Save)
    assert.deepEqual(JSON.parse(readFileSync(paths.state, 'utf8')), v5Save, 'loadState 不应在写 v5 备份前覆盖原 v5 文件')
    assert.equal(listFiles(dataDir, /^state\.v4-.*\.json$/).length, 0)
    T.saveState(loadedV5.state)
    const savedFromV5 = JSON.parse(readFileSync(paths.state, 'utf8'))
    assert.equal(savedFromV5.schemaVersion, 8)
    assert.equal(T.isValidStateV8(savedFromV5), true)
    assert.deepEqual(savedFromV5, loadedV5.state)
    const v5Bak = JSON.parse(readFileSync(paths.backup, 'utf8'))
    assert.equal(v5Bak.schemaVersion, 5)
    assert.equal(T.isValidStateV5(v5Bak), true)
    assert.deepEqual(v5Bak, v5Save)
    const reloadedV6FromV5 = T.loadState()
    assert.equal(reloadedV6FromV5.migratedFrom, 8)
    assert.equal(listFiles(dataDir, /^state\.v5-.*\.json$/).length, 1)
    resetDir()

    // (n) 主文件损坏 + .bak 为有效 v5：隔离损坏主文件，从 .bak 迁移为 v6 并写 v5 安全副本
    writeFileSync(paths.state, '{not valid json', 'utf8')
    const backupV5 = makeV5State(T0)
    backupV5.world.coins = 2468
    writeJsonFile(paths.backup, backupV5)
    const recoveredV5 = T.loadState()
    assert.equal(recoveredV5.loadedFrom, 'backup')
    assert.equal(recoveredV5.migratedFrom, 5)
    assert.equal(recoveredV5.state.schemaVersion, 8)
    assert.deepEqual(recoveredV5.state, {
      ...backupV5,
      schemaVersion: 8,
      settings: { ...backupV5.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
    assert.equal(recoveredV5.state.world.coins, 2468)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 1)
    const recoveryV5Copy = listFiles(dataDir, /^state\.v5-.*\.json$/)
    assert.equal(recoveryV5Copy.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, recoveryV5Copy[0]), 'utf8')), backupV5)
    assert.equal(existsSync(paths.state), false)
    assert.equal(listFiles(dataDir, /^state\.v4-.*\.json$/).length, 0)
    resetDir()

    // (o) 有效 v6（3C-09）主文件：先写 state.v6-* 安全副本，迁移为 v7；不赠 Ember Spring 内容；
    //     saveState 后主档 v7、.bak 为迁移前 v6；再次读取不再写副本。
    const v6Save = makeV6State(T0)
    v6Save.world.coins = 6543
    writeJsonFile(paths.state, v6Save)
    const loadedV6 = T.loadState()
    assert.equal(loadedV6.loadedFrom, 'state')
    assert.equal(loadedV6.migratedFrom, 6)
    assert.equal(loadedV6.state.schemaVersion, 8)
    assert.deepEqual(loadedV6.state, {
      ...v6Save,
      schemaVersion: 8,
      settings: { ...v6Save.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
    assert.deepEqual(loadedV6.state.mail, v6Save.mail)
    assert.equal(loadedV6.state.world.unlockedDestinations.includes('ember-spring'), false)
    assert.equal(loadedV6.state.world.purchasedUpgrades.includes('ember-spring'), false)
    assert.equal(Object.keys(loadedV6.state.world.discoveries).some(id => id.startsWith('ember-spring-')), false)
    assert.equal(loadedV6.state.world.unlockedCrops.includes('rainbud'), false)
    assert.equal(T.isValidStateV8(loadedV6.state), true)
    assert.equal(T.isValidStateV6(loadedV6.state), false)
    const v6Backups = listFiles(dataDir, /^state\.v6-.*\.json$/)
    assert.equal(v6Backups.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v6Backups[0]), 'utf8')), v6Save)
    assert.deepEqual(JSON.parse(readFileSync(paths.state, 'utf8')), v6Save, 'loadState 不应在写 v6 备份前覆盖原 v6 文件')
    T.saveState(loadedV6.state)
    const savedFromV6 = JSON.parse(readFileSync(paths.state, 'utf8'))
    assert.equal(savedFromV6.schemaVersion, 8)
    assert.equal(T.isValidStateV8(savedFromV6), true)
    assert.deepEqual(savedFromV6, loadedV6.state)
    const v6Bak = JSON.parse(readFileSync(paths.backup, 'utf8'))
    assert.equal(v6Bak.schemaVersion, 6)
    assert.equal(T.isValidStateV6(v6Bak), true)
    assert.deepEqual(v6Bak, v6Save)
    const reloadedV7FromV6 = T.loadState()
    assert.equal(reloadedV7FromV6.migratedFrom, 8)
    assert.equal(listFiles(dataDir, /^state\.v6-.*\.json$/).length, 1)
    resetDir()

    // (p) 主文件损坏 + .bak 为有效 v6：隔离损坏主文件，从 .bak 迁移为 v7 并写 v6 安全副本。
    writeFileSync(paths.state, '{not valid json', 'utf8')
    const backupV6 = makeV6State(T0)
    backupV6.world.coins = 1357
    writeJsonFile(paths.backup, backupV6)
    const recoveredV6 = T.loadState()
    assert.equal(recoveredV6.loadedFrom, 'backup')
    assert.equal(recoveredV6.migratedFrom, 6)
    assert.equal(recoveredV6.state.schemaVersion, 8)
    assert.deepEqual(recoveredV6.state, {
      ...backupV6,
      schemaVersion: 8,
      settings: { ...backupV6.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
    assert.equal(recoveredV6.state.world.coins, 1357)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 1)
    const recoveryV6Copy = listFiles(dataDir, /^state\.v6-.*\.json$/)
    assert.equal(recoveryV6Copy.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, recoveryV6Copy[0]), 'utf8')), backupV6)
    assert.equal(existsSync(paths.state), false)
    resetDir()
  })
})

/** 与 index.js formatFileStamp 相同的本地时间戳格式，用于预测安全副本临时文件名。 */
function fileStamp(now) {
  const date = new Date(now)
  const pad = (value, width = 2) => String(value).padStart(width, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`
}

test('7b. 迁移安全副本写入失败时拒绝加载：v1–v6 原存档保持不变，修复后可正常迁移', async () => {
  await withProfile(async ({ dataDir }) => {
    const paths = T.statePaths()
    for (const [version, makeState] of [[1, makeV1State], [2, makeV2State], [3, makeV3State], [4, makeV4State], [5, makeV5State], [6, makeV6State]]) {
      removePath(dataDir)
      mkdirSync(dataDir, { recursive: true })
      const original = makeState(T0)
      writeJsonFile(paths.state, original)
      const originalBytes = readFileSync(paths.state, 'utf8')
      const realDateNow = Date.now
      const fixedNow = T0
      Date.now = () => fixedNow
      const blockedTmp = join(
        dataDir,
        `state.v${version}-${fileStamp(fixedNow)}-000.json.${process.pid}.${fixedNow}.tmp`,
      )
      try {
        // 用同名目录占据安全副本的临时文件路径，让写入（openSync(tmp,'w')）必然失败。
        mkdirSync(blockedTmp)
        assert.throws(() => T.loadState(), `v${version} 安全副本写入失败应拒绝加载`)
        assert.equal(readFileSync(paths.state, 'utf8'), originalBytes, `v${version} 原存档不应被改动`)
        assert.equal(listFiles(dataDir, new RegExp(`^state\\.v${version}-.*\\.json$`)).length, 0)
        assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 0)
        // 恢复写入条件后重新加载：正常迁移并写安全副本
        removePath(blockedTmp)
        const loaded = T.loadState()
        assert.equal(loaded.loadedFrom, 'state')
        assert.equal(loaded.migratedFrom, version)
        assert.equal(loaded.state.schemaVersion, 8)
        assert.equal(loaded.state.world.plots.length, 16)
        assert.equal(T.isValidStateV8(loaded.state), true)
        const copies = listFiles(dataDir, new RegExp(`^state\\.v${version}-.*\\.json$`))
        assert.equal(copies.length, 1)
        assert.deepEqual(JSON.parse(readFileSync(join(dataDir, copies[0]), 'utf8')), original)
      } finally {
        Date.now = realDateNow
        try { removePath(blockedTmp) } catch { /* 已清理 */ }
      }
    }
  })
})

// ---------------------------------------------------------------------------
// 8. 导出 envelope 与导入校验（纯逻辑）
// ---------------------------------------------------------------------------

test('8. 导出 envelope 结构；validateImportEnvelope 只接受 formatVersion 1 的 focus-world-save，v1–v8 迁移到当前 v8', () => {
  const state = engine.createInitialState(T0)
  const envelope = T.buildExportEnvelope(state, T0)
  assert.deepEqual(Object.keys(envelope).sort(), ['appVersion', 'exportedAt', 'format', 'formatVersion', 'state'])
  assert.equal(envelope.format, 'focus-world-save')
  assert.equal(envelope.format, 'focus-world-save')
  assert.equal(envelope.formatVersion, 1)
  assert.equal(envelope.appVersion, T.APP_VERSION)
  assert.equal(T.APP_VERSION, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version)
  assert.equal(envelope.exportedAt, new Date(T0).toISOString())
  assert.equal(envelope.state, state)
  assert.equal('ok' in envelope, false)

  // 有效 v8 envelope（当前版本）identity 深拷贝
  const parsedCurrent = T.validateImportEnvelope(envelope)
  assert.equal(parsedCurrent.ok, true)
  assert.equal(parsedCurrent.migratedFrom, 8)
  assert.deepEqual(parsedCurrent.state, state)
  assert.notEqual(parsedCurrent.state, state)

  // 有效 v7（3C-12 导出）envelope：迁移到 v8，只改版本号并补音乐默认值；不赠 Saltmirror/Highmoor 内容
  const v7State = makeV7State(T0)
  const v7Envelope = T.buildExportEnvelope(v7State, T0)
  assert.equal(v7Envelope.state.schemaVersion, 7)
  const parsedV7 = T.validateImportEnvelope(v7Envelope)
  assert.equal(parsedV7.ok, true)
  assert.equal(parsedV7.migratedFrom, 7)
  assert.equal(parsedV7.state.schemaVersion, 8)
  assert.deepEqual(parsedV7.state, {
    ...v7State,
    schemaVersion: 8,
    settings: { ...v7State.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  assert.equal(T.isValidStateV8(parsedV7.state), true)
  assert.equal(T.isValidStateV7(parsedV7.state), false)
  assert.equal(parsedV7.state.world.unlockedDestinations.includes('saltmirror-flats'), false)
  assert.equal(parsedV7.state.world.unlockedDestinations.includes('highmoor'), false)
  assert.notEqual(parsedV7.state, v7State)

  // 有效 v6（3C-09 导出）envelope：迁移到 v8，不赠 Ember/Saltmirror/Highmoor 内容，补音乐默认值
  const v6State = makeV6State(T0)
  const v6Envelope = T.buildExportEnvelope(v6State, T0)
  assert.equal(v6Envelope.state.schemaVersion, 6)
  const parsedV6 = T.validateImportEnvelope(v6Envelope)
  assert.equal(parsedV6.ok, true)
  assert.equal(parsedV6.migratedFrom, 6)
  assert.equal(parsedV6.state.schemaVersion, 8)
  assert.deepEqual(parsedV6.state, {
    ...v6State,
    schemaVersion: 8,
    settings: { ...v6State.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  assert.equal(T.isValidStateV8(parsedV6.state), true)
  assert.equal(T.isValidStateV6(parsedV6.state), false)
  assert.equal(parsedV6.state.world.unlockedDestinations.includes('ember-spring'), false)
  assert.equal(parsedV6.state.world.purchasedUpgrades.includes('ember-spring'), false)
  assert.equal(Object.keys(parsedV6.state.world.discoveries).some(id => id.startsWith('ember-spring-')), false)
  assert.deepEqual(parsedV6.state.mail, v6State.mail)

  // 有效 v5（3B 导出）envelope：迁移到 v8，mail 与全部字段保留，补音乐默认值
  const v5State = makeV5State(T0)
  const v5Envelope = T.buildExportEnvelope(v5State, T0)
  assert.equal(v5Envelope.state.schemaVersion, 5)
  const parsedV5 = T.validateImportEnvelope(v5Envelope)
  assert.equal(parsedV5.ok, true)
  assert.equal(parsedV5.migratedFrom, 5)
  assert.equal(parsedV5.state.schemaVersion, 8)
  assert.deepEqual(parsedV5.state, {
    ...v5State,
    schemaVersion: 8,
    settings: { ...v5State.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  assert.equal(T.isValidStateV8(parsedV5.state), true)
  assert.equal(T.isValidStateV5(parsedV5.state), false)
  assert.equal(parsedV5.state.world.unlockedCrops.includes('rainbud'), false)
  assert.notEqual(parsedV5.state, v5State)
  assert.deepEqual(v5State.mail, { replies: [], nextReplyAt: null })

  // 有效 v4（3A 导出）envelope：迁移到 v6，只加空 mail 与版本号
  const v4State = makeV4State(T0)
  const v4Envelope = T.buildExportEnvelope(v4State, T0)
  assert.equal(v4Envelope.state.schemaVersion, 4)
  const parsedV4 = T.validateImportEnvelope(v4Envelope)
  assert.equal(parsedV4.ok, true)
  assert.equal(parsedV4.migratedFrom, 4)
  assert.equal(parsedV4.state.schemaVersion, 8)
  assert.deepEqual(parsedV4.state.mail, { replies: [], nextReplyAt: null })
  assert.equal(T.isValidStateV8(parsedV4.state), true)
  assert.equal(T.isValidStateV5(parsedV4.state), false)
  assert.deepEqual(parsedV4.state, {
    ...v4State,
    schemaVersion: 8,
    mail: { replies: [], nextReplyAt: null },
    settings: { ...v4State.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  assert.equal(engine.getMailView(parsedV4.state, T0).currentLetterId, 'axi-1')

  // 有效 v3（0.2.4 导出）envelope：迁移到 v6，内容不增不减（只多空 mail）
  const v3State = makeV3State(T0)
  const v3Envelope = T.buildExportEnvelope(v3State, T0)
  assert.equal(v3Envelope.state.schemaVersion, 3)
  const parsedV3 = T.validateImportEnvelope(v3Envelope)
  assert.equal(parsedV3.ok, true)
  assert.equal(parsedV3.migratedFrom, 3)
  assert.equal(parsedV3.state.schemaVersion, 8)
  assert.deepEqual(parsedV3.state.mail, { replies: [], nextReplyAt: null })
  assert.equal(T.isValidStateV8(parsedV3.state), true)
  const parsedV3Body = structuredClone(parsedV3.state)
  delete parsedV3Body.schemaVersion
  assert.deepEqual(parsedV3Body.mail, { replies: [], nextReplyAt: null })
  delete parsedV3Body.mail
  const expectedV3Body = structuredClone(v3State)
  delete expectedV3Body.schemaVersion
  assert.deepEqual(parsedV3Body.settings, {
    ...expectedV3Body.settings,
    musicTrack: 'off',
    musicVolume: 0.25,
  })
  delete parsedV3Body.settings
  delete expectedV3Body.settings
  assert.deepEqual(parsedV3Body, expectedV3Body)
  assert.equal(parsedV3.state.world.unlockedDestinations.includes('wickholm-cape'), false)
  assert.equal(Object.keys(parsedV3.state.world.discoveries).length, 24)

  // 有效 v2（0.2.2 导出）envelope：接受并迁移到 v6
  const v2State = makeV2State(T0)
  const v2Envelope = T.buildExportEnvelope(v2State, T0)
  assert.equal(v2Envelope.state.schemaVersion, 2)
  const parsedV2 = T.validateImportEnvelope(v2Envelope)
  assert.equal(parsedV2.ok, true)
  assert.equal(parsedV2.migratedFrom, 2)
  assert.equal(parsedV2.state.schemaVersion, 8)
  assert.equal(parsedV2.state.world.plots.length, 16)
  assert.equal(parsedV2.state.world.plotCount, 8)
  assert.deepEqual(parsedV2.state.world.plots.slice(0, 8), v2State.world.plots)
  assert.deepEqual(parsedV2.state.world.purchasedUpgrades, V2_UPGRADE_IDS)
  assert.deepEqual(parsedV2.state.world.unlockedCrops, V2_CROP_IDS)
  assert.deepEqual(parsedV2.state.world.discoveries, v2State.world.discoveries)
  assert.deepEqual(parsedV2.state.session, v2State.session)
  assert.deepEqual(parsedV2.state.history, v2State.history)
  assert.deepEqual(parsedV2.state.pendingReport, v2State.pendingReport)
  assert.equal(parsedV2.state.settings.autoSeedRare, false)
  assert.equal(parsedV2.state.settings.capsuleDock, 'left')
  assert.equal(T.isValidStateV8(parsedV2.state), true)

  // 有效 v1（P0 导出）envelope：接受并迁移
  const v1Envelope = {
    format: 'focus-world-save',
    formatVersion: 1,
    appVersion: '0.1.0',
    exportedAt: new Date(T0).toISOString(),
    state: makeV1State(T0),
  }
  const parsedV1 = T.validateImportEnvelope(v1Envelope)
  assert.equal(parsedV1.ok, true)
  assert.equal(parsedV1.migratedFrom, 1)
  assert.equal(parsedV1.state.schemaVersion, 8)
  assert.equal(parsedV1.state.world.plots.length, 16)
  assert.equal(parsedV1.state.world.plotCount, 6)
  assert.equal(parsedV1.state.world.coins, 123)
  assert.equal(parsedV1.state.settings.autoSeedRare, false)
  assert.equal(T.isValidStateV8(parsedV1.state), true)

  // flow 会话的 v6 / v3 / v2 envelope 都有效
  assert.equal(T.validateImportEnvelope(T.buildExportEnvelope(makeFlowBase(), T0)).ok, true)
  const v3Flow = makeV3State(T0)
  v3Flow.session = {
    id: 'focus-v3-flow',
    kind: 'focus',
    flow: true,
    startedAt: T0,
    plannedMs: null,
    endsAt: null,
    pausedAt: null,
    remainingMs: null,
    elapsedMs: 0,
    label: '',
    destinationId: 'firefly-marsh',
  }
  v3Flow.expedition.returnsAt = null
  assert.equal(T.isValidStateV3(v3Flow), true)
  const flowV3 = T.validateImportEnvelope(T.buildExportEnvelope(v3Flow, T0))
  assert.equal(flowV3.ok, true)
  assert.equal(flowV3.migratedFrom, 3)
  assert.equal(flowV3.state.schemaVersion, 8)
  assert.equal(flowV3.state.session.flow, true)
  assert.equal(flowV3.state.session.destinationId, 'firefly-marsh')
  assert.equal(T.isValidStateV8(flowV3.state), true)
  const flowV2 = T.validateImportEnvelope(T.buildExportEnvelope(toV2(makeFlowBase()), T0))
  assert.equal(flowV2.ok, true)
  assert.equal(flowV2.migratedFrom, 2)
  assert.equal(flowV2.state.session.flow, true)
  assert.equal(flowV2.state.world.plots.length, 16)

  // capsuleDock 随导出/导入往返保留（left 与 right 均有效）
  for (const dock of ['left', 'right']) {
    const docked = engine.createInitialState(T0)
    assert.deepEqual(engine.updateSettings(docked, { capsuleDock: dock, capsulePos: { x: 0.01, y: 0.5 } }), { ok: true })
    const exported = T.buildExportEnvelope(docked, T0)
    assert.equal(exported.state.settings.capsuleDock, dock)
    const roundTrip = T.validateImportEnvelope(exported)
    assert.equal(roundTrip.ok, true)
    assert.equal(roundTrip.migratedFrom, 8)
    assert.equal(roundTrip.state.settings.capsuleDock, dock)
    assert.deepEqual(roundTrip.state.settings.capsulePos, { x: 0.01, y: 0.5 })
    assert.notEqual(roundTrip.state, docked)
  }
  // 0.2.1 的 v2 导出缺少 capsuleDock：仍可导入，迁移补 null 与 autoSeedRare:false
  const oldV2ExportState = makeOldV21V2State(T0)
  const oldV2Export = T.buildExportEnvelope(oldV2ExportState, T0)
  const oldV2RoundTrip = T.validateImportEnvelope(oldV2Export)
  assert.equal(oldV2RoundTrip.ok, true)
  assert.equal(oldV2RoundTrip.migratedFrom, 2)
  assert.equal(oldV2RoundTrip.state.settings.capsuleDock, null)
  assert.equal(oldV2RoundTrip.state.settings.autoSeedRare, false)
  assert.equal(oldV2RoundTrip.state.world.plots.length, 16)
  assert.equal(T.isValidStateV8(oldV2RoundTrip.state), true)
  // 含 3A 新内容的 v6 存档 export/import 往返保留（含 mail 字段）
  const wickholm = engine.createInitialState(T0)
  wickholm.world.coins = 99
  wickholm.world.unlockedDestinations.push('wickholm-cape')
  wickholm.world.purchasedUpgrades.push('wickholm-cape')
  wickholm.world.lastDestinationId = 'wickholm-cape'
  wickholm.world.discoveries['wickholm-cape-08'] = { firstFoundAt: T0, lastFoundAt: T0, count: 2 }
  const wickholmRoundTrip = T.validateImportEnvelope(T.buildExportEnvelope(wickholm, T0))
  assert.equal(wickholmRoundTrip.ok, true)
  assert.equal(wickholmRoundTrip.migratedFrom, 8)
  assert.deepEqual(wickholmRoundTrip.state.world.discoveries, wickholm.world.discoveries)
  assert.ok(wickholmRoundTrip.state.world.unlockedDestinations.includes('wickholm-cape'))
  assert.ok(wickholmRoundTrip.state.world.purchasedUpgrades.includes('wickholm-cape'))
  assert.equal(wickholmRoundTrip.state.world.lastDestinationId, 'wickholm-cape')
  assert.equal('metCompanions' in wickholmRoundTrip.state, false)

  const base = T.buildExportEnvelope(engine.createInitialState(T0), T0)
  const clone = () => structuredClone(base)
  const invalid = [
    ['null', null],
    ['数组', []],
    ['字符串', 'focus-world-save'],
    ['空对象', {}],
    ['缺 format', (() => { const e = clone(); delete e.format; return e })()],
    ['format 错误', { ...base, format: 'other-save' }],
    ['formatVersion 2', { ...base, formatVersion: 2 }],
    ['formatVersion 字符串', { ...base, formatVersion: '1' }],
    ['formatVersion 0', { ...base, formatVersion: 0 }],
    ['formatVersion 缺省', (() => { const e = clone(); delete e.formatVersion; return e })()],
    ['appVersion 缺省', (() => { const e = clone(); delete e.appVersion; return e })()],
    ['appVersion 空字符串', { ...base, appVersion: '' }],
    ['appVersion 非字符串', { ...base, appVersion: 2 }],
    ['exportedAt 缺省', (() => { const e = clone(); delete e.exportedAt; return e })()],
    ['exportedAt 非法日期', { ...base, exportedAt: 'not-a-date' }],
    ['exportedAt 非字符串', { ...base, exportedAt: T0 }],
    ['缺 state', (() => { const e = clone(); delete e.state; return e })()],
    ['state 为 null', { ...base, state: null }],
    ['state 是数组', { ...base, state: [] }],
    ['state 缺少新设置', (() => { const e = clone(); delete e.state.settings.ambientTrack; return e })()],
    ['state capsuleDock 非法枚举', (() => { const e = clone(); e.state.settings.capsuleDock = 'center'; return e })()],
    ['state capsuleDock 大小写错误', (() => { const e = clone(); e.state.settings.capsuleDock = 'Left'; return e })()],
    ['state capsuleDock 布尔', (() => { const e = clone(); e.state.settings.capsuleDock = true; return e })()],
    ['state 缺 autoSeedRare', (() => { const e = clone(); delete e.state.settings.autoSeedRare; return e })()],
    ['state autoSeedRare 非布尔', (() => { const e = clone(); e.state.settings.autoSeedRare = 'false'; return e })()],
    ['state 未知版本', (() => { const e = clone(); e.state.schemaVersion = 9; return e })()],
    ['state 缺 musicTrack', (() => { const e = clone(); delete e.state.settings.musicTrack; return e })()],
    ['state 缺 musicVolume', (() => { const e = clone(); delete e.state.settings.musicVolume; return e })()],
    ['state musicTrack 非法枚举', (() => { const e = clone(); e.state.settings.musicTrack = 'rain'; return e })()],
    ['state musicVolume 越界', (() => { const e = clone(); e.state.settings.musicVolume = 1.5; return e })()],
    ['state schemaVersion 2（v7 形状）', (() => { const e = clone(); e.state.schemaVersion = 2; return e })()],
    ['state schemaVersion 4（v7 形状）', (() => { const e = clone(); e.state.schemaVersion = 4; return e })()],
    ['state 缺 mail', (() => { const e = clone(); delete e.state.mail; return e })()],
    ['state schemaVersion 5 含 rainbud', (() => {
      const e = clone()
      e.state.schemaVersion = 5
      e.state.world.unlockedCrops.push('rainbud')
      e.state.world.purchasedUpgrades.push('rainbud')
      return e
    })()],
    ['state v4 带 mail', (() => { const e = clone(); e.state = { ...makeV4State(T0), mail: { replies: [], nextReplyAt: null } }; return e })()],
    ['state v3 含潮灯岬发现', (() => {
      const e = clone()
      const v3 = makeV3State(T0)
      v3.world.discoveries['wickholm-cape-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
      e.state = v3
      return e
    })()],
    ['state plots 长度 9', (() => {
      const e = clone()
      e.state.world.plots = e.state.world.plots.slice(0, 9)
      return e
    })()],
    ['state v2 含新升级 plot-9', (() => {
      const e = clone()
      const v2 = makeV2State(T0)
      v2.world.purchasedUpgrades.push('plot-9')
      e.state = v2
      return e
    })()],
    ['state v2 含新作物 radish', (() => {
      const e = clone()
      const v2 = makeV2State(T0)
      v2.world.unlockedCrops.push('radish')
      e.state = v2
      return e
    })()],
    ['state v2 含 16 格', (() => {
      const e = clone()
      const v2 = makeV2State(T0)
      v2.world.plots = [...v2.world.plots, ...v2.world.plots]
      e.state = v2
      return e
    })()],
    ['state flow 会话形状错误', (() => {
      const e = clone()
      const flow = makeFlowBase()
      flow.session.plannedMs = 25 * MIN
      e.state = flow
      return e
    })()],
    ['顶层多余字段', { ...base, extra: true }],
    ['顶层嵌套 notes', { ...base, notes: 'hello' }],
  ]
  for (const [label, value] of invalid) {
    assert.deepEqual(T.validateImportEnvelope(value), { ok: false, error: 'invalid-import' }, `应拒绝：${label}`)
  }
  // 校验不修改输入
  const snapshot = structuredClone(base)
  T.validateImportEnvelope(base)
  assert.deepEqual(base, snapshot)
})

// ---------------------------------------------------------------------------
// 9. 导入文本 / 请求体大小限制
// ---------------------------------------------------------------------------

test('9. 导入文本与请求体：512 KiB 上限（含多字节与流式）、BOM、非法 UTF-8、精确边界', async () => {
  assert.equal(T.MAX_IMPORT_BYTES, 512 * 1024)
  const base = JSON.stringify(T.buildExportEnvelope(engine.createInitialState(T0), T0))
  const baseBytes = Buffer.byteLength(base, 'utf8')
  assert.ok(baseBytes < T.MAX_IMPORT_BYTES)

  const okResult = T.parseImportText(base)
  assert.equal(okResult.ok, true)
  assert.equal(okResult.state.schemaVersion, 8)
  // BOM 前缀也可解析
  assert.equal(T.parseImportText(`\uFEFF${base}`).ok, true)

  // 恰好 512 KiB（尾随空白填充）允许；多 1 字节拒绝
  const exact = base + ' '.repeat(T.MAX_IMPORT_BYTES - baseBytes)
  assert.equal(Buffer.byteLength(exact, 'utf8'), T.MAX_IMPORT_BYTES)
  assert.equal(T.parseImportText(exact).ok, true)
  assert.deepEqual(T.parseImportText(`${exact} `), { ok: false, error: 'import-too-large' })
  // 多字节字符：字符数未超但字节数超限也拒绝
  const multibyte = base + '中'.repeat(Math.ceil((T.MAX_IMPORT_BYTES - baseBytes) / 3) + 1)
  assert.ok(multibyte.length < T.MAX_IMPORT_BYTES)
  assert.ok(Buffer.byteLength(multibyte, 'utf8') > T.MAX_IMPORT_BYTES)
  assert.deepEqual(T.parseImportText(multibyte), { ok: false, error: 'import-too-large' })

  // 非法/非 envelope 文本
  for (const text of ['', 'not json', '{bad', '[]', 'null', '42', '"str"', '{}', '{"format":"focus-world-save"}']) {
    assert.deepEqual(T.parseImportText(text), { ok: false, error: 'invalid-import' }, `应拒绝：${JSON.stringify(text)}`)
  }
  assert.deepEqual(T.parseImportText(null), { ok: false, error: 'invalid-import' })
  assert.deepEqual(T.parseImportText(undefined), { ok: false, error: 'invalid-import' })

  // readImportText：字符串 body（带 content-length）
  const url = 'http://localhost/api/focus-world/import'
  assert.deepEqual(await T.readImportText(new Request(url, { method: 'POST', body: base })), { ok: true, text: base })
  assert.deepEqual(
    await T.readImportText(new Request(url, { method: 'POST', body: `${exact} ` })),
    { ok: false, error: 'import-too-large' },
  )
  assert.deepEqual(await T.readImportText(new Request(url, { method: 'POST' })), { ok: true, text: '' })
  // 精确边界经请求体仍允许；自定义上限
  assert.equal((await T.readImportText(new Request(url, { method: 'POST', body: exact }))).ok, true)
  assert.deepEqual(
    await T.readImportText(new Request(url, { method: 'POST', body: '12345' }), 4),
    { ok: false, error: 'import-too-large' },
  )
  assert.deepEqual(
    await T.readImportText(new Request(url, { method: 'POST', body: '1234' }), 4),
    { ok: true, text: '1234' },
  )

  // 流式 body 且没有 content-length：跨块读取、超限拒绝
  const encoder = new TextEncoder()
  const streamRequest = new Request(url, {
    method: 'POST',
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(base.slice(0, 100)))
        controller.enqueue(encoder.encode(base.slice(100)))
        controller.close()
      },
    }),
    duplex: 'half',
  })
  assert.equal(streamRequest.headers.get('content-length'), null)
  assert.deepEqual(await T.readImportText(streamRequest), { ok: true, text: base })
  const oversizedStream = new Request(url, {
    method: 'POST',
    body: new ReadableStream({
      start(controller) {
        const chunk = encoder.encode('x'.repeat(64 * 1024))
        for (let index = 0; index < 9; index += 1) controller.enqueue(chunk)
        controller.close()
      },
    }),
    duplex: 'half',
  })
  assert.equal(oversizedStream.headers.get('content-length'), null)
  assert.deepEqual(await T.readImportText(oversizedStream), { ok: false, error: 'import-too-large' })

  // 非法 UTF-8 字节 → invalid-import
  const badUtf8 = new Request(url, {
    method: 'POST',
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([0xff, 0xfe, 0xfd]))
        controller.close()
      },
    }),
    duplex: 'half',
  })
  assert.deepEqual(await T.readImportText(badUtf8), { ok: false, error: 'invalid-import' })

  // 声明的 content-length 超限：不读取 body，直接 413 对应的错误
  const declared = await T.readImportText({
    headers: { get: key => (key === 'content-length' ? String(T.MAX_IMPORT_BYTES + 1) : null) },
    body: null,
  })
  assert.deepEqual(declared, { ok: false, error: 'import-too-large' })
})

// ---------------------------------------------------------------------------
// 10. 资产解析（允许扩展名 / MIME / containment / 4 MiB）
// ---------------------------------------------------------------------------

test('10. 资产：仅允许 svg/wav/ogg、MIME 正确、目录 containment、单文件 4 MiB 上限', () => {
  const dir = mkdtempSync(join(tmpdir(), 'focus-world-assets-'))
  try {
    writeFileSync(join(dir, 'coin.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    writeFileSync(join(dir, 'ambient-rain.wav'), 'RIFF')
    writeFileSync(join(dir, 'ambient-breeze.ogg'), 'OggS')
    writeFileSync(join(dir, 'other.json'), '{}')
    writeFileSync(join(dir, 'notes.txt'), 'x')
    writeFileSync(join(dir, 'UPPER.svg'), '<svg/>')
    writeFileSync(join(dir, 'exact.wav'), Buffer.alloc(T.MAX_ASSET_BYTES))
    writeFileSync(join(dir, 'too-big.wav'), Buffer.alloc(T.MAX_ASSET_BYTES + 1))
    mkdirSync(join(dir, 'folder.wav'))
    mkdirSync(join(dir, 'sub'))
    writeFileSync(join(dir, 'sub', 'nested.wav'), 'x')

    // 允许
    assert.equal(T.resolveAsset('coin.svg', dir), join(dir, 'coin.svg'))
    assert.equal(T.resolveAsset('ambient-rain.wav', dir), join(dir, 'ambient-rain.wav'))
    assert.equal(T.resolveAsset('ambient-breeze.ogg', dir), join(dir, 'ambient-breeze.ogg'))
    assert.equal(T.resolveAsset('exact.wav', dir), join(dir, 'exact.wav')) // 恰好 4 MiB 允许

    // 拒绝：大小、扩展名、大小写、目录、路径穿越、编码/查询/空字符
    for (const name of [
      'too-big.wav', 'other.json', 'notes.txt', 'UPPER.svg', 'folder.wav',
      'sub/nested.wav', 'sub\\nested.wav', '../outside.wav', '..\\outside.wav',
      'coin.svg/../coin.svg', './coin.svg', 'coin.svg.bak', 'coin.svg ', ' coin.svg',
      'COIN.SVG', 'coin.Svg', 'coin.svg?x=1', '%2e%2e/outside.wav', 'missing.wav', '',
      '.svg', 'a/b.svg', '/etc/passwd', 'coin.svg\u0000.wav', '..', '.', 'coin.mp3',
    ]) {
      assert.equal(T.resolveAsset(name, dir), null, `应拒绝资产名：${JSON.stringify(name)}`)
    }
    for (const value of [null, undefined, 42, {}, []]) assert.equal(T.resolveAsset(value, dir), null)

    // MIME
    assert.equal(T.assetContentType('coin.svg'), 'image/svg+xml; charset=utf-8')
    assert.equal(T.assetContentType('crop-radish-seed.svg'), 'image/svg+xml; charset=utf-8')
    assert.equal(T.assetContentType('crop-berry-ripe.svg'), 'image/svg+xml; charset=utf-8')
    assert.equal(T.assetContentType('crop-glowgrass-young.svg'), 'image/svg+xml; charset=utf-8')
    for (const name of WHALE_ASSET_NAMES) {
      assert.equal(T.assetContentType(name), 'image/svg+xml; charset=utf-8', `鲸鱼 SVG MIME：${name}`)
      assert.equal(T.ASSET_NAME.test(name), true, `鲸鱼 SVG 应通过资产名规则：${name}`)
    }
    // 3A 新资源名（仅名字/MIME 规则；磁盘文件由后续资源测试检查）
    for (const name of NEW_ART_NAMES) {
      assert.equal(T.assetContentType(name), 'image/svg+xml; charset=utf-8', `3A SVG MIME：${name}`)
      assert.equal(T.ASSET_NAME.test(name), true, `3A SVG 应通过资产名规则：${name}`)
    }
    assert.equal(T.ASSET_NAME.test(DESTINATIONS['wickholm-cape'].art), true)
    for (const discovery of DISCOVERIES) {
      if (discovery.art !== undefined) {
        assert.equal(T.ASSET_NAME.test(discovery.art), true, `发现插画资产名应合法：${discovery.id}`)
      }
    }
    assert.equal(T.assetContentType('ambient-rain.wav'), 'audio/wav')
    assert.equal(T.assetContentType('ambient-breeze.ogg'), 'audio/ogg')
    for (const name of ['other.json', 'notes.txt', 'UPPER.svg', 'sub/nested.wav', '../outside.wav', 'coin.mp3', '', null, 1]) {
      assert.equal(T.assetContentType(name), null, `应无 MIME：${JSON.stringify(name)}`)
    }
    // 自定义上限（默认 4 MiB）
    assert.equal(T.resolveAsset('ambient-rain.wav', dir, 3), null)
    assert.equal(T.resolveAsset('ambient-rain.wav', dir, 4), join(dir, 'ambient-rain.wav'))
    assert.equal(T.MAX_ASSET_BYTES, 4 * 1024 * 1024)
    assert.equal(T.ASSET_NAME.test('coin.svg'), true)
    assert.equal(T.ASSET_NAME.test('coin.mp3'), false)
    assert.equal(T.ASSET_NAME.test('coin.svg2'), false)
  } finally {
    removePath(dir)
  }
})

// ---------------------------------------------------------------------------
// 11. apply() 注册：路由 + 只读 agent 工具
// ---------------------------------------------------------------------------

test('11. Host 注册：路由集合与只读 agent 工具（假 ctx），工具执行不 settle、不写盘、不泄露标签', async () => {
  await withProfile(async ({ dataDir }) => {
    const host = createHost()
    assert.deepEqual([...host.routes.keys()].sort(), [
      '/api/focus-world/action',
      '/api/focus-world/asset',
      '/api/focus-world/export',
      '/api/focus-world/import',
      '/api/focus-world/snapshot',
    ])
    assert.deepEqual(host.routes.get('/api/focus-world/snapshot').methods, ['GET'])
    assert.deepEqual(host.routes.get('/api/focus-world/action').methods, ['POST'])
    assert.deepEqual(host.routes.get('/api/focus-world/export').methods, ['GET'])
    assert.deepEqual(host.routes.get('/api/focus-world/import').methods, ['POST'])
    assert.deepEqual(host.routes.get('/api/focus-world/asset').methods, ['GET'])
    assert.deepEqual(inject, ['connection', 'tools'])
    assert.ok(host.effectLabels.includes('focus-world: tool focus_world_status'))
    for (const path of host.routes.keys()) {
      assert.ok(host.effectLabels.includes(`focus-world: ${path}`), `路由应在 ctx.effect 中注册：${path}`)
    }
    assert.equal(host.tools.length, 1)
    const tool = host.tools[0]
    assert.equal(tool.name, 'focus_world_status')
    assert.match(tool.description, /read-only/i)
    assert.deepEqual(tool.parameters, { type: 'object', properties: {}, additionalProperties: false })
    assert.deepEqual(tool.output.schema, { type: 'string' })
    assert.equal(typeof tool.output.render, 'function')
    assert.deepEqual(tool.output.render({}, 'hello'), [{ type: 'text', text: 'hello' }])

    // 初始状态：输出可解析、字段有界、无标签/历史/设置
    const initial = await tool.execute({}, {})
    assert.equal(typeof initial, 'string')
    const status = JSON.parse(initial)
    assert.deepEqual(Object.keys(status).sort(), [
      'coins', 'destination', 'elapsedSeconds', 'flow', 'journal', 'mode', 'paused', 'plots',
      'remainingSeconds', 'sessionExpired', 'unlockedCrops', 'unlockedDestinations',
    ])
    assert.equal(status.mode, 'idle')
    assert.equal(status.coins, 30)
    assert.deepEqual(status.plots, { unlocked: 4, planted: 2 })
    assert.deepEqual(status.journal, { found: 0, total: 64 })
    assert.equal(initial.includes('history'), false)
    assert.equal(initial.includes('settings'), false)
    assert.equal(initial.includes('label'), false)

    // 开始带敏感 label 的 Flowtime：工具不修改存档、不 settle、不返回标签
    const started = await postAction(host, { type: 'startFocus', mode: 'flow', label: 'host-secret-label' })
    assert.equal(started.json.snapshot.state.session.flow, true)
    assert.equal(started.json.snapshot.state.session.label, 'host-secret-label')
    const stateFileBefore = readFileSync(join(dataDir, 'state.json'), 'utf8')
    assert.equal(stateFileBefore.includes('host-secret-label'), true)
    const flowOutput = await tool.execute({}, {})
    assert.equal(typeof flowOutput, 'string')
    assert.equal(flowOutput.includes('host-secret-label'), false)
    assert.equal(flowOutput.includes('label'), false)
    const flowStatus = JSON.parse(flowOutput)
    assert.equal(flowStatus.mode, 'focus')
    assert.equal(flowStatus.flow, true)
    assert.equal(flowStatus.paused, false)
    assert.equal(flowStatus.remainingSeconds, 0)
    assert.equal(flowStatus.sessionExpired, false)
    assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), stateFileBefore, '工具执行不得写盘或 settle')
  })
})

// ---------------------------------------------------------------------------
// 12. action 路由：mode / 新设置透传、错误 code、resetSave
// ---------------------------------------------------------------------------

test('12. action 路由：透传 mode 与新设置（含 autoSeedRare/音乐设置）、错误 code 稳定且失败不改存档、discovery-required、resetSave 生成 v8', async () => {
  await withProfile(async ({ dataDir }) => {
    const host = createHost()

    // 固定时长默认 25 分钟，flow:false
    let res = await postAction(host, { type: 'startFocus', minutes: 25, label: ' fixed ' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.ok, true)
    assert.equal(res.json.result.ok, true)
    assert.equal(res.json.snapshot.state.session.flow, false)
    assert.equal(res.json.snapshot.state.session.plannedMs, 25 * MIN)
    assert.equal(res.json.snapshot.state.session.label, 'fixed')
    assert.equal(res.json.snapshot.derived.mode, 'focus')
    let exported = await getExport(host)
    assert.equal(exported.json.state.session.flow, false)

    // 专注进行中再开始 → 400 focus-active；动作被拒绝（路由前置 settle 可能写盘，但专注本身不变）
    res = await postAction(host, { type: 'startFocus', mode: 'flow' })
    assert.equal(res.response.status, 400)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('focus-active'), done: false })
    const conflictState = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(conflictState.session.kind, 'focus')
    assert.equal(conflictState.session.flow, false)
    assert.equal(conflictState.session.label, 'fixed')
    assert.equal(conflictState.session.plannedMs, 25 * MIN)
    assert.equal(conflictState.history.length, 0)
    assert.equal(conflictState.world.coins, 20)

    // 结束固定专注（未满 5 分钟 → early），不进入休息
    res = await postAction(host, { type: 'endFocusEarly' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.result.alreadyCompleted, false)
    assert.equal(res.json.snapshot.state.session, null)
    assert.equal(res.json.snapshot.state.history[0].flow, false)
    assert.equal(res.json.snapshot.state.history[0].status, 'early')

    // Flowtime：不传 minutes 也可开始
    res = await postAction(host, { type: 'startFocus', mode: 'flow', label: 'Flow' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session.flow, true)
    assert.equal(res.json.snapshot.state.session.plannedMs, null)
    assert.equal(res.json.snapshot.state.session.endsAt, null)
    assert.equal(res.json.snapshot.derived.remainingMs, 0)

    // 新设置经 action 透传并持久化
    res = await postAction(host, {
      type: 'updateSettings',
      patch: {
        ambientTrack: 'rain',
        ambientVolume: 0.6,
        capsulePos: { x: 0.2, y: 0.8 },
        capsuleDock: 'left',
        seasonEffects: false,
        linkDshSession: true,
        autoSeedRare: true,
        musicTrack: 'evening-lamp',
        musicVolume: 0.4,
      },
    })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.settings.ambientTrack, 'rain')
    assert.equal(res.json.snapshot.state.settings.ambientVolume, 0.6)
    assert.deepEqual(res.json.snapshot.state.settings.capsulePos, { x: 0.2, y: 0.8 })
    assert.equal(res.json.snapshot.state.settings.seasonEffects, false)
    assert.equal(res.json.snapshot.state.settings.linkDshSession, true)
    assert.equal(res.json.snapshot.state.settings.capsuleDock, 'left')
    assert.equal(res.json.snapshot.state.settings.autoSeedRare, true)
    assert.equal(res.json.snapshot.state.settings.musicTrack, 'evening-lamp')
    assert.equal(res.json.snapshot.state.settings.musicVolume, 0.4)
    assert.equal(Object.keys(res.json.snapshot.state.settings).length, 15)
    const diskSettings = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8')).settings
    assert.equal(diskSettings.ambientTrack, 'rain')
    assert.equal(diskSettings.ambientVolume, 0.6)
    assert.deepEqual(diskSettings.capsulePos, { x: 0.2, y: 0.8 })
    assert.equal(diskSettings.capsuleDock, 'left')
    assert.equal(diskSettings.autoSeedRare, true)
    assert.equal(diskSettings.musicTrack, 'evening-lamp')
    assert.equal(diskSettings.musicVolume, 0.4)

    // 新设置非法 → invalid-settings；设置与进行中的 Flowtime 都不变
    const beforeBadSettings = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8')).settings
    res = await postAction(host, { type: 'updateSettings', patch: { ambientVolume: 2 } })
    assert.equal(res.response.status, 400)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('invalid-settings'), done: false })
    res = await postAction(host, { type: 'updateSettings', patch: { capsulePos: { x: 2, y: 0 } } })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-settings')
    res = await postAction(host, { type: 'updateSettings', patch: { capsuleDock: 'top' } })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-settings')
    res = await postAction(host, { type: 'updateSettings', patch: { autoSeedRare: 'yes' } })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-settings')
    res = await postAction(host, { type: 'updateSettings', patch: { musicTrack: 'rain' } })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-settings')
    res = await postAction(host, { type: 'updateSettings', patch: { musicVolume: 2 } })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-settings')
    const afterBadSettings = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.deepEqual(afterBadSettings.settings, beforeBadSettings)
    assert.equal(afterBadSettings.settings.ambientTrack, 'rain')
    assert.equal(afterBadSettings.settings.ambientVolume, 0.6)
    assert.deepEqual(afterBadSettings.settings.capsulePos, { x: 0.2, y: 0.8 })
    assert.equal(afterBadSettings.settings.capsuleDock, 'left')
    assert.equal(afterBadSettings.settings.autoSeedRare, true)
    assert.equal(afterBadSettings.settings.musicTrack, 'evening-lamp')
    assert.equal(afterBadSettings.settings.musicVolume, 0.4)
    assert.equal(afterBadSettings.session.flow, true)

    // 贴边状态可改为 right，也可显式清回 null；每次成功都立即落盘
    res = await postAction(host, { type: 'updateSettings', patch: { capsuleDock: 'right' } })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.settings.capsuleDock, 'right')
    assert.equal(JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8')).settings.capsuleDock, 'right')
    res = await postAction(host, { type: 'updateSettings', patch: { capsuleDock: null } })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.settings.capsuleDock, null)
    assert.equal(JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8')).settings.capsuleDock, null)
    assert.deepEqual(res.json.snapshot.state.settings.capsulePos, { x: 0.2, y: 0.8 })

    // 结束 Flowtime（<5 分钟 → early）
    res = await postAction(host, { type: 'endFocusEarly' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session, null)
    assert.equal(res.json.snapshot.state.history[0].flow, true)
    assert.equal(res.json.snapshot.state.history[0].plannedMs, null)
    assert.equal(res.json.snapshot.state.history[0].status, 'early')

    // 新错误码 discovery-required：金币足够但未发现 windbell-valley-07 时购买 glowgrass 升级
    const beforeUpgrade = (await getExport(host)).json
    const glowState = structuredClone(beforeUpgrade.state)
    glowState.world.coins = 1000
    glowState.session = null
    glowState.expedition = null
    delete glowState.world.discoveries['windbell-valley-07']
    glowState.world.purchasedUpgrades = glowState.world.purchasedUpgrades.filter(id => id !== 'glowgrass')
    // 先满足 glowgrass 的前置（需已解锁 star / radish / berry），只留下稀有发现门槛。
    glowState.world.unlockedCrops = ['sprout', 'gold', 'star', 'radish', 'berry']
    glowState.world.purchasedUpgrades = ['star', 'radish', 'berry']
    const importGlow = await postImportText(host, JSON.stringify({ ...beforeUpgrade, state: glowState }))
    assert.equal(importGlow.response.status, 200)
    assert.equal(importGlow.json.snapshot.state.world.coins, 1000)
    res = await postAction(host, { type: 'buyUpgrade', upgradeId: 'glowgrass' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'discovery-required')
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('discovery-required'), done: false })
    assert.equal(res.json.error.message, '还没遇见解锁它的稀有发现。')
    const afterGlowFail = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(afterGlowFail.world.purchasedUpgrades.includes('glowgrass'), false)
    assert.equal(afterGlowFail.world.coins, 1000)
    assert.equal(T.isValidStateV8(afterGlowFail), true)
    // 注入稀有发现后，同一条 action 可以购买（扣 260 金币并解锁 glowgrass）
    const withDiscovery = structuredClone((await getSnapshot(host)).json.snapshot.state)
    withDiscovery.world.discoveries['windbell-valley-07'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    const importDiscovery = await postImportText(host, JSON.stringify({ ...beforeUpgrade, state: withDiscovery }))
    assert.equal(importDiscovery.response.status, 200)
    res = await postAction(host, { type: 'buyUpgrade', upgradeId: 'glowgrass' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.result.ok, true)
    assert.equal(res.json.snapshot.state.world.purchasedUpgrades.includes('glowgrass'), true)
    assert.equal(res.json.snapshot.state.world.unlockedCrops.includes('glowgrass'), true)
    assert.equal(res.json.snapshot.state.world.coins, 1000 - 260)

    // 非法 mode / 未知 action / 非法 JSON / 缺 type：稳定 400 code 与响应头
    res = await postAction(host, { type: 'startFocus', mode: 'pomodoro' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-mode')
    assert.equal(typeof res.json.error.message, 'string')
    assert.equal(res.response.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.equal(res.response.headers.get('cache-control'), 'no-store')
    res = await postAction(host, { type: 'nope' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'unknown-action')
    res = await postAction(host, '{bad')
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-request')
    res = await postAction(host, { minutes: 25 })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-request')

    // resetSave → v5 新存档（含新设置默认值、16 个地块槽位与空 mail）
    res = await postAction(host, { type: 'resetSave' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.schemaVersion, 8)
    assert.deepEqual(res.json.snapshot.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(res.json.snapshot.derived.mail.unlocked, false)
    assert.equal(res.json.snapshot.state.world.plots.length, 16)
    assert.deepEqual(res.json.snapshot.state.settings, { ...DEFAULT_SETTINGS })
    assert.equal(res.json.snapshot.state.settings.autoSeedRare, false)
    const savedReset = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(savedReset.schemaVersion, 8)
    assert.deepEqual(savedReset.mail, { replies: [], nextReplyAt: null })
    assert.equal(savedReset.world.plots.length, 16)
    assert.equal(savedReset.settings.autoSeedRare, false)
  })
})

// ---------------------------------------------------------------------------
// 13. export 路由
// ---------------------------------------------------------------------------

test('13. export 路由：裸 envelope（无 {ok:true} 包装）、响应头、返回前按 now settle', async () => {
  await withProfile(async ({ dataDir }) => {
    const host = createHost()

    // 导入一个正在进行的 Flowtime（以当前时间构建），等待片刻后导出，验证导出前会 settle
    const now = Date.now()
    const flow = engine.createInitialState(now)
    engine.startFocus(flow, now, { mode: 'flow', label: 'export-flow' })
    const envelopeIn = T.buildExportEnvelope(flow, now)
    const imported = await postImportText(host, JSON.stringify(envelopeIn))
    assert.equal(imported.response.status, 200)
    assert.equal(imported.json.ok, true)
    const importedElapsed = imported.json.snapshot.derived.elapsedMs
    await new Promise(resolve => setTimeout(resolve, 60))

    const exported = await getExport(host)
    assert.equal(exported.response.status, 200)
    assert.equal(exported.response.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.equal(exported.response.headers.get('cache-control'), 'no-store')
    assert.match(
      exported.response.headers.get('content-disposition'),
      /^attachment; filename="focus-world-save-\d{8}-\d{6}\.json"$/,
    )
    const body = exported.json
    assert.deepEqual(Object.keys(body).sort(), ['appVersion', 'exportedAt', 'format', 'formatVersion', 'state'])
    assert.equal('ok' in body, false, 'export 不应包一层 {ok:true}')
    assert.equal(body.format, 'focus-world-save')
    assert.equal(body.formatVersion, 1)
  assert.equal(body.appVersion, T.APP_VERSION)
    assert.equal(Number.isFinite(Date.parse(body.exportedAt)), true)
    assert.equal(body.state.schemaVersion, 8)
    assert.equal(body.state.session.flow, true)
    assert.equal(body.state.session.label, 'export-flow')
    // 导出时按 now settle（内存）：elapsedMs 至少增长等待时长
    assert.ok(
      body.state.session.elapsedMs >= importedElapsed + 40,
      `导出前应 settle：${body.state.session.elapsedMs} vs ${importedElapsed}`,
    )
    // 距导入落盘不足 30 秒：自动保存被节流，磁盘仍是导入时的状态；
    // 导出的完整结算结果来自内存，稍后（≥30s 或下一次 action/import）才会落盘。
    const onDisk = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(onDisk.session.elapsedMs, importedElapsed)
    assert.ok(onDisk.session.elapsedMs < body.state.session.elapsedMs)
    // 导出结果是合法导入 envelope
    assert.equal(T.validateImportEnvelope(body).ok, true)
  })
})

// ---------------------------------------------------------------------------
// 14. import 路由：成功路径
// ---------------------------------------------------------------------------

test('14. import 路由：成功替换并返回 snapshot、v1–v6 迁移到 v8、按 now settle、写前置备份与 .bak', async () => {
  await withProfile(async ({ dataDir }) => {
    const host = createHost()
    const initialEnvelope = (await getExport(host)).json
    const initialCoins = initialEnvelope.state.world.coins
    assert.equal(initialCoins, 30)

    // 修改导出的 v5 存档：金币、新设置、发现、地块
    const next = structuredClone(initialEnvelope.state)
    next.world.coins = 777
    next.settings.ambientTrack = 'stream'
    next.settings.ambientVolume = 0.9
    next.settings.capsulePos = { x: 0.1, y: 0.2 }
    next.settings.capsuleDock = 'right'
    next.settings.seasonEffects = false
    next.settings.autoSeedRare = true
    next.world.discoveries['near-forest-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    next.world.plots[2] = { cropId: 'gold', growthMs: 0, lastCropId: 'gold' }
    next.onboardingDone = true
    const envelope = { ...initialEnvelope, exportedAt: new Date().toISOString(), state: next }
    const result = await postImportText(host, JSON.stringify(envelope))
    assert.equal(result.response.status, 200)
    assert.equal(result.json.ok, true)
    assert.equal(result.json.snapshot.state.world.coins, 777)
    assert.equal(result.json.snapshot.state.settings.ambientTrack, 'stream')
    assert.equal(result.json.snapshot.state.settings.ambientVolume, 0.9)
    assert.deepEqual(result.json.snapshot.state.settings.capsulePos, { x: 0.1, y: 0.2 })
    assert.equal(result.json.snapshot.state.settings.capsuleDock, 'right')
    assert.equal(result.json.snapshot.state.settings.seasonEffects, false)
    assert.equal(result.json.snapshot.state.settings.autoSeedRare, true)
    assert.equal(result.json.snapshot.state.world.discoveries['near-forest-01'].count, 1)
    assert.equal(result.json.snapshot.derived.uniqueDiscoveries, 1)
    assert.equal(result.json.snapshot.state.world.plots[2].cropId, 'gold')
    assert.equal(result.json.snapshot.state.world.plots.length, 16)
    // 前置备份（旧状态 coins 30）+ .bak（旧存档）；在后续任何 GET/settle 覆盖 .bak 之前检查
    const preImport = listFiles(dataDir, /^state\.pre-import-.*\.json$/)
    assert.equal(preImport.length, 1)
    assert.equal(JSON.parse(readFileSync(join(dataDir, preImport[0]), 'utf8')).world.coins, initialCoins)
    const bak = JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))
    assert.equal(bak.world.coins, initialCoins)
    assert.equal(T.isValidStateV8(bak), true)
    // 存档与内存状态同步
    const snapped = await getSnapshot(host)
    assert.equal(snapped.json.snapshot.state.world.coins, 777)
    const onDisk = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(onDisk.world.coins, 777)
    assert.equal(onDisk.schemaVersion, 8)
    assert.equal(onDisk.world.plots.length, 16)

    // 导入 v1 envelope（P0 导出）：迁移到 v6，保留用户数据
    const v1Now = Date.now()
    const v1Fixture = makeV1State(v1Now)
    const v1Envelope = {
      format: 'focus-world-save',
      formatVersion: 1,
      appVersion: '0.1.0',
      exportedAt: new Date(v1Now).toISOString(),
      state: v1Fixture,
    }
    const v1Result = await postImportText(host, JSON.stringify(v1Envelope))
    assert.equal(v1Result.response.status, 200)
    assert.equal(v1Result.json.ok, true)
    const v1Snapshot = v1Result.json.snapshot
    assert.equal(v1Snapshot.state.schemaVersion, 8)
    assert.deepEqual(v1Snapshot.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(v1Snapshot.state.world.plots.length, 16)
    assert.equal(v1Snapshot.state.world.plotCount, 6)
    assert.equal(v1Snapshot.state.world.coins, 123)
    assert.deepEqual(v1Snapshot.state.settings, {
      ...v1Fixture.settings,
      ambientTrack: 'off',
      ambientVolume: 0.35,
      seasonEffects: true,
      capsulePos: null,
      capsuleDock: null,
      linkDshSession: false,
      autoSeedRare: false,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    assert.equal(v1Snapshot.state.world.discoveries['windbell-valley-02'].count, 2)
    assert.equal(v1Snapshot.state.session.kind, 'focus')
    assert.equal(v1Snapshot.state.session.label, '旧存档')
    assert.equal(v1Snapshot.state.session.destinationId, 'windbell-valley')
    assert.equal(v1Snapshot.state.history[0].label, '旧固定轮')
    const diskAfterV1 = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(diskAfterV1.schemaVersion, 8)
    assert.equal(diskAfterV1.world.plots.length, 16)
    assert.equal(diskAfterV1.world.coins, 123)
    assert.equal(T.isValidStateV8(diskAfterV1), true)

    // 导入 v2（0.2.2 导出）envelope：迁移到 v6，8 → 16 格并保留 v2 数据
    const v2Now = Date.now()
    const v2Fixture = makeV2State(v2Now)
    const v2Envelope = {
      format: 'focus-world-save',
      formatVersion: 1,
      appVersion: '0.2.2',
      exportedAt: new Date(v2Now).toISOString(),
      state: v2Fixture,
    }
    const v2Result = await postImportText(host, JSON.stringify(v2Envelope))
    assert.equal(v2Result.response.status, 200)
    assert.equal(v2Result.json.ok, true)
    const v2Snapshot = v2Result.json.snapshot
    assert.equal(v2Snapshot.state.schemaVersion, 8)
    assert.equal(v2Snapshot.state.world.plots.length, 16)
    assert.equal(v2Snapshot.state.world.plotCount, 8)
    assert.equal(v2Snapshot.state.world.coins, 555)
    // 导入会按 now settle：苗的生长时间/会话已用时间只会前进，作物与上次作物保持
    for (let index = 0; index < 8; index += 1) {
      const before = v2Fixture.world.plots[index]
      const after = v2Snapshot.state.world.plots[index]
      assert.equal(after.cropId, before.cropId, `v2 第 ${index} 格 cropId 保留`)
      assert.equal(after.lastCropId, before.lastCropId, `v2 第 ${index} 格 lastCropId 保留`)
      assert.ok(after.growthMs >= before.growthMs, `v2 第 ${index} 格 growthMs 只前进`)
    }
    for (let index = 8; index < 16; index += 1) {
      assert.deepEqual(v2Snapshot.state.world.plots[index], EMPTY_PLOT)
    }
    assert.deepEqual(v2Snapshot.state.world.purchasedUpgrades, V2_UPGRADE_IDS)
    assert.deepEqual(v2Snapshot.state.world.unlockedCrops, V2_CROP_IDS)
    assert.equal(Object.keys(v2Snapshot.state.world.discoveries).length, 24)
    assert.deepEqual(v2Snapshot.state.world.stats, v2Fixture.world.stats)
    assert.deepEqual(v2Snapshot.state.settings, {
      ...v2Fixture.settings,
      autoSeedRare: false,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    assert.equal(v2Snapshot.state.settings.autoSeedRare, false)
    assert.equal(v2Snapshot.state.settings.capsuleDock, 'left')
    assert.equal(v2Snapshot.state.session.id, 'focus-v2-1')
    assert.equal(v2Snapshot.state.session.kind, 'focus')
    assert.equal(v2Snapshot.state.session.label, 'v2 存档')
    assert.equal(v2Snapshot.state.session.flow, false)
    assert.equal(v2Snapshot.state.session.plannedMs, 25 * MIN)
    assert.ok(v2Snapshot.state.session.elapsedMs >= 5 * MIN)
    assert.deepEqual(v2Snapshot.state.expedition, v2Fixture.expedition)
    assert.deepEqual(v2Snapshot.state.history, v2Fixture.history)
    assert.deepEqual(v2Snapshot.state.pendingReport, v2Fixture.pendingReport)
    const diskAfterV2 = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(diskAfterV2.schemaVersion, 8)
    assert.equal(diskAfterV2.world.plots.length, 16)
    assert.equal(diskAfterV2.world.coins, 555)
    assert.equal(T.isValidStateV8(diskAfterV2), true)
    // import 也应写自己的前置备份：最新备份是导入 v2 之前的 v1 迁移状态
    const preImportAfterV2 = listFiles(dataDir, /^state\.pre-import-.*\.json$/)
    assert.equal(preImportAfterV2.length >= 1, true)
    const latestPreImport = JSON.parse(
      readFileSync(join(dataDir, preImportAfterV2[preImportAfterV2.length - 1]), 'utf8'),
    )
    assert.equal(latestPreImport.schemaVersion, 8)

    // 导入 v3（0.2.4 导出）envelope：迁移到 v6，保留全部旧内容且不写迁移安全副本
    const v3Now = Date.now()
    const v3Fixture = makeV3State(v3Now)
    v3Fixture.session = null
    v3Fixture.expedition = null
    v3Fixture.lastSettledAt = v3Now
    for (const plot of v3Fixture.world.plots) {
      plot.cropId = null
      plot.growthMs = 0
    }
    const v3Envelope = {
      format: 'focus-world-save',
      formatVersion: 1,
      appVersion: '0.2.4',
      exportedAt: new Date(v3Now).toISOString(),
      state: v3Fixture,
    }
    const v3Result = await postImportText(host, JSON.stringify(v3Envelope))
    assert.equal(v3Result.response.status, 200)
    assert.equal(v3Result.json.ok, true)
    const v3Snapshot = v3Result.json.snapshot
    assert.equal(v3Snapshot.state.schemaVersion, 8)
    assert.deepEqual(v3Snapshot.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(T.isValidStateV8(v3Snapshot.state), true)
    const importedV3Body = structuredClone(v3Snapshot.state)
    delete importedV3Body.lastSettledAt
    delete importedV3Body.schemaVersion
    assert.deepEqual(importedV3Body.mail, { replies: [], nextReplyAt: null })
    delete importedV3Body.mail
    const expectedImportV3Body = structuredClone(v3Fixture)
    delete expectedImportV3Body.lastSettledAt
    delete expectedImportV3Body.schemaVersion
    assert.deepEqual(importedV3Body.settings, {
      ...expectedImportV3Body.settings,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    delete importedV3Body.settings
    delete expectedImportV3Body.settings
    assert.deepEqual(importedV3Body, expectedImportV3Body)
    assert.equal(Object.keys(v3Snapshot.state.world.discoveries).length, 24)
    assert.equal(v3Snapshot.state.world.unlockedDestinations.includes('wickholm-cape'), false)
    assert.equal(v3Snapshot.state.world.purchasedUpgrades.includes('wickholm-cape'), false)
    const diskAfterV3Import = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(diskAfterV3Import.schemaVersion, 8)
    assert.equal(T.isValidStateV8(diskAfterV3Import), true)
    assert.equal(listFiles(dataDir, /^state\.v3-.*\.json$/).length, 0, 'import 不写迁移安全副本（仅 loadState 写）')

    // 导入 v4（3A 导出）envelope：迁移到 v6；已见 08 → 第 1 封立即可读。
    const v4Now = Date.now()
    const v4Fixture = makeV4State(v4Now)
    v4Fixture.session = null
    v4Fixture.expedition = null
    v4Fixture.lastSettledAt = v4Now
    for (const plot of v4Fixture.world.plots) {
      plot.cropId = null
      plot.growthMs = 0
    }
    const v4Envelope = {
      format: 'focus-world-save',
      formatVersion: 1,
      appVersion: '0.2.4',
      exportedAt: new Date(v4Now).toISOString(),
      state: v4Fixture,
    }
    const v4Result = await postImportText(host, JSON.stringify(v4Envelope))
    assert.equal(v4Result.response.status, 200)
    assert.equal(v4Result.json.ok, true)
    const v4Snapshot = v4Result.json.snapshot
    assert.equal(v4Snapshot.state.schemaVersion, 8)
    assert.deepEqual(v4Snapshot.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(T.isValidStateV8(v4Snapshot.state), true)
    assert.equal(v4Snapshot.derived.mail.unlocked, true)
    assert.equal(v4Snapshot.derived.mail.currentLetterId, 'axi-1')
    assert.equal(v4Snapshot.derived.mail.waiting, false)
    assert.deepEqual(v4Snapshot.derived.mail.deliveredLetterIds, ['axi-1'])
    assert.deepEqual(v4Snapshot.content.mail.letters.map(letter => letter.id), ['axi-1', 'axi-2', 'axi-3', 'axi-4'])
    const importedV4Body = structuredClone(v4Snapshot.state)
    delete importedV4Body.lastSettledAt
    delete importedV4Body.schemaVersion
    assert.deepEqual(importedV4Body.mail, { replies: [], nextReplyAt: null })
    delete importedV4Body.mail
    const expectedImportV4Body = structuredClone(v4Fixture)
    delete expectedImportV4Body.lastSettledAt
    delete expectedImportV4Body.schemaVersion
    assert.deepEqual(importedV4Body.settings, {
      ...expectedImportV4Body.settings,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    delete importedV4Body.settings
    delete expectedImportV4Body.settings
    assert.deepEqual(importedV4Body, expectedImportV4Body)
    assert.equal(Object.keys(v4Snapshot.state.world.discoveries).length, 32)
    const diskAfterV4Import = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(diskAfterV4Import.schemaVersion, 8)
    assert.equal(T.isValidStateV8(diskAfterV4Import), true)
    assert.equal(listFiles(dataDir, /^state\.v4-.*\.json$/).length, 0, 'import 不写迁移安全副本（仅 loadState 写）')

    // 导入 0.2.1 的 v2 导出（缺 capsuleDock）：迁移补 null
    const oldV2Now = Date.now()
    const oldV2Envelope = {
      format: 'focus-world-save',
      formatVersion: 1,
      appVersion: '0.2.2',
      exportedAt: new Date(oldV2Now).toISOString(),
      state: makeOldV21V2State(oldV2Now),
    }
    const oldV2Result = await postImportText(host, JSON.stringify(oldV2Envelope))
    assert.equal(oldV2Result.response.status, 200)
    assert.equal(oldV2Result.json.snapshot.state.settings.capsuleDock, null)
    assert.equal(oldV2Result.json.snapshot.state.settings.autoSeedRare, false)
    assert.equal(oldV2Result.json.snapshot.state.world.plots.length, 16)
    assert.equal(oldV2Result.json.snapshot.state.world.plotCount, 8)
    assert.equal(T.isValidStateV8(oldV2Result.json.snapshot.state), true)

    // 导入 v6（3C-09 导出）envelope：迁移到 v7；不赠 Ember Spring 内容；用户数据与 mail 保持。
    const v6Now = Date.now()
    const v6Fixture = makeV6State(v6Now)
    v6Fixture.session = null
    v6Fixture.expedition = null
    v6Fixture.lastSettledAt = v6Now
    for (const plot of v6Fixture.world.plots) {
      plot.cropId = null
      plot.growthMs = 0
    }
    const v6ImportEnvelope = {
      format: 'focus-world-save',
      formatVersion: 1,
      appVersion: '0.3.0',
      exportedAt: new Date(v6Now).toISOString(),
      state: v6Fixture,
    }
    const v6ImportResult = await postImportText(host, JSON.stringify(v6ImportEnvelope))
    assert.equal(v6ImportResult.response.status, 200)
    assert.equal(v6ImportResult.json.ok, true)
    const v6ImportSnapshot = v6ImportResult.json.snapshot
    assert.equal(v6ImportSnapshot.state.schemaVersion, 8)
    assert.equal(T.isValidStateV8(v6ImportSnapshot.state), true)
    assert.equal(T.isValidStateV6(v6ImportSnapshot.state), false)
    assert.equal(v6ImportSnapshot.state.world.unlockedDestinations.includes('ember-spring'), false)
    assert.equal(v6ImportSnapshot.state.world.purchasedUpgrades.includes('ember-spring'), false)
    assert.equal(Object.keys(v6ImportSnapshot.state.world.discoveries).some(id => id.startsWith('ember-spring-')), false)
    assert.equal(v6ImportSnapshot.state.world.coins, v6Fixture.world.coins)
    assert.deepEqual(v6ImportSnapshot.state.world.discoveries, v6Fixture.world.discoveries)
    assert.deepEqual(v6ImportSnapshot.state.settings, {
      ...v6Fixture.settings,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    const diskAfterV6Import = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(diskAfterV6Import.schemaVersion, 8)
    assert.equal(T.isValidStateV8(diskAfterV6Import), true)
    assert.equal(listFiles(dataDir, /^state\.v6-.*\.json$/).length, 0, 'import 不写迁移安全副本（仅 loadState 写）')

    // 导入时按 now settle：导入一个已经到点的固定专注（10 分钟前开始、5 分钟时长）
    const now = Date.now()
    const expiredState = engine.createInitialState(now - 10 * MIN)
    engine.startFocus(expiredState, now - 10 * MIN, { minutes: 5 })
    assert.equal(expiredState.session.kind, 'focus')
    const expiredEnvelope = T.buildExportEnvelope(expiredState, now)
    const settledImport = await postImportText(host, JSON.stringify(expiredEnvelope))
    assert.equal(settledImport.response.status, 200)
    const settledState = settledImport.json.snapshot.state
    assert.equal(settledState.schemaVersion, 8)
    assert.equal(settledState.session, null, '导入后应按 now 结算到点会话')
    assert.equal(settledState.history.length, 1)
    assert.equal(settledState.history[0].status, 'completed')
    assert.equal(settledState.history[0].flow, false)
    assert.equal(settledState.history[0].plannedMs, 5 * MIN)
    assert.equal(settledState.world.stats.completedFocusCount, 1)
    assert.equal(settledState.world.stats.totalFocusMs, 5 * MIN)
    assert.equal(settledState.world.plots.length, 16)
    assert.equal(T.isValidStateV8(settledState), true)
  })
})

// ---------------------------------------------------------------------------
// 15. import 路由：失败原子性、错误码与备份保留策略
// ---------------------------------------------------------------------------

test('15. import 失败不改状态/存档并返回稳定 code；前置备份只保留最近 3 份', async () => {
  await withProfile(async ({ dataDir }) => {
    const host = createHost()
    // 设定一个可识别的当前状态
    let res = await postAction(host, { type: 'updateSettings', patch: { ambientTrack: 'breeze' } })
    assert.equal(res.response.status, 200)
    const envelope = (await getExport(host)).json
    const stateFileBefore = readFileSync(join(dataDir, 'state.json'), 'utf8')

    const invalidTexts = [
      ['空 body', ''],
      ['非法 JSON', '{bad'],
      ['JSON 数组', '[]'],
      ['缺 format', JSON.stringify((() => { const e = structuredClone(envelope); delete e.format; return e })())],
      ['format 错误', JSON.stringify({ ...envelope, format: 'other' })],
      ['formatVersion 2', JSON.stringify({ ...envelope, formatVersion: 2 })],
      ['缺 state', JSON.stringify((() => { const e = structuredClone(envelope); delete e.state; return e })())],
      ['state 是数组', JSON.stringify({ ...envelope, state: [] })],
    ['state 未知版本', JSON.stringify({ ...envelope, state: { schemaVersion: 8 } })],
      ['state v5 缺 autoSeedRare', JSON.stringify((() => {
        const e = structuredClone(envelope)
        delete e.state.settings.autoSeedRare
        return e
      })())],
      ['state v3 含潮灯岬发现', JSON.stringify((() => {
        const e = structuredClone(envelope)
        const v3 = makeV3State(T0)
        v3.world.discoveries['wickholm-cape-08'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
        e.state = v3
        return e
      })())],
      ['state v3 含潮灯岬路线', JSON.stringify((() => {
        const e = structuredClone(envelope)
        const v3 = makeV3State(T0)
        v3.world.purchasedUpgrades.push('wickholm-cape')
        e.state = v3
        return e
      })())],
      ['state v2 含新升级 plot-9', JSON.stringify((() => {
        const e = structuredClone(envelope)
        const v2 = makeV2State(T0)
        v2.world.purchasedUpgrades.push('plot-9')
        e.state = v2
        return e
      })())],
      ['state v2 含新作物 radish', JSON.stringify((() => {
        const e = structuredClone(envelope)
        const v2 = makeV2State(T0)
        v2.world.unlockedCrops.push('radish')
        e.state = v2
        return e
      })())],
      ['state 设置非法', JSON.stringify((() => { const e = structuredClone(envelope); e.state.settings.ambientVolume = 9; return e })())],
      ['state flow 会话形状错误', JSON.stringify((() => {
        const e = structuredClone(envelope)
        const flow = makeFlowBase()
        flow.session.plannedMs = 25 * MIN
        e.state = flow
        return e
      })())],
      ['state 历史畸形', JSON.stringify((() => { const e = structuredClone(envelope); e.state.history = ['bad']; return e })())],
      ['state v5 缺 mail', JSON.stringify((() => { const e = structuredClone(envelope); delete e.state.mail; return e })())],
      ['state v5 mail 畸形', JSON.stringify((() => { const e = structuredClone(envelope); e.state.mail = { replies: 'none', nextReplyAt: null }; return e })())],
      ['state v5 有回复但未遇见 08', JSON.stringify((() => {
        const e = structuredClone(envelope)
        e.state.mail = { replies: [{ replyId: 'axi-1-a', sentAt: T0 }], nextReplyAt: T0 + MIN }
        return e
      })())],
      ['state v4 带 mail', JSON.stringify((() => {
        const e = structuredClone(envelope)
        e.state = { ...makeV4State(T0), mail: { replies: [], nextReplyAt: null } }
        return e
      })())],
      ['顶层多余字段', JSON.stringify({ ...envelope, extra: 1 })],
      ['原型污染字段', JSON.stringify(envelope).replace('"onboardingDone":', '"__proto__":{"polluted":true},"onboardingDone":')],
    ]
    for (const [label, text] of invalidTexts) {
      const out = await postImportText(host, text)
      assert.equal(out.response.status, 400, `应返回 400：${label}`)
      assert.equal(out.json.ok, false, label)
      assert.equal(out.json.error.code, 'invalid-import', label)
      assert.equal(typeof out.json.error.message, 'string')
      assert.ok(out.json.error.message.length > 0)
      assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), stateFileBefore, `失败不应改存档：${label}`)
    }
    assert.equal(({}).polluted, undefined)
    assert.equal(listFiles(dataDir, /^state\.pre-import-.*\.json$/).length, 0)

    // 超过 512 KiB：413 + import-too-large；存档不变
    const tooLarge = await postImportText(host, JSON.stringify(envelope) + ' '.repeat(T.MAX_IMPORT_BYTES))
    assert.equal(tooLarge.response.status, 413)
    assert.deepEqual(tooLarge.json, { ok: false, error: T.errorFor('import-too-large') })
    assert.equal(tooLarge.response.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), stateFileBefore)
    const tooLargeEnvelope = await postImportText(host, JSON.stringify({ ...envelope, padding: 'x'.repeat(T.MAX_IMPORT_BYTES) }))
    assert.equal(tooLargeEnvelope.response.status, 413)
    assert.equal(tooLargeEnvelope.json.error.code, 'import-too-large')
    assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), stateFileBefore)

    // 内存状态也未被失败请求改变
    const afterFailures = await getSnapshot(host)
    assert.equal(afterFailures.json.snapshot.state.settings.ambientTrack, 'breeze')
    assert.equal(afterFailures.json.snapshot.state.world.coins, 30)
    assert.equal(listFiles(dataDir, /^state\.pre-import-.*\.json$/).length, 0)

    // 连续 4 次成功导入：前置备份保留最近 3 份
    for (let index = 1; index <= 4; index += 1) {
      const current = (await getExport(host)).json
      const nextState = structuredClone(current.state)
      nextState.world.coins = 1000 + index
      const out = await postImportText(host, JSON.stringify({ ...current, state: nextState }))
      assert.equal(out.response.status, 200, `第 ${index} 次导入应成功`)
      assert.equal(out.json.snapshot.state.world.coins, 1000 + index)
    }
    const backups = listFiles(dataDir, /^state\.pre-import-.*\.json$/)
    assert.equal(backups.length, T.PRE_IMPORT_BACKUP_KEEP)
    assert.equal(backups.length, 3)
    // 最新一份前置备份应是第 4 次导入前的状态（coins = 1003）
    const latest = JSON.parse(readFileSync(join(dataDir, backups[backups.length - 1]), 'utf8'))
    assert.equal(latest.world.coins, 1003)
    assert.equal(latest.schemaVersion, 8)
    assert.equal(latest.world.plots.length, 16)
    for (const name of backups) {
      assert.equal(T.isValidStateV8(JSON.parse(readFileSync(join(dataDir, name), 'utf8'))), true, `${name} 应为合法 v5 状态`)
    }
  })
})

// ---------------------------------------------------------------------------
// 16. asset 路由
// ---------------------------------------------------------------------------

test('16. asset 路由：真实 SVG 正常返回（MIME/no-store），鲸鱼 SVG 安全，遍历/未知/非白名单 404', async () => {
  await withProfile(async () => {
    const host = createHost()
    const coin = await callRoute(host, 'GET', '/api/focus-world/asset?name=coin.svg')
    assert.equal(coin.response.status, 200)
    assert.equal(coin.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8')
    assert.equal(coin.response.headers.get('cache-control'), 'no-store')
    assert.match(coin.text, /<svg/)
    // 2A 新增的 9 个作物 SVG（radish / berry / glowgrass × seed / young / ripe）同样可经资产路由获取
    for (const cropId of ['radish', 'berry', 'glowgrass']) {
      for (const stage of ['seed', 'young', 'ripe']) {
        const name = `crop-${cropId}-${stage}.svg`
        const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${name}`)
        assert.equal(res.response.status, 200, `新作物资产应可获取：${name}`)
        assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8')
        assert.equal(res.response.headers.get('cache-control'), 'no-store')
        assert.match(res.text, /<svg/)
      }
    }
    // 2B 四个鲸鱼 SVG：真实文件必须存在（缺失时 Art 会静默隐藏，不能放过）。
    // 同时校验路由返回、MIME/no-store、内容以 <svg 开头，以及静态安全扫描。
    for (const name of WHALE_ASSET_NAMES) {
      const file = T.resolveAsset(name)
      assert.ok(file && existsSync(file), `鲸鱼资产文件应存在：assets/${name}`)
      const source = readFileSync(file, 'utf8')
      assert.equal(source.replace(/^\uFEFF/, '').trimStart().startsWith('<svg'), true, `鲸鱼 SVG 应以 <svg 开头：${name}`)
      assertSafeWhaleSvg(name, source)
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${name}`)
      assert.equal(res.response.status, 200, `鲸鱼资产应可获取：${name}`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8')
      assert.equal(res.response.headers.get('cache-control'), 'no-store')
      assert.match(res.text, /^<svg\b/, `鲸鱼资产响应应以 <svg 开头：${name}`)
      assert.equal(res.text, source, `鲸鱼资产响应应与磁盘文件一致：${name}`)
    }
    for (const name of [
      '../package.json', '..%2Fpackage.json', 'missing.svg', 'package.json', 'index.js',
      'coin.SVG', 'assets', 'coin.svg/../icon.svg', '.', '..', '', 'coin.mp3',
    ]) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `资产应 404：${name}`)
      assert.equal(res.response.headers.get('content-type'), 'text/plain; charset=utf-8')
    }
    const none = await callRoute(host, 'GET', '/api/focus-world/asset')
    assert.equal(none.response.status, 404)
    // 环境音素材若已加入 assets/，应带正确 MIME 返回（素材由另一负责人提供，存在时才断言）
    for (const [name, mime] of [['ambient-rain.wav', 'audio/wav'], ['ambient-breeze.ogg', 'audio/ogg']]) {
      if (T.resolveAsset(name)) {
        const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${name}`)
        assert.equal(res.response.status, 200)
        assert.equal(res.response.headers.get('content-type'), mime)
        assert.equal(res.response.headers.get('cache-control'), 'no-store')
      }
    }
  })
})

// ---------------------------------------------------------------------------
// 17. apply() 启动迁移 + 错误消息
// ---------------------------------------------------------------------------

test('17. apply 启动：读取 v1–v6 存档先写安全副本再覆盖为 v8（含 save-on-migrate）；所有错误 code 有中文兜底', async () => {
  await withProfile(async ({ dataDir }) => {
    const now = Date.now()
    const v1 = makeV1State(now)
    writeJsonFile(join(dataDir, 'state.json'), v1)
    const host = createHost()
    // state.json 已覆盖为 v6；.bak 保留 v1；state.v1-* 安全副本保留 v1
    const stateFile = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(stateFile.schemaVersion, 8)
    assert.deepEqual(stateFile.mail, { replies: [], nextReplyAt: null })
    assert.equal(stateFile.world.plots.length, 16)
    assert.equal(stateFile.world.plotCount, 6)
    assert.equal(stateFile.world.coins, v1.world.coins)
    assert.equal(stateFile.world.discoveries['windbell-valley-02'].count, 2)
    assert.equal(stateFile.session.kind, 'focus')
    assert.equal(stateFile.session.label, '旧存档')
    assert.equal(T.isValidStateV8(stateFile), true)
    const bak = JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))
    assert.equal(T.isValidStateV1(bak), true)
    const v1Copies = listFiles(dataDir, /^state\.v1-.*\.json$/)
    assert.equal(v1Copies.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v1Copies[0]), 'utf8')), v1)
    assert.deepEqual(stateFile.settings, {
      ...v1.settings,
      ambientTrack: 'off',
      ambientVolume: 0.35,
      seasonEffects: true,
      capsulePos: null,
      capsuleDock: null,
      linkDshSession: false,
      autoSeedRare: false,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    // 快照看到迁移后的 v7 状态与当前内容（16 格、7 种作物、25 项升级、5 个目的地）
    const snap = await getSnapshot(host)
    assert.equal(snap.json.snapshot.state.schemaVersion, 8)
    assert.equal(snap.json.snapshot.state.settings.defaultFocusMin, 15)
    assert.equal(snap.json.snapshot.state.world.plotCount, 6)
    assert.equal(snap.json.snapshot.state.world.plots.length, 16)
    assert.equal(snap.json.snapshot.derived.upgrades.length, CURRENT_UPGRADE_COUNT)
    assert.equal(snap.json.snapshot.content.maxPlotCount, 16)
    assert.equal(snap.json.snapshot.content.crops.glowgrass.rarity, 'rare')
    assert.equal(snap.json.snapshot.content.crops.radish.id, 'radish')
    assert.equal(snap.json.snapshot.content.upgrades.some(upgrade => upgrade.id === 'plot-16'), true)
    assert.equal(snap.json.snapshot.content.en !== undefined, true)
    assert.equal(snap.json.snapshot.content.destinationOrder.includes('wickholm-cape'), true)
    assert.deepEqual(snap.json.snapshot.content.companions, COMPANIONS)
    // 只读工具看到迁移后的数据，不包含标签/历史
    const toolOutput = JSON.parse(await host.tools[0].execute({}, {}))
    assert.equal(toolOutput.mode, 'focus')
    assert.equal(toolOutput.coins, v1.world.coins)
    assert.equal(toolOutput.flow, false)
    assert.equal(toolOutput.plots.unlocked, 6)
    assert.equal(toolOutput.journal.found, 2)
    assert.equal(toolOutput.journal.total, 64)
    assert.equal(toolOutput.destination.id, 'windbell-valley')
    assert.equal(toolOutput.destination.name, '风铃谷')
    assert.equal(toolOutput.unlockedDestinations.includes('windbell-valley'), true)
    assert.equal(toolOutput.unlockedDestinations.includes('firefly-marsh'), false)
    assert.equal(JSON.stringify(toolOutput).includes('旧存档'), false)
  })

    // v2 主文件：apply 启动迁移到 v6，写 state.v2-* 安全副本并保存迁移后的状态
  await withProfile(async ({ dataDir }) => {
    // 会话为空且结算基线等于注入的“现在”，使 settle 不推进；仍必须因迁移而落盘。
    const fixedNow = Date.now()
    const v2 = makeV2State(fixedNow)
    v2.session = null
    v2.expedition = null
    v2.lastSettledAt = fixedNow
    writeJsonFile(join(dataDir, 'state.json'), v2)
    const host = createHost({
      now: () => fixedNow,
      saveState: (state, options) => T.saveState(state, options),
    })
    const stateFile = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(stateFile.schemaVersion, 8)
    assert.equal(stateFile.world.plots.length, 16)
    assert.equal(stateFile.world.plotCount, 8)
    assert.equal(stateFile.world.coins, 555)
    assert.equal(stateFile.world.plots.length, 16)
    assert.deepEqual(stateFile.world.purchasedUpgrades, V2_UPGRADE_IDS)
    assert.deepEqual(stateFile.world.unlockedCrops, V2_CROP_IDS)
    assert.equal(Object.keys(stateFile.world.discoveries).length, 24)
    assert.deepEqual(stateFile.world.stats, v2.world.stats)
    assert.deepEqual(stateFile.settings, {
      ...v2.settings,
      autoSeedRare: false,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    assert.equal(T.isValidStateV8(stateFile), true)
    const bak = JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))
    assert.equal(T.isValidStateV2(bak), true)
    assert.deepEqual(bak, v2)
    const v2Copies = listFiles(dataDir, /^state\.v2-.*\.json$/)
    assert.equal(v2Copies.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v2Copies[0]), 'utf8')), v2)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 0)
    // 快照与磁盘一致，内容为 3A 当前规则
    const snap = await getSnapshot(host)
    assert.equal(snap.json.snapshot.state.schemaVersion, 8)
    assert.equal(snap.json.snapshot.state.world.plotCount, 8)
    assert.equal(snap.json.snapshot.state.world.plots.length, 16)
    assert.equal(snap.json.snapshot.derived.upgrades.length, CURRENT_UPGRADE_COUNT)
    assert.equal(snap.json.snapshot.content.destinationOrder.includes('wickholm-cape'), true)
  })

    // v3 主文件：apply 启动迁移到 v6，写 state.v3-* 安全副本并保存迁移后的状态
  await withProfile(async ({ dataDir }) => {
    const fixedNow = Date.now()
    const v3 = makeV3State(fixedNow)
    v3.session = null
    v3.expedition = null
    v3.lastSettledAt = fixedNow
    for (const plot of v3.world.plots) {
      plot.cropId = null
      plot.growthMs = 0
    }
    writeJsonFile(join(dataDir, 'state.json'), v3)
    const host = createHost({
      now: () => fixedNow,
      saveState: (state, options) => T.saveState(state, options),
    })
    const stateFile = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(stateFile.schemaVersion, 8)
    assert.equal(T.isValidStateV8(stateFile), true)
    const actualBody = structuredClone(stateFile)
    delete actualBody.schemaVersion
    assert.deepEqual(actualBody.mail, { replies: [], nextReplyAt: null })
    delete actualBody.mail
    const expectedBody = structuredClone(v3)
    delete expectedBody.schemaVersion
    assert.deepEqual(actualBody.settings, {
      ...expectedBody.settings,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    delete actualBody.settings
    delete expectedBody.settings
    assert.deepEqual(actualBody, expectedBody, 'v3 启动迁移只应改变版本号并补空 mail')
    assert.equal(stateFile.world.unlockedDestinations.includes('wickholm-cape'), false)
    assert.equal(stateFile.world.purchasedUpgrades.includes('wickholm-cape'), false)
    assert.equal(Object.keys(stateFile.world.discoveries).length, 24)
    assert.equal(stateFile.settings.autoSeedRare, true)
    const bak = JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))
    assert.equal(T.isValidStateV3(bak), true)
    assert.deepEqual(bak, v3)
    const v3Copies = listFiles(dataDir, /^state\.v3-.*\.json$/)
    assert.equal(v3Copies.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v3Copies[0]), 'utf8')), v3)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v2-.*\.json$/).length, 0)
    const snap = await getSnapshot(host)
    assert.equal(snap.json.snapshot.state.schemaVersion, 8)
    assert.equal(snap.json.snapshot.derived.upgrades.length, CURRENT_UPGRADE_COUNT)
    assert.equal(snap.json.snapshot.content.destinationOrder.includes('wickholm-cape'), true)
    assert.deepEqual(snap.json.snapshot.content.companions, COMPANIONS)
    // 只读工具也看到迁移后的状态
    const toolOutput = JSON.parse(await host.tools[0].execute({}, {}))
    assert.equal(toolOutput.journal.total, 64)
    assert.equal(toolOutput.destination.name, '萤火湿地')
  })

  // v4（3A）主文件：apply 启动先写 state.v4-* 安全副本，再迁移到 v6 并落盘；
  // 已见 08 → 快照 derived.mail 立即可回第 1 封；工具输出仍无邮件信息。
  await withProfile(async ({ dataDir }) => {
    const fixedNow = Date.now()
    const v4 = makeV4State(fixedNow)
    v4.session = null
    v4.expedition = null
    v4.lastSettledAt = fixedNow
    for (const plot of v4.world.plots) {
      plot.cropId = null
      plot.growthMs = 0
    }
    writeJsonFile(join(dataDir, 'state.json'), v4)
    const host = createHost({
      now: () => fixedNow,
      saveState: (state, options) => T.saveState(state, options),
    })
    const stateFile = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(stateFile.schemaVersion, 8)
    assert.deepEqual(stateFile.mail, { replies: [], nextReplyAt: null })
    assert.deepEqual(stateFile, {
      ...v4,
      schemaVersion: 8,
      mail: { replies: [], nextReplyAt: null },
      settings: { ...v4.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
    assert.equal(T.isValidStateV8(stateFile), true)
    const v4Copies = listFiles(dataDir, /^state\.v4-.*\.json$/)
    assert.equal(v4Copies.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v4Copies[0]), 'utf8')), v4)
    const bak = JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))
    assert.equal(T.isValidStateV4(bak), true)
    assert.deepEqual(bak, v4)
    assert.equal(listFiles(dataDir, /^state\.v3-.*\.json$/).length, 0)
    const snap = await getSnapshot(host)
    assert.equal(snap.json.snapshot.state.schemaVersion, 8)
    assert.equal(snap.json.snapshot.derived.mail.unlocked, true)
    assert.equal(snap.json.snapshot.derived.mail.currentLetterId, 'axi-1')
    assert.deepEqual(snap.json.snapshot.derived.mail.deliveredLetterIds, ['axi-1'])
    assert.deepEqual(snap.json.snapshot.content.mail.letters.map(letter => letter.id), ['axi-1', 'axi-2', 'axi-3', 'axi-4'])
    assert.ok(snap.json.snapshot.content.en.mail.keepsake)
    const toolText = JSON.stringify(JSON.parse(await host.tools[0].execute({}, {})))
    for (const forbidden of ['mail', 'Axi', 'axi-', '阿汐', 'nextReplyAt', 'replyId']) {
      assert.equal(toolText.includes(forbidden), false, `工具输出不应含 ${forbidden}`)
    }
  })

  // v5（3B）主文件：apply 启动先写 state.v5-* 安全副本，再仅改版本号迁移到 v6 并落盘；
  // mail 与全部内容保持，不授予 rainbud；派生升级表为 24 项。
  await withProfile(async ({ dataDir }) => {
    const fixedNow = Date.now()
    const v5 = makeV5State(fixedNow)
    v5.session = null
    v5.expedition = null
    v5.lastSettledAt = fixedNow
    for (const plot of v5.world.plots) {
      plot.cropId = null
      plot.growthMs = 0
    }
    writeJsonFile(join(dataDir, 'state.json'), v5)
    const host = createHost({
      now: () => fixedNow,
      saveState: (state, options) => T.saveState(state, options),
    })
    const stateFile = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(stateFile.schemaVersion, 8)
    assert.deepEqual(stateFile, {
      ...v5,
      schemaVersion: 8,
      settings: { ...v5.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
    assert.deepEqual(stateFile.mail, v5.mail)
    assert.equal(stateFile.world.unlockedCrops.includes('rainbud'), false)
    assert.equal(stateFile.world.purchasedUpgrades.includes('rainbud'), false)
    assert.equal(T.isValidStateV8(stateFile), true)
    assert.equal(T.isValidStateV5(stateFile), false)
    const v5Copies = listFiles(dataDir, /^state\.v5-.*\.json$/)
    assert.equal(v5Copies.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v5Copies[0]), 'utf8')), v5)
    const bak = JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))
    assert.equal(bak.schemaVersion, 5)
    assert.equal(T.isValidStateV5(bak), true)
    assert.deepEqual(bak, v5)
    const snap = await getSnapshot(host)
    assert.equal(snap.json.snapshot.state.schemaVersion, 8)
    assert.equal(snap.json.snapshot.derived.upgrades.length, CURRENT_UPGRADE_COUNT)
    assert.equal(snap.json.snapshot.content.cropOrder.includes('rainbud'), true)
  })

  // v6（3C-09）主文件：apply 启动先写 state.v6-* 安全副本，再仅改版本号迁移到 v7 并落盘；
  // 不赠 Ember Spring 内容；派生升级表为 25 项。
  await withProfile(async ({ dataDir }) => {
    const fixedNow = Date.now()
    const v6 = makeV6State(fixedNow)
    v6.session = null
    v6.expedition = null
    v6.lastSettledAt = fixedNow
    for (const plot of v6.world.plots) {
      plot.cropId = null
      plot.growthMs = 0
    }
    writeJsonFile(join(dataDir, 'state.json'), v6)
    const host = createHost({
      now: () => fixedNow,
      saveState: (state, options) => T.saveState(state, options),
    })
    const stateFile = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(stateFile.schemaVersion, 8)
    assert.deepEqual(stateFile, {
      ...v6,
      schemaVersion: 8,
      settings: { ...v6.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
    assert.deepEqual(stateFile.mail, v6.mail)
    assert.equal(stateFile.world.unlockedDestinations.includes('ember-spring'), false)
    assert.equal(stateFile.world.purchasedUpgrades.includes('ember-spring'), false)
    assert.equal(Object.keys(stateFile.world.discoveries).some(id => id.startsWith('ember-spring-')), false)
    assert.equal(T.isValidStateV8(stateFile), true)
    assert.equal(T.isValidStateV6(stateFile), false)
    const v6Copies = listFiles(dataDir, /^state\.v6-.*\.json$/)
    assert.equal(v6Copies.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v6Copies[0]), 'utf8')), v6)
    const bak = JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))
    assert.equal(bak.schemaVersion, 6)
    assert.equal(T.isValidStateV6(bak), true)
    assert.deepEqual(bak, v6)
    const snap = await getSnapshot(host)
    assert.equal(snap.json.snapshot.state.schemaVersion, 8)
    assert.equal(snap.json.snapshot.derived.upgrades.length, CURRENT_UPGRADE_COUNT)
  })

  // 所有错误码都有非空中文字符串；未知 code 有兜底
  for (const code of [
    'focus-active', 'no-active-focus', 'no-active-break', 'invalid-minutes', 'invalid-mode',
    'invalid-destination', 'destination-locked', 'plot-unavailable', 'plot-occupied', 'invalid-crop',
    'crop-locked', 'insufficient-gold', 'invalid-upgrade', 'upgrade-owned', 'upgrade-locked',
    'discovery-required', 'insufficient-discoveries', 'invalid-settings', 'invalid-request', 'unknown-action',
    'mail-locked', 'mail-complete', 'mail-waiting', 'mail-not-current', 'invalid-mail-reply',
    'import-too-large', 'invalid-import', 'import-failed', 'internal',
  ]) {
    const message = T.ERROR_MESSAGES[code]
    assert.equal(typeof message, 'string', code)
    assert.ok(message.length > 0, code)
    assert.match(message, /[\u4e00-\u9fff]/, `${code} 应有中文兜底`)
    assert.deepEqual(T.errorFor(code), { code, message })
  }
  assert.deepEqual(T.errorFor('unknown-code'), { code: 'unknown-code', message: '操作没有完成，请再试一次。' })
  assert.equal(T.ERROR_MESSAGES['invalid-mode'].includes('模式'), true)
  assert.equal(T.ERROR_MESSAGES['import-too-large'].includes('512'), true)
  assert.equal(T.ERROR_MESSAGES['discovery-required'], '还没遇见解锁它的稀有发现。')
  assert.equal(T.ERROR_MESSAGES['mail-locked'], '这里还没有你的信。')
  assert.equal(T.ERROR_MESSAGES['mail-complete'], '这些信已经写到了最后一页。')
  assert.equal(T.ERROR_MESSAGES['mail-waiting'], '回信还在路上，过一阵再来看看。')
  assert.equal(T.ERROR_MESSAGES['mail-not-current'], '这封信已经不在等你回信了。')
  assert.equal(T.ERROR_MESSAGES['invalid-mail-reply'], '这封回信没能寄出。')
})

// ---------------------------------------------------------------------------
// 18–19. 导入安全：提交顺序与严格备份失败（故障注入）
// ---------------------------------------------------------------------------

test('18. 导入提交：前置备份失败时不保存；保存阶段使用严格备份模式，失败不改当前状态', () => {
  const now = Date.now()
  const current = engine.createInitialState(now)
  current.world.coins = 123
  const next = structuredClone(current)
  next.world.coins = 999
  const events = []
  assert.throws(
    () => T.prepareImport(current, next, now, {
      backup: () => {
        events.push('backup')
        throw new Error('backup-failed')
      },
      save: () => { events.push('save') },
    }),
    /backup-failed/,
  )
  assert.deepEqual(events, ['backup'], '备份失败后不应进入保存阶段')
  assert.equal(current.world.coins, 123)

  let savedState
  let savedOptions
  const snapshot = T.prepareImport(current, next, now, {
    backup: () => { events.push('backup-ok') },
    save: (state, options) => {
      events.push('save')
      savedState = state
      savedOptions = options
    },
  })
  assert.deepEqual(events, ['backup', 'backup-ok', 'save'])
  assert.equal(savedOptions.requireBackup, true)
  assert.equal(savedState.world.coins, 999)
  assert.equal(snapshot.state.world.coins, 999)
  assert.equal(current.world.coins, 123, '提交函数不得直接替换调用方的当前状态')

  const saveFailureEvents = []
  assert.throws(
    () => T.prepareImport(current, next, now, {
      backup: () => { saveFailureEvents.push('backup') },
      save: () => {
        saveFailureEvents.push('save')
        throw new Error('save-failed')
      },
    }),
    /save-failed/,
  )
  assert.deepEqual(saveFailureEvents, ['backup', 'save'])
  assert.equal(current.world.coins, 123, '保存失败后调用方仍保留旧状态')
})

test('19. import 路由严格保存：.bak 复制失败时返回 import-failed，内存与主档不变且不遗留临时文件', async () => {
  await withProfile(async ({ dataDir }) => {
    const host = createHost()
    let res = await postAction(host, { type: 'updateSettings', patch: { ambientTrack: 'breeze' } })
    assert.equal(res.response.status, 200)
    const envelope = (await getExport(host)).json
    const stateFile = join(dataDir, 'state.json')
    const stateBefore = readFileSync(stateFile, 'utf8')

    // 用同名目录占据 .bak 路径，使原子备份写入（临时文件 rename 到 .bak）必然失败。
    const bakPath = join(dataDir, 'state.json.bak')
    removePath(bakPath)
    mkdirSync(bakPath)
    try {
      const next = structuredClone(envelope.state)
      next.world.coins = 555
      const out = await postImportText(host, JSON.stringify({ ...envelope, state: next }))
      assert.equal(out.response.status, 500)
      assert.equal(out.json.ok, false)
      assert.equal(out.json.error.code, 'import-failed')
      assert.equal(readFileSync(stateFile, 'utf8'), stateBefore, '.bak 失败时不得替换主档')
      const backups = listFiles(dataDir, /^state\.pre-import-.*\.json$/)
      assert.equal(backups.length, 1, '前置备份已先写入并保留')
      assert.equal(JSON.parse(readFileSync(join(dataDir, backups[0]), 'utf8')).settings.ambientTrack, 'breeze')
      await assertNoTempFiles(dataDir, '失败后不应遗留临时文件')
    } finally {
      removePath(bakPath)
    }

    // 内存仍为导入前的状态；此前失败未替换 state。
    const snap = await getSnapshot(host)
    assert.equal(snap.json.snapshot.state.world.coins, 30)
    assert.equal(snap.json.snapshot.state.settings.ambientTrack, 'breeze')
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).world.coins, 30)
    await assertNoTempFiles(dataDir)
  })
})

// ---------------------------------------------------------------------------
// 20. snapshot/export 自动保存失败降级
// ---------------------------------------------------------------------------

test('20. snapshot/export 自动保存失败降级：注入 saveState 持续抛错仍返回 200 与完整快照/导出', async () => {
  await withProfile(async ({ dataDir }) => {
    let now = Date.now() + 60_000
    let saveCalls = 0
    const host = createHost({
      now: () => now,
      saveState: () => {
        saveCalls += 1
        throw new Error('disk-full')
      },
    })
    // 初始保存失败只 warning（被吞掉），服务照常可用
    assert.equal(saveCalls, 1)
    assert.equal(existsSync(join(dataDir, 'state.json')), false)

    // 初始保存失败的未落盘状态在首次 snapshot 立即补试一次（不等 30s）；
    // 仍失败（warning 后降级），快照照常返回 200。
    let res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.ok, true)
    assert.equal(res.json.snapshot.now, now)
    assert.equal(res.json.snapshot.state.lastSettledAt, now)
    assert.equal(res.json.snapshot.derived.mode, 'idle')
    assert.equal(res.json.snapshot.content.crops.sprout.id, 'sprout')
    assert.equal(saveCalls, 2)
    const baselineGrowth = res.json.snapshot.state.world.plots[0].growthMs

    // 前进 60s：settle 推进（空闲 ×0.25 = 15s 生长）→ 超过 30s 节流窗口 → 尝试自动保存但失败
    now += 60_000
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.ok, true)
    assert.equal(res.json.snapshot.state.lastSettledAt, now)
    assert.equal(res.json.snapshot.state.world.plots[0].growthMs, baselineGrowth + 15_000)
    assert.equal(saveCalls, 3)
    assert.equal(existsSync(join(dataDir, 'state.json')), false, '保存失败不得写盘')

    // 再前进 60s：export 的自动保存失败也只 warning，仍返回完整 envelope
    now += 60_000
    res = await getExport(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.format, 'focus-world-save')
    assert.equal(res.json.formatVersion, 1)
    assert.equal(res.json.appVersion, T.APP_VERSION)
    assert.equal(res.json.state.lastSettledAt, now)
    assert.equal(res.json.state.world.plots[0].growthMs, baselineGrowth + 30_000)
    assert.equal(saveCalls, 4)
    assert.equal(T.validateImportEnvelope(res.json).ok, true)
    assert.equal(existsSync(join(dataDir, 'state.json')), false)

    // 自动保存失败后 30s 内不重试（避免每 5 秒轮询都写盘/抛错）
    now += 5_000
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.lastSettledAt, now)
    assert.equal(saveCalls, 4)
  })
})

// ---------------------------------------------------------------------------
// 21. action 保存失败：不提交内存/磁盘，恢复后可正常提交
// ---------------------------------------------------------------------------

test('21. action 保存失败不提交内存/磁盘：返回 500 internal、保留动作前状态，恢复后可正常提交', async () => {
  await withProfile(async ({ dataDir }) => {
    const now = Date.now() + 60_000
    const stateFile = join(dataDir, 'state.json')
    let saveCalls = 0
    let failing = false
    const host = createHost({
      now: () => now,
      saveState: (state, options) => {
        saveCalls += 1
        if (failing) throw new Error('disk-full')
        T.saveState(state, options)
      },
    })
    // 初始保存成功
    assert.equal(saveCalls, 1)
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).settings.ambientTrack, 'off')

    // 正常 action 立即保存
    let res = await postAction(host, { type: 'updateSettings', patch: { ambientTrack: 'rain' } })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.settings.ambientTrack, 'rain')
    assert.equal(saveCalls, 2)
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).settings.ambientTrack, 'rain')

    // 保存开始失败：成功校验的 updateSettings 返回 500 internal，不应用该变更
    failing = true
    res = await postAction(host, {
      type: 'updateSettings',
      patch: { ambientTrack: 'stream', defaultFocusMin: 50 },
    })
    assert.equal(res.response.status, 500)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('internal') })
    assert.equal(saveCalls, 3, '失败 action 只尝试保存一次')
    const diskAfterFailedSettings = readFileSync(stateFile, 'utf8')
    assert.equal(diskAfterFailedSettings.includes('stream'), false)
    assert.equal(JSON.parse(diskAfterFailedSettings).settings.ambientTrack, 'rain')
    assert.equal(JSON.parse(diskAfterFailedSettings).settings.defaultFocusMin, 25)

    // 内存未保留该 action 的修改（同一时刻 snapshot 不推进、不自动保存）
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(saveCalls, 3)
    assert.equal(res.json.snapshot.state.settings.ambientTrack, 'rain')
    assert.equal(res.json.snapshot.state.settings.defaultFocusMin, 25)

    // startFocus 保存失败：不留下会话，也不记住 50 分钟
    res = await postAction(host, { type: 'startFocus', minutes: 50 })
    assert.equal(res.response.status, 500)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('internal') })
    assert.equal(saveCalls, 4)
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session, null)
    assert.equal(res.json.snapshot.state.settings.defaultFocusMin, 25)
    assert.equal(res.json.snapshot.state.settings.ambientTrack, 'rain')
    assert.equal(res.json.snapshot.derived.mode, 'idle')
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).session, null)

    // resetSave 保存失败：先保存成功后提交内存的顺序保证旧状态仍保留
    res = await postAction(host, { type: 'resetSave' })
    assert.equal(res.response.status, 500)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('internal') })
    assert.equal(saveCalls, 5)
    res = await getSnapshot(host)
    assert.equal(res.json.snapshot.state.settings.ambientTrack, 'rain')
    assert.equal(res.json.snapshot.state.settings.defaultFocusMin, 25)
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).settings.ambientTrack, 'rain')

    // 注入恢复成功后：同一 action 正常提交，内存与磁盘一致
    failing = false
    res = await postAction(host, { type: 'startFocus', minutes: 50 })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session.flow, false)
    assert.equal(res.json.snapshot.state.session.plannedMs, 50 * MIN)
    assert.equal(res.json.snapshot.state.settings.defaultFocusMin, 50)
    assert.equal(res.json.snapshot.state.settings.ambientTrack, 'rain')
    assert.equal(saveCalls, 6)
    const disk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(disk.session.flow, false)
    assert.equal(disk.session.plannedMs, 50 * MIN)
    assert.equal(disk.settings.defaultFocusMin, 50)
    assert.equal(disk.settings.ambientTrack, 'rain')
    assert.equal(T.isValidStateV8(disk), true)
  })
})

// ---------------------------------------------------------------------------
// 22. 自动落盘节流
// ---------------------------------------------------------------------------

test('22. 自动落盘节流：30s 内轮询不重复写盘、满 30s 触发一次，action/import 立即保存', async () => {
  await withProfile(async ({ dataDir }) => {
    let now = Date.now() + 60_000
    let saveCalls = 0
    const stateFile = join(dataDir, 'state.json')
    const host = createHost({
      now: () => now,
      saveState: (state, options) => {
        saveCalls += 1
        T.saveState(state, options)
      },
    })
    assert.equal(T.AUTO_SAVE_INTERVAL_MS, 30_000)
    // 初始（新存档 + settle）保存一次，节流窗口从初始时刻起算
    assert.equal(saveCalls, 1)
    const initialDisk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(initialDisk.lastSettledAt, now)
    assert.equal(T.isValidStateV8(initialDisk), true)

    // 前进 10s 后由 action 开始 Flowtime：在节流窗口内也立即保存
    now += 10_000
    let res = await postAction(host, { type: 'startFocus', mode: 'flow', label: 'throttle-flow' })
    assert.equal(res.response.status, 200)
    assert.equal(saveCalls, 2)
    const actionAt = now
    assert.equal(res.json.snapshot.state.session.flow, true)
    assert.equal(res.json.snapshot.state.session.elapsedMs, 0)
    assert.equal(res.json.snapshot.state.lastSettledAt, actionAt)
    let disk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(disk.session.flow, true)
    assert.equal(disk.session.elapsedMs, 0)
    assert.equal(disk.lastSettledAt, actionAt)

    // 每 5s 一次 snapshot（<30s）：内存推进 settle，但不重复写盘
    const beforePolls = readFileSync(stateFile, 'utf8')
    for (let step = 1; step <= 5; step += 1) {
      now += 5_000
      res = await getSnapshot(host)
      assert.equal(res.response.status, 200)
      assert.equal(res.json.snapshot.now, now)
      assert.equal(res.json.snapshot.state.session.elapsedMs, step * 5_000)
    }
    assert.equal(saveCalls, 2)
    assert.equal(readFileSync(stateFile, 'utf8'), beforePolls, '节流窗口内快照不应写盘')

    // 正好满 30s（从上次落盘 actionAt 算起）：下一次快照触发一次自动保存
    now = actionAt + T.AUTO_SAVE_INTERVAL_MS
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(saveCalls, 3)
    assert.equal(res.json.snapshot.state.session.elapsedMs, 30_000)
    disk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(disk.lastSettledAt, now)
    assert.equal(disk.session.elapsedMs, 30_000)

    // 同一时刻再次 snapshot（settle 无推进）不写盘
    await getSnapshot(host)
    assert.equal(saveCalls, 3)
    // +10s 后 export：内存推进到 40s，但距上次自动保存只有 10s → 不写盘
    now += 10_000
    res = await getExport(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.state.session.elapsedMs, 40_000)
    assert.equal(res.json.state.lastSettledAt, now)
    assert.equal(saveCalls, 3, 'export 在节流窗口内只返回内存结算结果，不写盘')
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).session.elapsedMs, 30_000)

    // 再前进 20s（距上次自动保存满 30s）：export 触发一次自动保存
    now += 20_000
    res = await getExport(host)
    assert.equal(res.response.status, 200)
    assert.equal(saveCalls, 4)
    assert.equal(res.json.state.session.elapsedMs, 60_000)
    disk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(disk.lastSettledAt, now)
    assert.equal(disk.session.elapsedMs, 60_000)

    // 节流窗口内 action 仍然立即保存并更新 lastPersistAt
    now += 5_000
    res = await postAction(host, { type: 'updateSettings', patch: { sound: false } })
    assert.equal(res.response.status, 200)
    assert.equal(saveCalls, 5)
    assert.equal(res.json.snapshot.state.session.elapsedMs, 65_000)
    disk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(disk.settings.sound, false)
    assert.equal(disk.session.elapsedMs, 65_000)
    // 随后 5s 的快照只推进内存、不写盘
    now += 5_000
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session.elapsedMs, 70_000)
    assert.equal(saveCalls, 5)

    // 导入成功：立即保存并重置节流窗口（之后 25s 的快照不写盘；若仍沿用 65s 的旧窗口则会写）
    const envelope = (await getExport(host)).json
    assert.equal(saveCalls, 5)
    assert.equal(envelope.state.session.elapsedMs, 70_000)
    const imported = await postImportText(host, JSON.stringify(envelope))
    assert.equal(imported.response.status, 200)
    assert.equal(saveCalls, 6)
    assert.equal(imported.json.snapshot.state.session.elapsedMs, 70_000)
    now += 25_000
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session.elapsedMs, 95_000)
    assert.equal(saveCalls, 6)

    // 磁盘仍是合法 v5 状态（import 时的 70s 快照，尚未被节流窗口内的快照覆盖）
    const finalDisk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(T.isValidStateV8(finalDisk), true)
    assert.equal(finalDisk.session.elapsedMs, 70_000)
  })
})

// ---------------------------------------------------------------------------
// 23. saveState 的 .bak 原子备份
// ---------------------------------------------------------------------------

test('23. saveState .bak 原子备份：.bak 是覆盖前主档字节，失败清理临时文件且严格模式不替换主档', async () => {
  await withProfile(async ({ dataDir }) => {
    const paths = T.statePaths()
    const stateFile = join(dataDir, 'state.json')
    const bakPath = paths.backup
    const a = makeFixedBase()
    a.world.coins = 111
    T.saveState(a)
    assert.equal(existsSync(bakPath), false)
    const bytesA = readFileSync(stateFile)

    const b = structuredClone(a)
    b.world.coins = 222
    T.saveState(b)
    assert.deepEqual(readFileSync(bakPath), bytesA, '.bak 应逐字节等于被替换前的主档')
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).world.coins, 222)
    await assertNoTempFiles(dataDir, '保存成功不应残留临时文件')

    // 主档损坏时仍可从 .bak（原子写入的旧主档）恢复
    writeFileSync(stateFile, '{corrupt', 'utf8')
    const recovered = T.loadState()
    assert.equal(recovered.loadedFrom, 'backup')
    assert.equal(recovered.state.world.coins, 111)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 1)
    // 重新写回主档（此时主档不存在，不会改动 .bak）
    T.saveState(recovered.state)
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).world.coins, 111)

    // 用同名目录占据 .bak 路径，使原子备份的 rename 失败
    removePath(bakPath)
    mkdirSync(bakPath)
    try {
      const c = structuredClone(a)
      c.world.coins = 333
      // requireBackup=true：在替换主档前抛出，主档不变且清理所有临时文件
      assert.throws(() => T.saveState(c, { requireBackup: true }))
      assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).world.coins, 111, '严格模式备份失败不得替换主档')
      await assertNoTempFiles(dataDir, '严格失败不得遗留临时文件')
      // requireBackup=false：warning 后继续替换主档，同样不遗留临时文件
      T.saveState(c)
      assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).world.coins, 333)
      await assertNoTempFiles(dataDir, '降级保存不得遗留临时文件')
    } finally {
      removePath(bakPath)
    }
  })
})

// ---------------------------------------------------------------------------
// 24. 时钟回拨：未落盘进度强制补写，重载后不丢失
// ---------------------------------------------------------------------------

test('24. 时钟回拨时未落盘进度立即补写一次，回拨期间重载不丢失也不重复写盘', async () => {
  await withProfile(async ({ dataDir }) => {
    let now = Date.now() + 60_000
    let saveCalls = 0
    const stateFile = join(dataDir, 'state.json')
    const saveState = (state, options) => {
      saveCalls += 1
      T.saveState(state, options)
    }
    const host = createHost({ now: () => now, saveState })
    assert.equal(saveCalls, 1, '初始落盘一次')

    let res = await postAction(host, { type: 'startFocus', minutes: 25 })
    assert.equal(res.response.status, 200)
    assert.equal(saveCalls, 2, 'action 立即落盘')
    const startAt = now

    // 开始后 25 秒的纯时间推进：在 30s 节流窗口内，只留内存未落盘
    now += 25_000
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session.elapsedMs, 25_000)
    assert.equal(saveCalls, 2, '节流窗口内普通快照不写盘')
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).session.elapsedMs, 0)

    // 回拨到开始前 2 分钟：检测到回拨且内存有未落盘进度 → 立即补写一次
    now = startAt - 2 * MIN
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.lastSettledAt, startAt + 25_000)
    assert.equal(res.json.snapshot.state.session.elapsedMs, 25_000)
    assert.equal(saveCalls, 3, '回拨检测立即补写未落盘进度')
    let disk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(disk.lastSettledAt, startAt + 25_000)
    assert.equal(disk.session.elapsedMs, 25_000)
    assert.equal(T.isValidStateV8(disk), true)

    // 回拨仍在继续：后续快照不再重复写盘
    now += 5_000
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(saveCalls, 3, '回拨只补写一次，不按 5 秒轮询写盘')
    assert.equal(res.json.snapshot.state.session.elapsedMs, 25_000)

    // 在回拨时刻重新加载（模拟崩溃/重启）：已落盘的 25 秒进度仍在，且不触发初始重写
    const reloaded = createHost({ now: () => now, saveState })
    assert.equal(saveCalls, 3)
    res = await getSnapshot(reloaded)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session.elapsedMs, 25_000)
    assert.equal(res.json.snapshot.state.lastSettledAt, startAt + 25_000)
    assert.equal(res.json.snapshot.state.session.kind, 'focus')
    assert.equal(saveCalls, 3)

    // 时钟回到旧基线之后：从 25s 继续推进到 30s，并按满 30s 窗口落盘
    now = startAt + 30_000
    res = await getSnapshot(reloaded)
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session.elapsedMs, 30_000)
    assert.equal(saveCalls, 4)
    disk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(disk.session.elapsedMs, 30_000)
    assert.equal(disk.lastSettledAt, now)
    assert.equal(T.isValidStateV8(disk), true)
  })
})

// ---------------------------------------------------------------------------
// 25. 时钟回拨 + 被拒绝的 action：也补写一次未落盘进度
// ---------------------------------------------------------------------------

test('25. 回拨期间被拒绝的 action 仍会补写未落盘的时间推进，且只补写一次', async () => {
  await withProfile(async ({ dataDir }) => {
    let now = Date.now() + 60_000
    let saveCalls = 0
    const stateFile = join(dataDir, 'state.json')
    const saveState = (state, options) => {
      saveCalls += 1
      T.saveState(state, options)
    }
    const host = createHost({ now: () => now, saveState })
    let res = await postAction(host, { type: 'startFocus', mode: 'flow' })
    assert.equal(res.response.status, 200)
    assert.equal(saveCalls, 2)
    const startAt = now

    // 25s 未落盘推进
    now += 25_000
    res = await getSnapshot(host)
    assert.equal(res.response.status, 200)
    assert.equal(saveCalls, 2)
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).session.elapsedMs, 0)

    // 回拨后，下一条请求是被拒绝的 action（专注中不能再次开始）
    now = startAt - 2 * MIN
    res = await postAction(host, { type: 'startFocus', mode: 'flow' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'focus-active')
    assert.equal(saveCalls, 3, '被拒绝的 action 收到回拨时也要补写')
    let disk = JSON.parse(readFileSync(stateFile, 'utf8'))
    assert.equal(disk.session.elapsedMs, 25_000)
    assert.equal(disk.lastSettledAt, startAt + 25_000)
    assert.equal(T.isValidStateV8(disk), true)

    // 同一回拨时段内再次被拒绝：不再重复写盘
    now += 5_000
    res = await postAction(host, { type: 'startFocus', mode: 'flow' })
    assert.equal(res.response.status, 400)
    assert.equal(saveCalls, 3)
  })
})

// ---------------------------------------------------------------------------
// 26. 3A 美术资产契约：10 个新文件的尺寸/预算/静态安全/资产路由；鲸鱼冻结与预算
// ---------------------------------------------------------------------------

function readAssetContract(name) {
  const file = T.resolveAsset(name)
  assert.ok(file && existsSync(file), `资产应存在且名字合法：assets/${name}`)
  const bytes = readFileSync(file)
  return { file, bytes, source: bytes.toString('utf8') }
}

test('26. 3A 美术资产：10 个新 SVG 的尺寸/预算/静态安全/资产路由；2B 鲸鱼哈希冻结与预算', async () => {
  assert.deepEqual(Object.keys(NEW_ART_BUDGETS).sort(), [...NEW_ART_NAMES, 'whale-hail.svg'].sort())
  assert.equal(NEW_ART_NAMES.length, 9, 'NEW_ART_NAMES 只含区域场景与 8 张发现插画')

  // (a) 磁盘文件：存在、尺寸/画布、预算、静态安全；8 张发现插画合计 ≤120 KB。
  const discoveryBytes = []
  for (const [name, spec] of Object.entries(NEW_ART_BUDGETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空文件`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assertSafeFlatSvg(name, source)
    if (name.startsWith('discovery-wickholm-')) discoveryBytes.push(bytes.length)
  }
  assert.equal(discoveryBytes.length, 8)
  assert.ok(discoveryBytes.reduce((sum, size) => sum + size, 0) <= 120 * 1024, '8 张发现插画合计应 ≤120 KB')

  // 新鲸鱼“候灯”保持透明背景：不得出现覆盖整张 160×96 画布的底色矩形。
  const hail = readAssetContract('whale-hail.svg')
  assert.doesNotMatch(
    hail.source,
    /<rect\b(?=[^>]*\bx="0")(?=[^>]*\by="0")(?=[^>]*\bwidth="160")(?=[^>]*\bheight="96")[^>]*>/,
    'whale-hail.svg 应保持透明背景（无满画布矩形）',
  )

  // (b) 资产路由：每个新文件由 `/api/focus-world/asset` 原样返回（MIME/no-store）；未登记编号 404。
  await withProfile(async () => {
    const host = createHost()
    for (const name of Object.keys(NEW_ART_BUDGETS)) {
      const { source } = readAssetContract(name)
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8', `${name} MIME`)
      assert.equal(res.response.headers.get('cache-control'), 'no-store', `${name} 缓存头`)
      assert.equal(res.text, source, `${name} 路由应返回与磁盘一致的 SVG`)
    }
    for (const name of ['discovery-wickholm-09.svg', 'discovery-wickholm-00.svg', 'region-wickholm-cape.png', 'whale-hail.png']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记资产应 404：${name}`)
    }
  })

  // (c) 2B 旧鲸鱼 4 文件：SHA-256 与 0.2.4 发布字节一致，仍满足 2B 画布/预算与静态安全。
  assert.deepEqual(Object.keys(OLD_WHALE_ASSETS).sort(), [...WHALE_ASSET_NAMES].sort())
  let oldWhaleTotal = 0
  for (const name of WHALE_ASSET_NAMES) {
    const spec = OLD_WHALE_ASSETS[name]
    const { bytes, source } = readAssetContract(name)
    assert.equal(sha256Hex(bytes), spec.sha256, `2B 鲸鱼文件应保持已发布字节不变：${name}`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B（2B 预算）`)
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assertSafeWhaleSvg(name, source)
    oldWhaleTotal += bytes.length
  }
  assert.ok(oldWhaleTotal <= 20 * 1024, `2B 鲸鱼 4 文件合计应 ≤20 KB，实际 ${oldWhaleTotal} B`)
})

// ---------------------------------------------------------------------------
// 27. 3A 内容引用契约：发现 art 映射、普通/稀有分组、伙伴字段与场景元数据
// ---------------------------------------------------------------------------

test('27. 3A 内容引用契约：潮灯岬 art 映射/稀有度分组；3C-05 后旧 24 全部有 art（近郊/风铃谷/萤火各 8），仅 08 带伙伴', () => {
  // 目的地场景引用：只有潮灯岬带 art 且文件存在；旧三区无 art。
  assert.equal(DESTINATIONS['wickholm-cape'].art, 'region-wickholm-cape.svg')
  assert.ok(T.resolveAsset(DESTINATIONS['wickholm-cape'].art), '区域场景 art 应指向存在的文件')
  for (const id of V3_DESTINATION_IDS) {
    assert.equal('art' in DESTINATIONS[id], false, `旧目的地不应带场景 art：${id}`)
  }

  assert.equal(DISCOVERIES.length, CURRENT_DISCOVERY_COUNT)
  const oldOnes = DISCOVERIES.filter(item => OLD_DISCOVERY_IDS.includes(item.id))
  const newOnes = DISCOVERIES.filter(item => WICKHOLM_DISCOVERY_IDS.includes(item.id))
  assert.equal(oldOnes.length, 24)
  assert.deepEqual(oldOnes.map(item => item.id), OLD_DISCOVERY_IDS)
  assert.deepEqual(newOnes.map(item => item.id), WICKHOLM_DISCOVERY_IDS)
  const nearForestOnes = oldOnes.filter(item => item.destinationId === 'near-forest')
  const windbellOnes = oldOnes.filter(item => item.destinationId === 'windbell-valley')
  const fireflyOnes = oldOnes.filter(item => item.destinationId === 'firefly-marsh')
  assert.equal(nearForestOnes.length, 8)
  assert.equal(windbellOnes.length, 8)
  assert.equal(fireflyOnes.length, 8)
  for (const item of nearForestOnes) {
    assert.equal(item.art, `discovery-near-forest-${item.id.slice(-2)}.svg`, `3C-02 art 应匹配编号：${item.id}`)
    assert.equal('companionId' in item, false, `旧发现不应有 companionId：${item.id}`)
    const { bytes } = readAssetContract(item.art)
    assert.ok(bytes.length > 0)
  }
  for (const item of windbellOnes) {
    assert.equal(item.art, `discovery-windbell-valley-${item.id.slice(-2)}.svg`, `3C-04 art 应匹配编号：${item.id}`)
    assert.equal('companionId' in item, false, `旧发现不应有 companionId：${item.id}`)
    const { bytes } = readAssetContract(item.art)
    assert.ok(bytes.length > 0)
  }
  for (const item of fireflyOnes) {
    assert.equal(item.art, `discovery-firefly-marsh-${item.id.slice(-2)}.svg`, `3C-05 art 应匹配编号：${item.id}`)
    assert.equal('companionId' in item, false, `旧发现不应有 companionId：${item.id}`)
    const { bytes } = readAssetContract(item.art)
    assert.ok(bytes.length > 0)
  }

  // 8 条新发现的 art 与发现编号一一对应，文件必须真实存在且非空。
  const referencedArt = new Set()
  for (const item of newOnes) {
    const number = item.id.slice(-2)
    assert.equal(item.art, `discovery-wickholm-${number}.svg`, `发现 art 应匹配编号：${item.id}`)
    const { bytes } = readAssetContract(item.art)
    assert.ok(bytes.length > 0)
    referencedArt.add(item.art)
  }
  assert.deepEqual(
    [...referencedArt].sort(),
    NEW_ART_NAMES.filter(name => name.startsWith('discovery-wickholm-')).sort(),
    '8 张发现插画应全部被新发现引用，且没有多余映射',
  )
  for (const item of DISCOVERIES) {
    if (item.art !== undefined) assert.ok(T.resolveAsset(item.art), `发现 art 应指向存在的资产：${item.id}`)
  }

  // 稀有度：01–05、07 普通（6 张），06、08 稀有（2 张）；仅 08 带 companionId: 'axi'。
  assert.deepEqual(
    newOnes.filter(item => item.rarity === 'common').map(item => item.id),
    ['wickholm-cape-01', 'wickholm-cape-02', 'wickholm-cape-03', 'wickholm-cape-04', 'wickholm-cape-05', 'wickholm-cape-07'],
  )
  assert.deepEqual(newOnes.filter(item => item.rarity === 'rare').map(item => item.id), ['wickholm-cape-06', 'wickholm-cape-08'])
  assert.deepEqual(
    newOnes.filter(item => 'companionId' in item).map(item => [item.id, item.companionId]),
    [['wickholm-cape-08', 'axi']],
  )
  assert.equal(COMPANIONS.axi.id, 'axi')
  assert.equal(COMPANIONS.axi.name, '阿汐')

  // 6 张普通发现插画共用雾纸底色、2 张稀有共用暮蓝底色，两组底色可区分（不锁死具体色值）。
  const baseFills = new Map(newOnes.map(item => [item.id, firstRectFill(readAssetContract(item.art).source)]))
  for (const item of newOnes) assert.ok(baseFills.get(item.id), `应能识别发现插画底色：${item.art}`)
  const commonFills = new Set(newOnes.filter(item => item.rarity === 'common').map(item => baseFills.get(item.id)))
  const rareFills = new Set(newOnes.filter(item => item.rarity === 'rare').map(item => baseFills.get(item.id)))
  assert.equal(commonFills.size, 1, '6 张普通发现插画应使用同一雾纸底色')
  assert.equal(rareFills.size, 1, '2 张稀有发现插画应使用同一暮蓝底色')
  assert.notEqual([...commonFills][0], [...rareFills][0], '普通与稀有发现插画的底色应可区分')

  // 区域场景不烘焙阿汐/鲸鱼：元数据层面（aria-label/文件引用）不得点名或引用它们；
  // 真正的像素级缺席由浏览器 QA 检查（本套件不含浏览器/截图）。
  const scene = readAssetContract('region-wickholm-cape.svg')
  const sceneRoot = parseSvgRootAttributes(scene.source)
  assert.equal(sceneRoot.role, 'img')
  assert.doesNotMatch(sceneRoot['aria-label'], /阿汐|Axi|云舟|Yunzhou|鲸|whale/i, '区域场景文案不应包含阿汐/云舟/鲸鱼')
  assert.doesNotMatch(scene.source, /whale-|discovery-wickholm-08/i, '区域场景不应嵌入鲸鱼或 08 插画引用')
  assert.doesNotMatch(scene.source, /<image\b|href\s*=/i, '区域场景应为自包含矢量，不嵌入位图或外部引用')
})

// ---------------------------------------------------------------------------
// 28. 3A 集成：v3 旧档（20 发现/旧路线/足够金币）→ v6 → 购买潮灯岬 → 专注 → 导出导入
// ---------------------------------------------------------------------------

/** 3A 集成测试用合法 v3 旧档：20 条发现（含 firefly-marsh-08）、两条旧路线均拥有、金币充足。 */
function makeV3IntegrationState(now) {
  const base = makeV3State(now)
  const discoveryIds = OLD_DISCOVERY_IDS.filter(id => id !== 'firefly-marsh-08').slice(0, 19)
  discoveryIds.push('firefly-marsh-08')
  assert.equal(new Set(discoveryIds).size, 20)
  const discoveries = {}
  discoveryIds.forEach((id, index) => {
    discoveries[id] = { firstFoundAt: now - 500_000 + index, lastFoundAt: now - 100_000 + index, count: 1 }
  })
  return {
    ...base,
    lastSettledAt: now,
    session: null,
    expedition: null,
    world: {
      ...base.world,
      coins: 500,
      plots: Array.from({ length: 16 }, () => ({ ...EMPTY_PLOT })),
      unlockedCrops: [...V3_CROP_IDS],
      unlockedDestinations: [...V3_DESTINATION_IDS],
      lastDestinationId: 'firefly-marsh',
      purchasedUpgrades: [...V3_UPGRADE_IDS],
      discoveries,
      stats: { ...base.world.stats },
    },
  }
}

test('28. 3A 集成：合法 v3 旧档迁移 v8 → 购买潮灯岬 → 开始专注 → 导出导入 → 资产路由', async () => {
  const fixedNow = Date.UTC(2026, 11, 18, 4, 0, 0)
  const v3 = makeV3IntegrationState(fixedNow)
  assert.equal(T.isValidStateV3(v3), true, '集成 fixture 应为合法 v3')
  assert.equal(T.isValidStateV4(v3), false)
  assert.equal(T.isValidStateV8(v3), false)
  assert.equal(v3.world.discoveries['firefly-marsh-08'].count, 1)
  assert.equal(Object.keys(v3.world.discoveries).length, 20)
  for (const routeId of ['windbell-valley', 'firefly-marsh']) {
    assert.ok(v3.world.purchasedUpgrades.includes(routeId), `旧路线应已拥有：${routeId}`)
  }
  assert.ok(v3.world.coins >= 320, '金币应足够购买潮灯岬路线')
  assert.equal(v3.world.unlockedDestinations.includes('wickholm-cape'), false)

  // --- 第一段：从磁盘载入 v3 旧档，自动迁移并购买/开始专注 ---
  const exported = await withProfile(async ({ dataDir }) => {
    writeJsonFile(join(dataDir, 'state.json'), v3)
    const host = createHost({
      now: () => fixedNow,
      saveState: (state, options) => T.saveState(state, options),
    })

    // 1) 安全副本 + v5 迁移（除版本号与空 mail 外完全保留旧档字段）。
    const copies = listFiles(dataDir, /^state\.v3-.*\.json$/)
    assert.equal(copies.length, 1, '载入 v3 旧档应先写一份 state.v3-* 安全副本')
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, copies[0]), 'utf8')), v3, '安全副本应等于迁移前旧档')
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$|^state\.v2-.*\.json$/).length, 0)
    const diskMigrated = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(diskMigrated.schemaVersion, 8)
    assert.equal(T.isValidStateV8(diskMigrated), true)
    const actualBody = structuredClone(diskMigrated)
    delete actualBody.schemaVersion
    assert.deepEqual(actualBody.mail, { replies: [], nextReplyAt: null })
    delete actualBody.mail
    const expectedBody = structuredClone(v3)
    delete expectedBody.schemaVersion
    assert.deepEqual(actualBody.settings, {
      ...expectedBody.settings,
      musicTrack: 'off',
      musicVolume: 0.25,
    })
    delete actualBody.settings
    delete expectedBody.settings
    assert.deepEqual(actualBody, expectedBody, 'v3→v5 只应改版本号并补空 mail')
    const backupMigrated = JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))
    assert.equal(T.isValidStateV3(backupMigrated), true)
    assert.deepEqual(backupMigrated, v3)

    let snap = await getSnapshot(host)
    assert.equal(snap.response.status, 200)
    assert.equal(snap.json.snapshot.state.schemaVersion, 8)
    assert.equal(Object.keys(snap.json.snapshot.state.world.discoveries).length, 20)
    assert.deepEqual(snap.json.snapshot.content.destinationOrder, [...DESTINATION_ORDER])
    assert.equal(snap.json.snapshot.content.destinations['wickholm-cape'].art, 'region-wickholm-cape.svg')
    assert.equal(snap.json.snapshot.content.companions.axi.name, '阿汐')
    const beforeBuy = snap.json.snapshot.state
    const routeView = snap.json.snapshot.derived.upgrades.find(upgrade => upgrade.id === 'wickholm-cape')
    assert.ok(routeView, '迁移后的内容应包含潮灯岬路线')
    assert.equal(routeView.owned, false)
    assert.equal(routeView.available, true, '20 发现 + 旧路线 + 指定稀有发现 + 足够金币 → 可购买')
    assert.equal(routeView.reason, null)
    assert.equal(routeView.missingDiscoveries, 0)
    assert.equal(routeView.missingGold, 0)
    assert.equal(routeView.costGold, 320)

    // 2) 购买潮灯岬路线：扣 320 金币、解锁目的地、记入已购清单，不改 lastDestinationId。
    const buy = await postAction(host, { type: 'buyUpgrade', upgradeId: 'wickholm-cape' })
    assert.equal(buy.response.status, 200)
    assert.equal(buy.json.ok, true)
    const bought = buy.json.snapshot.state
    assert.equal(bought.world.coins, beforeBuy.world.coins - 320)
    assert.equal(bought.world.coins, 180)
    assert.ok(bought.world.unlockedDestinations.includes('wickholm-cape'))
    assert.ok(bought.world.purchasedUpgrades.includes('wickholm-cape'))
    assert.ok(bought.world.unlockedDestinations.includes('firefly-marsh'), '旧目的地保留')
    assert.ok(bought.world.purchasedUpgrades.includes('firefly-marsh'), '旧路线保留')
    assert.equal(bought.world.lastDestinationId, 'firefly-marsh')
    const diskBought = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.deepEqual(diskBought, bought, '购买成功后应立即落盘')
    assert.equal(T.isValidStateV8(diskBought), true)

    // 3) 前往潮灯岬开始 25 分钟专注。
    const preview = buy.json.snapshot.derived.startPreview
    const start = await postAction(host, { type: 'startFocus', destinationId: 'wickholm-cape', minutes: 25 })
    assert.equal(start.response.status, 200)
    assert.equal(start.json.ok, true)
    assert.equal(start.json.result.ok, true)
    assert.equal(start.json.result.planted, preview.count)
    const focusing = start.json.snapshot.state
    assert.equal(focusing.session.kind, 'focus')
    assert.equal(focusing.session.destinationId, 'wickholm-cape')
    assert.equal(focusing.session.plannedMs, 25 * MIN)
    assert.equal(focusing.session.endsAt, fixedNow + 25 * MIN)
    assert.equal(focusing.session.flow, false)
    assert.equal(focusing.world.lastDestinationId, 'wickholm-cape')
    assert.equal(focusing.expedition.destinationId, 'wickholm-cape')
    assert.equal(focusing.expedition.returnsAt, fixedNow + 25 * MIN)
    assert.equal(focusing.world.coins, 180 - preview.costGold)
    assert.equal(start.json.snapshot.derived.mode, 'focus')
    assert.equal(T.isValidStateV8(focusing), true)
    const diskFocusing = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.deepEqual(diskFocusing, focusing, '开始专注成功后应立即落盘')
    // 迁移安全副本保持唯一且原样，不被后续保存覆盖。
    assert.equal(listFiles(dataDir, /^state\.v3-.*\.json$/).length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, copies[0]), 'utf8')), v3)

    // 4) 资产路由在迁移/购买/专注之后仍能提供全部 10 个新文件。
    for (const name of Object.keys(NEW_ART_BUDGETS)) {
      const { source } = readAssetContract(name)
      const asset = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(asset.response.status, 200, `集成流程后应可获取资产：${name}`)
      assert.equal(asset.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8')
      assert.equal(asset.text, source)
    }

    // 5) 导出 v5 envelope。
    const exp = await getExport(host)
    assert.equal(exp.response.status, 200)
    assert.equal(exp.json.format, 'focus-world-save')
    assert.equal(exp.json.formatVersion, 1)
    assert.equal(exp.json.appVersion, T.APP_VERSION)
    assert.equal(exp.json.state.schemaVersion, 8)
    assert.deepEqual(exp.json.state, focusing, '导出状态应等于开始专注后的快照状态')
    assert.ok(exp.json.state.world.purchasedUpgrades.includes('wickholm-cape'))
    assert.equal(exp.json.state.session.destinationId, 'wickholm-cape')
    assert.equal(T.isValidStateV8(JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))), true)
    return exp.json
  })

  // --- 第二段：干净 profile 导入 v5（导出往返），并确认含新 ID 的 v3 仍被拒绝 ---
  await withProfile(async ({ dataDir }) => {
    const host = createHost({
      now: () => fixedNow,
      saveState: (state, options) => T.saveState(state, options),
    })
    const initial = await getSnapshot(host)
    assert.equal(initial.json.snapshot.state.world.coins, 30, '第二段应从全新存档开始')
    assert.equal(initial.json.snapshot.content.destinations['wickholm-cape'].name, '潮灯岬')

    // v5 导入：恢复 20 条发现、已购路线、金币与进行中的潮灯岬专注。
    const imported = await postImportText(host, JSON.stringify(exported))
    assert.equal(imported.response.status, 200)
    assert.equal(imported.json.ok, true)
    assert.deepEqual(imported.json.snapshot.state, exported.state, 'v5 导入应完整恢复导出状态')
    assert.equal(T.isValidStateV8(imported.json.snapshot.state), true)
    const importedState = imported.json.snapshot.state
    assert.equal(importedState.world.coins, exported.state.world.coins)
    assert.ok(importedState.world.coins < 180, '开始专注已扣种子费用')
    assert.equal(Object.keys(importedState.world.discoveries).length, 20)
    assert.ok(importedState.world.discoveries['firefly-marsh-08'])
    assert.ok(importedState.world.purchasedUpgrades.includes('wickholm-cape'))
    assert.equal(importedState.session.destinationId, 'wickholm-cape')
    const diskImported = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.deepEqual(diskImported, importedState)
    assert.equal(T.isValidStateV8(diskImported), true)

    // 再次导出与首次导出一致（v5 往返）。
    const reExport = await getExport(host)
    assert.equal(reExport.response.status, 200)
    assert.equal(reExport.json.state.schemaVersion, 8)
    assert.deepEqual(reExport.json.state, exported.state)
    assert.equal(T.isValidStateV8(reExport.json.state), true)

    // 含 3A 新内容 id 的 v3 旧档：校验拒绝，且通过 host 导入也不改变当前 v5 状态/磁盘。
    const beforeInvalid = readFileSync(join(dataDir, 'state.json'), 'utf8')
    const invalidV3Cases = [
      ['v3 含新路线升级', fixture => { fixture.world.purchasedUpgrades.push('wickholm-cape') }],
      ['v3 含新目的地', fixture => { fixture.world.unlockedDestinations.push('wickholm-cape') }],
      ['v3 含新发现', fixture => {
        fixture.world.discoveries['wickholm-cape-08'] = { firstFoundAt: fixedNow, lastFoundAt: fixedNow, count: 1 }
      }],
    ]
    for (const [label, mutate] of invalidV3Cases) {
      const invalid = makeV3IntegrationState(fixedNow)
      mutate(invalid)
      assert.equal(T.isValidStateV3(invalid), false, `v3 校验应拒绝：${label}`)
      assert.equal(T.isValidStateV4(invalid), false, `v4 校验应拒绝旧版本号：${label}`)
      assert.equal(T.isValidStateV8(invalid), false, `v5 校验应拒绝旧版本号：${label}`)
      assert.equal(T.validateAndMigrateState(invalid).ok, false, `迁移链应拒绝：${label}`)
      const envelope = {
        format: 'focus-world-save',
        formatVersion: 1,
        appVersion: '0.2.4',
        exportedAt: new Date(fixedNow).toISOString(),
        state: invalid,
      }
      const bad = await postImportText(host, JSON.stringify(envelope))
      assert.equal(bad.response.status, 400, `导入应返回 400：${label}`)
      assert.equal(bad.json.ok, false)
      assert.equal(bad.json.error.code, 'invalid-import')
      assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), beforeInvalid, `失败导入不得改档：${label}`)
    }
    const afterInvalid = await getSnapshot(host)
    assert.deepEqual(afterInvalid.json.snapshot.state, exported.state, '失败导入不得改变内存状态')

    // 导入后新资产仍由资产路由提供。
    for (const name of Object.keys(NEW_ART_BUDGETS)) {
      const asset = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(asset.response.status, 200)
    }
  })
})

// ---------------------------------------------------------------------------
// 29. 3B/3C-09 mail 严格校验、版本化顶层键与内容引用契约（v5 冻结 + v7 当前）
// ---------------------------------------------------------------------------

/** 构造带 n 条合法回信的 v7 当前状态（默认已见 08）。 */
function makeMailState(n = 0, now = T0) {
  const state = engine.createInitialState(now)
  state.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID] = { firstFoundAt: now, lastFoundAt: now, count: 1 }
  const replies = []
  for (let index = 0; index < n; index += 1) {
    replies.push({ replyId: `axi-${index + 1}-a`, sentAt: now + index * MAIL_REPLY_DELAY_MS })
  }
  state.mail = {
    replies,
    nextReplyAt: n === 0 ? null : now + n * MAIL_REPLY_DELAY_MS,
  }
  return state
}

/** 同一份带 n 条回信的 v5 冻结状态（内容与 v4 相同，4/23/32/6）。 */
function makeV5MailState(n = 0, now = T0) {
  return toV5(makeMailState(n, now))
}

test('29. 3B/3C-09 mail 严格校验：结构/顺序/时间/与 08 一致性；v1–v4 拒绝 mail，v5–v8 必须 mail；内容引用契约', () => {
  // --- 内容引用契约：4 封 + 1 留页，8 个全局唯一 reply id，opener 键按上一封回复，无第 5 封/其他伙伴 ---
  assert.equal(MAIL_COMPANION_ID, 'axi')
  assert.equal(MAIL_UNLOCK_DISCOVERY_ID, 'wickholm-cape-08')
  assert.equal(MAIL_REPLY_DELAY_MS, 8 * 60 * 60 * 1000)
  assert.equal(MAIL_LETTERS.length, 4)
  assert.deepEqual(MAIL_LETTERS.map(letter => letter.id), ['axi-1', 'axi-2', 'axi-3', 'axi-4'])
  const replyIds = MAIL_LETTERS.flatMap(letter => letter.replies.map(reply => reply.id))
  assert.deepEqual(replyIds, [
    'axi-1-a', 'axi-1-b', 'axi-2-a', 'axi-2-b', 'axi-3-a', 'axi-3-b', 'axi-4-a', 'axi-4-b',
  ])
  assert.equal(new Set(replyIds).size, 8)
  assert.deepEqual(Object.keys(EN_CONTENT.mail.letters), ['axi-1', 'axi-2', 'axi-3', 'axi-4'])
  for (const [index, letter] of MAIL_LETTERS.entries()) {
    assert.equal(letter.order, index + 1)
    assert.equal(letter.companionId, 'axi')
    assert.equal(letter.from, 'axi')
    assert.equal(letter.to, 'islander')
    assert.equal(letter.replies.length, 2)
    for (const reply of letter.replies) assert.equal(reply.letterId, letter.id)
    if (index === 0) {
      assert.equal(typeof letter.opener, 'string')
      assert.equal('openerVariants' in letter, false)
      assert.equal(typeof EN_CONTENT.mail.letters[letter.id].opener, 'string')
    } else {
      assert.equal('opener' in letter, false)
      const previousIds = MAIL_LETTERS[index - 1].replies.map(reply => reply.id)
      assert.deepEqual(Object.keys(letter.openerVariants), previousIds)
      assert.deepEqual(Object.keys(EN_CONTENT.mail.letters[letter.id].openerVariants), previousIds)
    }
    const en = EN_CONTENT.mail.letters[letter.id]
    assert.equal(en.body.length, letter.body.length, `段落数一致：${letter.id}`)
    assert.deepEqual(Object.keys(en.replies), letter.replies.map(reply => reply.id))
    assert.deepEqual(Object.keys(en).sort(), [
      ...['body', 'replies', 'salutation', 'signOff', 'title'], index === 0 ? 'opener' : 'openerVariants',
    ].sort())
  }
  assert.deepEqual(Object.keys(MAIL_KEEPSAKE.openerVariants), MAIL_LETTERS[3].replies.map(reply => reply.id))
  assert.equal(MAIL_KEEPSAKE.kind, 'keepsake')
  assert.equal(MAIL_KEEPSAKE.replyQuoteFrom, 'axi-4')
  assert.equal('replies' in MAIL_KEEPSAKE, false)
  assert.equal(MAIL_KEEPSAKE.body.length, EN_CONTENT.mail.keepsake.body.length)
  assert.equal(JSON.stringify([MAIL_LETTERS, MAIL_KEEPSAKE]).includes('axi-5'), false)
  assert.equal(JSON.stringify(EN_CONTENT.mail).includes('axi-5'), false)
  assert.equal(T.CONTENT_BY_VERSION[5].destinations.size, 4)
  assert.equal(T.CONTENT_BY_VERSION[5].upgrades.size, 23)
  assert.equal(T.CONTENT_BY_VERSION[5].discoveries.size, 32)
  assert.equal(T.CONTENT_BY_VERSION[5].crops.size, 6)
  assert.equal('mail' in T.CONTENT_BY_VERSION[5], false)
  assert.equal(T.CONTENT_BY_VERSION[6].destinations.size, 4)
  assert.equal(T.CONTENT_BY_VERSION[6].upgrades.size, 24)
  assert.equal(T.CONTENT_BY_VERSION[6].discoveries.size, 32)
  assert.equal(T.CONTENT_BY_VERSION[6].crops.size, 7)
  assert.equal('mail' in T.CONTENT_BY_VERSION[6], false)
  assert.equal(Object.keys(makeMailState(0).settings).length, 15)
  assert.equal(Object.keys(makeMailState(0).settings).some(key => /mail|letter|post/i.test(key)), false)

  // --- 版本化顶层键：v1–v4 不含 mail，v5/v6 必须包含 ---
  assert.equal(T.STATE_KEYS_V1_4.has('mail'), false)
  assert.equal(T.STATE_KEYS_V5.has('mail'), true)
  for (const n of [0, 1, 2, 3, 4]) {
    const state = makeMailState(n)
    assert.equal(T.isValidStateV8(state), true, `合法 ${n} 条回复应通过 v6`)
    assert.equal(T.isValidStateV5(state), false, `v7 状态不应冒充 v5：${n}`)
    assert.equal(T.isValidState(state), true)
    assert.equal(T.isValidStateV4(state), false)
    assert.equal(T.validateAndMigrateState(state).migratedFrom, 8)
    // 同一份 v5 冻结状态：v5 自身有效，v7 校验器拒绝，迁移到 v7 后数据完整保留
    const v5State = makeV5MailState(n)
    assert.equal(T.isValidStateV5(v5State), true, `合法 ${n} 条回复的 v5 应通过 v5`)
    assert.equal(T.isValidStateV8(v5State), false)
    const migrated = T.validateAndMigrateState(v5State)
    assert.equal(migrated.ok, true)
    assert.equal(migrated.migratedFrom, 5)
    assert.deepEqual(migrated.state, {
      ...v5State,
      schemaVersion: 8,
      settings: { ...v5State.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
  }
  const zero = makeMailState(0)
  rejectCurrent('v6 缺 mail', zero, state => { delete state.mail })
  rejectV5('v5 缺 mail', makeV5MailState(0), state => { delete state.mail })
  assert.equal(T.isValidMail({ replies: [], nextReplyAt: null }), true)
  assert.equal(T.isValidMail({ replies: [], nextReplyAt: 0 }), false)
  // v5/v6 无回复且未遇 08：合法（邮局只是保持锁定）。
  const zeroNoAxi = structuredClone(zero)
  delete zeroNoAxi.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID]
  assert.equal(T.isValidStateV8(zeroNoAxi), true)
  assert.equal(T.isValidStateV5(toV5(zeroNoAxi)), true)
  // v1–v4 顶层拒绝 mail（不得借迁移夹带）。
  const v1WithMail = { ...makeV1State(T0), mail: { replies: [], nextReplyAt: null } }
  assert.equal(T.isValidStateV1(v1WithMail), false)
  assert.equal(T.validateAndMigrateState(v1WithMail).ok, false)
  rejectV2('v2 顶层带 mail', makeV2State(T0), state => { state.mail = { replies: [], nextReplyAt: null } })
  rejectV3('v3 顶层带 mail', makeV3State(T0), state => { state.mail = { replies: [], nextReplyAt: null } })
  rejectV4('v4 顶层带 mail', makeV4State(T0), state => { state.mail = { replies: [], nextReplyAt: null } })

  // --- 接受边界：nextReplyAt === 最后 sentAt（>=）；sentAt 可相等；有限非负数（非必须整数） ---
  const equalBoundary = makeMailState(2)
  equalBoundary.mail.replies[1].sentAt = T0
  equalBoundary.mail.nextReplyAt = T0
  assert.equal(T.isValidStateV8(equalBoundary), true, 'sentAt 非递减（可相等）且 nextReplyAt >= 最后 sentAt 应通过')
  assert.equal(T.isValidStateV5(toV5(equalBoundary)), true)
  assert.equal(equalBoundary.mail.nextReplyAt, equalBoundary.mail.replies[1].sentAt)
  const fractional = makeMailState(1)
  fractional.mail.replies[0].sentAt = 0.5
  fractional.mail.nextReplyAt = 0.5
  assert.equal(T.isValidStateV8(fractional), true, 'sentAt/nextReplyAt 是有限非负数即可')
  assert.equal(T.isValidStateV5(toV5(fractional)), true)
  const newlineZero = makeMailState(0)
  newlineZero.lastSettledAt = 0
  newlineZero.createdAt = 0
  newlineZero.mail.nextReplyAt = null
  assert.equal(T.isValidStateV8(newlineZero), true)
  assert.equal(T.isValidStateV5(toV5(newlineZero)), true)

  // --- mail 形状/顺序/时间/一致性拒绝矩阵（每条都断言 isValidStateV5 && 迁移链拒绝） ---
  const base = makeMailState(2)
  const baseV5 = makeV5MailState(2)
  const cases = [
    ['mail 为 null', state => { state.mail = null }],
    ['mail 为数组', state => { state.mail = [] }],
    ['mail 为字符串', state => { state.mail = 'mail' }],
    ['mail 多字段', state => { state.mail.extra = 1 }],
    ['mail 缺 replies', state => { delete state.mail.replies }],
    ['mail 缺 nextReplyAt', state => { delete state.mail.nextReplyAt }],
    ['mail.replies 非数组', state => { state.mail.replies = 'none' }],
    ['mail.replies 超过 4 条', state => {
      state.mail.replies = [
        ...makeMailState(4).mail.replies,
        { replyId: 'axi-4-a', sentAt: T0 + 4 * MAIL_REPLY_DELAY_MS },
      ]
    }],
    ['回复为 null', state => { state.mail.replies[0] = null }],
    ['回复多字段', state => { state.mail.replies[0].extra = 1 }],
    ['回复缺 replyId', state => { delete state.mail.replies[0].replyId }],
    ['回复缺 sentAt', state => { delete state.mail.replies[0].sentAt }],
    ['replyId 非字符串', state => { state.mail.replies[0].replyId = 1 }],
    ['replyId 裸 a', state => { state.mail.replies[0].replyId = 'a' }],
    ['replyId 未知信', state => { state.mail.replies[0].replyId = 'axi-9-a' }],
    ['第 1 条不是 axi-1 的回复', state => { state.mail.replies[0].replyId = 'axi-2-a' }],
    ['第 2 条用了上一封的回复', state => { state.mail.replies[1].replyId = 'axi-1-b' }],
    ['第 2 条伪造选项', state => { state.mail.replies[1].replyId = 'axi-2-c' }],
    ['sentAt 为负', state => { state.mail.replies[0].sentAt = -1 }],
    ['sentAt 为字符串', state => { state.mail.replies[0].sentAt = '0' }],
    ['sentAt NaN', state => { state.mail.replies[0].sentAt = Number.NaN }],
    ['sentAt Infinity', state => { state.mail.replies[0].sentAt = Number.POSITIVE_INFINITY }],
    ['sentAt 递减', state => { state.mail.replies[1].sentAt = T0 - 1 }],
    ['nextReplyAt 为 null（有回复）', state => { state.mail.nextReplyAt = null }],
    ['nextReplyAt 为字符串', state => { state.mail.nextReplyAt = 'later' }],
    ['nextReplyAt NaN', state => { state.mail.nextReplyAt = Number.NaN }],
    ['nextReplyAt Infinity', state => { state.mail.nextReplyAt = Number.POSITIVE_INFINITY }],
    ['nextReplyAt 早于最后 sentAt', state => { state.mail.nextReplyAt = T0 + MAIL_REPLY_DELAY_MS - 1 }],
    ['有回复但未遇见 08', state => { delete state.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID] }],
  ]
  for (const [label, mutate] of cases) {
    rejectCurrent(`v6 ${label}`, base, mutate)
    rejectV5(`v5 ${label}`, baseV5, mutate)
  }
  // 有回复时缺少 08 在其它回复数下也拒绝（用 4 条完整回复）。
  rejectCurrent('4 条回复但未遇见 08', makeMailState(4), state => {
    delete state.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID]
  })
  rejectV5('v5 4 条回复但未遇见 08', makeV5MailState(4), state => {
    delete state.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID]
  })
  // 无回复但 nextReplyAt 非 null：必须为 null。
  rejectCurrent('无回复但 nextReplyAt 非 null', zero, state => { state.mail.nextReplyAt = T0 })
  rejectCurrent('无回复且缺 nextReplyAt', zero, state => { delete state.mail.nextReplyAt })
  rejectCurrent('无回复但 replies 非数组', zero, state => { state.mail.replies = {} })
  rejectV5('v5 无回复但 nextReplyAt 非 null', makeV5MailState(0), state => { state.mail.nextReplyAt = T0 })
  rejectV5('v5 无回复且缺 nextReplyAt', makeV5MailState(0), state => { delete state.mail.nextReplyAt })
  rejectV5('v5 无回复但 replies 非数组', makeV5MailState(0), state => { state.mail.replies = {} })
})

// ---------------------------------------------------------------------------
// 30. 3B replyMail action 路由端到端：首封即时、8h 到点、四轮→留页、导出/重置
// ---------------------------------------------------------------------------

test('30. 3B replyMail 路由端到端：首封即时、重复/越序拒绝、8h 边界到点、四轮→留页、导出/reset/锁定', async () => {
  const start = Date.UTC(2026, 11, 23, 4, 0, 0)
  await withProfile(async ({ dataDir }) => {
    let now = start
    writeJsonFile(join(dataDir, 'state.json'), makeMailState(0, now))
    const host = createHost({
      now: () => now,
      saveState: (state, options) => T.saveState(state, options),
    })

    let snap = (await getSnapshot(host)).json.snapshot
    assert.equal(snap.state.schemaVersion, 8)
    assert.deepEqual(snap.state.mail, { replies: [], nextReplyAt: null })
    assert.deepEqual(snap.derived.mail, {
      unlocked: true,
      deliveredLetterIds: ['axi-1'],
      currentLetterId: 'axi-1',
      waiting: false,
      friends: false,
      nextReplyAt: null,
    })
    assert.equal(snap.content.mail.letters.length, 4)
    assert.equal(snap.content.mail.keepsake.id, 'axi-keepsake')
    assert.equal(snap.content.en.mail.letters['axi-1'].title, 'A Letter with an Address')
    const beforeReply = structuredClone(snap.state)

    // 第 1 封立即可回；客户端伪造的 sentAt/nextReplyAt/mail 字段一律被忽略。
    let res = await postAction(host, {
      type: 'replyMail',
      letterId: 'axi-1',
      replyId: 'axi-1-a',
      sentAt: 1,
      nextReplyAt: 1,
      mail: { replies: [], nextReplyAt: null },
    })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.ok, true)
    assert.deepEqual(res.json.result, { ok: true })
    assert.deepEqual(res.json.snapshot.state.mail, {
      replies: [{ replyId: 'axi-1-a', sentAt: now }],
      nextReplyAt: now + MAIL_REPLY_DELAY_MS,
    })
    assert.deepEqual({ ...res.json.snapshot.state, mail: beforeReply.mail }, beforeReply, 'replyMail 只改 mail')
    assert.deepEqual(res.json.snapshot.derived.mail, {
      unlocked: true,
      deliveredLetterIds: ['axi-1'],
      currentLetterId: null,
      waiting: true,
      friends: false,
      nextReplyAt: now + MAIL_REPLY_DELAY_MS,
    })
    let disk = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.deepEqual(disk.mail, res.json.snapshot.state.mail)
    assert.equal(disk.mail.replies[0].sentAt, now, 'sentAt 必须用 Host 的 now')
    const afterFirst = readFileSync(join(dataDir, 'state.json'), 'utf8')

    // 等待中：重复第 1 封 → mail-not-current；抢第 2 封 → mail-waiting；都不落盘。
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-1', replyId: 'axi-1-a' })
    assert.equal(res.response.status, 400)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('mail-not-current'), done: false })
    assert.equal(res.json.error.message, '这封信已经不在等你回信了。')
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-2', replyId: 'axi-2-a' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'mail-waiting')
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('mail-waiting'), done: false })
    assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), afterFirst)

    // 到点前 1ms：仍 waiting；回复下一封 → mail-waiting。
    now = start + MAIL_REPLY_DELAY_MS - 1
    snap = (await getSnapshot(host)).json.snapshot
    assert.equal(snap.derived.mail.waiting, true)
    assert.equal(snap.derived.mail.currentLetterId, null)
    assert.deepEqual(snap.derived.mail.deliveredLetterIds, ['axi-1'])
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-2', replyId: 'axi-2-a' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'mail-waiting')

    // 到点（now === nextReplyAt）：第 2 封可回。
    now = start + MAIL_REPLY_DELAY_MS
    snap = (await getSnapshot(host)).json.snapshot
    assert.deepEqual(snap.derived.mail, {
      unlocked: true,
      deliveredLetterIds: ['axi-1', 'axi-2'],
      currentLetterId: 'axi-2',
      waiting: false,
      friends: false,
      nextReplyAt: now,
    })
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-2', replyId: 'axi-2-b' })
    assert.equal(res.response.status, 200)
    assert.deepEqual(res.json.snapshot.state.mail.replies.map(reply => reply.replyId), ['axi-1-a', 'axi-2-b'])
    assert.equal(res.json.snapshot.state.mail.nextReplyAt, now + MAIL_REPLY_DELAY_MS)

    // 第 3、4 封：每次都在下一次到点边界回复。
    for (const [letterId, replyId] of [['axi-3', 'axi-3-a'], ['axi-4', 'axi-4-b']]) {
      now += MAIL_REPLY_DELAY_MS
      res = await postAction(host, { type: 'replyMail', letterId, replyId })
      assert.equal(res.response.status, 200, `到点后应可回：${letterId}`)
      assert.equal(res.json.snapshot.state.mail.replies.length, Number(letterId.slice(4)))
    }
    // 第 4 次回信后：留页尚未到（waiting），此时任何有效回复 → mail-waiting。
    assert.equal(now, start + 3 * MAIL_REPLY_DELAY_MS)
    assert.equal(res.json.snapshot.derived.mail.waiting, true)
    assert.equal(res.json.snapshot.derived.mail.friends, false)
    assert.equal(res.json.snapshot.derived.mail.currentLetterId, null)
    assert.deepEqual(res.json.snapshot.derived.mail.deliveredLetterIds, ['axi-1', 'axi-2', 'axi-3', 'axi-4'])
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-4', replyId: 'axi-4-a' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'mail-waiting')
    // 到点：friends；不再有 current / 第 5 封；回复 → mail-complete，伪造选项 → invalid-mail-reply。
    now = start + 4 * MAIL_REPLY_DELAY_MS
    snap = (await getSnapshot(host)).json.snapshot
    assert.deepEqual(snap.derived.mail, {
      unlocked: true,
      deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3', 'axi-4'],
      currentLetterId: null,
      waiting: false,
      friends: true,
      nextReplyAt: now,
    })
    assert.equal(snap.content.mail.letters.length, 4)
    assert.equal(snap.content.mail.letters.some(letter => letter.id === 'axi-5'), false)
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-1', replyId: 'axi-1-a' })
    assert.equal(res.response.status, 400)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('mail-complete'), done: false })
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-1', replyId: 'axi-1-z' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-mail-reply')
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-1' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-mail-reply')

    // 导出：v5 envelope + 完整 mail；无额外字段。
    const exp = await getExport(host)
    assert.equal(exp.json.format, 'focus-world-save')
    assert.equal(exp.json.state.schemaVersion, 8)
    assert.equal(exp.json.state.mail.replies.length, 4)
    assert.deepEqual(exp.json.state.mail, snap.state.mail)
    assert.equal(T.validateImportEnvelope(exp.json).ok, true)

    // reset：空 mail、无 08、邮局锁定；之后回复 → mail-locked。
    res = await postAction(host, { type: 'resetSave' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.schemaVersion, 8)
    assert.deepEqual(res.json.snapshot.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(res.json.snapshot.state.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID], undefined)
    assert.deepEqual(res.json.snapshot.derived.mail, {
      unlocked: false,
      deliveredLetterIds: [],
      currentLetterId: null,
      waiting: false,
      friends: false,
      nextReplyAt: null,
    })
    const resetDisk = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.deepEqual(resetDisk.mail, { replies: [], nextReplyAt: null })
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-1', replyId: 'axi-1-a' })
    assert.equal(res.response.status, 400)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('mail-locked'), done: false })
  })
})

// ---------------------------------------------------------------------------
// 31. 3B replyMail / resetSave 保存失败原子性
// ---------------------------------------------------------------------------

test('31. 3B replyMail 保存失败原子性：500 internal、内存与磁盘不变；恢复后重试成功；resetSave 保存失败不改状态', async () => {
  const fixedNow = Date.UTC(2026, 11, 23, 4, 0, 0)
  await withProfile(async ({ dataDir }) => {
    let failSave = false
    writeJsonFile(join(dataDir, 'state.json'), makeMailState(0, fixedNow))
    const host = createHost({
      now: () => fixedNow,
      saveState: (state, options) => {
        if (failSave) throw new Error('disk full')
        T.saveState(state, options)
      },
    })
    const diskBefore = readFileSync(join(dataDir, 'state.json'), 'utf8')
    let snap = (await getSnapshot(host)).json.snapshot
    assert.equal(snap.derived.mail.currentLetterId, 'axi-1')
    assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), diskBefore)

    // 保存失败：500 internal，新回复不提交内存/磁盘。
    failSave = true
    let res = await postAction(host, { type: 'replyMail', letterId: 'axi-1', replyId: 'axi-1-a' })
    assert.equal(res.response.status, 500)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('internal') })
    assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), diskBefore)
    snap = (await getSnapshot(host)).json.snapshot
    assert.equal(snap.state.mail.replies.length, 0)
    assert.equal(snap.derived.mail.currentLetterId, 'axi-1')
    assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), diskBefore)

    // 恢复保存后重试：成功且落盘。
    failSave = false
    res = await postAction(host, { type: 'replyMail', letterId: 'axi-1', replyId: 'axi-1-a' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.mail.replies[0].replyId, 'axi-1-a')
    const savedAfterRetry = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.deepEqual(savedAfterRetry.mail, res.json.snapshot.state.mail)

    // resetSave 保存失败：500 internal，旧状态（含已寄回信）仍在内存与磁盘。
    const diskBeforeReset = readFileSync(join(dataDir, 'state.json'), 'utf8')
    failSave = true
    res = await postAction(host, { type: 'resetSave' })
    assert.equal(res.response.status, 500)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('internal') })
    assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), diskBeforeReset)
    snap = (await getSnapshot(host)).json.snapshot
    assert.equal(snap.state.mail.replies.length, 1)
    assert.equal(snap.derived.mail.waiting, true)

    // 恢复后 reset 成功：空 mail、无 08（锁定）。
    failSave = false
    res = await postAction(host, { type: 'resetSave' })
    assert.equal(res.response.status, 200)
    assert.deepEqual(res.json.snapshot.state.mail, { replies: [], nextReplyAt: null })
    assert.equal(res.json.snapshot.state.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID], undefined)
    assert.equal(res.json.snapshot.derived.mail.unlocked, false)
    const diskAfterReset = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(diskAfterReset.schemaVersion, 8)
    assert.deepEqual(diskAfterReset.mail, { replies: [], nextReplyAt: null })
  })
})

// ---------------------------------------------------------------------------
// 32. 3B 文具资产 + 3A/2B 资产哈希冻结
// ---------------------------------------------------------------------------

test('32. 3B 文具资产：2 枚 mail SVG 的尺寸/预算/静态安全/路由；3A 10 文件与 2B 4 鲸鱼哈希冻结', async () => {
  const MAIL_ASSETS = {
    'mail-seal.svg': { width: 64, height: 64, maxBytes: 2.5 * 1024 },
    'mail-postmark.svg': { width: 72, height: 72, maxBytes: 2.5 * 1024 },
  }
  const mailDir = new URL('../assets/', import.meta.url)
  assert.deepEqual(
    readdirSync(mailDir).filter(name => /^mail-/.test(name)).sort(),
    Object.keys(MAIL_ASSETS).sort(),
    '3B 只新增这两枚 mail 文具 SVG',
  )
  let mailTotal = 0
  for (const [name, spec] of Object.entries(MAIL_ASSETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    assert.ok(bytes.length <= 2.5 * 1024, `${name} 应 ≤2.5 KB`)
    mailTotal += bytes.length
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assert.equal(root.role, 'img')
    assert.ok((root['aria-label'] || '').trim().length > 0)
    // 扁平 SVG 安全：无脚本/事件/外链/位图/文字/动画/滤镜；只允许平涂与内部引用。
    assertSafeFlatSvg(name, source)
    assert.doesNotMatch(source, /<text\b|<tspan\b/i, `${name} 不应烘焙文字`)
    assert.doesNotMatch(source, /<style\b|\bclass=/i, `${name} 不应含样式表`)
  }
  assert.ok(mailTotal <= 5 * 1024, `两枚 mail SVG 合计 ${mailTotal} B 应 ≤5 KB`)

  // 资产路由（无需显式白名单，沿用文件名正则）：原样返回、SVG MIME、no-store。
  await withProfile(async () => {
    const host = createHost()
    for (const name of Object.keys(MAIL_ASSETS)) {
      const { bytes, source } = readAssetContract(name)
      assert.equal(T.assetContentType(name), 'image/svg+xml; charset=utf-8')
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8')
      assert.equal(res.response.headers.get('cache-control'), 'no-store')
      assert.equal(res.text, source)
      assert.equal(Buffer.byteLength(res.text, 'utf8'), bytes.length)
    }
  })

  // 3A 的 10 个文件（区域场景 1 + 发现插画 8 + 候灯鲸鱼 1）哈希冻结：3B 不得改动 3A 美术。
  const FROZEN_3A_ASSET_HASHES = {
    'region-wickholm-cape.svg': '14846f454be5510f07b98faf4e4214cc8ff7d0f2765d8153838a29e60d8c9322',
    'discovery-wickholm-01.svg': '482d48bba24924ac0321192364d8d8f6ab8f6309ac8a7ed20e5ca5a3749c6396',
    'discovery-wickholm-02.svg': 'a6d88d5c121662f24dab2bb3107cc85ca8fb6da29cb5b54a50fe8c0c73a9f485',
    'discovery-wickholm-03.svg': 'dfb5e1c8dfdacb805a78f9af76a5f5a364cb35b723f5e4109b5c6e6d1c6f33ce',
    'discovery-wickholm-04.svg': '21a968b3bf470f50d96f3f9db153587e3281d56078c8652e98fdb555c5616b19',
    'discovery-wickholm-05.svg': '176069d06da0560cb464b264b457458ad467d36e7156cc504cef108f58fb4935',
    'discovery-wickholm-06.svg': '383e28ce5506c3f8b683a46e3cdd7c92a1696ed6b2dd69dbd2a1d86100af79ae',
    'discovery-wickholm-07.svg': '2b3882c3d319a10091d8d7cddf40dd659258fe547b7684dcec17b613c3403f6b',
    'discovery-wickholm-08.svg': '435818dd1779201796926bc43c2b12a88542a2e7093b9dfa684920aedf4eba89',
    'whale-hail.svg': '6b5344ba93fb4c894f0394221c5b1efe0c4b1e5a1faf0133aa2c2bf2534b60cb',
  }
  for (const [name, expected] of Object.entries(FROZEN_3A_ASSET_HASHES)) {
    assert.equal(sha256Hex(readFileSync(T.resolveAsset(name))), expected, `3A 美术哈希应冻结：${name}`)
  }
  // 2B 鲸鱼 4 文件同样冻结（与测试 26 的已发布哈希一致）。
  for (const [name, spec] of Object.entries(OLD_WHALE_ASSETS)) {
    assert.equal(sha256Hex(readFileSync(T.resolveAsset(name))), spec.sha256, `2B 鲸鱼哈希应冻结：${name}`)
  }
  // 不得新增别的 3B SVG；mail 两枚已在上方断言。
  const allSvg = readdirSync(mailDir).filter(name => name.endsWith('.svg'))
  assert.equal(allSvg.includes('mail-envelope.svg'), false)
})

// ---------------------------------------------------------------------------
// 33. 3B 工具隐私：走过邮件流程后 focus_world_status 仍不泄漏邮件
// ---------------------------------------------------------------------------

test('33. 3B 工具隐私：mail 进行中/留页到达时 focus_world_status 保持 12 键、无邮件文本且不写盘', async () => {
  const fixedNow = Date.UTC(2026, 11, 23, 4, 0, 0)
  const TOOL_KEYS = [
    'coins', 'destination', 'elapsedSeconds', 'flow', 'journal', 'mode', 'paused', 'plots',
    'remainingSeconds', 'sessionExpired', 'unlockedCrops', 'unlockedDestinations',
  ]
  await withProfile(async ({ dataDir }) => {
    const state = makeMailState(4, fixedNow)
    const now = fixedNow + 4 * MAIL_REPLY_DELAY_MS
    state.lastSettledAt = now
    writeJsonFile(join(dataDir, 'state.json'), state)
    const host = createHost({
      now: () => now,
      saveState: (next, options) => T.saveState(next, options),
    })
    const snap = (await getSnapshot(host)).json.snapshot
    assert.equal(snap.derived.mail.friends, true)
    assert.equal(snap.state.mail.replies.length, 4)
    const fileBefore = readFileSync(join(dataDir, 'state.json'), 'utf8')
    const out1 = await host.tools[0].execute({}, {})
    const out2 = await host.tools[0].execute({}, {})
    assert.equal(out1, out2)
    assert.equal(readFileSync(join(dataDir, 'state.json'), 'utf8'), fileBefore, '工具执行不得写盘')
    const text = JSON.parse(out1)
    assert.deepEqual(Object.keys(text).sort(), TOOL_KEYS)
    const json = JSON.stringify(text)
    assert.ok(Buffer.byteLength(json, 'utf8') < 1024)
    assert.deepEqual(text.journal, { found: 1, total: 64 })
    for (const forbidden of [
      'mail', 'Mail', 'Axi', 'axi-', '阿汐', 'nextReplyAt', 'replyId', 'sentAt', 'replies',
      '有地址的信', '守灯的人', 'axi-keepsake', '给岛上的朋友',
    ]) {
      assert.equal(json.includes(forbidden), false, `工具输出不应包含 ${forbidden}`)
    }
    // 有邮件进度的内存快照仍保留邮件内容，供客户端使用；工具不返回它。
    const snapAgain = (await getSnapshot(host)).json.snapshot
    assert.equal(snapAgain.derived.mail.friends, true)
    assert.equal(snapAgain.content.mail.letters.length, 4)
  })
})

// ---------------------------------------------------------------------------
// 34. 3B/3C-09 冻结边界与派生纪律：v4/v5 拒绝未来 id（含 rainbud）；v5/v6 不持久化 friends/seen/unread/奖励
// ---------------------------------------------------------------------------

test('34. 3D-04 冻结与派生纪律：v4/v5/v6/v7 字面量拒绝未来内容 id；v5–v8 拒绝 friends/seen/unread 等派生标志与奖励字段', () => {
  // v4 的 16 格冻结必须是字面量：引用当前规则常量会让未来的 MAX_PLOT_COUNT 变化静默放宽 v4 校验。
  // （本段是源码级护栏；数值断言同时验证当前导出值仍为 16。）
  assert.equal(T.CONTENT_BY_VERSION[4].maxPlots, 16)
  assert.equal(T.CONTENT_BY_VERSION[4].plotsLength, 16)
  const hostSource = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  const v4BlockStart = hostSource.indexOf('  4: Object.freeze({')
  const v5BlockStart = hostSource.indexOf('  5: Object.freeze({')
  assert.ok(v4BlockStart >= 0 && v5BlockStart > v4BlockStart, '应能定位 CONTENT_BY_VERSION[4] 字面量块')
  const v4Block = hostSource.slice(v4BlockStart, v5BlockStart)
  assert.match(v4Block, /\bmaxPlots: 16,/, 'v4 maxPlots 应为字面量 16')
  assert.match(v4Block, /\bplotsLength: 16,/, 'v4 plotsLength 应为字面量 16')
  assert.equal(v4Block.includes('MAX_PLOT_COUNT'), false, 'v4 的 16 格冻结不得引用当前 MAX_PLOT_COUNT 常量')

  // v5 字面量冻结（3C-09 新增 rainbud 之前锁定）：不得引用当前规则/常量，不得含 rainbud。
  const v5ContentStart = hostSource.indexOf('  5: Object.freeze({')
  const v6BlockStart = hostSource.indexOf('  6: Object.freeze({')
  assert.ok(v5ContentStart >= 0 && v6BlockStart > v5ContentStart, '应能定位 CONTENT_BY_VERSION[5] 字面量块')
  const v5Block = hostSource.slice(v5ContentStart, v6BlockStart)
  assert.match(v5Block, /\bmaxPlots: 16,/, 'v5 maxPlots 应为字面量 16')
  assert.match(v5Block, /\bplotsLength: 16,/, 'v5 plotsLength 应为字面量 16')
  for (const live of ['MAX_PLOT_COUNT', 'CROP_ORDER', 'UPGRADE_ORDER', 'DISCOVERIES', 'CROPS', 'rainbud']) {
    assert.equal(v5Block.includes(live), false, `v5 的 CONTENT_BY_VERSION 块不得引用当前内容/含 rainbud：${live}`)
  }
  const v5SetsStart = hostSource.indexOf('const V5_DESTINATION_IDS')
  const v6SetsStart = hostSource.indexOf('const V6_DESTINATION_IDS')
  assert.ok(v5SetsStart >= 0 && v6SetsStart > v5SetsStart, '应能定位 V5_* 字面量集合')
  const v5SetsEnd = hostSource.indexOf('// v6（3C-09 冻结，3C-12 起为字面量）', v5SetsStart)
  assert.ok(v5SetsEnd > v5SetsStart && v5SetsEnd <= v6SetsStart, '应能定位 V5_* 字面量集合结尾')
  const v5SetsBlock = hostSource.slice(v5SetsStart, v5SetsEnd)
  for (const live of ['DESTINATION_ORDER', 'UPGRADE_ORDER', 'DISCOVERIES', 'Object.keys(CROPS)', 'rainbud']) {
    assert.equal(v5SetsBlock.includes(live), false, `V5_* 冻结集合不得引用当前规则/含 rainbud：${live}`)
  }
  assert.match(v5SetsBlock, /V5_CROP_IDS = new Set\(\['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass'\]\)/, 'v5 作物集合为 6 种字面量')

  // v6 字面量冻结（3C-12 加 Ember Spring 前锁定）：4/24/32/7，不含 Ember id，不引用当前内容。
  const v6ContentBlockStart = hostSource.indexOf('  6: Object.freeze({')
  const v7ContentBlockStart = hostSource.indexOf('  7: Object.freeze({')
  assert.ok(v6ContentBlockStart >= 0 && v7ContentBlockStart > v6ContentBlockStart, '应能定位 CONTENT_BY_VERSION[6] 字面量块')
  const v6ContentBlock = hostSource.slice(v6ContentBlockStart, v7ContentBlockStart)
  assert.match(v6ContentBlock, /\bmaxPlots: 16,/, 'v6 maxPlots 应为字面量 16')
  assert.match(v6ContentBlock, /\bplotsLength: 16,/, 'v6 plotsLength 应为字面量 16')
  for (const live of ['MAX_PLOT_COUNT', 'CROP_ORDER', 'UPGRADE_ORDER', 'DISCOVERIES', 'CROPS', 'ember-spring']) {
    assert.equal(v6ContentBlock.includes(live), false, `v6 的 CONTENT_BY_VERSION 块不得引用当前内容/含 Ember id：${live}`)
  }
  const v6LiteralStart = hostSource.indexOf('const V6_DESTINATION_IDS')
  const v7LiteralStart = hostSource.indexOf('const V7_DESTINATION_IDS')
  assert.ok(v6LiteralStart >= 0 && v7LiteralStart > v6LiteralStart, '应能定位 V6_* 字面量集合')
  const v6LiteralEnd = hostSource.indexOf('// v7（3C-12 冻结）', v6LiteralStart)
  assert.ok(v6LiteralEnd > v6LiteralStart && v6LiteralEnd <= v7LiteralStart, '应能定位 V6_* 字面量集合结尾')
  const v6LiteralBlock = hostSource.slice(v6LiteralStart, v6LiteralEnd)
  for (const live of ['DESTINATION_ORDER', 'UPGRADE_ORDER', 'DISCOVERIES', 'Object.keys(CROPS)', 'V5_DESTINATION_IDS', 'ember-spring']) {
    assert.equal(v6LiteralBlock.includes(live), false, `V6_* 冻结集合不得引用当前规则/含 Ember id：${live}`)
  }
  assert.match(v6LiteralBlock, /V6_CROP_IDS = new Set\(\['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass', 'rainbud'\]\)/, 'v6 作物集合为 7 种字面量')

  // v7 字面量冻结：5/25/40/7，也不引用 live 数组（v8 新增不会静默放宽 v7）。
  const v7ContentBlockEnd = hostSource.indexOf('  8: Object.freeze({', v7ContentBlockStart)
  assert.ok(v7ContentBlockEnd > v7ContentBlockStart, '应能定位 CONTENT_BY_VERSION[7] 字面量块')
  const v7ContentBlock = hostSource.slice(v7ContentBlockStart, v7ContentBlockEnd)
  assert.match(v7ContentBlock, /\bmaxPlots: 16,/, 'v7 maxPlots 应为字面量 16')
  assert.match(v7ContentBlock, /\bplotsLength: 16,/, 'v7 plotsLength 应为字面量 16')
  for (const live of ['MAX_PLOT_COUNT', 'CROP_ORDER', 'UPGRADE_ORDER', 'DISCOVERIES', 'CROPS']) {
    assert.equal(v7ContentBlock.includes(live), false, `v7 的 CONTENT_BY_VERSION 块不得引用当前内容：${live}`)
  }
  const v7SetStart = hostSource.indexOf('const V7_DESTINATION_IDS')
  const v7SetEnd = hostSource.indexOf('// v8（3D-04 当前）', v7SetStart)
  assert.ok(v7SetStart >= 0 && v7SetEnd > v7SetStart, '应能定位 V7_* 字面量集合')
  const v7SetBlock = hostSource.slice(v7SetStart, v7SetEnd)
  for (const live of ['DESTINATION_ORDER', 'UPGRADE_ORDER', 'DISCOVERIES', 'Object.keys(CROPS)', 'V6_DESTINATION_IDS', 'V5_DESTINATION_IDS']) {
    assert.equal(v7SetBlock.includes(live), false, `V7_* 集合不得引用当前规则/旧版本集合：${live}`)
  }
  assert.match(v7SetBlock, /V7_CROP_IDS = new Set\(\['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass', 'rainbud'\]\)/, 'v7 作物集合为 7 种字面量')

  // v8 当前字面量：7/27/64/7，同样不得引用 live 数组（下一版冻结时直接复制 v8 常量）。
  const v8ContentBlockStart = hostSource.indexOf('  8: Object.freeze({')
  const v8ContentBlockEnd = hostSource.indexOf('\n})', v8ContentBlockStart)
  assert.ok(v8ContentBlockStart > v7ContentBlockStart && v8ContentBlockEnd > v8ContentBlockStart, '应能定位 CONTENT_BY_VERSION[8] 字面量块')
  const v8ContentBlock = hostSource.slice(v8ContentBlockStart, v8ContentBlockEnd)
  assert.match(v8ContentBlock, /\bmaxPlots: 16,/, 'v8 maxPlots 应为字面量 16')
  assert.match(v8ContentBlock, /\bplotsLength: 16,/, 'v8 plotsLength 应为字面量 16')
  for (const live of ['MAX_PLOT_COUNT', 'CROP_ORDER', 'UPGRADE_ORDER', 'DISCOVERIES', 'CROPS']) {
    assert.equal(v8ContentBlock.includes(live), false, `v8 的 CONTENT_BY_VERSION 块不得引用当前内容：${live}`)
  }
  const v8SetStart = hostSource.indexOf('const V8_DESTINATION_IDS')
  const v8SetEnd = hostSource.indexOf('const CONTENT_BY_VERSION', v8SetStart)
  assert.ok(v8SetStart >= 0 && v8SetEnd > v8SetStart, '应能定位 V8_* 字面量集合')
  const v8SetBlock = hostSource.slice(v8SetStart, v8SetEnd)
  for (const live of ['DESTINATION_ORDER', 'UPGRADE_ORDER', 'DISCOVERIES', 'Object.keys(CROPS)', 'V7_DESTINATION_IDS', 'V6_DESTINATION_IDS', 'V5_DESTINATION_IDS']) {
    assert.equal(v8SetBlock.includes(live), false, `V8_* 集合不得引用当前规则/旧版本集合：${live}`)
  }
  assert.match(v8SetBlock, /V8_CROP_IDS = new Set\(\['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass', 'rainbud'\]\)/, 'v8 作物集合为 7 种字面量')
  assert.match(v8SetBlock, /'saltmirror-flats'/, 'V8_* 集合应含 saltmirror-flats 字面量')
  assert.match(v8SetBlock, /'highmoor'/, 'V8_* 集合应含 highmoor 字面量')

  // v4（3A）内容集是字面量冻结：不存在的未来 id 不得被接受，防止后续阶段泄漏进 v4。
  const v4 = makeV4State(T0)
  assert.equal(T.isValidStateV4(v4), true)
  const v4FutureCases = [
    ['未来发现 wickholm-cape-09', state => {
      state.world.discoveries['wickholm-cape-09'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['未来升级 plot-17', state => { state.world.purchasedUpgrades.push('plot-17') }],
    ['未来升级 deco-windmill', state => { state.world.purchasedUpgrades.push('deco-windmill') }],
    ['未来作物 orchid', state => { state.world.unlockedCrops.push('orchid') }],
    ['未来升级 rainbud', state => { state.world.purchasedUpgrades.push('rainbud') }],
    ['未来作物 rainbud（解锁）', state => { state.world.unlockedCrops.push('rainbud') }],
    ['未来作物 rainbud（地块）', state => { state.world.plots[2].cropId = 'rainbud' }],
    ['未来作物 rainbud（历史收获）', state => { state.history[0].harvest[0].cropId = 'rainbud' }],
    ['未来作物 rainbud（报告收获）', state => { state.pendingReport.events[0].harvest[0].cropId = 'rainbud' }],
    ['未来目的地 moon-harbor', state => { state.world.unlockedDestinations.push('moon-harbor') }],
    ['未来会话目的地 moon-harbor', state => { state.session.destinationId = 'moon-harbor' }],
    ['未来历史收获 orchid', state => { state.history[0].harvest[0].cropId = 'orchid' }],
    ['未来历史发现 wickholm-cape-09', state => {
      state.history[0].discoveries[0] = { ...state.history[0].discoveries[0], id: 'wickholm-cape-09', title: '未来' }
    }],
    ['顶层 friends 标志', state => { state.friends = true }],
    ['顶层 mail 字段', state => { state.mail = { replies: [], nextReplyAt: null } }],
  ]
  for (const [label, mutate] of v4FutureCases) rejectV4(label, v4, mutate)

  // v8 当前校验拒绝未来内容 id；v5 冻结检查器还必须拒绝 rainbud（其集合仅 4/23/32/6）。
  const current = makeMailState(2)
  const v5Base = makeV5MailState(2)
  const v5ContentBase = makeV5State(T0)
  const futureCases = [
    ['未来发现 wickholm-cape-09', state => {
      state.world.discoveries['wickholm-cape-09'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['未来升级 plot-17', state => { state.world.purchasedUpgrades.push('plot-17') }],
    ['未来作物 orchid', state => { state.world.unlockedCrops.push('orchid') }],
    ['未来目的地 moon-harbor', state => { state.world.lastDestinationId = 'moon-harbor' }],
    ['未来发现 saltmirror-flats-13', state => {
      state.world.discoveries['saltmirror-flats-13'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['未来发现 highmoor-13', state => {
      state.world.discoveries['highmoor-13'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['未来升级 plot-18', state => { state.world.purchasedUpgrades.push('plot-18') }],
    ['未来路线 route-unknown', state => { state.world.purchasedUpgrades.push('route-unknown') }],
  ]
  for (const [label, mutate] of futureCases) {
    rejectCurrent(`v8 ${label}`, current, mutate)
    rejectV5(`v5 ${label}`, v5Base, mutate)
  }
  const rainbudCases = [
    ['解锁雨前笋', state => { state.world.unlockedCrops.push('rainbud') }],
    ['购买雨前笋种子', state => { state.world.purchasedUpgrades.push('rainbud') }],
    ['地块 cropId 为雨前笋', state => { state.world.plots[2].cropId = 'rainbud' }],
    ['地块 lastCropId 为雨前笋', state => { state.world.plots[2].lastCropId = 'rainbud' }],
    ['历史收获含雨前笋', state => { state.history[0].harvest[0].cropId = 'rainbud' }],
    ['报告收获含雨前笋', state => { state.pendingReport.events[0].harvest[0].cropId = 'rainbud' }],
  ]
  for (const [label, mutate] of rainbudCases) {
    rejectV5(`v5 ${label}`, v5ContentBase, mutate)
  }
  // v6 接受真正合法的雨前笋内容
  const rainbudLive = structuredClone(current)
  rainbudLive.world.unlockedCrops.push('rainbud')
  rainbudLive.world.purchasedUpgrades.push('rainbud')
  rainbudLive.world.plots[2] = { cropId: 'rainbud', growthMs: 0, lastCropId: 'rainbud' }
  assert.equal(T.isValidStateV8(rainbudLive), true)
  assert.equal(T.isValidStateV5(rainbudLive), false)
  assert.equal(T.validateAndMigrateState(rainbudLive).ok, true)
  // v6 中雨前笋相关 id 也必须来自对应字段的集合（种子升级不能冒充已解锁作物等）
  rejectCurrent('v7 unlockedCrops 不能放升级 id rainbud 之外的未知值', rainbudLive, state => { state.world.unlockedCrops.push('rainbud-seeds') })
  // 注：rainbud 同时是合法作物 id 与合法升级 id；两者相互独立由结构约束。

  // 派生完成/未读状态不得持久化：顶层、mail、回复项三层都用字段名明确拒绝。
  for (const key of ['friends', 'completed', 'seen', 'unread', 'unlocked', 'metCompanions', 'mailSeenKey', 'lastMailSeenAt']) {
    rejectCurrent(`v7 顶层不得持久化 ${key}`, current, state => { state[key] = true })
    rejectV5(`v5 顶层不得持久化 ${key}`, v5Base, state => { state[key] = true })
  }
  for (const key of ['seen', 'unread', 'friends', 'completed', 'unlocked', 'progress', 'rewards', 'reward']) {
    rejectCurrent(`mail 不得持久化 ${key}`, current, state => { state.mail[key] = true })
  }
  rejectCurrent('回复项不得复制 letterId', current, state => { state.mail.replies[0].letterId = 'axi-1' })
  rejectCurrent('回复项不得存选项字母', current, state => { state.mail.replies[0].option = 'a' })
  rejectCurrent('回复项不得存 seen', current, state => { state.mail.replies[0].seen = true })
  rejectCurrent('回复项不得存奖励', current, state => { state.mail.replies[0].rewards = [] })
  // 世界/设置也不得出现邮件派生状态或奖励字段（3B 不改 settings/world 形状）。
  for (const key of ['friends', 'completed', 'seen', 'unread', 'mail', 'seenLetters']) {
    rejectCurrent(`world 不得新增 ${key}`, current, state => { state.world[key] = true })
  }
  for (const key of ['mailUnread', 'lastMailSeenAt', 'mailFriends', 'mailRewards']) {
    rejectCurrent(`settings 不得新增 ${key}`, current, state => { state.settings[key] = true })
  }
  rejectCurrent('顶层不得新增奖励', current, state => { state.rewards = [] })
  rejectCurrent('world 不得新增奖励', current, state => { state.world.rewards = [] })

  // 引擎真实写入后：mail 只有两个键，回复项只有两个键，state 中不存在任何派生标志键。
  const live = engine.createInitialState(T0)
  live.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.deepEqual(engine.replyMail(live, T0, { letterId: 'axi-1', replyId: 'axi-1-a' }), { ok: true })
  assert.deepEqual(Object.keys(live.mail).sort(), ['nextReplyAt', 'replies'])
  assert.deepEqual(Object.keys(live.mail.replies[0]).sort(), ['replyId', 'sentAt'])
  const allKeys = new Set()
  const stack = [live]
  while (stack.length > 0) {
    const value = stack.pop()
    if (!value || typeof value !== 'object') continue
    if (Array.isArray(value)) {
      for (const item of value) if (item && typeof item === 'object') stack.push(item)
      continue
    }
    for (const [key, child] of Object.entries(value)) {
      allKeys.add(key)
      if (child && typeof child === 'object') stack.push(child)
    }
  }
  for (const forbidden of [
    'friends', 'completed', 'seen', 'unread', 'unlocked', 'metCompanions',
    'mailSeenKey', 'lastMailSeenAt', 'rewards', 'reward',
  ]) {
    assert.equal(allKeys.has(forbidden), false, `回信后的 state 不应出现持久化派生键：${forbidden}`)
  }
  const liveJson = JSON.stringify(live)
  for (const text of ['有地址的信', '窗台上的第二只杯子', '没有船的日子', '多出来的一下', '给岛上的朋友', '阿汐留页', 'axi-keepsake']) {
    assert.equal(liveJson.includes(text), false, `state 不应持久化信件文本：${text}`)
  }
  assert.equal(T.isValidStateV8(live), true)
  assert.equal(T.isValidStateV5(live), false)
  const liveV5 = structuredClone(live)
  delete liveV5.settings.musicTrack
  delete liveV5.settings.musicVolume
  liveV5.schemaVersion = 5
  assert.equal(T.isValidStateV5(liveV5), true, '去掉版本号与 v8 音乐设置差异后的同形状状态在 v5 也有效（v5 冻结仍自洽）')
})

// ---------------------------------------------------------------------------
// 35. 3B 集成：v4 已见 08 启动迁移 → 立即回信 → 8h 边界 → 导出/导入 → 重载
// ---------------------------------------------------------------------------

test('35. 3B 集成：v4 已见 08 启动迁移后立即回信；8h 到点边界、导出/导入、重载均持久', async () => {
  const fixedNow = Date.UTC(2026, 11, 23, 6, 0, 0)
  const delay = MAIL_REPLY_DELAY_MS
  const v4 = makeV4State(fixedNow)
  v4.session = null
  v4.expedition = null
  v4.lastSettledAt = fixedNow
  v4.world.plots = v4.world.plots.map(() => ({ ...EMPTY_PLOT }))
  assert.equal(T.isValidStateV4(v4), true)
  assert.ok(v4.world.discoveries['wickholm-cape-08'], 'v4 fixture 应已遇见阿汐')
  let exported

  await withProfile(async ({ dataDir }) => {
    writeJsonFile(join(dataDir, 'state.json'), v4)
    const host = createHost({
      now: () => fixedNow,
      saveState: (state, options) => T.saveState(state, options),
    })

    // 启动迁移：先写 state.v4-* 安全副本（= 迁移前旧档），主档为 v6 且只多空 mail。
    const copies = listFiles(dataDir, /^state\.v4-.*\.json$/)
    assert.equal(copies.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, copies[0]), 'utf8')), v4)
    const migrated = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.deepEqual(migrated, {
      ...v4,
      schemaVersion: 8,
      mail: { replies: [], nextReplyAt: null },
      settings: { ...v4.settings, musicTrack: 'off', musicVolume: 0.25 },
    })

    // 08 已见 → 迁移后第 1 封立即可读，无初始等待；不推进任何时间即可回信。
    let snap = (await getSnapshot(host)).json.snapshot
    assert.equal(snap.state.schemaVersion, 8)
    assert.equal(snap.derived.mail.currentLetterId, 'axi-1')
    assert.equal(snap.derived.mail.waiting, false)
    assert.equal(snap.derived.mail.nextReplyAt, null)
    let res = await postAction(host, { type: 'replyMail', letterId: 'axi-1', replyId: 'axi-1-b' })
    assert.equal(res.response.status, 200)
    assert.deepEqual(res.json.snapshot.state.mail, {
      replies: [{ replyId: 'axi-1-b', sentAt: fixedNow }],
      nextReplyAt: fixedNow + delay,
    })
    assert.deepEqual(res.json.snapshot.derived.mail.deliveredLetterIds, ['axi-1'])
    assert.equal(res.json.snapshot.derived.mail.waiting, true)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8')), res.json.snapshot.state)
    // 迁移安全副本保持原样，不被后续保存覆盖。
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, copies[0]), 'utf8')), v4)

    exported = (await getExport(host)).json
    assert.equal(exported.format, 'focus-world-save')
    assert.equal(exported.state.schemaVersion, 8)
    assert.deepEqual(exported.state, res.json.snapshot.state)
    assert.equal(T.validateImportEnvelope(exported).ok, true)

    // 重开同一 profile（仍是 8h 内）：v5 直接加载，不写迁移安全副本，回信仍在。
    const reopened = createHost({
      now: () => fixedNow,
      saveState: (state, options) => T.saveState(state, options),
    })
    snap = (await getSnapshot(reopened)).json.snapshot
    assert.equal(snap.state.mail.replies.length, 1)
    assert.equal(snap.state.mail.replies[0].replyId, 'axi-1-b')
    assert.equal(snap.derived.mail.waiting, true)
    assert.equal(listFiles(dataDir, /^state\.v4-.*\.json$/).length, 1, 'v5 重开不应再写迁移安全副本')
    assert.equal(listFiles(dataDir, /^state\.v5-.*\.json$/).length, 0)
  })

  // 干净 profile 在恰好 nextReplyAt 时导入：第 2 封可用（含等号），回信后下一等待重新起算 8h。
  const boundary = fixedNow + delay
  await withProfile(async ({ dataDir }) => {
    const host = createHost({
      now: () => boundary,
      saveState: (state, options) => T.saveState(state, options),
    })
    const imported = await postImportText(host, JSON.stringify(exported))
    assert.equal(imported.response.status, 200)
    assert.equal(imported.json.snapshot.state.mail.replies.length, 1)
    assert.equal(imported.json.snapshot.derived.mail.currentLetterId, 'axi-2')
    assert.equal(imported.json.snapshot.derived.mail.waiting, false)
    assert.equal(imported.json.snapshot.derived.mail.nextReplyAt, boundary)
    assert.deepEqual(
      imported.json.snapshot.state.mail,
      exported.state.mail,
      '导入不应改写已寄回信与 nextReplyAt',
    )

    const res = await postAction(host, { type: 'replyMail', letterId: 'axi-2', replyId: 'axi-2-b' })
    assert.equal(res.response.status, 200)
    assert.deepEqual(res.json.snapshot.state.mail, {
      replies: [
        { replyId: 'axi-1-b', sentAt: fixedNow },
        { replyId: 'axi-2-b', sentAt: boundary },
      ],
      nextReplyAt: boundary + delay,
    })
    assert.equal(res.json.snapshot.derived.mail.waiting, true)

    // 同 profile 重载：两条回复与新的 nextReplyAt 均持久。
    const reopened = createHost({
      now: () => boundary,
      saveState: (state, options) => T.saveState(state, options),
    })
    const snap = (await getSnapshot(reopened)).json.snapshot
    assert.equal(snap.state.mail.replies.length, 2)
    assert.equal(snap.state.mail.replies[1].sentAt, boundary)
    assert.equal(snap.state.mail.nextReplyAt, boundary + delay)
    assert.equal(snap.derived.mail.waiting, true)
    assert.equal(listFiles(dataDir, /^state\.v4-.*\.json$/).length, 0)
  })
})
test('36. 3C-01 光影与灯火资产：6 个 560×260 SVG 的尺寸/预算/静态安全/路由', async () => {
  assert.deepEqual(Object.keys(SCENE_LIGHT_BUDGETS).sort(), [
    'island-glow-lantern.svg', 'island-glow-lights.svg',
    'island-light-afternoon.svg', 'island-light-dusk.svg',
    'island-light-morning.svg', 'island-light-night.svg',
  ])
  let total = 0
  let lightTotal = 0
  let glowTotal = 0
  for (const [name, spec] of Object.entries(SCENE_LIGHT_BUDGETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空文件`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assertSafeFlatSvg(name, source)
    if (name.startsWith('island-light-')) lightTotal += bytes.length
    else glowTotal += bytes.length
    total += bytes.length
  }
  assert.ok(lightTotal <= 12 * 1024, `4 张光幕合计 ${lightTotal} B 应 ≤12 KiB`)
  assert.ok(glowTotal <= 6 * 1024, `2 张光晕合计 ${glowTotal} B 应 ≤6 KiB`)
  assert.ok(total <= 18 * 1024, `6 张光影合计 ${total} B 应 ≤18 KiB`)

  await withProfile(async () => {
    const host = createHost()
    for (const name of Object.keys(SCENE_LIGHT_BUDGETS)) {
      const { source } = readAssetContract(name)
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8', `${name} MIME`)
      assert.equal(res.response.headers.get('cache-control'), 'no-store', `${name} 缓存头`)
      assert.equal(res.text, source, `${name} 路由应返回与磁盘一致的 SVG`)
    }
    for (const name of ['island-light-dawn.svg', 'island-glow-lantern.png', 'island-light-night.svg.bak']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记资产应 404：${name}`)
    }
  })
})
test('37. 3C-02 近郊林径邮片：8 张 240×160 SVG 的预算/静态安全/普通稀有底色/路由', async () => {
  assert.deepEqual(Object.keys(NEAR_FOREST_ART_BUDGETS).sort(), Array.from({ length: 8 }, (_, index) => `discovery-near-forest-0${index + 1}.svg`))
  const nearItems = DISCOVERIES.filter(item => item.destinationId === 'near-forest')
  assert.equal(nearItems.length, 8)
  assert.deepEqual(nearItems.filter(item => item.rarity === 'rare').map(item => item.id), ['near-forest-07', 'near-forest-08'])
  let total = 0
  const byRarity = { common: [], rare: [] }
  for (const [name, spec] of Object.entries(NEAR_FOREST_ART_BUDGETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空文件`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assertSafeFlatSvg(name, source)
    total += bytes.length
    const firstRect = source.replace(/<!--[\s\S]*?-->/g, '').match(/<rect\b[^>]*\bfill="#[0-9a-fA-F]{3,6}"[^>]*>/)
    assert.ok(firstRect, `${name} 应有填色 rect`)
    for (const [attr, value] of [['x', '0'], ['y', '0'], ['width', '240'], ['height', '160']]) {
      assert.match(firstRect[0], new RegExp(`\\b${attr}="${value}"`), `${name} 的首个填色 rect 应是 240×160 整幅底场`)
    }
    const item = nearItems.find(discovery => discovery.art === name)
    assert.ok(item, `${name} 应有对应的发现数据`)
    byRarity[item.rarity].push(firstRectFill(source))
  }
  assert.ok(total <= 120 * 1024, `8 张近郊林径邮片合计 ${total} B 应 ≤120 KiB`)
  assert.equal(byRarity.common.length, 6, '近郊林径应为 6 张普通邮片')
  assert.equal(byRarity.rare.length, 2, '近郊林径应为 2 张稀有邮片')
  assert.equal(new Set(byRarity.common).size, 1, '近郊林径 6 张普通邮片应共用同一雾纸底色')
  assert.equal(new Set(byRarity.rare).size, 1, '近郊林径 2 张稀有邮片应共用同一暮蓝底色')
  assert.equal([...new Set(byRarity.common)][0], '#eef0e3')
  assert.equal([...new Set(byRarity.rare)][0], '#2c4050')

  // 数据引用：3C-02 近郊林径 art 保持不变；3C-05 后旧 24 全部已有 art（final 全部 32/32 在 test 40）。
  const nearArt = DISCOVERIES.filter(item => item.destinationId === 'near-forest').map(item => item.art)
  assert.deepEqual(nearArt, Object.keys(NEAR_FOREST_ART_BUDGETS))
  for (const item of DISCOVERIES.filter(discovery => discovery.destinationId === 'firefly-marsh')) {
    assert.equal(item.art, `discovery-firefly-marsh-${item.id.slice(-2)}.svg`, `3C-05 后应在 art 中：${item.id}`)
  }

  await withProfile(async () => {
    const host = createHost()
    for (const name of Object.keys(NEAR_FOREST_ART_BUDGETS)) {
      const { source } = readAssetContract(name)
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8', `${name} MIME`)
      assert.equal(res.response.headers.get('cache-control'), 'no-store', `${name} 缓存头`)
      assert.equal(res.text, source, `${name} 路由应返回与磁盘一致的 SVG`)
    }
    for (const name of ['discovery-near-forest-09.svg', 'discovery-near-forest-00.svg', 'discovery-windbell-01.svg']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记资产应 404：${name}`)
    }
  })
})
test('38. 3C-03 四季底图/特征/天气：10 张 560×260 SVG 的尺寸/预算/静态安全/家族总预算/路由', async () => {
  const wave1Names = Object.keys(SCENE_WAVE1_BUDGETS).sort()
  const sceneFamily = [...Object.keys(SCENE_LIGHT_BUDGETS), ...wave1Names].sort()
  assert.equal(wave1Names.length, 10)
  assert.equal(sceneFamily.length, 16)
  assert.equal(new Set(sceneFamily).size, 16, '场景家族应恰为 16 个不同文件')
  assert.deepEqual(wave1Names, [
    'island-base-autumn.svg', 'island-base-spring.svg', 'island-base-summer.svg', 'island-base-winter.svg',
    'island-feature-autumn.svg', 'island-feature-spring.svg', 'island-feature-summer.svg', 'island-feature-winter.svg',
    'island-weather-rain.svg', 'island-weather-snow.svg',
  ])

  const totals = { base: 0, feature: 0, weather: 0 }
  for (const [name, spec] of Object.entries(SCENE_WAVE1_BUDGETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空文件`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assertSafeFlatSvg(name, source)
    const rectTags = [...source.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<rect\b[^>]*>/g)].map(match => match[0])
    if (spec.role === 'base') {
      assert.ok(firstRectFill(source), `${name} 应有不透明底场 rect`)
      assert.ok(
        rectTags.some(tag => /\bx="0"/.test(tag) && /\by="0"/.test(tag) && /\bwidth="560"/.test(tag) && /\bheight="260"/.test(tag)),
        `${name} 的首个不透明 rect 应是整幅 560×260 底场`,
      )
    } else {
      assert.equal(
        rectTags.some(tag => /\bwidth="560"/.test(tag) && /\bheight="260"/.test(tag)),
        false,
        `${name} 是透明叠层，不应有整幅 560×260 rect 背景`,
      )
    }
    totals[spec.role] += bytes.length
  }
  assert.ok(totals.base <= 112 * 1024, `4 张季节底图合计 ${totals.base} B 应 ≤112 KiB`)
  assert.ok(totals.feature <= 16 * 1024, `4 张季节特征合计 ${totals.feature} B 应 ≤16 KiB`)
  assert.ok(totals.weather <= 6 * 1024, `2 张天气叠层合计 ${totals.weather} B 应 ≤6 KiB`)
  const bytesOf = name => readAssetContract(name).bytes.length
  const oldSceneBytes = Object.keys(SCENE_LIGHT_BUDGETS).reduce((sum, name) => sum + bytesOf(name), 0)
  const familyBytes = oldSceneBytes + totals.base + totals.feature + totals.weather
  assert.equal(familyBytes, sceneFamily.reduce((sum, name) => sum + bytesOf(name), 0))
  assert.ok(familyBytes <= 152 * 1024, `16 张场景家族合计 ${familyBytes} B 应 ≤152 KiB`)
  assert.ok(familyBytes <= 120 * 1024, `16 张场景家族合计 ${familyBytes} B 应达 ≤120 KiB 目标`)
  // 最大活动路径：冬夜 + 雪 + 已购灯 = base + feature + light + weather + lights + lantern（6 张，不预载其它季节）。
  const maxActiveNames = [
    'island-base-winter.svg', 'island-feature-winter.svg', 'island-light-night.svg',
    'island-weather-snow.svg', 'island-glow-lights.svg', 'island-glow-lantern.svg',
  ]
  const maxActiveBytes = maxActiveNames.reduce((sum, name) => sum + bytesOf(name), 0)
  assert.ok(maxActiveBytes <= 44 * 1024, `最大活动路径 ${maxActiveBytes} B 应 ≤44 KiB`)

  await withProfile(async () => {
    const host = createHost()
    for (const name of wave1Names) {
      const { source } = readAssetContract(name)
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8', `${name} MIME`)
      assert.equal(res.response.headers.get('cache-control'), 'no-store', `${name} 缓存头`)
      assert.equal(res.text, source, `${name} 路由应返回与磁盘一致的 SVG`)
    }
    for (const name of ['island-base-spring.png', 'island-feature-summer.png', 'island-weather-fog.svg', 'island-base-winter.svg.bak']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记资产应 404：${name}`)
    }
  })
})
test('39. 3C-04 风铃谷邮片：8 张 240×160 SVG 的预算/静态安全/普通稀有底色/数据映射/路由', async () => {
  assert.deepEqual(Object.keys(WINDBELL_ART_BUDGETS).sort(), Array.from({ length: 8 }, (_, index) => `discovery-windbell-valley-0${index + 1}.svg`))
  const windbellItems = DISCOVERIES.filter(item => item.destinationId === 'windbell-valley')
  assert.equal(windbellItems.length, 8)
  assert.deepEqual(windbellItems.filter(item => item.rarity === 'rare').map(item => item.id), ['windbell-valley-07', 'windbell-valley-08'])
  let total = 0
  const byRarity = { common: [], rare: [] }
  for (const [name, spec] of Object.entries(WINDBELL_ART_BUDGETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空文件`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assertSafeFlatSvg(name, source)
    total += bytes.length
    const rectTags = [...source.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<rect\b[^>]*>/g)].map(match => match[0])
    const firstRect = rectTags.find(tag => /\bfill="#[0-9a-fA-F]{3,6}"/.test(tag))
    assert.ok(firstRect, `${name} 应有填色 rect`)
    for (const [attr, value] of [['x', '0'], ['y', '0'], ['width', '240'], ['height', '160']]) {
      assert.match(firstRect, new RegExp(`\\b${attr}="${value}"`), `${name} 的首个填色 rect 应是 240×160 整幅底场`)
    }
    assert.equal(firstRectFill(source), firstRect.match(/\bfill="(#[0-9a-fA-F]{3,6})"/)[1].toLowerCase())
    const item = windbellItems.find(discovery => discovery.art === name)
    assert.ok(item, `${name} 应有对应的风铃谷发现数据`)
    byRarity[item.rarity].push(firstRectFill(source))
  }
  assert.ok(total <= 120 * 1024, `8 张风铃谷邮片合计 ${total} B 应 ≤120 KiB`)
  assert.equal(byRarity.common.length, 6, '风铃谷应为 6 张普通邮片')
  assert.equal(byRarity.rare.length, 2, '风铃谷应为 2 张稀有邮片')
  assert.equal(new Set(byRarity.common).size, 1, '风铃谷 6 张普通邮片应共用同一燕麦风纸底色')
  assert.equal(new Set(byRarity.rare).size, 1, '风铃谷 2 张稀有邮片应共用同一暮蓝底色')
  assert.equal([...new Set(byRarity.common)][0], '#f4efe1')
  assert.equal([...new Set(byRarity.rare)][0], '#31465b')

  // 数据引用：3C-05 后旧 24 全部有 art（近郊 8 + 风铃谷 8 + 萤火 8）；32/32 的最终断言在 test 40。
  const oldItems = DISCOVERIES.filter(item => OLD_DISCOVERY_IDS.includes(item.id))
  const artOld = oldItems.filter(item => item.art !== undefined).map(item => item.id)
  assert.equal(artOld.length, 24)
  assert.deepEqual(
    artOld,
    [
      ...Array.from({ length: 8 }, (_, index) => `near-forest-0${index + 1}`),
      ...Array.from({ length: 8 }, (_, index) => `windbell-valley-0${index + 1}`),
      ...Array.from({ length: 8 }, (_, index) => `firefly-marsh-0${index + 1}`),
    ],
  )
  for (const item of DISCOVERIES.filter(discovery => discovery.destinationId === 'firefly-marsh')) {
    assert.equal(item.art, `discovery-firefly-marsh-${item.id.slice(-2)}.svg`, `3C-05 后 ${item.id} 应有 art`)
  }

  await withProfile(async () => {
    const host = createHost()
    for (const name of Object.keys(WINDBELL_ART_BUDGETS)) {
      const { source } = readAssetContract(name)
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8', `${name} MIME`)
      assert.equal(res.response.headers.get('cache-control'), 'no-store', `${name} 缓存头`)
      assert.equal(res.text, source, `${name} 路由应返回与磁盘一致的 SVG`)
    }
    for (const name of ['discovery-windbell-valley-09.svg', 'discovery-windbell-01.svg']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记资产/非本批短名应 404：${name}`)
    }
  })
})
test('40. 3C-05 萤火湿地邮片：8 张 240×160 SVG 的预算/静态安全/普通稀有底色/映射/路由；3D-04 当前 64/64 全 art', async () => {
  assert.deepEqual(Object.keys(FIREFLY_ART_BUDGETS).sort(), Array.from({ length: 8 }, (_, index) => `discovery-firefly-marsh-0${index + 1}.svg`))
  const fireflyItems = DISCOVERIES.filter(item => item.destinationId === 'firefly-marsh')
  assert.equal(fireflyItems.length, 8)
  assert.deepEqual(fireflyItems.filter(item => item.rarity === 'rare').map(item => item.id), ['firefly-marsh-07', 'firefly-marsh-08'])
  let total = 0
  const byRarity = { common: [], rare: [] }
  for (const [name, spec] of Object.entries(FIREFLY_ART_BUDGETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空文件`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assertSafeFlatSvg(name, source)
    total += bytes.length
    const rectTags = [...source.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<rect\b[^>]*>/g)].map(match => match[0])
    const firstRect = rectTags.find(tag => /\bfill="#[0-9a-fA-F]{3,6}"/.test(tag))
    assert.ok(firstRect, `${name} 应有填色 rect`)
    for (const [attr, value] of [['x', '0'], ['y', '0'], ['width', '240'], ['height', '160']]) {
      assert.match(firstRect, new RegExp(`\\b${attr}="${value}"`), `${name} 的首个填色 rect 应是 240×160 整幅底场`)
    }
    const item = fireflyItems.find(discovery => discovery.art === name)
    assert.ok(item, `${name} 应有对应的萤火湿地发现数据`)
    byRarity[item.rarity].push(firstRectFill(source))
  }
  assert.ok(total <= 120 * 1024, `8 张萤火湿地邮片合计 ${total} B 应 ≤120 KiB`)
  assert.equal(byRarity.common.length, 6, '萤火湿地应为 6 张普通邮片')
  assert.equal(byRarity.rare.length, 2, '萤火湿地应为 2 张稀有邮片')
  assert.equal(new Set(byRarity.common).size, 1, '萤火湿地 6 张普通邮片应共用同一芦苇雾纸底色')
  assert.equal(new Set(byRarity.rare).size, 1, '萤火湿地 2 张稀有邮片应共用同一暮蓝底色')
  assert.equal([...new Set(byRarity.common)][0], '#e8efe5')
  assert.equal([...new Set(byRarity.rare)][0], '#1f3344')

  // 3C-12 当前：旧 24 + Wickholm 8 + Ember Spring 8 = 全部 40 条发现均有合法 art；
  // 本测试会检查新 10 个资产是否已由美术阶段落盘（缺文件属预期 pending，不创建占位）。
  assert.equal(DISCOVERIES.length, 64)
  const withArt = DISCOVERIES.filter(item => typeof item.art === 'string')
  assert.equal(withArt.length, 64, '3D-04 后 64/64 发现都应有 art')
  for (const item of DISCOVERIES) {
    assert.match(item.art, /^discovery-[a-z0-9-]+\.svg$/, `${item.id} art 名应合法`)
    assert.ok(T.resolveAsset(item.art), `${item.id} art 应指向存在的资产：${item.art}`)
    const { bytes } = readAssetContract(item.art)
    assert.ok(bytes.length > 0, `${item.art} 不应为空`)
  }
  for (const item of fireflyItems) {
    assert.equal(item.art, `discovery-firefly-marsh-${item.id.slice(-2)}.svg`, `3C-05 art 应匹配编号：${item.id}`)
    assert.equal('companionId' in item, false, `萤火湿地不应有 companionId：${item.id}`)
  }

  await withProfile(async () => {
    const host = createHost()
    for (const name of Object.keys(FIREFLY_ART_BUDGETS)) {
      const { source } = readAssetContract(name)
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8', `${name} MIME`)
      assert.equal(res.response.headers.get('cache-control'), 'no-store', `${name} 缓存头`)
      assert.equal(res.text, source, `${name} 路由应返回与磁盘一致的 SVG`)
    }
    for (const name of ['discovery-firefly-marsh-09.svg', 'discovery-firefly-01.svg', 'discovery-firefly-marsh-01.svg.bak']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记资产/短名别名应 404：${name}`)
    }
  })
})
test('41. 3C-06 阿汐小像与留页饰带：2 张新资产尺寸/预算/静态安全/独立清单/路由；两枚 mail-* 字节未改', async () => {
  const NEW_ART = {
    'portrait-axi.svg': { width: 96, height: 96, maxBytes: 4 * 1024 },
    'letter-keepsake-band.svg': { width: 320, height: 48, maxBytes: 3.5 * 1024 },
  }
  const assetDir = new URL('../assets/', import.meta.url)
  // 新美术不用 mail-* 前缀：两枚 3B 文具仍是唯一的 mail-* 文件。
  assert.deepEqual(
    readdirSync(assetDir).filter(name => /^mail-/.test(name)).sort(),
    ['mail-postmark.svg', 'mail-seal.svg'],
    '3C-06 不应新增或改名任何 mail-* 文件',
  )
  for (const name of Object.keys(NEW_ART)) assert.ok(existsSync(new URL(name, assetDir)), `${name} 应存在`)
  for (const alias of ['mail-portrait-axi.svg', 'mail-keepsake-band.svg', 'mail-stamp-cup.svg', 'letter-stamp-cup.svg', 'portrait-axi-01.svg']) {
    assert.equal(existsSync(new URL(alias, assetDir)), false, `不应存在别名/可选杯印：${alias}`)
  }
  // 3B 两枚文具字节哈希冻结（MAIL_ASSETS 不变、资产不动）。
  assert.equal(createHash('sha256').update(readFileSync(new URL('mail-seal.svg', assetDir))).digest('hex'), '589ac978f78bbc8a126c5032fed0b5f4a344bb466ef9b85837d35993a4ce3ade')
  assert.equal(createHash('sha256').update(readFileSync(new URL('mail-postmark.svg', assetDir))).digest('hex'), '70f8b8ad594a0fd3eb910af99607b1376efbd082d935434261b6eafed4b7399a')

  let total = 0
  for (const [name, spec] of Object.entries(NEW_ART)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    total += bytes.length
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assert.equal(root.role, 'img')
    assert.ok((root['aria-label'] || '').trim().length > 0, `${name} 应有描述性中文 aria-label`)
    assertSafeFlatSvg(name, source)
    assert.doesNotMatch(source, /<text\b|<tspan\b/i, `${name} 不应烘焙文字`)
    assert.doesNotMatch(source, /<style\b|\bclass=/i, `${name} 不应含样式表或 class`)
    assert.equal(source.includes('mail-'), false, `${name} 不应引用 mail-* 旧资产`)
  }
  assert.ok(total <= 10 * 1024, `3C-06 核心美术合计 ${total} B 应 ≤10 KiB`)

  await withProfile(async () => {
    const host = createHost()
    for (const name of Object.keys(NEW_ART)) {
      const { bytes, source } = readAssetContract(name)
      assert.equal(T.assetContentType(name), 'image/svg+xml; charset=utf-8')
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8')
      assert.equal(res.response.headers.get('cache-control'), 'no-store')
      assert.equal(res.text, source)
      assert.equal(Buffer.byteLength(res.text, 'utf8'), bytes.length)
    }
    for (const name of ['mail-portrait-axi.svg', 'mail-keepsake-band.svg', 'mail-stamp-cup.svg', 'letter-stamp-cup.svg', 'portrait-axi.svg.bak', 'letter-keepsake-band-01.svg']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记别名/可选杯印应 404：${name}`)
    }
  })
})

test('42. 3C-07 田地季节 decal：4 张 96×72 SVG 的尺寸/预算/静态安全/透明底/路由', async () => {
  const NEW_ART = {
    'plot-season-spring.svg': { width: 96, height: 72, maxBytes: 1.5 * 1024 },
    'plot-season-summer.svg': { width: 96, height: 72, maxBytes: 1.5 * 1024 },
    'plot-season-autumn.svg': { width: 96, height: 72, maxBytes: 1.5 * 1024 },
    'plot-season-winter.svg': { width: 96, height: 72, maxBytes: 1.5 * 1024 },
  }
  const assetDir = new URL('../assets/', import.meta.url)
  assert.deepEqual(
    readdirSync(assetDir).filter(name => /^plot-season-/.test(name)).sort(),
    Object.keys(NEW_ART).sort(),
    '3C-07 应恰有 4 张 plot-season 资产，无别名/第五张',
  )
  let total = 0
  for (const [name, spec] of Object.entries(NEW_ART)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    total += bytes.length
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assert.equal(root.role, 'img')
    assert.ok((root['aria-label'] || '').trim().length > 0, `${name} 应有描述性中文 aria-label`)
    assertSafeFlatSvg(name, source)
    assert.doesNotMatch(source, /<text\b|<tspan\b/i, `${name} 不应烘焙文字`)
    assert.doesNotMatch(source, /<style\b|\bclass=/i, `${name} 不应含样式表或 class`)
    const rectTags = [...source.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<rect\b[^>]*>/g)].map(match => match[0])
    assert.equal(
      rectTags.some(tag => /\bwidth="96"/.test(tag) && /\bheight="72"/.test(tag)),
      false,
      `${name} 不应有整幅 96×72 不透明底（透明 decal 叠在 plot-empty 上）`,
    )
  }
  assert.ok(total <= 6 * 1024, `4 张田地季节 decal 合计 ${total} B 应 ≤6 KiB`)

  await withProfile(async () => {
    const host = createHost()
    for (const name of Object.keys(NEW_ART)) {
      const { bytes, source } = readAssetContract(name)
      assert.equal(T.assetContentType(name), 'image/svg+xml; charset=utf-8')
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8')
      assert.equal(res.response.headers.get('cache-control'), 'no-store')
      assert.equal(res.text, source)
      assert.equal(Buffer.byteLength(res.text, 'utf8'), bytes.length)
    }
    for (const name of ['plot-season-rain.svg', 'plot-season-spring.png', 'plot-season-winter.svg.bak', 'plot-season-spring-01.svg']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记别名应 404：${name}`)
    }
  })
})

test('43. 3C-08 云舟季节姿态：3 张 160×96 SVG 的尺寸/预算/静态安全/透明底/路由；旧 5 枚鲸鱼字节冻结', async () => {
  const NEW_ART = {
    'whale-rain.svg': { width: 160, height: 96, maxBytes: 6.5 * 1024 },
    'whale-snow.svg': { width: 160, height: 96, maxBytes: 6.5 * 1024 },
    'whale-hush.svg': { width: 160, height: 96, maxBytes: 6.5 * 1024 },
  }
  const assetDir = new URL('../assets/', import.meta.url)
  const allWhales = readdirSync(assetDir).filter(name => /^whale-.*\.svg$/.test(name)).sort()
  assert.deepEqual(
    allWhales,
    [
      ...Object.keys(OLD_WHALE_ASSETS), 'whale-hail.svg', ...Object.keys(NEW_ART), 'whale-ember.svg',
      'whale-saltmirror.svg', 'whale-highmoor.svg',
    ].sort(),
    '3D-04 起应有 11 枚 whale SVG（旧 5 + 季节 3 + whale-ember + 两枚区域页到达姿态）；无 wind/第四枚',
  )
  for (const [name, spec] of Object.entries(OLD_WHALE_ASSETS)) {
    assert.equal(sha256Hex(readFileSync(new URL(name, assetDir))), spec.sha256, `旧 2B 鲸鱼字节应冻结：${name}`)
  }
  assert.equal(
    sha256Hex(readFileSync(new URL('whale-hail.svg', assetDir))),
    '6b5344ba93fb4c894f0394221c5b1efe0c4b1e5a1faf0133aa2c2bf2534b60cb',
    '旧 3A whale-hail 字节应冻结',
  )
  let total = 0
  for (const [name, spec] of Object.entries(NEW_ART)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    total += bytes.length
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assert.equal(root.role, 'img')
    assert.match(root['aria-label'] || '', /云舟/, `${name} 应有描述云舟的中文 aria-label`)
    assertSafeFlatSvg(name, source)
    assert.doesNotMatch(source, /<text\b|<tspan\b/i, `${name} 不应烘焙文字`)
    assert.doesNotMatch(source, /<style\b|\bclass=/i, `${name} 不应含样式表或 class`)
    const rectTags = [...source.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<rect\b[^>]*>/g)].map(match => match[0])
    assert.equal(
      rectTags.some(tag => /\bwidth="160"/.test(tag) && /\bheight="96"/.test(tag)),
      false,
      `${name} 应保持透明背景（无满画布 160×96 rect）`,
    )
  }
  assert.ok(total <= 19.5 * 1024, `3 张季节鲸鱼合计 ${total} B 应 ≤19.5 KiB`)

  await withProfile(async () => {
    const host = createHost()
    for (const name of Object.keys(NEW_ART)) {
      const { bytes, source } = readAssetContract(name)
      assert.equal(T.assetContentType(name), 'image/svg+xml; charset=utf-8')
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8')
      assert.equal(res.response.headers.get('cache-control'), 'no-store')
      assert.equal(res.text, source)
      assert.equal(Buffer.byteLength(res.text, 'utf8'), bytes.length)
    }
    for (const name of ['whale-wind.svg', 'whale-rain.png', 'whale-hush.svg.bak', 'whale-rain-01.svg', 'whale-snowstorm.svg']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记别名/第四枚应 404：${name}`)
    }
  })
})

test('44. 3C-09 雨前笋三阶段 SVG：48×48、单张 ≤5 KiB / 合计 ≤15 KiB、静态安全、中文 aria-label、路由一致；旧 18 张字节冻结', async () => {
  assert.deepEqual(Object.keys(RAINBUD_ART_BUDGETS).sort(), [
    'crop-rainbud-ripe.svg', 'crop-rainbud-seed.svg', 'crop-rainbud-young.svg',
  ])
  let total = 0
  const sources = new Map()
  for (const [name, spec] of Object.entries(RAINBUD_ART_BUDGETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空文件`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, '0 0 48 48', `${name} viewBox`)
    assert.equal(root.role, 'img', `${name} 根元素应带 role="img"`)
    assert.match(root['aria-label'] || '', /[\u4e00-\u9fff]/, `${name} aria-label 应为中文可读描述`)
    assertSafeFlatSvg(name, source)
    total += bytes.length
    sources.set(name, source)
  }
  assert.ok(total <= 15 * 1024, `3 张雨前笋合计 ${total} B 应 ≤15 KiB`)

  // 资产目录：crop-*.svg 恰为 旧 18 + 新 3；无别名/多余 crop-rainbud-* 文件
  const assetsDir = dirname(T.resolveAsset('crop-sprout-seed.svg'))
  const cropFiles = listFiles(assetsDir, /^crop-.*\.svg$/)
  assert.equal(cropFiles.length, 21)
  assert.deepEqual(cropFiles, [...Object.keys(OLD_CROP_ASSET_SHA256), ...Object.keys(RAINBUD_ART_BUDGETS)].sort())
  assert.deepEqual(listFiles(assetsDir, /^crop-rainbud-/), Object.keys(RAINBUD_ART_BUDGETS).sort())

  // 旧 6 种作物 × 3 阶段 18 张字节冻结（SHA-256）且仍通过静态安全校验
  assert.equal(Object.keys(OLD_CROP_ASSET_SHA256).length, 18)
  for (const [name, expected] of Object.entries(OLD_CROP_ASSET_SHA256)) {
    const file = T.resolveAsset(name)
    assert.ok(file, `${name} 应仍存在`)
    const bytes = readFileSync(file)
    assert.equal(sha256Hex(bytes), expected, `${name} 字节必须保持不变`)
    assertSafeFlatSvg(name, bytes.toString('utf8'))
  }

  await withProfile(async () => {
    const host = createHost()
    for (const [name, source] of sources) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应可由资产路由返回`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8', `${name} MIME`)
      assert.equal(res.response.headers.get('cache-control'), 'no-store', `${name} 缓存头`)
      assert.equal(res.text, source, `${name} 路由应返回与磁盘一致的 SVG`)
      assert.equal(sha256Hex(Buffer.from(res.text, 'utf8')), sha256Hex(readFileSync(T.resolveAsset(name))), `${name} 路由字节 SHA-256`)
    }
    for (const name of ['crop-rainbud-frost.svg', 'crop-rainbud-seed.png', 'crop-rainbud-seed.svg.bak']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记资产应 404：${name}`)
    }
  })
})

test('45. 3C-09 Host 集成：雨前笋解锁/购买/种植/自动补种/收获经 action 路由，导出导入保留；v6 导入迁移 v8', async () => {
  const start = T0
  await withProfile(async () => {
    let now = start
    const host = createHost({ now: () => now, saveState: (state, options) => T.saveState(state, options) })
    const seeded = engine.createInitialState(start)
    seeded.world.coins = 500
    seeded.onboardingDone = true
    const importedSeed = await postImportText(host, JSON.stringify(T.buildExportEnvelope(seeded, start)))
    assert.equal(importedSeed.response.status, 200)
    assert.equal(importedSeed.json.snapshot.state.world.coins, 500)
    assert.equal(importedSeed.json.snapshot.state.schemaVersion, 8)

    // 未拥有 star：雨前笋 upgrade-locked，不扣款、不解锁
    let res = await postAction(host, { type: 'buyUpgrade', upgradeId: 'rainbud' })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'upgrade-locked')
    res = await getSnapshot(host)
    assert.equal(res.json.snapshot.state.world.coins, 500)
    assert.equal(res.json.snapshot.state.world.unlockedCrops.includes('rainbud'), false)

    res = await postAction(host, { type: 'buyUpgrade', upgradeId: 'star' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.world.coins, 380)
    res = await postAction(host, { type: 'buyUpgrade', upgradeId: 'rainbud' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.world.coins, 280)
    assert.deepEqual(res.json.snapshot.state.world.unlockedCrops, ['sprout', 'gold', 'star', 'rainbud'])
    assert.deepEqual(res.json.snapshot.state.world.purchasedUpgrades, ['star', 'rainbud'])
    // 拥有但尚未手动种植：2/3 空地补晨芽，不自动播雨前笋
    let preview = res.json.snapshot.derived.startPreview
    assert.equal(preview.plantings.some(item => item.cropId === 'rainbud'), false)
    assert.deepEqual(preview.plantings, [
      { plotIndex: 2, cropId: 'sprout', seedCost: 5 },
      { plotIndex: 3, cropId: 'sprout', seedCost: 5 },
    ])

    // 手动种 2 号地：扣 10，写入 cropId/lastCropId
    res = await postAction(host, { type: 'plant', plotIndex: 2, cropId: 'rainbud' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.world.coins, 270)
    assert.deepEqual(res.json.snapshot.state.world.plots[2], { cropId: 'rainbud', growthMs: 0, lastCropId: 'rainbud' })
    assert.deepEqual(Object.keys(res.json.snapshot.state.mail).sort(), ['nextReplyAt', 'replies'])

    // 25 分钟专注：开盘自动补 3 号地晨芽（扣 5）；雨前笋 15 分钟成熟封顶，结束时只收一次 34。
    res = await postAction(host, { type: 'startFocus', minutes: 25 })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.result.planted, 1)
    assert.equal(res.json.snapshot.state.world.coins, 265)
    assert.equal(res.json.snapshot.state.world.plots[3].cropId, 'sprout')
    now = start + 25 * MIN
    res = await getSnapshot(host)
    let snapshot = res.json.snapshot
    assert.equal(snapshot.state.session.kind, 'break')
    assert.equal(snapshot.state.world.stats.totalHarvestGold, 70)
    assert.deepEqual(snapshot.state.history[0].harvest, [
      { cropId: 'sprout', name: '晨芽', count: 3, gold: 36 },
      { cropId: 'rainbud', name: '雨前笋', count: 1, gold: 34 },
    ])
    assert.equal(snapshot.state.history[0].harvestGold, 70)
    assert.equal(snapshot.state.history[0].status, 'completed')
    assert.deepEqual(snapshot.state.world.plots.slice(0, 4).map(plot => plot.lastCropId), ['sprout', 'sprout', 'rainbud', 'sprout'])
    // 收获后 2 号地 lastCropId 仍为 rainbud；自动补种预览出现雨前笋、无 rareFallbacks。
    preview = snapshot.derived.startPreview
    assert.equal(preview.enabled, true)
    assert.deepEqual(preview.plantings, [
      { plotIndex: 0, cropId: 'sprout', seedCost: 5 },
      { plotIndex: 1, cropId: 'sprout', seedCost: 5 },
      { plotIndex: 2, cropId: 'rainbud', seedCost: 10 },
      { plotIndex: 3, cropId: 'sprout', seedCost: 5 },
    ])
    assert.equal(preview.costGold, 25)
    assert.deepEqual(preview.rareFallbacks, [])
    const coinsAfterHarvest = snapshot.state.world.coins
    assert.equal(coinsAfterHarvest, 265 + 70 + snapshot.state.history[0].duplicateGold)

    // 跳过休息 → 下一轮自动补种真实种下雨前笋（再扣 25）
    res = await postAction(host, { type: 'skipBreak' })
    assert.equal(res.response.status, 200)
    res = await postAction(host, { type: 'startFocus', minutes: 25 })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.result.planted, 4)
    snapshot = res.json.snapshot
    assert.equal(snapshot.state.world.coins, coinsAfterHarvest - 25)
    assert.deepEqual(snapshot.state.world.plots.slice(0, 4).map(plot => plot.cropId), ['sprout', 'sprout', 'rainbud', 'sprout'])
    assert.equal(snapshot.state.world.plots[2].growthMs, 0)

    // 导出 v6：保留雨前笋解锁/升级/地块；再导入完整恢复
    const exported = (await getExport(host)).json
    assert.equal(exported.state.schemaVersion, 8)
    assert.equal(exported.formatVersion, 1)
    assert.equal(exported.appVersion, '0.3.2')
    assert.equal(exported.appVersion, T.APP_VERSION)
    assert.ok(exported.state.world.unlockedCrops.includes('rainbud'))
    assert.ok(exported.state.world.purchasedUpgrades.includes('rainbud'))
    assert.equal(exported.state.world.plots[2].cropId, 'rainbud')
    const reimported = await postImportText(host, JSON.stringify(exported))
    assert.equal(reimported.response.status, 200)
    assert.deepEqual(reimported.json.snapshot.state, exported.state)

    // v5 存档导入路由：迁移为 v8，不改用户数据，不授予雨前笋，补音乐默认值
    const v5 = toV5(engine.createInitialState(start))
    v5.world.coins = 500
    v5.lastSettledAt = now
    const v5Imported = await postImportText(host, JSON.stringify(T.buildExportEnvelope(v5, start)))
    assert.equal(v5Imported.response.status, 200)
    assert.equal(v5Imported.json.snapshot.state.schemaVersion, 8)
    assert.deepEqual(v5Imported.json.snapshot.state, {
      ...v5,
      schemaVersion: 8,
      settings: { ...v5.settings, musicTrack: 'off', musicVolume: 0.25 },
    })
    assert.equal(v5Imported.json.snapshot.state.world.unlockedCrops.includes('rainbud'), false)
    assert.equal(v5Imported.json.snapshot.state.world.purchasedUpgrades.includes('rainbud'), false)

    // 未知 v9 导入拒绝且不改当前存档
    const before = (await getExport(host)).json
    const tooNew = { ...structuredClone(before), state: { ...structuredClone(before.state), schemaVersion: 9 } }
    const rejected = await postImportText(host, JSON.stringify(tooNew))
    assert.equal(rejected.response.status, 400)
    assert.equal(rejected.json.error.code, 'invalid-import')
    assert.deepEqual((await getExport(host)).json.state, before.state)
  })
})


// ---------------------------------------------------------------------------
// 68–69. 3C-12 schema v7：v6 冻结拒绝 Ember；v7 接受；导入 1–7 / 拒绝 8
// ---------------------------------------------------------------------------

test('68. 3C-12 冻结边界：v6 拒绝 Ember Spring；v7 接受合法 Ember 状态与邮件保留；v6 仍接受 rainbud', () => {
  const v6 = makeV6State(T0)
  assert.equal(T.isValidStateV6(v6), true)
  assert.equal(T.isValidStateV7(v6), false)
  const emberCases = [
    ['unlockedDestinations 含 ember-spring', state => { state.world.unlockedDestinations.push('ember-spring') }],
    ['lastDestinationId 为 ember-spring', state => { state.world.lastDestinationId = 'ember-spring' }],
    ['purchasedUpgrades 含 ember-spring', state => { state.world.purchasedUpgrades.push('ember-spring') }],
    ['discoveries 含 ember-spring-01', state => {
      state.world.discoveries['ember-spring-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['session.destinationId 为 ember-spring', state => { state.session.destinationId = 'ember-spring' }],
    ['expedition.destinationId 为 ember-spring', state => { state.expedition.destinationId = 'ember-spring' }],
    ['history[0].destinationId 为 ember-spring', state => { state.history[0].destinationId = 'ember-spring' }],
    ['history[0].discoveries[0].id 为 ember-spring-01', state => {
      state.history[0].discoveries[0] = {
        ...state.history[0].discoveries[0], id: 'ember-spring-01', title: '白气先到', rarity: 'common',
      }
    }],
    ['pendingReport.events[0].destinationId 为 ember-spring', state => {
      state.pendingReport.events[0].destinationId = 'ember-spring'
      state.pendingReport.events[0].destinationName = '暖泉坳'
    }],
    ['pendingReport.events[0].discoveries[0].id 为 ember-spring-01', state => {
      state.pendingReport.events[0].discoveries[0] = {
        ...state.pendingReport.events[0].discoveries[0],
        id: 'ember-spring-01', title: '白气先到', text: '……', rarity: 'common', destinationId: 'ember-spring',
      }
    }],
  ]
  for (const [label, mutate] of emberCases) rejectV6(label, v6, mutate)
  for (const [label, mutate] of emberCases) {
    const state = structuredClone(v6)
    mutate(state)
    assert.equal(T.isValidStateV7(state), false, `v7 也不接受残缺/无效的 Ember 状态：${label}`)
  }

  // v6 → v8：保留非空 mail、coins、地块、升级、发现、历史、报告；不赠 Ember/Saltmirror/Highmoor 内容；只补音乐默认值。
  const mailV6 = toV6(makeMailState(3, T0))
  assert.equal(T.isValidStateV6(mailV6), true)
  assert.equal(mailV6.mail.replies.length, 3)
  const migratedMail = T.validateAndMigrateState(mailV6)
  assert.equal(migratedMail.ok, true)
  assert.equal(migratedMail.migratedFrom, 6)
  assert.equal(migratedMail.state.schemaVersion, 8)
  assert.deepEqual(migratedMail.state.mail, mailV6.mail)
  assert.deepEqual(migratedMail.state.world, mailV6.world)
  assert.deepEqual(migratedMail.state.history, mailV6.history)
  assert.deepEqual(migratedMail.state.pendingReport, mailV6.pendingReport)
  assert.deepEqual(migratedMail.state.settings, {
    ...mailV6.settings,
    musicTrack: 'off',
    musicVolume: 0.25,
  })
  assert.equal(Object.keys(migratedMail.state.settings).length, 15)
  assert.equal(migratedMail.state.world.unlockedDestinations.includes('saltmirror-flats'), false)
  assert.equal(migratedMail.state.world.unlockedDestinations.includes('highmoor'), false)
  assert.equal(T.isValidStateV8(migratedMail.state), true)

  // v6 仍接受 rainbud（3C-09 内容），v5 仍拒绝。
  const rainV6 = makeV6State(T0)
  rainV6.world.unlockedCrops.push('rainbud')
  rainV6.world.purchasedUpgrades.push('rainbud')
  rainV6.world.plots[2] = { cropId: 'rainbud', growthMs: 0, lastCropId: 'rainbud' }
  assert.equal(T.isValidStateV6(rainV6), true)
  assert.equal(T.isValidStateV5(rainV6), false)
  assert.equal(T.validateAndMigrateState(rainV6).ok, true)

  // v7 接受真实、完整的 Ember 状态（目的地/路线/发现/在途会话/历史/报告），但仍保持 v7 形状（13 项设置）。
  const ember = toV7(engine.createInitialState(T0))
  assert.equal(T.isValidStateV7(ember), true)
  ember.world.coins = 600
  ember.world.unlockedDestinations.push('ember-spring')
  ember.world.purchasedUpgrades.push('ember-spring')
  ember.world.discoveries['ember-spring-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(T.isValidStateV7(ember), true)
  assert.equal(T.isValidStateV6(ember), false)
  assert.equal(T.isValidStateV8(ember), false, 'v8 校验器不接受缺音乐设置的 v7 状态')
  assert.deepEqual(engine.startFocus(ember, T0, { minutes: 25, destinationId: 'ember-spring' }), { ok: true, planted: 2 })
  assert.equal(ember.session.destinationId, 'ember-spring')
  assert.equal(ember.expedition.destinationId, 'ember-spring')
  assert.equal(T.isValidStateV7(ember), true)
  assert.equal(T.isValidStateV6(ember), false)
  engine.settle(ember, T0 + 25 * MIN)
  assert.equal(ember.history[0].destinationId, 'ember-spring')
  assert.equal(ember.pendingReport.events[0].destinationId, 'ember-spring')
  assert.ok(ember.history[0].discoveries.some(item => item.id.startsWith('ember-spring-')))
  assert.equal(T.isValidStateV7(ember), true)
  assert.equal(T.isValidStateV6(ember), false)
  assert.equal(engine.getMailView(ember, T0).unlocked, false)
  const migratedEmber = T.validateAndMigrateState(ember)
  assert.equal(migratedEmber.ok, true)
  assert.equal(migratedEmber.migratedFrom, 7)
  assert.equal(migratedEmber.state.schemaVersion, 8)
  assert.equal(T.isValidStateV8(migratedEmber.state), true)
  assert.deepEqual(migratedEmber.state.history, ember.history)
  assert.deepEqual(migratedEmber.state.pendingReport, ember.pendingReport)
  assert.deepEqual(migratedEmber.state.world, ember.world)
  assert.deepEqual(migratedEmber.state.settings, {
    ...ember.settings,
    musicTrack: 'off',
    musicVolume: 0.25,
  })
  assert.equal(T.isValidStateV7(migratedEmber.state), false)
})

test('69. 3D-04 导入 1–8 全部接受（v1–v7→v8，v8 identity）；v9/0/非数字拒绝；导出 envelope 的 state 为 v8', () => {
  const fixtures = [
    [1, makeV1State(T0)], [2, makeV2State(T0)], [3, makeV3State(T0)],
    [4, makeV4State(T0)], [5, makeV5State(T0)], [6, makeV6State(T0)], [7, makeV7State(T0)],
  ]
  for (const [version, state] of fixtures) {
    const envelope = T.buildExportEnvelope(state, T0)
    const result = T.validateImportEnvelope(envelope)
    assert.equal(result.ok, true, `v${version} 导入应接受`)
    assert.equal(result.migratedFrom, version)
    assert.equal(result.state.schemaVersion, 8)
    assert.notEqual(result.state, state)
    assert.equal(T.isValidStateV8(result.state), true)
    assert.equal(Object.keys(result.state.settings).length, 15)
    assert.equal(result.state.settings.musicTrack, 'off')
    assert.equal(result.state.settings.musicVolume, 0.25)
  }
  const v7State = makeV7State(T0)
  const migratedV7 = T.validateImportEnvelope(T.buildExportEnvelope(v7State, T0))
  assert.deepEqual(migratedV7.state, {
    ...v7State,
    schemaVersion: 8,
    settings: { ...v7State.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  const current = engine.createInitialState(T0)
  const envelope = T.buildExportEnvelope(current, T0)
  assert.equal(envelope.format, 'focus-world-save')
  assert.equal(envelope.formatVersion, 1)
  assert.equal(envelope.appVersion, '0.3.2')
  assert.equal(envelope.state.schemaVersion, 8)
  const identity = T.validateImportEnvelope(envelope)
  assert.equal(identity.ok, true)
  assert.equal(identity.migratedFrom, 8)
  assert.equal(identity.state.schemaVersion, 8)
  assert.deepEqual(identity.state, current)
  assert.notEqual(identity.state, current)

  for (const version of [9, 10, 0, -1, 1.5, '7', '8', '9', null, undefined]) {
    const bad = { ...envelope, state: { ...structuredClone(current), schemaVersion: version } }
    assert.deepEqual(T.validateImportEnvelope(bad), { ok: false, error: 'invalid-import' }, `v${String(version)} 应拒绝`)
  }
  const missingVersion = structuredClone(current)
  delete missingVersion.schemaVersion
  assert.equal(T.validateImportEnvelope({ ...envelope, state: missingVersion }).ok, false)
})

// 70–71. 3C-12 Ember Spring 美术契约（G0 m1 延后项）与资产路由
// ---------------------------------------------------------------------------

test('70. 3C-12 Ember Spring 美术：场景 560×260 ≤56 KiB、8 邮片 240×160（常见≤12 / 稀有≤16，批≤128 KiB）、鲸鱼 160×96 ≤6.5 KiB、总≤191 KiB、哈希/静态安全/中文 aria', () => {
  const BUDGETS = {
    'region-ember-spring.svg': { width: 560, height: 260, maxBytes: 56 * 1024, sha256: 'abe0410d6371e1c0a4f1fe058545dd72d649258122e6c1a760b408d3ac81b497' },
    'whale-ember.svg': { width: 160, height: 96, maxBytes: 6.5 * 1024, sha256: 'df7c80f1ea65f2f29ada9881fef6aad0fdfc9581a2ac45b3b31a36c36b652d23' },
    'discovery-ember-01.svg': { width: 240, height: 160, maxBytes: 12 * 1024, sha256: '0a600061cffae42423820c2fdff463d0fcfd660a2bafae99f4243be0b40e5e94' },
    'discovery-ember-02.svg': { width: 240, height: 160, maxBytes: 12 * 1024, sha256: 'd0a7d9fba4e5dea90c0653b1f0f600c12475988064d3033ab2b0739fe40d716d' },
    'discovery-ember-03.svg': { width: 240, height: 160, maxBytes: 12 * 1024, sha256: '2cb8aa74acb4689cf37ffeb6c2f52c8f5999e401c5ffeb0c90c09aa7cb45095b' },
    'discovery-ember-04.svg': { width: 240, height: 160, maxBytes: 12 * 1024, sha256: '9659bff4493bf89e30845f5e461a6dbebd29e45a1eb548978a5ed216a64a73c2' },
    'discovery-ember-05.svg': { width: 240, height: 160, maxBytes: 12 * 1024, sha256: 'ccb80382ced0c4322705ef20475451f2229e9415beb43747be50429e3b704d5d' },
    'discovery-ember-06.svg': { width: 240, height: 160, maxBytes: 12 * 1024, sha256: 'f914738c1f480c6438e70eb88b4e405fb4ede26d7bd129afac912d45895218e8' },
    'discovery-ember-07.svg': { width: 240, height: 160, maxBytes: 16 * 1024, sha256: 'c32f79a5c69418f6798c170632c597d45d8e28c9654ba2db042f3b89d2ea6bc8' },
    'discovery-ember-08.svg': { width: 240, height: 160, maxBytes: 16 * 1024, sha256: 'ae3b03fdb68b686f635166f20b1b93252bcd274a21054829de448a10d9b75667' },
  }
  assert.equal(Object.keys(BUDGETS).length, 10)
  assert.deepEqual(
    Object.keys(BUDGETS).sort(),
    ['region-ember-spring.svg', 'whale-ember.svg', ...Array.from({ length: 8 }, (_, i) => `discovery-ember-0${i + 1}.svg`)].sort(),
  )
  // All 10 files are actually referenced by data / the region map (no unused art, no data gaps).
  const referenced = new Set([DESTINATIONS['ember-spring'].art, 'whale-ember.svg'])
  for (const item of DISCOVERIES.filter(item => item.destinationId === 'ember-spring')) referenced.add(item.art)
  assert.deepEqual([...referenced].sort(), Object.keys(BUDGETS).sort())

  let total = 0
  let cardTotal = 0
  const commonFills = new Set()
  const rareFills = new Set()
  for (const [name, spec] of Object.entries(BUDGETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空文件`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    assert.equal(sha256Hex(bytes), spec.sha256, `${name} 的 G2 冻结 SHA-256 应保持`)
    total += bytes.length
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assert.equal(root.role, 'img', `${name} 根元素应带 role="img"`)
    assert.match(root['aria-label'] || '', /[\u4e00-\u9fff]/, `${name} aria-label 应为中文可读`)
    assertSafeFlatSvg(name, source)
    assert.doesNotMatch(source, /<text\b|<tspan\b|<style\b|\bclass=/i, `${name} 不应烘焙文字/样式/class`)
    if (name.startsWith('discovery-ember-')) {
      cardTotal += bytes.length
      const isRare = name === 'discovery-ember-07.svg' || name === 'discovery-ember-08.svg'
      ;(isRare ? rareFills : commonFills).add(firstRectFill(source))
    }
  }
  // 总预算：10 张合计 79,636 B ≤ 191 KiB；8 张邮片 48,838 B ≤ 128 KiB。
  assert.equal(total, 79636)
  assert.equal(cardTotal, 48838)
  assert.ok(total <= 191 * 1024, `10 张合计 ${total} B 应 ≤191 KiB`)
  assert.ok(cardTotal <= 128 * 1024, `8 张邮片合计 ${cardTotal} B 应 ≤128 KiB`)
  // 6 张常见邮片共用蒸汽奶油纸 #F4E9D6，2 张稀有共用窑褐 #372B28（内容 §1.3/§4.2）。
  assert.equal(commonFills.size, 1)
  assert.equal(rareFills.size, 1)
  assert.equal([...commonFills][0], '#f4e9d6')
  assert.equal([...rareFills][0], '#372b28')
  const sceneRoot = parseSvgRootAttributes(readAssetContract('region-ember-spring.svg').source)
  assert.match(sceneRoot['aria-label'], /暖泉坳/)
  const whaleRoot = parseSvgRootAttributes(readAssetContract('whale-ember.svg').source)
  assert.match(whaleRoot['aria-label'], /云舟/)
  // scene 与 whale 不含嵌入图片/脚本/文字等静态危险内容（assertSafeFlatSvg 已逐项检查）。
  assert.doesNotMatch(readAssetContract('region-ember-spring.svg').source, /<image\b|href\s*=|whale-|discovery-ember-/i)

  // 旧 3A 资产与文案未被动过（既有 3A 哈希/文案测试仍单独运行；此处直接复核关键字节和文案）。
  assert.equal(
    sha256Hex(readAssetContract('region-wickholm-cape.svg').bytes),
    '14846f454be5510f07b98faf4e4214cc8ff7d0f2765d8153838a29e60d8c9322',
    '旧 Wickholm 场景哈希不变',
  )
  assert.equal(
    sha256Hex(readAssetContract('whale-hail.svg').bytes),
    '6b5344ba93fb4c894f0394221c5b1efe0c4b1e5a1faf0133aa2c2bf2534b60cb',
    '旧 whale-hail 哈希不变',
  )
  assert.equal(DESTINATIONS['wickholm-cape'].blurb, '海雾里的岬角：潮水在石阶上留痕，灯还亮着。')
  assert.equal(DISCOVERIES.find(item => item.id === 'wickholm-cape-08').title, '守灯的人')
})

test('71. 3C-12 Ember Spring 资产路由：10 文件 200 / SVG MIME / no-store / 字节一致；别名、未登记与缺文件 404', async () => {
  const NAMES = ['region-ember-spring.svg', 'whale-ember.svg', ...Array.from({ length: 8 }, (_, i) => `discovery-ember-0${i + 1}.svg`)]
  await withProfile(async () => {
    const host = createHost()
    for (const name of NAMES) {
      const { bytes, source } = readAssetContract(name)
      assert.equal(T.assetContentType(name), 'image/svg+xml; charset=utf-8')
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8', `${name} MIME`)
      assert.equal(res.response.headers.get('cache-control'), 'no-store', `${name} 缓存头`)
      assert.equal(res.text, source, `${name} 路由应返回与磁盘一致的 SVG`)
      assert.equal(Buffer.byteLength(res.text, 'utf8'), bytes.length)
      assert.equal(sha256Hex(Buffer.from(res.text, 'utf8')), sha256Hex(bytes))
    }
    for (const name of [
      'discovery-ember-09.svg', 'discovery-ember-00.svg', 'discovery-ember-1.svg',
      'region-ember.svg', 'region-ember-spring-old.svg', 'whale-ember-2.svg',
      'discovery-ember-01.svg.bak', 'discovery-ember-01.png', '..\\index.js',
    ]) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记别名/缺文件应 404：${name}`)
    }
  })
})

test('N8 导入/校验：正常整数金币接受；手编小数金币在状态与导入 envelope 中都被拒绝', () => {
  const state = engine.createInitialState(T0)
  assert.equal(T.validateAndMigrateState(state).ok, true)
  const fractional = structuredClone(state)
  fractional.world.coins = 0.30000000000000004
  assert.equal(T.validateAndMigrateState(fractional).ok, false)
  const envelope = T.buildExportEnvelope(fractional, T0)
  const result = T.validateImportEnvelope(envelope)
  assert.equal(result.ok, false)
  assert.equal(result.error, 'invalid-import')
  const validEnvelope = T.buildExportEnvelope(state, T0)
  assert.equal(T.validateImportEnvelope(validEnvelope).ok, true)
})

// === 3D-04 host tests (v8, frozen v7, assets) ===

test('72. 3D-04 v7 冻结拒绝 Saltmirror/Highmoor 与音乐设置；v8 接受新内容、15 项设置并校验音乐枚举/范围', () => {
  const v7 = makeV7State(T0)
  assert.equal(T.isValidStateV7(v7), true)
  assert.equal(T.isValidStateV8(v7), false)

  const v7NewCases = [
    ['unlockedDestinations 含 saltmirror-flats', state => { state.world.unlockedDestinations.push('saltmirror-flats') }],
    ['unlockedDestinations 含 highmoor', state => { state.world.unlockedDestinations.push('highmoor') }],
    ['lastDestinationId 为 saltmirror-flats', state => { state.world.lastDestinationId = 'saltmirror-flats' }],
    ['lastDestinationId 为 highmoor', state => { state.world.lastDestinationId = 'highmoor' }],
    ['purchasedUpgrades 含 saltmirror-flats', state => { state.world.purchasedUpgrades.push('saltmirror-flats') }],
    ['purchasedUpgrades 含 highmoor', state => { state.world.purchasedUpgrades.push('highmoor') }],
    ['discoveries 含 saltmirror-flats-01', state => {
      state.world.discoveries['saltmirror-flats-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['discoveries 含 highmoor-12', state => {
      state.world.discoveries['highmoor-12'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    }],
    ['session.destinationId 为 saltmirror-flats', state => { state.session.destinationId = 'saltmirror-flats' }],
    ['expedition.destinationId 为 highmoor', state => { state.expedition.destinationId = 'highmoor' }],
    ['history[0].destinationId 为 saltmirror-flats', state => { state.history[0].destinationId = 'saltmirror-flats' }],
    ['history[0].discoveries[0] 为 highmoor-01', state => {
      state.history[0].discoveries[0] = {
        ...state.history[0].discoveries[0], id: 'highmoor-01', title: '云梯', rarity: 'common',
      }
    }],
    ['pendingReport.events[0].destinationId 为 highmoor', state => {
      state.pendingReport.events[0].destinationId = 'highmoor'
      state.pendingReport.events[0].destinationName = '云上坪'
    }],
    ['pendingReport.events[0].discoveries[0] 为 saltmirror-flats-01', state => {
      state.pendingReport.events[0].discoveries[0] = {
        ...state.pendingReport.events[0].discoveries[0],
        id: 'saltmirror-flats-01', title: '天空在脚下', text: '……', rarity: 'common', destinationId: 'saltmirror-flats',
      }
    }],
    ['settings 加 musicTrack（v7 只允许 13 键）', state => { state.settings.musicTrack = 'off' }],
    ['settings 加 musicVolume（v7 只允许 13 键）', state => { state.settings.musicVolume = 0.25 }],
    ['settings 加两个音乐键', state => { state.settings.musicTrack = 'off'; state.settings.musicVolume = 0.25 }],
  ]
  for (const [label, mutate] of v7NewCases) rejectV7(label, v7, mutate)
  for (const [label, mutate] of v7NewCases) {
    const state = structuredClone(v7)
    mutate(state)
    assert.equal(T.isValidStateV8(state), false, `v8 也不接受仅改 schemaVersion 的残缺状态：${label}`)
  }
  // v1–v7 的设置键集保持冻结（v1 6 键、v2 12 键含可选 capsuleDock、v3–v7 13 键），均不得接受音乐键。
  for (const [version, makeState, validate] of [
    [1, makeV1State, T.isValidStateV1],
    [2, makeV2State, T.isValidStateV2],
    [3, makeV3State, T.isValidStateV3],
    [4, makeV4State, T.isValidStateV4],
    [5, makeV5State, T.isValidStateV5],
    [6, makeV6State, T.isValidStateV6],
    [7, makeV7State, T.isValidStateV7],
  ]) {
    const base = makeState(T0)
    assert.equal(validate(base), true, `v${version} 原形状有效`)
    for (const [key, value] of [['musicTrack', 'off'], ['musicVolume', 0.25]]) {
      const state = structuredClone(base)
      state.settings[key] = value
      assert.equal(validate(state), false, `v${version} 应拒绝设置 ${key}`)
      assert.equal(T.validateAndMigrateState(state).ok, false, `v${version} + ${key} 不得被迁移放行`)
    }
  }

  // v8：新目的地 / 新路线 / 新发现（含 24 条全量）都通过。
  const v8 = engine.createInitialState(T0)
  assert.equal(v8.schemaVersion, 8)
  assert.equal(Object.keys(v8.settings).length, 15)
  assert.equal(T.isValidStateV8(v8), true)
  assert.equal(T.isValidStateV7(v8), false)
  const withNew = structuredClone(v8)
  withNew.world.coins = 10_000
  withNew.world.unlockedDestinations.push('saltmirror-flats', 'highmoor')
  withNew.world.purchasedUpgrades.push('saltmirror-flats', 'highmoor')
  withNew.world.lastDestinationId = 'highmoor'
  withNew.world.discoveries['saltmirror-flats-12'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  withNew.world.discoveries['highmoor-12'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(T.isValidStateV8(withNew), true)
  const allNewRoute = structuredClone(withNew)
  allNewRoute.world.purchasedUpgrades.push('ember-spring')
  assert.equal(T.isValidStateV8(allNewRoute), true)
  const allDiscoveries = structuredClone(withNew)
  allDiscoveries.world.discoveries = Object.fromEntries(
    V8_DISCOVERY_IDS.map(id => [id, { firstFoundAt: T0, lastFoundAt: T0, count: 1 }]),
  )
  assert.equal(Object.keys(allDiscoveries.world.discoveries).length, 64)
  assert.equal(T.isValidStateV8(allDiscoveries), true)

  // 真实引擎在 v8 新目的地产生会话/历史/报告：目的地与新发现 id 均被 v8 校验接受。
  for (const [index, destinationId] of ['saltmirror-flats', 'highmoor'].entries()) {
    const live = engine.createInitialState(T0 + index * 2 * MIN)
    live.world.unlockedDestinations.push(destinationId)
    assert.deepEqual(engine.startFocus(live, T0 + index * 2 * MIN, { minutes: 25, destinationId }), { ok: true, planted: 2 })
    engine.settle(live, T0 + index * 2 * MIN + 25 * MIN)
    assert.equal(live.history[0].destinationId, destinationId)
    assert.ok(live.history[0].discoveries.some(item => item.id.startsWith(destinationId + '-')))
    assert.equal(live.pendingReport.events[0].destinationId, destinationId)
    assert.equal(T.isValidStateV8(live), true, `${destinationId} 的新会话/历史/报告应通过 v8`)
  }

  // v8 音乐设置：缺键 / 14 键 / 16 键 / 非法枚举 / 越界一律拒绝；15 键且合法才接受。
  for (const key of ['musicTrack', 'musicVolume']) {
    rejectCurrent(`v8 缺 ${key}`, v8, state => { delete state.settings[key] })
  }
  rejectCurrent('v8 只有 14 项设置（缺一个音乐键）', v8, state => { delete state.settings.musicVolume })
  rejectCurrent('v8 多一个设置键', v8, state => { state.settings.extra = true })
  rejectCurrent('v8 musicTrack 缺省 undefined', v8, state => { state.settings.musicTrack = undefined })
  for (const value of ['rain', 'stream', '', 'OFF', 'Saltmirror', 'between_pages', null, 0, true, []]) {
    rejectCurrent(`v8 musicTrack 非法：${String(value)}`, v8, state => { state.settings.musicTrack = value })
  }
  for (const value of [-0.001, 1.001, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '0.25', null, true]) {
    rejectCurrent(`v8 musicVolume 非法：${String(value)}`, v8, state => { state.settings.musicVolume = value })
  }
  for (const track of MUSIC_TRACKS) {
    for (const volume of [0, 0.25, 1]) {
      const state = structuredClone(v8)
      state.settings.musicTrack = track
      state.settings.musicVolume = volume
      assert.equal(T.isValidStateV8(state), true, `合法音乐设置应通过：${track}/${volume}`)
    }
  }
  // 邮件仍由 v8 校验（v5–v8 必须含 mail）。
  rejectCurrent('v8 缺 mail', v8, state => { delete state.mail })
  const v8NoAxiWithReply = structuredClone(v8)
  v8NoAxiWithReply.mail = { replies: [{ replyId: 'axi-1-a', sentAt: T0 }], nextReplyAt: T0 + MAIL_REPLY_DELAY_MS }
  assert.equal(T.isValidStateV8(v8NoAxiWithReply), false, '未遇见 08 不应有回信')
})

test('73. 3D-04 v7→v8 迁移保留全部数据（含 mail/会话/历史/报告）且只补两个音乐默认值；v8 identity', () => {
  const v7Source = makeCompletedBase()
  v7Source.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  v7Source.mail = {
    replies: [0, 1, 2].map(index => ({
      replyId: `axi-${index + 1}-a`,
      sentAt: T0 + index * MAIL_REPLY_DELAY_MS,
    })),
    nextReplyAt: T0 + 3 * MAIL_REPLY_DELAY_MS,
  }
  const v7Rich = toV7(v7Source)
  v7Rich.world.coins = 4321
  v7Rich.world.discoveries['ember-spring-08'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  v7Rich.history[0].label = '保留的标签'
  assert.equal(T.isValidStateV7(v7Rich), true)
  const before = structuredClone(v7Rich)
  const result = T.validateAndMigrateState(v7Rich)
  assert.equal(result.ok, true)
  assert.equal(result.migratedFrom, 7)
  assert.notEqual(result.state, v7Rich)
  assert.deepEqual(v7Rich, before, '迁移不得修改输入')
  assert.deepEqual(result.state, {
    ...before,
    schemaVersion: 8,
    settings: { ...before.settings, musicTrack: 'off', musicVolume: 0.25 },
  })
  assert.deepEqual(result.state.mail, before.mail)
  assert.equal(result.state.mail.replies.length, 3)
  assert.deepEqual(result.state.world, before.world)
  assert.deepEqual(result.state.session, before.session)
  assert.deepEqual(result.state.expedition, before.expedition)
  assert.deepEqual(result.state.history, before.history)
  assert.deepEqual(result.state.pendingReport, before.pendingReport)
  assert.equal(Object.keys(result.state.settings).length, 15)
  assert.equal(Object.keys(result.state.settings).every(key => !/companion|letter|post|musicTracks/.test(key)), true)
  assert.equal(T.isValidStateV8(result.state), true)
  assert.equal(T.isValidStateV7(result.state), false)

  // 直接 helper 不共享可变对象。
  const direct = T.migrateV7ToV8(v7Rich)
  assert.deepEqual(direct, result.state)
  assert.notEqual(direct.world, v7Rich.world)
  assert.notEqual(direct.world.plots, v7Rich.world.plots)
  assert.notEqual(direct.history, v7Rich.history)
  assert.notEqual(direct.pendingReport, v7Rich.pendingReport)
  assert.notEqual(direct.mail, v7Rich.mail)
  assert.notEqual(direct.settings, v7Rich.settings)
  direct.world.coins = 0
  direct.history[0].label = 'changed'
  direct.mail.replies[0].sentAt = 0
  direct.settings.musicTrack = 'off'
  assert.deepEqual(v7Rich, before, 'migrateV7ToV8 的输出应与输入隔离')

  // 通过 import envelope 走同一路径：v7 → v8，数据保留。
  const imported = T.validateImportEnvelope(T.buildExportEnvelope(v7Rich, T0))
  assert.equal(imported.ok, true)
  assert.equal(imported.migratedFrom, 7)
  assert.deepEqual(imported.state, result.state)

  // v8 identity：深拷贝、不修改输入、migratedFrom 8。
  const v8 = engine.createInitialState(T0)
  const v8Before = structuredClone(v8)
  const identity = T.validateAndMigrateState(v8)
  assert.equal(identity.ok, true)
  assert.equal(identity.migratedFrom, 8)
  assert.deepEqual(identity.state, v8Before)
  assert.notEqual(identity.state, v8)
  assert.deepEqual(v8, v8Before)

  // v1–v6 迁移链最终也得到 v8 与两个音乐默认值（迁移源版本如实保留）。
  for (const [version, fixture] of [
    [1, makeV1State(T0)], [2, makeV2State(T0)], [3, makeV3State(T0)],
    [4, makeV4State(T0)], [5, makeV5State(T0)], [6, makeV6State(T0)],
  ]) {
    const migrated = T.validateAndMigrateState(fixture)
    assert.equal(migrated.ok, true, `v${version} 迁移`)
    assert.equal(migrated.migratedFrom, version)
    assert.equal(migrated.state.schemaVersion, 8)
    assert.equal(migrated.state.settings.musicTrack, 'off')
    assert.equal(migrated.state.settings.musicVolume, 0.25)
    assert.equal(Object.keys(migrated.state.settings).length, 15)
    assert.equal(T.isValidStateV8(migrated.state), true)
    assert.equal(T.isValidStateV7(migrated.state), false)
  }
})

test('74. 3D-04 新资产：2 场景 + 24 邮片 + 2 到达鲸鱼的尺寸/预算/静态安全/中文 aria/路由；4 首 OGG 与旧 WAV 冻结', async () => {
  const BUDGETS = {}
  const newCards = []
  for (const [destinationId, slug] of [['saltmirror-flats', 'saltmirror'], ['highmoor', 'highmoor']]) {
    BUDGETS[`region-${destinationId}.svg`] = { width: 560, height: 260, maxBytes: 56 * 1024 }
    BUDGETS[`whale-${slug}.svg`] = { width: 160, height: 96, maxBytes: 6.5 * 1024 }
    for (let index = 1; index <= 12; index += 1) {
      const num = String(index).padStart(2, '0')
      const name = `discovery-${slug}-${num}.svg`
      BUDGETS[name] = {
        width: 240,
        height: 160,
        maxBytes: (index >= 10 ? 16 : 12) * 1024,
      }
      newCards.push(name)
    }
  }
  assert.equal(Object.keys(BUDGETS).length, 28)
  assert.equal(newCards.length, 24)
  const regionTotals = { 'saltmirror-flats': 0, highmoor: 0 }
  for (const [name, spec] of Object.entries(BUDGETS)) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空`)
    assert.ok(bytes.length <= spec.maxBytes, `${name} 体积 ${bytes.length} B 应 ≤ ${spec.maxBytes} B`)
    const root = parseSvgRootAttributes(source)
    assert.equal(root.width, String(spec.width), `${name} 画布宽`)
    assert.equal(root.height, String(spec.height), `${name} 画布高`)
    assert.equal(root.viewBox, `0 0 ${spec.width} ${spec.height}`, `${name} viewBox`)
    assertSafeFlatSvg(name, source)
    assert.match(root['aria-label'] || '', /[\u4e00-\u9fff]/, `${name} aria-label 应为中文`)
    if (name.includes('saltmirror')) regionTotals['saltmirror-flats'] += bytes.length
    else regionTotals.highmoor += bytes.length
  }
  for (const [region, total] of Object.entries(regionTotals)) {
    assert.ok(total <= 218.5 * 1024, `${region} 全套资产 ${total} B 应 ≤ 218.5 KiB`)
  }
  // 文件名契约：saltmirror 用短名（discovery-saltmirror-NN），场景用完整目的地 id。
  assert.equal(T.resolveAsset('discovery-saltmirror-flats-01.svg'), null)
  assert.equal(T.resolveAsset('discovery-highmoor-13.svg'), null)
  assert.equal(T.resolveAsset('region-saltmirror.svg'), null)

  // 新音乐 4 首 OGG：存在、总量 ≤3.2 MiB、MIME/路由一致。
  const MUSIC = ['music-saltmirror.ogg', 'music-highmoor.ogg', 'music-between-pages.ogg', 'music-evening-lamp.ogg']
  let musicBytes = 0
  for (const name of MUSIC) {
    const { bytes, source } = readAssetContract(name)
    assert.ok(bytes.length > 0, `${name} 不应为空`)
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'OggS', `${name} 应为 OGG 容器`)
    assert.equal(T.assetContentType(name), 'audio/ogg')
    musicBytes += bytes.length
    assert.ok(source.length > 0)
  }
  assert.ok(musicBytes <= 3.2 * 1024 * 1024, `4 首音乐合计 ${musicBytes} B 应 ≤3.2 MiB`)

  // 旧三条环境音 WAV 字节冻结（3D-04 不得改动旧音频）。
  const OLD_WAV = {
    'ambient-rain.wav': 'd088a1b0822cc95bd0ef0fbd2fc5b0ed70c79223e935bd477d4720b92fbd02c6',
    'ambient-breeze.wav': 'ccebd63a497ee20a5184ad6be6cedbb24d65665281ce0b1c24745207aaa69eec',
    'ambient-stream.wav': '6c8a4c618f3acb608e29cff9e187715302a118638b7f3bef5ff1f3c6ee42cda5',
  }
  for (const [name, expected] of Object.entries(OLD_WAV)) {
    const { bytes } = readAssetContract(name)
    assert.equal(sha256Hex(bytes), expected, `旧环境音 ${name} 字节应冻结`)
    assert.equal(T.assetContentType(name), 'audio/wav')
  }

  await withProfile(async () => {
    const host = createHost()
    for (const [name, spec] of Object.entries(BUDGETS)) {
      const { bytes, source } = readAssetContract(name)
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(res.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8', `${name} MIME`)
      assert.equal(res.response.headers.get('cache-control'), 'no-store', `${name} 缓存头`)
      assert.equal(res.text, source, `${name} 路由应返回与磁盘一致的 SVG`)
      assert.equal(Buffer.byteLength(res.text, 'utf8'), bytes.length)
    }
    for (const name of MUSIC) {
      const { bytes } = readAssetContract(name)
      const route = host.routes.get('/api/focus-world/asset')
      const url = new URL(`http://localhost/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      const response = await route.fetch(new Request(url))
      assert.equal(response.status, 200, `${name} 应由资产路由提供`)
      assert.equal(response.headers.get('content-type'), 'audio/ogg')
      assert.equal(response.headers.get('cache-control'), 'no-store')
      const body = Buffer.from(await response.arrayBuffer())
      assert.equal(body.length, bytes.length)
      assert.equal(sha256Hex(body), sha256Hex(bytes))
    }
    for (const [name, expected] of Object.entries(OLD_WAV)) {
      const route = host.routes.get('/api/focus-world/asset')
      const url = new URL(`http://localhost/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      const response = await route.fetch(new Request(url))
      assert.equal(response.status, 200)
      assert.equal(response.headers.get('content-type'), 'audio/wav')
      const body = Buffer.from(await response.arrayBuffer())
      assert.equal(sha256Hex(body), expected)
    }
    for (const name of ['music-unknown.ogg', 'music-saltmirror.wav', 'discovery-saltmirror-13.svg', 'region-highmoor-old.svg']) {
      const res = await callRoute(host, 'GET', `/api/focus-world/asset?name=${encodeURIComponent(name)}`)
      assert.equal(res.response.status, 404, `未登记/缺失资产应 404：${name}`)
    }
  })
})

test('75. 3D-04 v7 存档载入：先写 state.v7-* 安全副本再迁移落盘为 v8；再次载入不再写副本、不重复迁移', async () => {
  await withProfile(async ({ dataDir }) => {
    const v7 = makeV7State(T0)
    v7.world.coins = 2468
    v7.world.discoveries['ember-spring-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    assert.equal(T.isValidStateV7(v7), true)
    const v7Original = structuredClone(v7)
    writeJsonFile(join(dataDir, 'state.json'), v7)

    const loaded = T.loadState()
    assert.equal(loaded.loadedFrom, 'state')
    assert.equal(loaded.migratedFrom, 7)
    assert.equal(loaded.state.schemaVersion, 8)
    assert.equal(loaded.state.settings.musicTrack, 'off')
    assert.equal(loaded.state.settings.musicVolume, 0.25)
    assert.equal(Object.keys(loaded.state.settings).length, 15)
    assert.equal(T.isValidStateV8(loaded.state), true)
    assert.equal(T.isValidStateV7(loaded.state), false)
    assert.deepEqual(loaded.state.world, v7.world)
    assert.deepEqual(loaded.state.mail, v7.mail)
    assert.equal(loaded.state.world.unlockedDestinations.includes('saltmirror-flats'), false)
    assert.equal(loaded.state.world.unlockedDestinations.includes('highmoor'), false)
    assert.deepEqual(v7, v7Original, 'loadState 不应修改输入对象')

    const copies = listFiles(dataDir, /^state\.v7-.*\.json$/)
    assert.equal(copies.length, 1, 'v7 载入应先写一份 state.v7-* 安全副本')
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, copies[0]), 'utf8')), v7Original)
    assert.equal(listFiles(dataDir, /^state\.v6-.*\.json$/).length, 0)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 0)
    // 载入迁移不覆盖原文件；由 mountHost/显式 save 落盘。
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8')), v7Original)

    T.saveState(loaded.state)
    const saved = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(saved.schemaVersion, 8)
    assert.equal(T.isValidStateV8(saved), true)
    assert.deepEqual(saved, loaded.state)
    assert.equal(T.isValidStateV7(JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))), true)
    const reloaded = T.loadState()
    assert.equal(reloaded.loadedFrom, 'state')
    assert.equal(reloaded.migratedFrom, 8)
    assert.deepEqual(reloaded.state, saved)
    assert.equal(listFiles(dataDir, /^state\.v7-.*\.json$/).length, 1, '已是 v8 不再写 v7 安全副本')
  })
})
