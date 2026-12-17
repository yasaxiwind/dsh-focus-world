/**
 * 专注小世界 · 规则与数值
 *
 * 这里只放“不会随界面/流程改变”的常量与配置；
 * 所有时间相关计算在 engine.js 中统一处理。
 */

export const MINUTE_MS = 60 * 1000
export const HOUR_MS = 60 * MINUTE_MS

export const FOCUS_PRESET_MINUTES = [15, 25, 50]
export const MIN_FOCUS_MINUTES = 5
export const MAX_FOCUS_MINUTES = 120
export const DEFAULT_FOCUS_MINUTES = 25

export const SHORT_BREAK_MS = 5 * MINUTE_MS
export const LONG_BREAK_MS = 10 * MINUTE_MS
export const LONG_BREAK_THRESHOLD_MINUTES = 25
export const MIN_EARLY_DISCOVERY_MS = 5 * MINUTE_MS

/** 生长倍率：专注是主角，休息让土地喘息，空闲/离线是温柔兜底。 */
export const GROWTH_RATES = Object.freeze({
  focus: 1,
  break: 0.25,
  idle: 0.5,
})

/** 一次未结算空闲时段最多计入的生长时长。 */
export const IDLE_CAP_MS = 8 * HOUR_MS

export const INITIAL_COINS = 30
export const INITIAL_PLOT_COUNT = 4
export const MAX_PLOT_COUNT = 8
export const INITIAL_PLANTED_PLOTS = [
  { index: 0, cropId: 'sprout' },
  { index: 1, cropId: 'sprout' },
]
export const INITIAL_UNLOCKED_CROPS = ['sprout', 'gold']
export const INITIAL_UNLOCKED_DESTINATIONS = ['near-forest']
export const DEFAULT_DESTINATION_ID = 'near-forest'

export const DEFAULT_SETTINGS = Object.freeze({
  defaultFocusMin: DEFAULT_FOCUS_MINUTES,
  autoBreak: true,
  autoReplant: true,
  sound: true,
  notify: true,
  showCapsule: true,
  ambientTrack: 'off',
  ambientVolume: 0.35,
  seasonEffects: true,
  capsulePos: null,
  capsuleDock: null,
  linkDshSession: false,
})

export const AMBIENT_TRACKS = Object.freeze(['off', 'rain', 'breeze', 'stream'])
/** 胶囊贴边停靠侧：null 表示未贴边，否则为贴靠的左/右边缘。 */
export const CAPSULE_DOCK_SIDES = Object.freeze(['left', 'right'])
export const FOCUS_MODES = Object.freeze(['fixed', 'flow'])

export const CROPS = Object.freeze({
  sprout: Object.freeze({
    id: 'sprout',
    name: '晨芽',
    blurb: '10 生长分钟就能成芽，清甜可口。',
    growMs: 10 * MINUTE_MS,
    seedCost: 5,
    harvestGold: 12,
    unlockedByDefault: true,
  }),
  gold: Object.freeze({
    id: 'gold',
    name: '金穗',
    blurb: '需要 25 生长分钟成熟的麦穗。',
    growMs: 25 * MINUTE_MS,
    seedCost: 10,
    harvestGold: 32,
    unlockedByDefault: true,
  }),
  star: Object.freeze({
    id: 'star',
    name: '星蓝花',
    blurb: '需要 50 生长分钟才开的星蓝花。',
    growMs: 50 * MINUTE_MS,
    seedCost: 24,
    harvestGold: 85,
    unlockedByDefault: false,
  }),
})

export const CROP_ORDER = Object.freeze(['sprout', 'gold', 'star'])

