/**
 * 专注小世界 · 纯逻辑引擎
 *
 * 所有函数都显式接收 `now`（毫秒时间戳），方便测试与离线结算。
 * Host 负责持久化与调用；这里不读文件、不发网络请求、不依赖 DSH API。
 *
 * 核心原则：
 * - 时间分段累计，任何时刻调用 settle 都得到同一状态。
 * - 所有奖励只由「专注/休息/空闲」真实经过的时间与完成状态决定。
 * - 不监控用户；提前结束不惩罚，只按实际专注时长结算。
 */

import {
  CROPS,
  CROP_ORDER,
  COMPANIONS,
  DESTINATIONS,
  DESTINATION_ORDER,
  UPGRADES,
  UPGRADE_ORDER,
  DEFAULT_SETTINGS,
  DEFAULT_FOCUS_MINUTES,
  FOCUS_PRESET_MINUTES,
  FOCUS_MODES,
  AMBIENT_TRACKS,
  MUSIC_TRACKS,
  CAPSULE_DOCK_SIDES,
  MIN_FOCUS_MINUTES,
  MAX_FOCUS_MINUTES,
  MINUTE_MS,
  HOUR_MS,
  SHORT_BREAK_MS,
  LONG_BREAK_MS,
  LONG_BREAK_THRESHOLD_MINUTES,
  MIN_EARLY_DISCOVERY_MS,
  MAIL_REPLY_DELAY_MS,
  GROWTH_RATES,
  IDLE_CAP_MS,
  INITIAL_COINS,
  INITIAL_PLOT_COUNT,
  MAX_PLOT_COUNT,
  INITIAL_PLANTED_PLOTS,
  INITIAL_UNLOCKED_CROPS,
  INITIAL_UNLOCKED_DESTINATIONS,
  DEFAULT_DESTINATION_ID,
  DUPLICATE_GOLD,
  EXTRA_FIND_CHANCE,
  FIRST_TWO_SESSIONS_GUARANTEE,
  HISTORY_LIMIT,
} from './rules.js'

import { DISCOVERIES } from './discoveries.js'
import { EN_CONTENT } from './content-en.js'
import { MAIL_KEEPSAKE, MAIL_LETTERS, MAIL_UNLOCK_DISCOVERY_ID } from './letters.js'

/** 当前存档结构版本；Host 负责 v1 → v2 → v3 → v4 → v5 → v6 → v7 → v8 迁移。 */
export const SCHEMA_VERSION = 8

const UPGRADE_BY_ID = new Map(UPGRADES.map(upgrade => [upgrade.id, upgrade]))

function hasOwn(target, key) {
  return Object.prototype.hasOwnProperty.call(target, key)
}

/** 是否为 Flowtime 专注会话（老记录没有 flow 字段，视为固定时长）。 */
function isFlowFocus(session) {
  return Boolean(session && session.kind === 'focus' && session.flow === true)
}

/**
 * 空闲结算的收获只有在“离开 ≥ 30 秒”后才进入待展示报告；这与面板里的实时
 * 结算点无关，避免用户正看着页面时，每次轮询收割都弹出一张“欢迎回来”。
 * 金币/土地变化照常发生，只是不打断当前操作。
 */
const IDLE_REPORT_MIN_MS = 30 * 1000

/** 按目的地索引的发现池。 */
const DISCOVERY_POOLS = (() => {
  const pools = {}
  for (const destinationId of DESTINATION_ORDER) {
    pools[destinationId] = { common: [], rare: [] }
  }
  for (const discovery of DISCOVERIES) {
    const pool = pools[discovery.destinationId]
    if (!pool) continue
    if (discovery.rarity === 'rare') pool.rare.push(discovery)
    else pool.common.push(discovery)
  }
  return pools
})()

function toNow(now) {
  const n = Number(now)
  return Number.isFinite(n) ? n : Date.now()
}

/**
 * 动作时刻若落在回拨后的“未来基线”之前，按基线处理：回拨区间不计入进度，
 * 也不让动作把 lastSettledAt 退回过去而重复累计同一段时间。
 */
function actionNow(state, now) {
  const target = toNow(now)
  const base = Number(state?.lastSettledAt)
  return Number.isFinite(base) && target < base ? base : target
}

