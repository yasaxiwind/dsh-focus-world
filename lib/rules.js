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

/** 每次回信后固定等待的真实时长（Epoch ms）；不显示时长、不按本地零点、不累积。 */
export const MAIL_REPLY_DELAY_MS = 8 * HOUR_MS

/** 生长倍率：专注是主角（×1）；休息按 ×0.25 让土地喘息；空闲/离线同样按 ×0.25 缓慢兜底。 */
export const GROWTH_RATES = Object.freeze({
  focus: 1,
  break: 0.25,
  idle: 0.25,
})

/** 一次未结算空闲时段最多计入的生长时长。 */
export const IDLE_CAP_MS = 8 * HOUR_MS

export const INITIAL_COINS = 30
export const INITIAL_PLOT_COUNT = 4
export const MAX_PLOT_COUNT = 16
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
  autoSeedRare: false,
  sound: true,
  notify: true,
  showCapsule: true,
  ambientTrack: 'off',
  ambientVolume: 0.35,
  musicTrack: 'off',
  musicVolume: 0.25,
  seasonEffects: true,
  capsulePos: null,
  capsuleDock: null,
  linkDshSession: false,
})

export const AMBIENT_TRACKS = Object.freeze(['off', 'rain', 'breeze', 'stream'])
/** 音乐设置枚举（v8）：关闭 + 四首离线器乐曲目；不随区域解锁进度锁定。 */
export const MUSIC_TRACKS = Object.freeze(['off', 'saltmirror', 'highmoor', 'between-pages', 'evening-lamp'])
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
  radish: Object.freeze({
    id: 'radish',
    name: '白露萝',
    blurb: '需要 20 生长分钟就露出白肩膀的白露萝，脆生生带一点甜。',
    growMs: 20 * MINUTE_MS,
    seedCost: 16,
    harvestGold: 52,
    unlockedByDefault: false,
  }),
  berry: Object.freeze({
    id: 'berry',
    name: '山莓',
    blurb: '需要 35 生长分钟才红透的山莓，酸里带一点甜。',
    growMs: 35 * MINUTE_MS,
    seedCost: 20,
    harvestGold: 90,
    unlockedByDefault: false,
  }),
  glowgrass: Object.freeze({
    id: 'glowgrass',
    name: '夜光草',
    blurb: '需要 80 生长分钟才肯在夜里亮起来的夜光草。',
    growMs: 80 * MINUTE_MS,
    seedCost: 40,
    harvestGold: 200,
    rarity: 'rare',
    unlockedByDefault: false,
  }),
  rainbud: Object.freeze({
    id: 'rainbud',
    name: '雨前笋',
    blurb: '雨还没落，笋尖先探出来；15 生长分钟就能收一茬，咬下去一口脆生生的春。',
    growMs: 15 * MINUTE_MS,
    seedCost: 10,
    harvestGold: 34,
    unlockedByDefault: false,
  }),
})

export const CROP_ORDER = Object.freeze(['sprout', 'rainbud', 'radish', 'gold', 'berry', 'star', 'glowgrass'])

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
  'wickholm-cape': Object.freeze({
    id: 'wickholm-cape',
    name: '潮灯岬',
    blurb: '海雾里的岬角：潮水在石阶上留痕，灯还亮着。',
    rareChance: 0.5,
    unlockedByDefault: false,
    art: 'region-wickholm-cape.svg',
  }),
  'ember-spring': Object.freeze({
    id: 'ember-spring',
    name: '暖泉坳',
    blurb: '山坳里留着一片暖：石池上白气缓缓升腾，霜只结在池沿。',
    rareChance: 0.56,
    unlockedByDefault: false,
    art: 'region-ember-spring.svg',
  }),
  'saltmirror-flats': Object.freeze({
    id: 'saltmirror-flats',
    name: '盐镜原',
    blurb: '雨后的浅盐湖把天空放在脚下：盐壳发白，浅水安静，云从水面慢慢走过。',
    rareChance: 0.30, // 3D-00 候选；待 3D-04 完整引擎数值门锁定
    unlockedByDefault: false,
    art: 'region-saltmirror-flats.svg',
  }),
  highmoor: Object.freeze({
    id: 'highmoor',
    name: '云上坪',
    blurb: '云层之上的高坪：草甸贴着崖沿，云瀑缓缓淌进崖下的云海。',
    rareChance: 0.30, // 3D-00 候选；待 3D-04 完整引擎数值门锁定
    unlockedByDefault: false,
    art: 'region-highmoor.svg',
  }),
})

export const DESTINATION_ORDER = Object.freeze([
  'near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring',
  'saltmirror-flats', 'highmoor',
])