export const DESTINATIONS = Object.freeze({
  'near-forest': Object.freeze({
    id: 'near-forest',
    name: '近郊林径',
    blurb: '蕨叶、橡果与旧路标；小而安静的发现。',
    rareChance: 0.18,
    unlockedByDefault: true,
  }),
  'windbell-valley': Object.freeze({
    id: 'windbell-valley',
    name: '风铃谷',
    blurb: '风经过山谷时会留下很轻的碎响。',
    rareChance: 0.3,
    unlockedByDefault: false,
  }),
  'firefly-marsh': Object.freeze({
    id: 'firefly-marsh',
    name: '萤火湿地',
    blurb: '水面漂着一盏盏小灯，夜里比白天更亮。',
    rareChance: 0.42,
    unlockedByDefault: false,
  }),
})

export const DESTINATION_ORDER = Object.freeze(['near-forest', 'windbell-valley', 'firefly-marsh'])

/**
 * 成长解锁。购买顺序由 requires 约束；
 * plot 类用 plotCount 指定解锁后的地块数。
 */
export const UPGRADES = Object.freeze([
  Object.freeze({
    id: 'plot-5',
    kind: 'plot',
    name: '扩建地块 5',
    desc: '小岛多出一块可以耕种的土地。',
    costGold: 80,
    plotCount: 5,
    requires: [],
  }),
  Object.freeze({
    id: 'plot-6',
    kind: 'plot',
    name: '扩建地块 6',
    desc: '再开垦一块地，让每轮专注多一份收成。',
    costGold: 160,
    plotCount: 6,
    requires: ['plot-5'],
  }),
  Object.freeze({
    id: 'plot-7',
    kind: 'plot',
    name: '扩建地块 7',
    desc: '在湿地边再整出一块松软的新土。',
    costGold: 280,
    plotCount: 7,
    requires: ['plot-6'],
  }),
  Object.freeze({
    id: 'plot-8',
    kind: 'plot',
    name: '扩建地块 8',
    desc: '最后一块空地，让小岛真正热闹起来。',
    costGold: 480,
    plotCount: 8,
    requires: ['plot-7'],
  }),
  Object.freeze({
    id: 'star',
    kind: 'crop',
    name: '星蓝花种子',
    desc: '解锁需要 50 生长分钟的星蓝花。',
    costGold: 120,
    cropId: 'star',
    requires: [],
  }),
  Object.freeze({
    id: 'windbell-valley',
    kind: 'destination',
    name: '风铃谷路线',
    desc: '收集 4 个独特发现后，旅者可以前往风铃谷。',
    costGold: 80,
    discoveriesRequired: 4,
    destinationId: 'windbell-valley',
    requires: [],
  }),
  Object.freeze({
    id: 'firefly-marsh',
    kind: 'destination',
    name: '萤火湿地路线',
    desc: '收集 12 个独特发现后，旅者可以前往萤火湿地。',
    costGold: 180,
    discoveriesRequired: 12,
    destinationId: 'firefly-marsh',
    requires: ['windbell-valley'],
  }),
  Object.freeze({
    id: 'deco-lantern',
    kind: 'decoration',
    name: '檐下暖灯',
    desc: '给小木屋门口添一盏暖色的小灯。',
    costGold: 60,
    requires: [],
  }),
  Object.freeze({
    id: 'deco-birdhouse',
    kind: 'decoration',
    name: '树梢鸟屋',
    desc: '在大树梢头安一个小鸟屋，等风把客人带来。',
    costGold: 100,
    requires: [],
  }),
  Object.freeze({
    id: 'deco-swing',
    kind: 'decoration',
    name: '树下秋千',
    desc: '在树荫下挂一架秋千，空着的时候也会轻轻晃。',
    costGold: 140,
    requires: [],
  }),
  Object.freeze({
    id: 'deco-mailbox',
    kind: 'decoration',
    name: '路口邮筒',
    desc: '路口立起一只小邮筒，装满没寄出的明信片。',
    costGold: 120,
    requires: [],
  }),
])

export const UPGRADE_ORDER = Object.freeze(UPGRADES.map(upgrade => upgrade.id))

export const DUPLICATE_GOLD = Object.freeze({
  common: 2,
  rare: 12,
})

export const EXTRA_FIND_CHANCE = 0.35
export const FIRST_TWO_SESSIONS_GUARANTEE = 2

export const HISTORY_LIMIT = 50