function newId(prefix) {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return `${prefix}-${c.randomUUID()}`
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** FNV-1a 32 位哈希，用来给一次探险生成可复现的随机种子。 */
function hashString(input) {
  let hash = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** 小巧的种子随机数发生器（mulberry32）。 */
function mulberry32(seed) {
  let value = seed >>> 0
  return () => {
    value = (value + 0x6d2b79f5) >>> 0
    let t = value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function emptyPlots() {
  return Array.from({ length: MAX_PLOT_COUNT }, (_, index) => ({
    cropId: null,
    growthMs: 0,
    lastCropId: null,
  }))
}

/**
 * 新存档。首次打开时两块地已经种下晨芽，用户可以直接开始第一轮。
 * @param {number} [now] - 毫秒时间戳。
 * @returns {object} 初始状态。
 */
export function createInitialState(now = Date.now()) {
  const createdAt = toNow(now)
  const plots = emptyPlots()
  for (const entry of INITIAL_PLANTED_PLOTS) {
    if (entry.index >= 0 && entry.index < plots.length) {
      plots[entry.index].cropId = entry.cropId
      plots[entry.index].growthMs = 0
      plots[entry.index].lastCropId = entry.cropId
    }
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt,
    lastSettledAt: createdAt,
    onboardingDone: false,
    settings: { ...DEFAULT_SETTINGS },
    world: {
      coins: INITIAL_COINS,
      plotCount: INITIAL_PLOT_COUNT,
      plots,
      unlockedCrops: [...INITIAL_UNLOCKED_CROPS],
      unlockedDestinations: [...INITIAL_UNLOCKED_DESTINATIONS],
      lastDestinationId: DEFAULT_DESTINATION_ID,
      purchasedUpgrades: [],
      discoveries: {},
      stats: {
        completedFocusCount: 0,
        earlyFocusCount: 0,
        totalFocusMs: 0,
        totalHarvestGold: 0,
      },
    },
    session: null,
    expedition: null,
    history: [],
    pendingReport: null,
    mail: { replies: [], nextReplyAt: null },
  }
}

/** 当前模式：focus / break / idle。 */
export function getMode(state) {
  return state.session ? state.session.kind : 'idle'
}

/** 当前会话剩余毫秒。暂停时使用存储的 remainingMs。 */
export function getRemainingMs(state, now = Date.now()) {
  const session = state.session
  if (!session) return 0
  // Flowtime 没有终点：正计时模式不显示倒计时。
  if (isFlowFocus(session)) return 0
  if (session.pausedAt != null) return Math.max(0, Number(session.remainingMs) || 0)
  // 回拨期间不放大倒计时；时钟重新到达基线前，剩余时间保持在基线时的值。
  let current = toNow(now)
  const base = Number(state.lastSettledAt)
  if (Number.isFinite(base) && current < base) current = base
  return Math.max(0, Number(session.endsAt || 0) - current)
}

/**
 * 当前会话（专注/休息，含 Flowtime）已经进行的毫秒数。
 * 纯读取：不 settle，也不修改状态；暂停期间不增长。
 * @param {object} state - 状态。
 * @param {number} [now] - 当前时间。
 * @returns {number} 已进行毫秒。
 */
export function getElapsedMs(state, now = Date.now()) {
  const session = state.session
  if (!session) return 0
  const current = toNow(now)
  const flow = isFlowFocus(session)
  let elapsed = Math.max(0, Number(session.elapsedMs) || 0)
  if (session.pausedAt == null) {
    const base = Number(state.lastSettledAt)
    if (Number.isFinite(base) && current > base) {
      let until = current
      if (!flow) {
        const endsAt = Number(session.endsAt)
        if (Number.isFinite(endsAt)) until = Math.min(until, endsAt)
      }
      elapsed += Math.max(0, until - base)
    }
  }
  if (!flow) {
    const planned = Number(session.plannedMs)
    if (Number.isFinite(planned) && planned >= 0) elapsed = Math.min(elapsed, planned)
  }
  return Math.max(0, elapsed)
}

/** 已收集的独特发现数量。 */
export function getUniqueDiscoveryCount(state) {
  return Object.keys(state.world.discoveries || {}).length
}

function addGold(state, amount) {
  if (!Number.isFinite(amount) || amount === 0) return
  state.world.coins = Math.max(0, Math.round((state.world.coins + amount) * 1000) / 1000)
}

function addReportEvent(state, event, at) {
  if (!state.pendingReport) {
    state.pendingReport = { id: newId('report'), createdAt: at, events: [] }
  }
  state.pendingReport.createdAt = at
  state.pendingReport.events.push(event)
  if (state.pendingReport.events.length > 64) {
    state.pendingReport.events = state.pendingReport.events.slice(-64)
  }
}

/**
 * 按给定倍率给所有尚未成熟的地块增加生长时间。
 * @param {object} state - 状态。
 * @param {number} elapsedMs - 实际经过的毫秒。
 * @param {number} rate - 生长倍率。
 */
function accrueGrowth(state, elapsedMs, rate) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0 || !Number.isFinite(rate) || rate <= 0) return
  for (const plot of state.world.plots) {
    if (!plot.cropId) continue
    const crop = CROPS[plot.cropId]
    if (!crop) continue
    plot.growthMs = Math.min(crop.growMs, (Number(plot.growthMs) || 0) + elapsedMs * rate)
  }
}

/**
 * 收获所有成熟地块。会更新金币与累计收获，返回本轮收获明细。
 * @param {object} state - 状态。
 * @returns {{items: Array<{cropId: string, name: string, count: number, gold: number}>, totalGold: number}} 收获结果。
 */
function harvestMature(state) {
  const byCrop = new Map()
  let totalGold = 0
  for (const plot of state.world.plots) {
    if (!plot.cropId) continue
    const crop = CROPS[plot.cropId]
    if (!crop) continue
    if ((Number(plot.growthMs) || 0) < crop.growMs) continue
    const entry = byCrop.get(crop.id) || { cropId: crop.id, name: crop.name, count: 0, gold: 0 }
    entry.count += 1
    entry.gold += crop.harvestGold
    byCrop.set(crop.id, entry)
    totalGold += crop.harvestGold
    if (plot.lastCropId == null) plot.lastCropId = crop.id
    plot.cropId = null
    plot.growthMs = 0
  }
  if (totalGold > 0) {
    addGold(state, totalGold)
    state.world.stats.totalHarvestGold += totalGold
  }
  return { items: [...byCrop.values()], totalGold }
}

/**
 * 按目的地与稀有度抽一条；池为空时返回 null。
 * excludeIds 中的发现不会被再次抽中（用于同一次结算内去重）。
 */
function pickDiscovery(destinationId, rarity, rng, excludeIds = null) {
  const pool = DISCOVERY_POOLS[destinationId]
  if (!pool) return null
  const available = candidates => (
    excludeIds && excludeIds.size > 0
      ? candidates.filter(item => !excludeIds.has(item.id))
      : candidates
  )
  let candidates = available(rarity === 'rare' ? pool.rare : pool.common)
  if (!candidates.length) candidates = available(pool.common)
  if (!candidates.length) candidates = available(pool.rare)
  if (!candidates.length) return null
  return candidates[Math.floor(rng() * candidates.length)]
}

/** 把抽到的发现套用到世界里：新发现入库，重复发现折算金币。 */
function applyDiscovery(state, discovery, at) {
  const existing = state.world.discoveries[discovery.id]
  if (existing) {
    existing.count = (Number(existing.count) || 0) + 1
    existing.lastFoundAt = at
    const convertedGold = DUPLICATE_GOLD[discovery.rarity] || DUPLICATE_GOLD.common
    addGold(state, convertedGold)
    return {
      id: discovery.id,
      title: discovery.title,
      text: discovery.text,
      rarity: discovery.rarity,
      destinationId: discovery.destinationId,
      isNew: false,
      duplicate: true,
      convertedGold,
    }
  }
  state.world.discoveries[discovery.id] = {
    firstFoundAt: at,
    lastFoundAt: at,
    count: 1,
  }
  return {
    id: discovery.id,
    title: discovery.title,
    text: discovery.text,
    rarity: discovery.rarity,
    destinationId: discovery.destinationId,
    isNew: true,
    duplicate: false,
    convertedGold: 0,
  }
}

/**
 * 完成一轮专注时的出门结算。
 * @param {object} state - 状态。
 * @param {object} session - 正在结束的专注会话。
 * @param {number} at - 结束时刻。
 * @returns {Array<object>} 发现结果。
 */
function rollCompletedExpedition(state, session, at) {
  const destinationId = session.destinationId || DEFAULT_DESTINATION_ID
  const rng = mulberry32(hashString(`${session.id}|${destinationId}|completed|${session.startedAt}`))
  const rareChance = DESTINATIONS[destinationId]?.rareChance ?? 0
  const count = 1 + (rng() < EXTRA_FIND_CHANCE ? 1 : 0)
  const picks = []
  const pickedIds = new Set()
  for (let index = 0; index < count; index += 1) {
    const rarity = rng() < rareChance ? 'rare' : 'common'
    // 同一轮最多抽两条，后一条排除本次已抽中的 id，避免“同轮首次发现 X + 又遇见 X”。
    const discovery = pickDiscovery(destinationId, rarity, rng, pickedIds)
    if (discovery) {
      picks.push(discovery)
      pickedIds.add(discovery.id)
    }
  }

  // 前两次完整完成专注：保底至少一条尚未收集的发现。
  // 被替换进来的未收集发现与其余抽取结果天然不同（其余结果要么也在未收集池中，
  // 那样 alreadyNew 已为真不会进入此分支；要么已在图鉴中），因此去重不受影响。
  const isEarlyStage = (state.world.stats.completedFocusCount || 0) < FIRST_TWO_SESSIONS_GUARANTEE
  if (isEarlyStage) {
    const alreadyNew = picks.some(discovery => !state.world.discoveries[discovery.id])
    if (!alreadyNew) {
      const destinationDiscoveries = DISCOVERIES.filter(item => item.destinationId === destinationId)
      const unseen = destinationDiscoveries.filter(item => !state.world.discoveries[item.id])
      if (unseen.length) {
        picks[0] = unseen[Math.floor(rng() * unseen.length)]
      }
    }
  }

  return picks.map(discovery => applyDiscovery(state, discovery, at))
}

/** 提前结束且达到最短专注时长：只给一条普通发现。 */
function rollEarlyExpedition(state, session, at) {
  const destinationId = session.destinationId || DEFAULT_DESTINATION_ID
  const rng = mulberry32(hashString(`${session.id}|${destinationId}|early|${session.startedAt}`))
  const discovery = pickDiscovery(destinationId, 'common', rng)
  return discovery ? [applyDiscovery(state, discovery, at)] : []
}

/**
 * 结束当前会话里的专注。调用前 state.lastSettledAt 应已推进到 endedAt，
 * 且 world 已按专注倍率累计到结束时刻。
 * @param {object} state - 状态。
 * @param {number} endedAt - 结束时刻。
 * @param {boolean} completed - 是否完整完成。
 */
function finishFocus(state, endedAt, completed) {
  const session = state.session
  if (!session || session.kind !== 'focus') return
  const flow = isFlowFocus(session)
  const plannedMs = flow ? null : session.plannedMs
  const actualMs = Math.max(0, Number(session.elapsedMs) || 0)
  const focusedMs = flow
    ? actualMs
    : completed
      ? plannedMs
      : Math.max(0, Math.min(plannedMs, actualMs))
  // Flowtime 没有预定终点：只有实际专注满 5 分钟才算完成；
  // 固定时长沿用 P0 的语义（由 settle / endFocusEarly 决定 completed）。
  const isCompleted = completed && (!flow || focusedMs >= MIN_FOCUS_MINUTES * MINUTE_MS)
  const destinationId = session.destinationId || DEFAULT_DESTINATION_ID

  const harvest = harvestMature(state)
  const discoveries = isCompleted
    ? rollCompletedExpedition(state, session, endedAt)
    : flow
      ? []
      : focusedMs >= MIN_EARLY_DISCOVERY_MS
        ? rollEarlyExpedition(state, session, endedAt)
        : []
  const duplicateGold = discoveries.reduce((sum, item) => sum + (item.convertedGold || 0), 0)

  const stats = state.world.stats
  if (isCompleted) stats.completedFocusCount += 1
  else stats.earlyFocusCount += 1
  stats.totalFocusMs += focusedMs

  // 自动休息长度：固定时长看计划时长（P0）；Flowtime 看实际专注时长。
  const autoBreakBasis = flow ? focusedMs : plannedMs
  const autoBreakMs = isCompleted && state.settings.autoBreak
    ? (autoBreakBasis > LONG_BREAK_THRESHOLD_MINUTES * MINUTE_MS ? LONG_BREAK_MS : SHORT_BREAK_MS)
    : 0

  const event = {
    type: 'focus',
    sessionId: session.id,
    label: session.label || '',
    startedAt: session.startedAt,
    endedAt,
    plannedMs,
    focusedMs,
    flow,
    status: isCompleted ? 'completed' : 'early',
    destinationId,
    destinationName: DESTINATIONS[destinationId]?.name || destinationId,
    harvest: harvest.items,
    harvestGold: harvest.totalGold,
    discoveries,
    duplicateGold,
    autoBreakMs: autoBreakMs || null,
    autoBreakEndsAt: autoBreakMs ? endedAt + autoBreakMs : null,
  }

  state.history.unshift({
    id: session.id,
    kind: 'focus',
    startedAt: session.startedAt,
    endedAt,
    plannedMs,
    focusedMs,
    flow,
    status: isCompleted ? 'completed' : 'early',
    label: session.label || '',
    destinationId,
    harvest: harvest.items,
    harvestGold: harvest.totalGold,
    discoveries: discoveries.map(item => ({
      id: item.id,
      title: item.title,
      rarity: item.rarity,
      isNew: item.isNew,
      duplicate: item.duplicate,
      convertedGold: item.convertedGold,
    })),
    duplicateGold,
  })
  if (state.history.length > HISTORY_LIMIT) state.history = state.history.slice(0, HISTORY_LIMIT)

  addReportEvent(state, event, endedAt)

  // 结束专注：清掉本次会话与出门状态，再按设置进入休息。
  state.session = null
  state.expedition = null
  if (autoBreakMs > 0) {
    state.session = {
      id: newId('break'),
      kind: 'break',
      startedAt: endedAt,
      plannedMs: autoBreakMs,
      endsAt: endedAt + autoBreakMs,
      pausedAt: null,
      remainingMs: autoBreakMs,
      elapsedMs: 0,
      label: '',
      destinationId: null,
      afterFocusSessionId: session.id,
    }
  }
}

/**
 * 推进时间到 now：累计生长、结束到期会话、自动进入休息、结算空闲收获。
 * 返回是否修改了 state（Host 可据此决定是否写盘）。
 * @param {object} state - 状态。
 * @param {number} [now] - 目标时刻。
 * @returns {boolean} 是否发生变化。
 */
export function settle(state, now = Date.now()) {
  const target = toNow(now)
  let changed = false
  let longIdle = false

  if (!Number.isFinite(state.lastSettledAt)) {
    state.lastSettledAt = target
    return true
  }
  // 系统时间回拨：该次时间差按 0 处理——不回退结算基线、不改任何状态，
  // 等墙钟重新到达/超过旧基线后再正常推进，避免同一段时间被重复累计。
  if (target < state.lastSettledAt) {
    return false
  }

  let guard = 0
  while (state.lastSettledAt < target && guard < 24) {
    guard += 1
    const t0 = state.lastSettledAt
    const session = state.session

    if (session && session.pausedAt != null) {
      // 暂停时世界冻结，但仍把结算基点移到当下，避免恢复时补算暂停时间。
      state.lastSettledAt = target
      changed = true
      break
    }

    if (session) {
      if (session.kind === 'focus' && session.flow === true) {
        // Flowtime 没有终点：按专注倍率持续累计，直到用户主动结束。
        const elapsed = Math.max(0, target - t0)
        if (elapsed > 0) {
          accrueGrowth(state, elapsed, GROWTH_RATES.focus)
          session.elapsedMs = Math.max(0, (Number(session.elapsedMs) || 0) + elapsed)
        }
        state.lastSettledAt = target
        changed = true
        break
      }
      const endsAt = Number(session.endsAt)
      if (!Number.isFinite(endsAt)) {
        // 防御损坏状态：丢弃无法计算的会话，回到空闲。
        state.session = null
        state.expedition = null
        state.lastSettledAt = target
        changed = true
        break
      }
      const stepEnd = Math.min(target, endsAt)
      const elapsed = stepEnd - t0
      if (elapsed > 0) {
        const rate = session.kind === 'focus' ? GROWTH_RATES.focus : GROWTH_RATES.break
        accrueGrowth(state, elapsed, rate)
        session.elapsedMs = Math.min(session.plannedMs, (Number(session.elapsedMs) || 0) + elapsed)
        state.lastSettledAt = stepEnd
        changed = true
      }
      if (stepEnd >= endsAt) {
        if (session.kind === 'focus') {
          finishFocus(state, endsAt, true)
        } else {
          state.session = null
          state.expedition = null
        }
        changed = true
      }
    } else {
      const elapsed = target - t0
      if (elapsed > 0) {
        // 单次空闲间隔最多按 8 小时计；空闲倍率 ×0.25。
        if (elapsed >= IDLE_REPORT_MIN_MS) longIdle = true
        const counted = Math.min(elapsed, IDLE_CAP_MS)
        accrueGrowth(state, counted, GROWTH_RATES.idle)
        state.lastSettledAt = target
        changed = true
      }
    }
  }

  // 空闲或休息时把成熟的地块自动收进仓（不买新种子、不重置地块）。
  // 休息不是专注，所以田间可以在休息结算点收成；专注中则等到专注结束。
  if (!state.session || state.session.kind === 'break') {
    const harvest = harvestMature(state)
    if (harvest.items.length > 0) {
      if (longIdle) {
        addReportEvent(state, {
          type: 'harvest',
          at: target,
          harvest: harvest.items,
          harvestGold: harvest.totalGold,
        }, target)
      }
      changed = true
    }
  }

  return changed
}

/**
 * 预览“下一轮开始时自动补种”会种哪些地、花多少钱。
 * 只读，不修改 state。
 *
 * 设置 autoSeedRare 关闭时，上次种的是已解锁稀有作物的空地会改种晨芽；
 * 仅当兜底晨芽确实买得起并进入 plantings 时，才把原候选记入 rareFallbacks
 * （实际 plantings/costGold 按晨芽计；买不起只记入 skipped，不记 rareFallbacks）。
 * 这些地块的 lastCropId 保留稀有作物偏好，之后开启 autoSeedRare 仍可恢复。
 * @param {object} state - 状态。
 * @returns {{enabled: boolean, plantings: Array<{plotIndex: number, cropId: string, seedCost: number}>, count: number, costGold: number, skipped: Array<{plotIndex: number, cropId: string, seedCost: number}>, rareFallbacks: Array<{plotIndex: number, cropId: string}>, remainingGold: number}} 预览。
 */
export function getStartPreview(state) {
  const unlocked = new Set(state.world.unlockedCrops || [])
  if (!state.settings.autoReplant) {
    return {
      enabled: false,
      plantings: [],
      count: 0,
      costGold: 0,
      skipped: [],
      rareFallbacks: [],
      remainingGold: state.world.coins,
    }
  }
  const autoSeedRare = state.settings.autoSeedRare === true
  let coins = state.world.coins
  const plantings = []
  const skipped = []
  const rareFallbacks = []
  const plotCount = Math.max(0, Math.min(MAX_PLOT_COUNT, state.world.plotCount || 0))
  for (let index = 0; index < plotCount; index += 1) {
    const plot = state.world.plots[index]
    if (!plot || plot.cropId) continue
    let cropId = plot.lastCropId || 'sprout'
    if (!unlocked.has(cropId) || !CROPS[cropId]) cropId = 'sprout'
    let crop = CROPS[cropId]
    if (!crop) continue
    // 稀有种子不默认自动补种：候选为已解锁稀有作物时改种晨芽（仅预览，不改 lastCropId）。
    let rareFallbackCropId = null
    if (!autoSeedRare && crop.rarity === 'rare') {
      rareFallbackCropId = cropId
      cropId = 'sprout'
      crop = CROPS[cropId]
    }
    if (!crop) continue
    if (coins >= crop.seedCost) {
      coins -= crop.seedCost
      plantings.push({ plotIndex: index, cropId, seedCost: crop.seedCost })
      // 只有真正买得起、会种下晨芽的兜底才记入 rareFallbacks（否则提示“会改种晨芽”不成立）。
      if (rareFallbackCropId) rareFallbacks.push({ plotIndex: index, cropId: rareFallbackCropId })
    } else {
      skipped.push({ plotIndex: index, cropId, seedCost: crop.seedCost })
    }
  }
  return {
    enabled: true,
    plantings,
    count: plantings.length,
    costGold: plantings.reduce((sum, item) => sum + item.seedCost, 0),
    skipped,
    rareFallbacks,
    remainingGold: coins,
  }
}

/**
 * Preview what auto-seeding would do with the coins left after a hypothetical
 * upgrade purchase. Pure/read-only: purchases and planting stay where they are;
 * the UI uses this only to warn before buying away next round's seed money.
 * Returns compact counts so the every-poll client snapshot stays small.
 * @param {object} state - 状态。
 * @param {string} upgradeId - 候选升级 id。
 * @returns {{enabled: boolean, count: number, costGold: number, skippedCount: number, rareFallbackCount: number, remainingGold: number, coinsAfter: number} | null}
 */
export function getUpgradeSeedPreview(state, upgradeId) {
  const upgrade = UPGRADE_BY_ID.get(String(upgradeId))
  if (!upgrade || !state || !state.world) return null
  const source = state.world
  const coinsAfter = Math.max(0, (Number(source.coins) || 0) - (Number(upgrade.costGold) || 0))
  const world = { ...source, coins: coinsAfter }
  if (upgrade.kind === 'plot') {
    world.plotCount = Math.min(MAX_PLOT_COUNT, upgrade.plotCount)
  } else if (upgrade.kind === 'crop') {
    const unlockedCrops = Array.isArray(source.unlockedCrops) ? source.unlockedCrops : []
    if (!unlockedCrops.includes(upgrade.cropId)) world.unlockedCrops = [...unlockedCrops, upgrade.cropId]
  } else if (upgrade.kind === 'destination') {
    const unlockedDestinations = Array.isArray(source.unlockedDestinations) ? source.unlockedDestinations : []
    if (!unlockedDestinations.includes(upgrade.destinationId)) {
      world.unlockedDestinations = [...unlockedDestinations, upgrade.destinationId]
    }
  }
  const preview = getStartPreview({ ...state, world })
  return {
    enabled: preview.enabled,
    count: preview.count,
    costGold: preview.costGold,
    skippedCount: Array.isArray(preview.skipped) ? preview.skipped.length : 0,
    rareFallbackCount: Array.isArray(preview.rareFallbacks) ? preview.rareFallbacks.length : 0,
    remainingGold: preview.remainingGold,
    coinsAfter,
  }
}

/**
 * 开始一轮专注。若当前在休息中，会直接跳过剩余休息（不惩罚）。
 * @param {object} state - 状态。
 * @param {number} now - 当前时刻。
 * @param {{minutes?: number, mode?: 'fixed'|'flow', label?: string, destinationId?: string}} [input] - 输入。
 * @returns {{ok: true, planted: number} | {ok: false, error: string}} 结果。
 */
export function startFocus(state, now, input = {}) {
  now = toNow(now)
  if (!input || typeof input !== 'object') input = {}
  settle(state, now)
  now = actionNow(state, now)
  if (state.session && state.session.kind === 'focus') return { ok: false, error: 'focus-active' }

  const requestedMode = input.mode === undefined ? 'fixed' : input.mode
  if (typeof requestedMode !== 'string' || !FOCUS_MODES.includes(requestedMode)) {
    return { ok: false, error: 'invalid-mode' }
  }
  const flow = requestedMode === 'flow'

  let plannedMs = null
  let fixedMinutes = null
  if (!flow) {
    fixedMinutes = input.minutes === undefined ? state.settings.defaultFocusMin : Number(input.minutes)
    if (!Number.isInteger(fixedMinutes) || fixedMinutes < MIN_FOCUS_MINUTES || fixedMinutes > MAX_FOCUS_MINUTES) {
      return { ok: false, error: 'invalid-minutes' }
    }
    plannedMs = fixedMinutes * MINUTE_MS
  }
  const destinationId = input.destinationId || state.world.lastDestinationId || DEFAULT_DESTINATION_ID
  if (!DESTINATIONS[destinationId]) return { ok: false, error: 'invalid-destination' }
  if (!state.world.unlockedDestinations.includes(destinationId)) return { ok: false, error: 'destination-locked' }

  const label = typeof input.label === 'string' ? input.label.trim().slice(0, 40) : ''

  if (state.session && state.session.kind === 'break') {
    state.session = null
  }

  const preview = getStartPreview(state)
  // 稀有兜底改种晨芽的地块保留 lastCropId（稀有作物偏好），其余照常更新。
  const rareFallbackIndexes = new Set((preview.rareFallbacks || []).map(item => item.plotIndex))
  for (const planting of preview.plantings) {
    const plot = state.world.plots[planting.plotIndex]
    if (!plot) continue
    plot.cropId = planting.cropId
    plot.growthMs = 0
    if (!rareFallbackIndexes.has(planting.plotIndex)) plot.lastCropId = planting.cropId
    addGold(state, -planting.seedCost)
  }

  const session = flow
    ? {
        id: newId('focus'),
        kind: 'focus',
        flow: true,
        startedAt: now,
        plannedMs: null,
        endsAt: null,
        pausedAt: null,
        remainingMs: null,
        elapsedMs: 0,
        label,
        destinationId,
      }
    : {
        id: newId('focus'),
        kind: 'focus',
        flow: false,
        startedAt: now,
        plannedMs,
        endsAt: now + plannedMs,
        pausedAt: null,
        remainingMs: plannedMs,
        elapsedMs: 0,
        label,
        destinationId,
      }
  state.session = session
  state.expedition = {
    id: newId('expedition'),
    sessionId: session.id,
    destinationId,
    startedAt: now,
    returnsAt: flow ? null : session.endsAt,
  }
  state.world.lastDestinationId = destinationId
  state.onboardingDone = true
  // 固定时长专注成功开始后记住这次选择（Flowtime 不改变 defaultFocusMin）。
  if (!flow) state.settings.defaultFocusMin = fixedMinutes
  state.lastSettledAt = now
  return { ok: true, planted: preview.count }
}

/** 暂停当前专注。 */
export function pauseFocus(state, now) {
  now = toNow(now)
  settle(state, now)
  now = actionNow(state, now)
  if (!state.session || state.session.kind !== 'focus') return { ok: false, error: 'no-active-focus' }
  if (state.session.pausedAt != null) return { ok: true, changed: false }
  const session = state.session
  session.pausedAt = now
  if (isFlowFocus(session)) {
    // Flowtime 没有 endsAt/remainingMs，暂停只是停止累计。
    session.endsAt = null
    session.remainingMs = null
  } else {
    session.remainingMs = Math.max(0, Number(session.endsAt) - now)
    session.endsAt = null
  }
  return { ok: true, changed: true }
}

/** 继续暂停的专注。 */
export function resumeFocus(state, now) {
  now = toNow(now)
  settle(state, now)
  now = actionNow(state, now)
  if (!state.session || state.session.kind !== 'focus') return { ok: false, error: 'no-active-focus' }
  if (state.session.pausedAt == null) return { ok: true, changed: false }
  const session = state.session
  if (isFlowFocus(session)) {
    session.pausedAt = null
    return { ok: true, changed: true }
  }
  session.endsAt = now + Math.max(0, Number(session.remainingMs) || 0)
  session.pausedAt = null
  return { ok: true, changed: true }
}

/**
 * 提前结束专注：按实际已专注时间结算；不会有“失败”或惩罚。
 * 若刚好到达终点，settle 可能已经将其按完成处理，此时本函数返回成功且不重复结算。
 */
export function endFocusEarly(state, now) {
  now = toNow(now)
  const hadFocus = state.session?.kind === 'focus'
  settle(state, now)
  if (!state.session) {
    // The focus may have reached its natural end in the settle above; when
    // autoBreak is off there is then no session left to finish, but the
    // request itself was fulfilled exactly at the boundary.
    if (hadFocus) return { ok: true, alreadyCompleted: true }
    return { ok: false, error: 'no-active-focus' }
  }
  if (state.session.kind === 'break') return { ok: true, alreadyCompleted: true }
  now = actionNow(state, now)
  if (isFlowFocus(state.session)) {
    // Flowtime：现在结束即按实际专注时长结算；≥5 分钟算完成，<5 分钟算提前。
    const focusedMs = Math.max(0, Number(state.session.elapsedMs) || 0)
    finishFocus(state, now, focusedMs >= MIN_FOCUS_MINUTES * MINUTE_MS)
  } else {
    // 固定时长：保持 P0 的提前结束规则不变。
    finishFocus(state, now, false)
  }
  state.lastSettledAt = now
  return { ok: true, alreadyCompleted: false }
}

/** 跳过当前休息。 */
export function skipBreak(state, now) {
  now = toNow(now)
  settle(state, now)
  if (!state.session || state.session.kind !== 'break') return { ok: false, error: 'no-active-break' }
  now = actionNow(state, now)
  state.session = null
  state.expedition = null
  state.lastSettledAt = now
  const harvest = harvestMature(state)
  if (harvest.items.length > 0) {
    addReportEvent(state, {
      type: 'harvest',
      at: now,
      harvest: harvest.items,
      harvestGold: harvest.totalGold,
    }, now)
  }
  return { ok: true }
}

/** 在一块空地上种植已解锁的作物。 */
export function plant(state, now, input = {}) {
  now = toNow(now)
  settle(state, now)
  if (state.session && state.session.kind === 'focus') return { ok: false, error: 'focus-active' }
  const plotIndex = Number(input.plotIndex)
  if (!Number.isInteger(plotIndex) || plotIndex < 0 || plotIndex >= state.world.plotCount) {
    return { ok: false, error: 'plot-unavailable' }
  }
  const plot = state.world.plots[plotIndex]
  if (!plot) return { ok: false, error: 'plot-unavailable' }
  if (plot.cropId) return { ok: false, error: 'plot-occupied' }
  const cropId = String(input.cropId || '')
  const crop = CROPS[cropId]
  if (!crop) return { ok: false, error: 'invalid-crop' }
  if (!state.world.unlockedCrops.includes(cropId)) return { ok: false, error: 'crop-locked' }
  if (state.world.coins < crop.seedCost) return { ok: false, error: 'insufficient-gold' }
  addGold(state, -crop.seedCost)
  plot.cropId = cropId
  plot.growthMs = 0
  plot.lastCropId = cropId
  return { ok: true }
}

function upgradeOwned(state, upgrade) {
  if (upgrade.kind === 'plot') return state.world.plotCount >= upgrade.plotCount
  if (upgrade.kind === 'crop') return state.world.unlockedCrops.includes(upgrade.cropId)
  if (upgrade.kind === 'destination') return state.world.unlockedDestinations.includes(upgrade.destinationId)
  // 装饰不改变世界字段，已拥有只由 purchasedUpgrades 记录。
  if (upgrade.kind === 'decoration') return state.world.purchasedUpgrades.includes(upgrade.id)
  return false
}

function upgradeState(state, upgrade) {
  const requiredDiscoveryId = upgrade.requiresDiscoveryId || null
  // 真实缺口数：即使因前置/指定发现未满足而提前返回，也如实给客户端展示数量门槛。
  const missingDiscoveries = Math.max(0, (upgrade.discoveriesRequired || 0) - getUniqueDiscoveryCount(state))
  const owned = upgradeOwned(state, upgrade)
  if (owned) {
    return {
      owned: true,
      available: false,
      reason: 'owned',
      missingGold: 0,
      missingDiscoveries: 0,
      requiredDiscoveryId,
    }
  }
  for (const requiredId of upgrade.requires || []) {
    const required = UPGRADE_BY_ID.get(requiredId)
    if (!required || !upgradeOwned(state, required)) {
      return {
        owned: false,
        available: false,
        reason: 'prerequisite',
        missingGold: 0,
        missingDiscoveries,
        requiredDiscoveryId,
      }
    }
  }
  // 稀有种子解锁：需要先遇见指定发现。发现门槛先于发现数量与金币判定。
  if (requiredDiscoveryId && !(state.world.discoveries || {})[requiredDiscoveryId]) {
    return {
      owned: false,
      available: false,
      reason: 'discovery-required',
      missingGold: Math.max(0, upgrade.costGold - state.world.coins),
      missingDiscoveries,
      requiredDiscoveryId,
    }
  }
  if (missingDiscoveries > 0) {
    return {
      owned: false,
      available: false,
      reason: 'insufficient-discoveries',
      missingGold: Math.max(0, upgrade.costGold - state.world.coins),
      missingDiscoveries,
      requiredDiscoveryId,
    }
  }
  const missingGold = Math.max(0, upgrade.costGold - state.world.coins)
  if (missingGold > 0) {
    return {
      owned: false,
      available: false,
      reason: 'insufficient-gold',
      missingGold,
      missingDiscoveries: 0,
      requiredDiscoveryId,
    }
  }
  return {
    owned: false,
    available: true,
    reason: null,
    missingGold: 0,
    missingDiscoveries: 0,
    requiredDiscoveryId,
  }
}

/** 返回所有解锁项的展示状态，供 UI 决定“可购买/已拥有/条件未满足”。 */
export function getUpgradeViews(state) {
  return UPGRADE_ORDER.map(id => {
    const upgrade = UPGRADE_BY_ID.get(id)
    const status = upgradeState(state, upgrade)
    return { ...upgrade, ...status }
  })
}

/** 购买一项成长解锁。 */
export function buyUpgrade(state, now, upgradeId) {
  now = toNow(now)
  settle(state, now)
  if (state.session && state.session.kind === 'focus') return { ok: false, error: 'focus-active' }
  const upgrade = UPGRADE_BY_ID.get(String(upgradeId))
  if (!upgrade) return { ok: false, error: 'invalid-upgrade' }
  const status = upgradeState(state, upgrade)
  if (status.owned) return { ok: false, error: 'upgrade-owned' }
  if (status.reason === 'prerequisite') return { ok: false, error: 'upgrade-locked' }
  if (status.reason === 'discovery-required') return { ok: false, error: 'discovery-required' }
  if (status.reason === 'insufficient-discoveries') return { ok: false, error: 'insufficient-discoveries' }
  if (status.reason === 'insufficient-gold') return { ok: false, error: 'insufficient-gold' }
  addGold(state, -upgrade.costGold)
  if (upgrade.kind === 'plot') {
    state.world.plotCount = Math.min(MAX_PLOT_COUNT, upgrade.plotCount)
  } else if (upgrade.kind === 'crop') {
    if (!state.world.unlockedCrops.includes(upgrade.cropId)) state.world.unlockedCrops.push(upgrade.cropId)
  } else if (upgrade.kind === 'destination') {
    if (!state.world.unlockedDestinations.includes(upgrade.destinationId)) {
      state.world.unlockedDestinations.push(upgrade.destinationId)
    }
  }
  if (!state.world.purchasedUpgrades.includes(upgrade.id)) state.world.purchasedUpgrades.push(upgrade.id)
  return { ok: true }
}

/** 更新设置；未知键忽略，非法值返回错误且不修改。 */
export function updateSettings(state, patch = {}) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return { ok: false, error: 'invalid-settings' }
  const next = { ...state.settings }
  if (hasOwn(patch, 'defaultFocusMin')) {
    const minutes = Number(patch.defaultFocusMin)
    if (!Number.isInteger(minutes) || minutes < MIN_FOCUS_MINUTES || minutes > MAX_FOCUS_MINUTES) {
      return { ok: false, error: 'invalid-minutes' }
    }
    next.defaultFocusMin = minutes
  }
  for (const key of ['autoBreak', 'autoReplant', 'autoSeedRare', 'sound', 'notify', 'showCapsule', 'seasonEffects', 'linkDshSession']) {
    if (hasOwn(patch, key)) {
      if (typeof patch[key] !== 'boolean') return { ok: false, error: 'invalid-settings' }
      next[key] = patch[key]
    }
  }
  if (hasOwn(patch, 'ambientTrack')) {
    if (typeof patch.ambientTrack !== 'string' || !AMBIENT_TRACKS.includes(patch.ambientTrack)) {
      return { ok: false, error: 'invalid-settings' }
    }
    next.ambientTrack = patch.ambientTrack
  }
  if (hasOwn(patch, 'ambientVolume')) {
    const volume = patch.ambientVolume
    if (typeof volume !== 'number' || !Number.isFinite(volume) || volume < 0 || volume > 1) {
      return { ok: false, error: 'invalid-settings' }
    }
    next.ambientVolume = volume
  }
  if (hasOwn(patch, 'musicTrack')) {
    if (typeof patch.musicTrack !== 'string' || !MUSIC_TRACKS.includes(patch.musicTrack)) {
      return { ok: false, error: 'invalid-settings' }
    }
    next.musicTrack = patch.musicTrack
  }
  if (hasOwn(patch, 'musicVolume')) {
    const volume = patch.musicVolume
    if (typeof volume !== 'number' || !Number.isFinite(volume) || volume < 0 || volume > 1) {
      return { ok: false, error: 'invalid-settings' }
    }
    next.musicVolume = volume
  }
  if (hasOwn(patch, 'capsulePos')) {
    const position = patch.capsulePos
    if (position === null) {
      next.capsulePos = null
    } else {
      if (!position || typeof position !== 'object' || Array.isArray(position)) {
        return { ok: false, error: 'invalid-settings' }
      }
      // 只接受恰好 { x, y } 两个有限数字，且都在 [0,1]；多余嵌套字段一律拒绝。
      const keys = Object.keys(position)
      if (keys.length !== 2 || !hasOwn(position, 'x') || !hasOwn(position, 'y')) {
        return { ok: false, error: 'invalid-settings' }
      }
      const { x, y } = position
      if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 1) {
        return { ok: false, error: 'invalid-settings' }
      }
      if (typeof y !== 'number' || !Number.isFinite(y) || y < 0 || y > 1) {
        return { ok: false, error: 'invalid-settings' }
      }
      next.capsulePos = { x, y }
    }
  }
  if (hasOwn(patch, 'capsuleDock')) {
    const dock = patch.capsuleDock
    // 只接受 null（未贴边）或 'left' / 'right'；其余一律整体拒绝，不产生部分更新。
    if (dock !== null && !CAPSULE_DOCK_SIDES.includes(dock)) {
      return { ok: false, error: 'invalid-settings' }
    }
    next.capsuleDock = dock
  }
  state.settings = next
  return { ok: true }
}