/** 伙伴身份表（只存 id 与名字，不是存档状态；是否遇见由对应发现推导）。 */
export const COMPANIONS = Object.freeze({
  axi: Object.freeze({ id: 'axi', name: '阿汐' }),
})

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
    desc: '再整出一块松软的新土，慢慢种成自己喜欢的样子。',
    costGold: 280,
    plotCount: 7,
    requires: ['plot-6'],
  }),
  Object.freeze({
    id: 'plot-8',
    kind: 'plot',
    name: '扩建地块 8',
    desc: '多一块地，就多一种想种的作物。',
    costGold: 480,
    plotCount: 8,
    requires: ['plot-7'],
  }),
  Object.freeze({
    id: 'plot-9',
    kind: 'plot',
    name: '扩建地块 9',
    desc: '新翻的土还带着潮气，适合播下第一把种子。',
    costGold: 650,
    plotCount: 9,
    requires: ['plot-8'],
  }),
  Object.freeze({
    id: 'plot-10',
    kind: 'plot',
    name: '扩建地块 10',
    desc: '地块多了，可以轮换着种，让土地也歇一歇。',
    costGold: 850,
    plotCount: 10,
    requires: ['plot-9'],
  }),
  Object.freeze({
    id: 'plot-11',
    kind: 'plot',
    name: '扩建地块 11',
    desc: '又一块空地，留给那个想试很久的种子。',
    costGold: 1100,
    plotCount: 11,
    requires: ['plot-10'],
  }),
  Object.freeze({
    id: 'plot-12',
    kind: 'plot',
    name: '扩建地块 12',
    desc: '不必每块都种满，空着一块也很好。',
    costGold: 1400,
    plotCount: 12,
    requires: ['plot-11'],
  }),
  Object.freeze({
    id: 'plot-13',
    kind: 'plot',
    name: '扩建地块 13',
    desc: '小岛的地宽裕了一些，节奏还是你自己的。',
    costGold: 1750,
    plotCount: 13,
    requires: ['plot-12'],
  }),
  Object.freeze({
    id: 'plot-14',
    kind: 'plot',
    name: '扩建地块 14',
    desc: '清晨的露水会记得这里，偶尔替你浇一浇。',
    costGold: 2150,
    plotCount: 14,
    requires: ['plot-13'],
  }),
  Object.freeze({
    id: 'plot-15',
    kind: 'plot',
    name: '扩建地块 15',
    desc: '又一块松软的新土，等着被认真照料。',
    costGold: 2600,
    plotCount: 15,
    requires: ['plot-14'],
  }),
  Object.freeze({
    id: 'plot-16',
    kind: 'plot',
    name: '扩建地块 16',
    desc: '最后一块空地也垦好了。往后，就按自己的节奏种。',
    costGold: 3100,
    plotCount: 16,
    requires: ['plot-15'],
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
    id: 'radish',
    kind: 'crop',
    name: '白露萝种子',
    desc: '解锁需要 20 生长分钟的白露萝。',
    costGold: 100,
    cropId: 'radish',
    requires: ['star'],
  }),
  Object.freeze({
    id: 'berry',
    kind: 'crop',
    name: '山莓种子',
    desc: '解锁需要 35 生长分钟的山莓。',
    costGold: 180,
    cropId: 'berry',
    requires: ['star'],
  }),
  Object.freeze({
    id: 'glowgrass',
    kind: 'crop',
    name: '夜光草种子',
    desc: '云舟在风铃谷溪滩带回的一点微光，在岛上的土里发了芽。解锁需要 80 生长分钟的夜光草。',
    costGold: 260,
    cropId: 'glowgrass',
    requires: ['radish', 'berry'],
    requiresDiscoveryId: 'windbell-valley-07',
  }),
  Object.freeze({
    id: 'rainbud',
    kind: 'crop',
    name: '雨前笋种子',
    desc: '解锁雨前笋种子：15 生长分钟成熟，适合 15 分钟专注；更长的专注里每轮只收一茬。',
    costGold: 100,
    cropId: 'rainbud',
    requires: ['star'],
  }),
  Object.freeze({
    id: 'windbell-valley',
    kind: 'destination',
    name: '风铃谷路线',
    desc: '收集 4 个独特发现后，云舟可以前往风铃谷。',
    costGold: 80,
    discoveriesRequired: 4,
    destinationId: 'windbell-valley',
    requires: [],
  }),
  Object.freeze({
    id: 'firefly-marsh',
    kind: 'destination',
    name: '萤火湿地路线',
    desc: '收集 12 个独特发现后，云舟可以前往萤火湿地。',
    costGold: 180,
    discoveriesRequired: 12,
    destinationId: 'firefly-marsh',
    requires: ['windbell-valley'],
  }),
  Object.freeze({
    id: 'wickholm-cape',
    kind: 'destination',
    name: '潮灯岬路线',
    desc: '集齐 20 个独特发现，并寻回「沉在泥里的星」后，云舟可以循着应答的灯前往潮灯岬。',
    costGold: 320,
    discoveriesRequired: 20,
    requires: ['firefly-marsh'],
    requiresDiscoveryId: 'firefly-marsh-08',
    destinationId: 'wickholm-cape',
  }),
  Object.freeze({
    id: 'ember-spring',
    kind: 'destination',
    name: '暖泉坳路线',
    desc: '收集 28 个独特发现后，循着石缝里透出的暖意，云舟可以前往暖泉坳。',
    costGold: 440,
    discoveriesRequired: 28,
    requires: ['wickholm-cape'],
    destinationId: 'ember-spring',
  }),
  Object.freeze({
    id: 'saltmirror-flats',
    kind: 'destination',
    name: '盐镜原路线',
    desc: '收集 36 个独特发现后，循着白盐上那一线亮光，云舟可以前往盐镜原。',
    costGold: 600, // 3D-00 候选；待 3D-04 数值门锁定
    discoveriesRequired: 36, // 3D-00 候选；若改动需同步中英 desc
    requires: ['ember-spring'],
    destinationId: 'saltmirror-flats',
  }),
  Object.freeze({
    id: 'highmoor',
    kind: 'destination',
    name: '云上坪路线',
    desc: '收集 48 个独特发现后，循着高处清亮的风，云舟可以前往云上坪。',
    costGold: 780, // 3D-00 候选；待 3D-04 数值门锁定
    discoveriesRequired: 48, // 3D-00 候选；若改动需同步中英 desc
    requires: ['saltmirror-flats'],
    destinationId: 'highmoor',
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