/** 清掉待展示的报告（用户点了“收下”）。 */
export function markReportSeen(state) {
  if (!state.pendingReport) return { ok: true, changed: false }
  state.pendingReport = null
  return { ok: true, changed: true }
}

/** 关闭首次引导。 */
export function dismissOnboarding(state) {
  if (state.onboardingDone) return { ok: true, changed: false }
  state.onboardingDone = true
  return { ok: true, changed: true }
}

// ---------------------------------------------------------------------------
// 3B 邮局：回信与固定等待（派生视图只读；replyMail 是唯一邮件写入器）
// ---------------------------------------------------------------------------

/** 是否已遇见阿汐（仅由 wickholm-cape-08 发现记录派生，不存标志位）。 */
export function isMailUnlocked(state) {
  return Boolean(state && state.world && state.world.discoveries
    && state.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID])
}

/** 读取邮件回复序列；只读、容忍旧式/畸形状态，最多取已定义的 4 封。 */
function mailRepliesOf(state) {
  const replies = state && state.mail && Array.isArray(state.mail.replies) ? state.mail.replies : []
  return replies.length > MAIL_LETTERS.length ? replies.slice(0, MAIL_LETTERS.length) : replies
}

/**
 * 纯派生邮件视图：不 settle、不写 state、不生成任何内容。
 * @param {object} state - 状态。
 * @param {number} [now] - 当前时刻（Epoch ms）。
 * @returns {{unlocked: boolean, deliveredLetterIds: string[], currentLetterId: string|null, waiting: boolean, friends: boolean, nextReplyAt: number|null}} 视图。
 */
export function getMailView(state, now = Date.now()) {
  const current = toNow(now)
  if (!isMailUnlocked(state)) {
    return {
      unlocked: false,
      deliveredLetterIds: [],
      currentLetterId: null,
      waiting: false,
      friends: false,
      nextReplyAt: null,
    }
  }
  const replies = mailRepliesOf(state)
  const count = replies.length
  const rawNext = state.mail ? state.mail.nextReplyAt : null
  const nextReplyAt = Number.isFinite(rawNext) ? rawNext : null
  // 到达即派生：now >= nextReplyAt 含等号；没有可用的 nextReplyAt 时视为已到点。
  const due = count === 0 || nextReplyAt === null || current >= nextReplyAt
  const deliveredCount = Math.min(count + (due ? 1 : 0), MAIL_LETTERS.length)
  const deliveredLetterIds = MAIL_LETTERS.slice(0, deliveredCount).map(letter => letter.id)

  if (count === 0) {
    return {
      unlocked: true,
      deliveredLetterIds,
      currentLetterId: MAIL_LETTERS[0].id,
      waiting: false,
      friends: false,
      nextReplyAt,
    }
  }
  if (count < MAIL_LETTERS.length) {
    return {
      unlocked: true,
      deliveredLetterIds,
      currentLetterId: due ? MAIL_LETTERS[count].id : null,
      waiting: !due,
      friends: false,
      nextReplyAt,
    }
  }
  return {
    unlocked: true,
    deliveredLetterIds,
    currentLetterId: null,
    waiting: !due,
    friends: due,
    nextReplyAt,
  }
}

/**
 * 寄出一封回信——唯一邮件写入器。只改 state.mail；不 settle、不产生奖励或其他副作用。
 * @param {object} state - 状态。
 * @param {number} now - 当前时刻（Epoch ms）；成功时原样记为 sentAt。
 * @param {{letterId?: string, replyId?: string}} [input] - 当前信 id 与完整 reply id。
 * @returns {{ok: true} | {ok: false, error: 'mail-locked'|'mail-complete'|'mail-waiting'|'mail-not-current'|'invalid-mail-reply'}} 结果。
 */
export function replyMail(state, now, input = {}) {
  const current = toNow(now)
  if (!isMailUnlocked(state)) return { ok: false, error: 'mail-locked' }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'invalid-mail-reply' }
  }
  const { letterId, replyId } = input
  if (typeof letterId !== 'string' || typeof replyId !== 'string') {
    return { ok: false, error: 'invalid-mail-reply' }
  }
  const letter = MAIL_LETTERS.find(item => item.id === letterId)
  if (!letter) return { ok: false, error: 'invalid-mail-reply' }
  if (!letter.replies.some(reply => reply.id === replyId)) {
    return { ok: false, error: 'invalid-mail-reply' }
  }

  const replies = mailRepliesOf(state)
  const count = replies.length
  const rawNext = state.mail ? state.mail.nextReplyAt : null
  const due = count === 0 || !Number.isFinite(rawNext) || current >= rawNext

  if (count >= MAIL_LETTERS.length) {
    // 四封都回过了：留页已到 → mail-complete；仍在对第四封的等待中 → mail-waiting。
    return { ok: false, error: due ? 'mail-complete' : 'mail-waiting' }
  }
  if (!due) {
    // 等待中：试图回复尚未到达的下一封 → mail-waiting；其余（重复/更早）→ mail-not-current。
    return { ok: false, error: letterId === MAIL_LETTERS[count].id ? 'mail-waiting' : 'mail-not-current' }
  }
  if (letterId !== MAIL_LETTERS[count].id) return { ok: false, error: 'mail-not-current' }

  if (!state.mail || typeof state.mail !== 'object') {
    state.mail = { replies: [], nextReplyAt: null }
  }
  state.mail.replies = [...replies, { replyId, sentAt: current }]
  state.mail.nextReplyAt = current + MAIL_REPLY_DELAY_MS
  return { ok: true }
}

/**
 * 给 Client 的只读快照。Host 应在调用前先 settle。
 * @param {object} state - 状态。
 * @param {number} [now] - 当前时间。
 * @returns {object} 快照。
 */
export function getClientSnapshot(state, now = Date.now()) {
  const current = toNow(now)
  return {
    state,
    now: current,
    content: {
      crops: CROPS,
      cropOrder: CROP_ORDER,
      maxPlotCount: MAX_PLOT_COUNT,
      destinations: DESTINATIONS,
      destinationOrder: DESTINATION_ORDER,
      companions: COMPANIONS,
      upgrades: UPGRADES,
      upgradeOrder: UPGRADE_ORDER,
      discoveries: DISCOVERIES,
      mail: { letters: MAIL_LETTERS, keepsake: MAIL_KEEPSAKE },
      en: EN_CONTENT,
      focusPresets: FOCUS_PRESET_MINUTES,
      focusModes: FOCUS_MODES,
      ambientTracks: AMBIENT_TRACKS,
      minFocusMinutes: MIN_FOCUS_MINUTES,
      maxFocusMinutes: MAX_FOCUS_MINUTES,
      rules: {
        shortBreakMs: SHORT_BREAK_MS,
        longBreakMs: LONG_BREAK_MS,
        longBreakThresholdMinutes: LONG_BREAK_THRESHOLD_MINUTES,
        minEarlyDiscoveryMs: MIN_EARLY_DISCOVERY_MS,
        growthRates: GROWTH_RATES,
        idleCapMs: IDLE_CAP_MS,
        duplicateGold: DUPLICATE_GOLD,
      },
    },
    derived: {
      mode: getMode(state),
      remainingMs: getRemainingMs(state, current),
      elapsedMs: getElapsedMs(state, current),
      uniqueDiscoveries: getUniqueDiscoveryCount(state),
      totalDiscoveries: DISCOVERIES.length,
      startPreview: getStartPreview(state),
      upgradeSeedPreviews: Object.fromEntries(
        UPGRADE_ORDER.map(id => [id, getUpgradeSeedPreview(state, id)]),
      ),
      upgrades: getUpgradeViews(state),
      mail: getMailView(state, current),
    },
  }
}

/**
 * 只读 agent 工具 `focus_world_status` 的纯逻辑：不 settle、不修改 state、不读时间以外的输入。
 * 只输出有界的概览字段，绝不包含任务标签、历史明细、设置或路径。
 * @param {object} state - 状态。
 * @param {number} [now] - 当前时间。
 * @returns {object} 有界状态对象（Host 负责 JSON.stringify）。
 */
export function getToolStatus(state, now = Date.now()) {
  const current = toNow(now)
  const session = state.session || null
  const paused = Boolean(session && session.pausedAt != null)
  const flow = isFlowFocus(session)
  let destinationId = state.world.lastDestinationId
  if (session && session.kind === 'focus' && DESTINATIONS[session.destinationId]) {
    destinationId = session.destinationId
  }
  if (!DESTINATIONS[destinationId]) destinationId = DEFAULT_DESTINATION_ID
  const destination = DESTINATIONS[destinationId]

  const endsAt = session && session.pausedAt == null && !flow ? Number(session.endsAt) : null
  const sessionExpired = Boolean(
    session && session.pausedAt == null && !flow && Number.isFinite(endsAt) && current >= endsAt,
  )

  let planted = 0
  for (const plot of state.world.plots) {
    if (plot && plot.cropId) planted += 1
  }

  return {
    mode: getMode(state),
    paused,
    flow,
    remainingSeconds: Math.ceil(getRemainingMs(state, current) / 1000),
    elapsedSeconds: Math.floor(getElapsedMs(state, current) / 1000),
    coins: state.world.coins,
    plots: { unlocked: state.world.plotCount, planted },
    unlockedCrops: [...state.world.unlockedCrops],
    unlockedDestinations: [...state.world.unlockedDestinations],
    journal: { found: getUniqueDiscoveryCount(state), total: DISCOVERIES.length },
    destination: { id: destinationId, name: destination.name },
    sessionExpired,
  }
}

// 便于测试或 Host 做离线校验的常量出口。
export const ENGINE_CONSTANTS = Object.freeze({
  SCHEMA_VERSION,
  MINUTE_MS,
  HOUR_MS,
  SHORT_BREAK_MS,
  LONG_BREAK_MS,
  IDLE_CAP_MS,
})
