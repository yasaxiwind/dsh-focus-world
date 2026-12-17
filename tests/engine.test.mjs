/**
 * 专注小世界 · 纯逻辑引擎自动化测试
 *
 * 运行方式（在 focus-world 目录下）：
 *   node --test tests/engine.test.mjs
 *
 * 约定：
 * - 所有测试都传显式时间戳（固定基准 T0），不读取真实 Date.now。
 * - 每个 test 使用独立创建/构造的状态，不共享可变对象。
 * - 引擎内部生成的会话/报告 id 带随机性，断言只依赖前缀与不变量，不写死精确 id。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

import {
  ENGINE_CONSTANTS,
  SCHEMA_VERSION,
  buyUpgrade,
  createInitialState,
  dismissOnboarding,
  endFocusEarly,
  getClientSnapshot,
  getElapsedMs,
  getMode,
  getRemainingMs,
  getStartPreview,
  getToolStatus,
  getUniqueDiscoveryCount,
  getUpgradeViews,
  markReportSeen,
  pauseFocus,
  plant,
  resumeFocus,
  settle,
  skipBreak,
  startFocus,
  updateSettings,
} from '../lib/engine.js'

import {
  AMBIENT_TRACKS,
  CROPS,
  CROP_ORDER,
  DEFAULT_SETTINGS,
  DESTINATIONS,
  DESTINATION_ORDER,
  DUPLICATE_GOLD,
  FIRST_TWO_SESSIONS_GUARANTEE,
  FOCUS_MODES,
  GROWTH_RATES,
  HOUR_MS,
  IDLE_CAP_MS,
  INITIAL_COINS,
  INITIAL_PLANTED_PLOTS,
  INITIAL_PLOT_COUNT,
  INITIAL_UNLOCKED_CROPS,
  INITIAL_UNLOCKED_DESTINATIONS,
  LONG_BREAK_MS,
  LONG_BREAK_THRESHOLD_MINUTES,
  MAX_FOCUS_MINUTES,
  MAX_PLOT_COUNT,
  MIN_EARLY_DISCOVERY_MS,
  MIN_FOCUS_MINUTES,
  MINUTE_MS,
  SHORT_BREAK_MS,
  UPGRADES,
  UPGRADE_ORDER,
} from '../lib/rules.js'

import { DISCOVERIES } from '../lib/discoveries.js'
import { EN_CONTENT } from '../lib/content-en.js'

/** 固定基准时间戳（2027-01-15T08:00:00.000Z）。 */
const T0 = 1_800_000_000_000
const MIN = MINUTE_MS

const NEAR_FOREST_IDS = new Set(
  DISCOVERIES.filter(item => item.destinationId === 'near-forest').map(item => item.id),
)
const WIND_BELL_IDS = new Set(
  DISCOVERIES.filter(item => item.destinationId === 'windbell-valley').map(item => item.id),
)
const FIREFLY_MARSH_IDS = new Set(
  DISCOVERIES.filter(item => item.destinationId === 'firefly-marsh').map(item => item.id),
)

function fresh(now = T0) {
  return createInitialState(now)
}

function clone(value) {
  return structuredClone(value)
}

/** 开始专注并断言成功；默认 25 分钟。 */
function beginFocus(state, now, options = {}) {
  const result = startFocus(state, now, { minutes: 25, ...options })
  assert.equal(result.ok, true, `startFocus 应成功，实际：${JSON.stringify(result)}`)
  return result
}

/** 开始一轮 Flowtime 并断言成功。 */
function beginFlow(state, now, options = {}) {
  const result = startFocus(state, now, { mode: 'flow', ...options })
  assert.equal(result.ok, true, `startFocus(flow) 应成功，实际：${JSON.stringify(result)}`)
  return result
}

/** 取最近一条 focus 类型的待展示报告事件。 */
function focusEvent(state) {
  const events = state.pendingReport
    ? state.pendingReport.events.filter(event => event.type === 'focus')
    : []
  return events.length > 0 ? events[events.length - 1] : undefined
}

/** 直接写入前 count 条某目的地的发现（用于构造已收集/解锁条件）。 */
function seedDiscoveries(state, count, destinationId = 'near-forest', at = T0) {
  const pool = DISCOVERIES.filter(item => item.destinationId === destinationId)
  const picked = pool.slice(0, count)
  for (const item of picked) {
    state.world.discoveries[item.id] = { firstFoundAt: at, lastFoundAt: at, count: 1 }
  }
  return picked.map(item => item.id)
}

/** 把某目的地的发现池全部标记为已收集。 */
function collectWholePool(state, destinationId = 'near-forest', at = T0) {
  const pool = DISCOVERIES.filter(item => item.destinationId === destinationId)
  return seedDiscoveries(state, pool.length, destinationId, at)
}

function upgradeView(state, upgradeId) {
  return getUpgradeViews(state).find(item => item.id === upgradeId)
}

// ---------------------------------------------------------------------------
// 1. 新存档形状
// ---------------------------------------------------------------------------

test('1. 新存档形状（v3）：16 格田地、4 块初始地、2 块预种晨芽、30 金币与初始解锁', () => {
  const state = fresh()

  assert.equal(state.schemaVersion, 3)
  assert.equal(state.schemaVersion, SCHEMA_VERSION)
  assert.equal(state.createdAt, T0)
  assert.equal(state.lastSettledAt, T0)
  assert.equal(state.onboardingDone, false)
  assert.equal(state.session, null)
  assert.equal(state.expedition, null)
  assert.deepEqual(state.history, [])
  assert.equal(state.pendingReport, null)
  assert.deepEqual(state.settings, DEFAULT_SETTINGS)
  assert.equal(state.settings.autoBreak, true)
  assert.equal(state.settings.autoReplant, true)
  assert.equal(state.settings.autoSeedRare, false)
  assert.equal(state.settings.defaultFocusMin, 25)
  // P1 新设置默认值
  assert.equal(state.settings.ambientTrack, 'off')
  assert.equal(state.settings.ambientVolume, 0.35)
  assert.equal(state.settings.seasonEffects, true)
  assert.equal(state.settings.capsulePos, null)
  assert.equal(state.settings.capsuleDock, null)
  assert.equal(state.settings.linkDshSession, false)
  assert.deepEqual(Object.keys(state.settings).sort(), [
    'ambientTrack', 'ambientVolume', 'autoBreak', 'autoReplant', 'autoSeedRare', 'capsuleDock', 'capsulePos', 'defaultFocusMin',
    'linkDshSession', 'notify', 'seasonEffects', 'showCapsule', 'sound',
  ])
  assert.deepEqual([...FOCUS_MODES], ['fixed', 'flow'])
  assert.deepEqual([...AMBIENT_TRACKS], ['off', 'rain', 'breeze', 'stream'])

  const { world } = state
  assert.equal(world.coins, 30)
  assert.equal(world.coins, INITIAL_COINS)
  assert.equal(world.plotCount, 4)
  assert.equal(world.plotCount, INITIAL_PLOT_COUNT)
  assert.equal(MAX_PLOT_COUNT, 16)
  // 内部保留到最大地块数（16 格），但当前只解锁 4 块
  assert.equal(world.plots.length, MAX_PLOT_COUNT)
  assert.equal(world.plots.length, 16)

  assert.deepEqual(INITIAL_PLANTED_PLOTS.map(entry => ({ index: entry.index, cropId: entry.cropId })), [
    { index: 0, cropId: 'sprout' },
    { index: 1, cropId: 'sprout' },
  ])
  assert.deepEqual(world.plots.slice(0, 2), [
    { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' },
    { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' },
  ])
  for (let index = 2; index < MAX_PLOT_COUNT; index += 1) {
    assert.deepEqual(world.plots[index], { cropId: null, growthMs: 0, lastCropId: null }, `plot ${index} 应为空`)
  }

  assert.deepEqual(world.unlockedCrops, ['sprout', 'gold'])
  assert.deepEqual(world.unlockedCrops, [...INITIAL_UNLOCKED_CROPS])
  assert.equal(world.unlockedCrops.includes('sprout'), true)
  assert.equal(world.unlockedCrops.includes('gold'), true)
  for (const id of ['star', 'radish', 'berry', 'glowgrass']) {
    assert.equal(world.unlockedCrops.includes(id), false, `${id} 不应初始解锁`)
  }

  assert.deepEqual(world.unlockedDestinations, ['near-forest'])
  assert.deepEqual(world.unlockedDestinations, [...INITIAL_UNLOCKED_DESTINATIONS])
  assert.equal(world.unlockedDestinations.includes('near-forest'), true)
  assert.equal(world.unlockedDestinations.includes('windbell-valley'), false)
  assert.equal(world.lastDestinationId, 'near-forest')

  assert.deepEqual(world.purchasedUpgrades, [])
  assert.deepEqual(world.discoveries, {})
  assert.deepEqual(world.stats, {
    completedFocusCount: 0,
    earlyFocusCount: 0,
    totalFocusMs: 0,
    totalHarvestGold: 0,
  })

  // 每次创建互不共享可变对象
  const other = fresh()
  assert.notEqual(state.world.plots, other.world.plots)
  assert.notEqual(state.settings, other.settings)
  state.world.plotCount = 5
  state.world.plots[2].cropId = 'gold'
  state.settings.autoBreak = false
  assert.equal(other.world.plotCount, 4)
  assert.equal(other.world.plots[2].cropId, null)
  assert.equal(other.settings.autoBreak, true)
})

// ---------------------------------------------------------------------------
// 2. 开始 25 分钟专注：自动补种
// ---------------------------------------------------------------------------

test('2. 开始 25 分钟专注：自动补种扣款、4 块地有作物、预览与实际一致', () => {
  const state = fresh()
  const beforePreview = clone(state)
  const preview = getStartPreview(state)
  assert.deepEqual(state, beforePreview, 'getStartPreview 不应修改 state')

  assert.equal(preview.enabled, true)
  assert.equal(preview.count, 2)
  assert.equal(preview.costGold, 10)
  assert.equal(preview.remainingGold, 20)
  assert.deepEqual(preview.plantings, [
    { plotIndex: 2, cropId: 'sprout', seedCost: 5 },
    { plotIndex: 3, cropId: 'sprout', seedCost: 5 },
  ])
  assert.deepEqual(preview.skipped, [])
  assert.deepEqual(preview.rareFallbacks, [])

  const result = startFocus(state, T0, { minutes: 25, label: '  写测试  ' })
  assert.deepEqual(result, { ok: true, planted: 2 })

  // 实际扣款与预览一致
  assert.equal(INITIAL_COINS - state.world.coins, preview.costGold)
  assert.equal(state.world.coins, preview.remainingGold)
  assert.equal(state.world.coins, 20)

  for (let index = 0; index < 4; index += 1) {
    assert.deepEqual(
      state.world.plots[index],
      { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' },
      `plot ${index} 应已种下晨芽`,
    )
  }
  for (let index = 4; index < MAX_PLOT_COUNT; index += 1) {
    assert.equal(state.world.plots[index].cropId, null)
  }

  const { session } = state
  assert.equal(session.kind, 'focus')
  assert.equal(typeof session.id, 'string')
  assert.match(session.id, /^focus-/)
  assert.equal(session.startedAt, T0)
  assert.equal(session.plannedMs, 25 * MIN)
  assert.equal(session.endsAt, T0 + 25 * MIN)
  assert.equal(session.pausedAt, null)
  assert.equal(session.elapsedMs, 0)
  assert.equal(session.remainingMs, 25 * MIN)
  assert.equal(session.destinationId, 'near-forest')
  assert.equal(session.label, '写测试')
  assert.equal(getMode(state), 'focus')

  assert.notEqual(state.expedition, null)
  assert.equal(typeof state.expedition.id, 'string')
  assert.match(state.expedition.id, /^expedition-/)
  assert.equal(state.expedition.sessionId, session.id)
  assert.equal(state.expedition.destinationId, 'near-forest')
  assert.equal(state.expedition.startedAt, T0)
  assert.equal(state.expedition.returnsAt, session.endsAt)
  assert.equal(state.lastSettledAt, T0)

  // 专注进行中再次开始专注：返回 focus-active，且不改变状态
  const afterStart = clone(state)
  assert.deepEqual(startFocus(state, T0, { minutes: 25 }), { ok: false, error: 'focus-active' })
  assert.deepEqual(state, afterStart)
})

// ---------------------------------------------------------------------------
// 3. 完整 25 分钟专注：结算、收获、自动休息与报告
// ---------------------------------------------------------------------------

test('3. 完整 25 分钟专注：4 块晨芽成熟、收获金币、自动进入 5 分钟休息', () => {
  const state = fresh()
  beginFocus(state, T0)
  const coinsAfterStart = state.world.coins
  assert.equal(coinsAfterStart, 20)

  assert.equal(settle(state, T0 + 25 * MIN), true)

  for (let index = 0; index < 4; index += 1) {
    assert.deepEqual(
      state.world.plots[index],
      { cropId: null, growthMs: 0, lastCropId: 'sprout' },
      `plot ${index} 的晨芽应已成熟并收获`,
    )
  }

  // history
  assert.equal(state.history.length, 1)
  const entry = state.history[0]
  assert.equal(entry.kind, 'focus')
  assert.equal(entry.status, 'completed')
  assert.equal(entry.startedAt, T0)
  assert.equal(entry.endedAt, T0 + 25 * MIN)
  assert.equal(entry.plannedMs, 25 * MIN)
  assert.equal(entry.focusedMs, 25 * MIN)
  assert.equal(entry.destinationId, 'near-forest')
  assert.equal(entry.harvestGold, 48)
  assert.deepEqual(entry.harvest, [{ cropId: 'sprout', name: '晨芽', count: 4, gold: 48 }])

  // pendingReport 的 focus 事件
  assert.notEqual(state.pendingReport, null)
  assert.equal(state.pendingReport.events.length, 1)
  const event = state.pendingReport.events[0]
  assert.equal(event.type, 'focus')
  assert.equal(event.status, 'completed')
  assert.equal(event.sessionId, entry.id)
  assert.equal(event.startedAt, T0)
  assert.equal(event.endedAt, T0 + 25 * MIN)
  assert.equal(event.plannedMs, 25 * MIN)
  assert.equal(event.focusedMs, 25 * MIN)
  assert.equal(event.plannedMs, event.focusedMs)
  assert.equal(event.destinationId, 'near-forest')
  assert.equal(event.destinationName, '近郊林径')
  assert.equal(event.harvestGold, 48)
  assert.deepEqual(event.harvest, [{ cropId: 'sprout', name: '晨芽', count: 4, gold: 48 }])
  assert.equal(event.autoBreakMs, SHORT_BREAK_MS)
  assert.equal(event.autoBreakEndsAt, T0 + 30 * MIN)
  assert.equal(
    event.duplicateGold,
    event.discoveries.reduce((sum, item) => sum + item.convertedGold, 0),
  )

  // 发现：第一次完整专注保底至少一条新发现
  assert.ok(event.discoveries.length >= 1)
  assert.equal(event.discoveries.some(item => item.isNew === true), true, '首次完整专注至少应新增一条发现')
  for (const item of event.discoveries) {
    assert.equal(typeof item.id, 'string')
    assert.equal(typeof item.title, 'string')
    assert.ok(item.title.length > 0)
    assert.equal(typeof item.text, 'string')
    assert.ok(item.text.length > 0)
    assert.ok(item.rarity === 'common' || item.rarity === 'rare')
    assert.equal(item.destinationId, 'near-forest')
    assert.equal(typeof item.isNew, 'boolean')
    assert.equal(typeof item.duplicate, 'boolean')
    assert.equal(typeof item.convertedGold, 'number')
    assert.equal(item.isNew, !item.duplicate)
    if (item.duplicate) {
      assert.equal(item.convertedGold, DUPLICATE_GOLD[item.rarity])
    } else {
      assert.equal(item.convertedGold, 0)
      assert.ok(NEAR_FOREST_IDS.has(item.id))
    }
  }
  assert.deepEqual(
    entry.discoveries,
    event.discoveries.map(item => ({
      id: item.id,
      title: item.title,
      rarity: item.rarity,
      isNew: item.isNew,
      duplicate: item.duplicate,
      convertedGold: item.convertedGold,
    })),
  )

  // 金币与统计
  assert.equal(state.world.coins, coinsAfterStart + 48 + event.duplicateGold)
  assert.equal(state.world.stats.completedFocusCount, 1)
  assert.equal(state.world.stats.earlyFocusCount, 0)
  assert.equal(state.world.stats.totalFocusMs, 25 * MIN)
  assert.equal(state.world.stats.totalHarvestGold, 48)

  // discoveries 存储
  const storedIds = Object.keys(state.world.discoveries)
  const newIds = [...new Set(event.discoveries.filter(item => item.isNew).map(item => item.id))]
  assert.equal(getUniqueDiscoveryCount(state), storedIds.length)
  assert.ok(newIds.length >= 1)
  assert.equal(storedIds.length, newIds.length)
  for (const id of newIds) {
    assert.equal(Object.prototype.hasOwnProperty.call(state.world.discoveries, id), true)
  }
  for (const stored of Object.values(state.world.discoveries)) {
    assert.equal(stored.firstFoundAt, T0 + 25 * MIN)
    assert.equal(stored.lastFoundAt, T0 + 25 * MIN)
    assert.equal(Number.isInteger(stored.count), true)
    assert.ok(stored.count >= 1)
  }

  // 会话自动变成 5 分钟休息
  const { session } = state
  assert.notEqual(session, null)
  assert.equal(session.kind, 'break')
  assert.match(session.id, /^break-/)
  assert.equal(session.startedAt, T0 + 25 * MIN)
  assert.equal(session.plannedMs, SHORT_BREAK_MS)
  assert.equal(session.plannedMs, 5 * MIN)
  assert.equal(session.endsAt, T0 + 30 * MIN)
  assert.equal(session.pausedAt, null)
  assert.equal(session.elapsedMs, 0)
  assert.equal(session.remainingMs, 5 * MIN)
  assert.equal(session.destinationId, null)
  assert.equal(session.afterFocusSessionId, entry.id)
  assert.equal(getMode(state), 'break')
  assert.equal(state.expedition, null)
})

// ---------------------------------------------------------------------------
// 4. 前两次完整专注的发现保底
// ---------------------------------------------------------------------------

test('4. 前两次完整专注：每次都保证至少新增一条发现，存储与报告字段一致', () => {
  assert.equal(FIRST_TWO_SESSIONS_GUARANTEE, 2)
  const state = fresh()
  const seenIds = new Set()
  let now = T0
  let expectedCoins = INITIAL_COINS

  for (let round = 1; round <= 2; round += 1) {
    const uniqueBefore = getUniqueDiscoveryCount(state)
    assert.equal(uniqueBefore, seenIds.size)

    const preview = getStartPreview(state)
    assert.equal(preview.count, round === 1 ? 2 : 4, `第 ${round} 轮开始前应分别有 2 / 4 块空地`)
    assert.equal(preview.costGold, round === 1 ? 10 : 20)

    const startResult = startFocus(state, now, { minutes: 25, destinationId: 'near-forest' })
    assert.deepEqual(startResult, { ok: true, planted: preview.count })
    expectedCoins -= preview.costGold
    assert.equal(state.world.coins, expectedCoins)

    const endedAt = now + 25 * MIN
    settle(state, endedAt)

    assert.equal(state.history.length, round, `完成 ${round} 轮后 history 应有 ${round} 条`)
    const entry = state.history[0]
    assert.equal(entry.status, 'completed')
    assert.equal(entry.endedAt, endedAt)
    assert.equal(entry.focusedMs, 25 * MIN)

    const event = focusEvent(state)
    assert.notEqual(event, undefined)
    assert.equal(event.status, 'completed')
    assert.equal(event.endedAt, endedAt)

    // 每轮都至少新增一条发现
    assert.equal(entry.discoveries.some(item => item.isNew === true), true, `第 ${round} 次完整专注应至少新增一条发现`)
    assert.equal(event.discoveries.some(item => item.isNew === true), true)
    const newIdsThisRound = [...new Set(entry.discoveries.filter(item => item.isNew).map(item => item.id))]
    assert.ok(newIdsThisRound.length >= 1)
    for (const id of newIdsThisRound) {
      assert.equal(seenIds.has(id), false, `第 ${round} 轮的新发现 ${id} 不应此前已存在`)
      seenIds.add(id)
    }

    const uniqueAfter = getUniqueDiscoveryCount(state)
    assert.ok(uniqueAfter > uniqueBefore, `第 ${round} 次完整专注后独特发现数应增加`)
    assert.equal(uniqueAfter, seenIds.size)
    assert.ok(uniqueAfter >= round)

    // 报告里的 isNew/duplicate 类型与取值合理
    for (const item of entry.discoveries) {
      assert.equal(typeof item.isNew, 'boolean')
      assert.equal(typeof item.duplicate, 'boolean')
      assert.equal(item.isNew, !item.duplicate)
      assert.equal(typeof item.convertedGold, 'number')
      assert.equal(typeof item.rarity, 'string')
      if (item.duplicate) {
        assert.equal(item.convertedGold, DUPLICATE_GOLD[item.rarity])
        assert.ok(item.convertedGold > 0)
      } else {
        assert.equal(item.convertedGold, 0)
      }
    }
    for (const stored of Object.values(state.world.discoveries)) {
      assert.equal(typeof stored.firstFoundAt, 'number')
      assert.equal(typeof stored.lastFoundAt, 'number')
      assert.equal(Number.isInteger(stored.count), true)
      assert.ok(stored.count >= 1)
    }
    // 存储中的 count 等于截至当时历史中该发现出现的总次数
    for (const [id, stored] of Object.entries(state.world.discoveries)) {
      let appearances = 0
      for (const historyEntry of state.history) {
        for (const found of historyEntry.discoveries) {
          if (found.id === id) appearances += 1
        }
      }
      assert.equal(stored.count, appearances, `发现 ${id} 的存储计数应与历史记录一致`)
    }

    assert.equal(event.harvestGold, 48)
    expectedCoins += 48 + event.duplicateGold
    assert.equal(state.world.coins, expectedCoins)
    assert.equal(state.world.stats.completedFocusCount, round)

    now = endedAt
    if (round < 2) {
      assert.deepEqual(skipBreak(state, now), { ok: true })
      assert.equal(state.session, null)
    }
  }

  assert.equal(getUniqueDiscoveryCount(state), seenIds.size)
  assert.ok(seenIds.size >= 2)
  assert.ok(seenIds.size <= Object.keys(state.world.discoveries).length)
  assert.equal(state.world.stats.totalFocusMs, 50 * MIN)
  assert.equal(state.world.stats.totalHarvestGold, 96)
  assert.equal(state.world.stats.earlyFocusCount, 0)
  assert.equal(
    state.history.reduce((sum, item) => sum + item.duplicateGold, 0),
    state.pendingReport.events.reduce(
      (sum, item) => sum + (item.type === 'focus' ? item.duplicateGold : 0),
      0,
    ),
  )
})

// ---------------------------------------------------------------------------
// 5. 提前结束（3 分钟）
// ---------------------------------------------------------------------------

test('5. 提前结束 3 分钟：early、无发现、不启动休息、金币不因未成熟作物增加', () => {
  const state = fresh()
  beginFocus(state, T0)
  const coinsAfterStart = state.world.coins
  assert.equal(coinsAfterStart, 20)

  assert.deepEqual(endFocusEarly(state, T0 + 3 * MIN), { ok: true, alreadyCompleted: false })

  const event = focusEvent(state)
  assert.notEqual(event, undefined)
  assert.equal(event.type, 'focus')
  assert.equal(event.status, 'early')
  assert.equal(event.focusedMs, 3 * MIN)
  assert.equal(event.plannedMs, 25 * MIN)
  assert.equal(event.endedAt, T0 + 3 * MIN)
  assert.equal(event.autoBreakMs, null)
  assert.equal(event.autoBreakEndsAt, null)
  assert.deepEqual(event.harvest, [])
  assert.equal(event.harvestGold, 0)
  assert.deepEqual(event.discoveries, [])
  assert.equal(event.duplicateGold, 0)

  // 不启动 break
  assert.equal(state.session, null, '提前结束不应启动休息')
  assert.equal(state.expedition, null)
  assert.equal(getMode(state), 'idle')
  assert.equal(getRemainingMs(state, T0 + 3 * MIN), 0)

  assert.equal(state.history.length, 1)
  const entry = state.history[0]
  assert.equal(entry.kind, 'focus')
  assert.equal(entry.status, 'early')
  assert.equal(entry.focusedMs, 3 * MIN)
  assert.deepEqual(entry.discoveries, [])
  assert.equal(entry.harvestGold, 0)

  // 统计：not completed，early +1
  assert.equal(state.world.stats.completedFocusCount, 0)
  assert.equal(state.world.stats.earlyFocusCount, 1)
  assert.equal(state.world.stats.totalFocusMs, 3 * MIN)
  assert.equal(state.world.stats.totalHarvestGold, 0)

  // 不足 5 分钟：没有发现
  assert.deepEqual(state.world.discoveries, {})
  assert.equal(getUniqueDiscoveryCount(state), 0)

  // 金币只按真实成熟情况增加：3 分钟不足以让晨芽成熟
  assert.equal(state.world.coins, coinsAfterStart)
  assert.equal(state.world.coins, 20)
  for (let index = 0; index < 4; index += 1) {
    assert.equal(state.world.plots[index].cropId, 'sprout')
    assert.equal(state.world.plots[index].growthMs, 3 * MIN)
  }
  assert.equal(state.lastSettledAt, T0 + 3 * MIN)
  assert.equal(state.pendingReport.events.length, 1)

  // 补充：12 分钟提前结束，按真实成熟情况收获晨芽，并给 1 条普通发现
  const harvested = fresh()
  beginFocus(harvested, T0)
  const harvestedStartCoins = harvested.world.coins
  endFocusEarly(harvested, T0 + 12 * MIN)
  const harvestedEvent = focusEvent(harvested)
  assert.equal(harvestedEvent.status, 'early')
  assert.equal(harvestedEvent.focusedMs, 12 * MIN)
  assert.equal(harvestedEvent.harvestGold, 48)
  assert.deepEqual(harvestedEvent.harvest, [{ cropId: 'sprout', name: '晨芽', count: 4, gold: 48 }])
  assert.equal(harvestedEvent.discoveries.length, 1)
  assert.equal(harvestedEvent.discoveries[0].rarity, 'common')
  assert.equal(harvestedEvent.discoveries[0].isNew, true)
  assert.equal(harvested.session, null)
  assert.equal(harvested.world.coins, harvestedStartCoins + 48 + harvestedEvent.duplicateGold)
  assert.equal(harvested.world.stats.earlyFocusCount, 1)
  assert.equal(harvested.world.stats.completedFocusCount, 0)
  assert.equal(harvested.world.stats.totalHarvestGold, 48)
  for (let index = 0; index < 4; index += 1) {
    assert.equal(harvested.world.plots[index].cropId, null)
  }
})

// ---------------------------------------------------------------------------
// 6. 提前结束 ≥5 分钟
// ---------------------------------------------------------------------------

test('6. 提前结束 6 分钟：得到 1 条 common 发现且不启动休息', () => {
  const state = fresh()
  beginFocus(state, T0)

  assert.deepEqual(endFocusEarly(state, T0 + 6 * MIN), { ok: true, alreadyCompleted: false })

  const event = focusEvent(state)
  assert.equal(event.status, 'early')
  assert.equal(event.focusedMs, 6 * MIN)
  assert.equal(event.endedAt, T0 + 6 * MIN)
  assert.equal(event.autoBreakMs, null)
  assert.equal(event.autoBreakEndsAt, null)
  assert.equal(event.harvestGold, 0)
  assert.equal(event.discoveries.length, 1)

  const found = event.discoveries[0]
  assert.equal(found.rarity, 'common')
  assert.equal(found.isNew, true)
  assert.equal(found.duplicate, false)
  assert.equal(found.convertedGold, 0)
  assert.equal(found.destinationId, 'near-forest')
  assert.ok(NEAR_FOREST_IDS.has(found.id))
  assert.equal(typeof found.title, 'string')
  assert.ok(found.title.length > 0)
  assert.equal(typeof found.text, 'string')
  assert.ok(found.text.length > 0)
  assert.equal(event.duplicateGold, 0)

  assert.equal(state.history[0].status, 'early')
  assert.equal(state.history[0].discoveries.length, 1)
  assert.equal(state.history[0].discoveries[0].id, found.id)

  assert.deepEqual(Object.keys(state.world.discoveries), [found.id])
  assert.deepEqual(state.world.discoveries[found.id], {
    firstFoundAt: T0 + 6 * MIN,
    lastFoundAt: T0 + 6 * MIN,
    count: 1,
  })
  assert.equal(getUniqueDiscoveryCount(state), 1)

  assert.equal(state.session, null)
  assert.equal(state.expedition, null)
  assert.equal(getMode(state), 'idle')
  assert.equal(state.world.stats.completedFocusCount, 0)
  assert.equal(state.world.stats.earlyFocusCount, 1)
  assert.equal(state.world.stats.totalFocusMs, 6 * MIN)
  assert.equal(state.world.stats.totalHarvestGold, 0)

  // 6 分钟仍不足以让晨芽成熟
  assert.equal(state.world.coins, 20)
  for (let index = 0; index < 4; index += 1) {
    assert.equal(state.world.plots[index].cropId, 'sprout')
    assert.equal(state.world.plots[index].growthMs, 6 * MIN)
  }
  assert.equal(state.lastSettledAt, T0 + 6 * MIN)
})

// ---------------------------------------------------------------------------
// 7. 暂停 / 继续
// ---------------------------------------------------------------------------

test('7. 暂停与继续：暂停期间不计入生长与已专注时长，完整结束按 15 分钟计', () => {
  const state = fresh()
  beginFocus(state, T0, { minutes: 15 })
  const coinsAfterStart = state.world.coins
  assert.equal(coinsAfterStart, 20)

  assert.deepEqual(pauseFocus(state, T0 + 5 * MIN), { ok: true, changed: true })
  assert.equal(state.session.pausedAt, T0 + 5 * MIN)
  assert.equal(state.session.endsAt, null)
  assert.equal(state.session.elapsedMs, 5 * MIN)
  assert.equal(state.session.remainingMs, 10 * MIN)
  assert.equal(state.session.plannedMs, 15 * MIN)
  for (let index = 0; index < 4; index += 1) {
    assert.equal(state.world.plots[index].growthMs, 5 * MIN)
  }
  assert.equal(getRemainingMs(state, T0 + 5 * MIN), 10 * MIN)

  // 暂停 25 分钟：世界冻结，elapsedMs 与生长都不变
  settle(state, T0 + 30 * MIN)
  assert.equal(state.lastSettledAt, T0 + 30 * MIN)
  assert.equal(state.session.kind, 'focus')
  assert.equal(state.session.pausedAt, T0 + 5 * MIN)
  assert.equal(state.session.endsAt, null)
  assert.equal(state.session.elapsedMs, 5 * MIN)
  assert.equal(state.session.remainingMs, 10 * MIN)
  assert.equal(getMode(state), 'focus')
  assert.equal(getRemainingMs(state, T0 + 30 * MIN), 10 * MIN)
  for (let index = 0; index < 4; index += 1) {
    assert.equal(state.world.plots[index].growthMs, 5 * MIN)
  }
  assert.equal(state.world.coins, 20)
  assert.equal(state.pendingReport, null)
  assert.equal(state.world.stats.completedFocusCount, 0)

  // 继续：从原定剩余 10 分钟接着跑，在 T0+40m 结束
  assert.deepEqual(resumeFocus(state, T0 + 30 * MIN), { ok: true, changed: true })
  assert.equal(state.session.pausedAt, null)
  assert.equal(state.session.endsAt, T0 + 40 * MIN)
  assert.equal(state.session.elapsedMs, 5 * MIN)
  assert.equal(state.session.remainingMs, 10 * MIN)
  assert.equal(getRemainingMs(state, T0 + 35 * MIN), 5 * MIN)

  settle(state, T0 + 40 * MIN)

  assert.equal(state.history.length, 1)
  const entry = state.history[0]
  assert.equal(entry.status, 'completed')
  assert.equal(entry.plannedMs, 15 * MIN)
  assert.equal(entry.focusedMs, 15 * MIN, '完整结束应计入计划的 15 分钟，而非墙钟 40 分钟')
  assert.equal(entry.endedAt, T0 + 40 * MIN)
  assert.equal(entry.harvestGold, 48)

  const event = focusEvent(state)
  assert.equal(event.status, 'completed')
  assert.equal(event.focusedMs, 15 * MIN)
  assert.equal(state.world.stats.completedFocusCount, 1)
  assert.equal(state.world.stats.earlyFocusCount, 0)
  assert.equal(state.world.stats.totalFocusMs, 15 * MIN)
  assert.equal(state.world.stats.totalHarvestGold, 48)
  assert.equal(state.world.coins, coinsAfterStart + 48 + event.duplicateGold)

  assert.notEqual(state.session, null)
  assert.equal(state.session.kind, 'break')
  assert.equal(state.session.startedAt, T0 + 40 * MIN)
  assert.equal(state.session.plannedMs, SHORT_BREAK_MS)
  for (let index = 0; index < 4; index += 1) {
    assert.equal(state.world.plots[index].cropId, null)
  }
})

// ---------------------------------------------------------------------------
// 8. 空闲生长与 8 小时上限 / 成熟封顶
// ---------------------------------------------------------------------------

test('8. 空闲生长：倍率 ×0.25、自动收获、10 小时后不重复收获与成熟封顶', () => {
  // 规则常量
  assert.equal(IDLE_CAP_MS, 8 * HOUR_MS)
  assert.equal(ENGINE_CONSTANTS.IDLE_CAP_MS, 8 * HOUR_MS)
  assert.equal(GROWTH_RATES.idle, 0.25)
  assert.equal(GROWTH_RATES.focus, 1)
  assert.equal(GROWTH_RATES.break, 0.25)

  // 新存档（2 块晨芽）完全空闲 10 小时：按 8h ×0.25 计，晨芽早已成熟并被收进仓
  const state = fresh()
  assert.equal(settle(state, T0 + 10 * HOUR_MS), true)
  assert.equal(state.lastSettledAt, T0 + 10 * HOUR_MS)
  assert.equal(state.world.coins, INITIAL_COINS + 24)
  assert.equal(state.world.coins, 54)
  assert.equal(state.world.stats.totalHarvestGold, 24)
  assert.equal(state.world.stats.completedFocusCount, 0)
  assert.equal(state.world.stats.totalFocusMs, 0)
  assert.deepEqual(state.world.plots.slice(0, 2), [
    { cropId: null, growthMs: 0, lastCropId: 'sprout' },
    { cropId: null, growthMs: 0, lastCropId: 'sprout' },
  ])
  assert.deepEqual(state.history, [])
  assert.notEqual(state.pendingReport, null)
  assert.equal(state.pendingReport.events.length, 1)
  const harvestEvent = state.pendingReport.events[0]
  assert.equal(harvestEvent.type, 'harvest')
  assert.equal(harvestEvent.at, T0 + 10 * HOUR_MS)
  assert.equal(harvestEvent.harvestGold, 24)
  assert.deepEqual(harvestEvent.harvest, [{ cropId: 'sprout', name: '晨芽', count: 2, gold: 24 }])

  // 再空闲 10 小时：不会重复收货，也不会超过上限
  assert.equal(settle(state, T0 + 20 * HOUR_MS), true)
  assert.equal(state.world.coins, 54)
  assert.equal(state.world.stats.totalHarvestGold, 24)
  assert.equal(state.pendingReport.events.length, 1)
  assert.deepEqual(state.world.plots.slice(0, 2), [
    { cropId: null, growthMs: 0, lastCropId: 'sprout' },
    { cropId: null, growthMs: 0, lastCropId: 'sprout' },
  ])

  // 未成熟的金穗：空闲 40 分钟 → 10 分钟生长（仍不足 25 分钟）；空闲到 10 小时 → 成熟并收进仓
  const gold = fresh()
  assert.deepEqual(plant(gold, T0, { plotIndex: 2, cropId: 'gold' }), { ok: true })
  assert.equal(gold.world.coins, 20)
  settle(gold, T0 + 40 * MIN)
  assert.equal(gold.world.plots[2].cropId, 'gold')
  assert.equal(gold.world.plots[2].growthMs, 10 * MIN)
  // 晨芽在空闲 40 分钟 ×0.25 = 10 分钟中已成熟并被自动收进仓
  assert.deepEqual(gold.world.plots[0], { cropId: null, growthMs: 0, lastCropId: 'sprout' })
  assert.equal(gold.world.coins, 20 + 24)
  assert.equal(gold.world.stats.totalHarvestGold, 24)
  assert.equal(gold.pendingReport.events.length, 1)

  settle(gold, T0 + 10 * HOUR_MS)
  assert.equal(gold.world.coins, 20 + 24 + 32)
  assert.equal(gold.world.coins, 76)
  assert.equal(gold.world.stats.totalHarvestGold, 56)
  assert.deepEqual(gold.world.plots[2], { cropId: null, growthMs: 0, lastCropId: 'gold' })
  assert.equal(gold.pendingReport.events.length, 2)
  const goldHarvest = gold.pendingReport.events[1]
  assert.equal(goldHarvest.type, 'harvest')
  assert.equal(goldHarvest.at, T0 + 10 * HOUR_MS)
  assert.deepEqual(goldHarvest.harvest, [{ cropId: 'gold', name: '金穗', count: 1, gold: 32 }])
  assert.equal(goldHarvest.harvestGold, 32)

  // 生长封顶：运行中 120 分钟专注，60 分钟后金穗的 growthMs 恰好停在 growMs（25 分钟）上限
  // 说明：空闲结算会自动收获成熟作物并重置 growthMs，因此无法在空闲 10 小时后直接观察到 25 分钟上限；
  // 这里用运行中的专注观察成熟封顶，同时上面已验证空闲下的自动收获。
  const capped = fresh()
  plant(capped, T0, { plotIndex: 2, cropId: 'gold' })
  beginFocus(capped, T0, { minutes: 120 })
  settle(capped, T0 + 60 * MIN)
  assert.equal(capped.session.kind, 'focus')
  assert.equal(capped.world.plots[2].cropId, 'gold')
  assert.equal(capped.world.plots[2].growthMs, 25 * MIN)
  assert.equal(capped.world.plots[2].growthMs, CROPS.gold.growMs)
  assert.equal(capped.world.stats.totalHarvestGold, 0)
  // 说明：内置作物最长生长时间为 50 分钟，空闲 8 小时上限 ×0.25 远超全部作物成熟所需时间，
  // 因此公开状态无法区分“计满 8 小时”与“无限计满”；以上验证了倍率、自动收获、无重复收获与成熟封顶。
})

// ---------------------------------------------------------------------------
// 9. 休息中开始新专注
// ---------------------------------------------------------------------------

test('9. 休息中立刻开始新专注：取消休息、进入 focus、不损失作物', () => {
  const state = fresh()
  beginFocus(state, T0)
  settle(state, T0 + 25 * MIN)
  assert.equal(state.session.kind, 'break')
  const coinsAfterFirst = state.world.coins
  const firstSessionId = state.history[0].id

  const result = startFocus(state, T0 + 25 * MIN, { minutes: 25, destinationId: 'near-forest' })
  assert.deepEqual(result, { ok: true, planted: 4 })
  assert.equal(state.session.kind, 'focus')
  assert.notEqual(state.session.id, firstSessionId)
  assert.match(state.session.id, /^focus-/)
  assert.equal(state.session.startedAt, T0 + 25 * MIN)
  assert.equal(state.session.endsAt, T0 + 50 * MIN)
  assert.equal(state.session.plannedMs, 25 * MIN)
  assert.equal(state.session.pausedAt, null)
  assert.equal(state.expedition.destinationId, 'near-forest')
  assert.equal(state.expedition.sessionId, state.session.id)
  assert.equal(state.expedition.returnsAt, T0 + 50 * MIN)
  assert.equal(getMode(state), 'focus')
  assert.equal(getRemainingMs(state, T0 + 25 * MIN), 25 * MIN)

  // 新的 4 块地已自动补种，上一轮收获已入账
  assert.equal(state.world.coins, coinsAfterFirst - 4 * CROPS.sprout.seedCost)
  assert.equal(state.world.coins, coinsAfterFirst - 20)
  for (let index = 0; index < 4; index += 1) {
    assert.deepEqual(state.world.plots[index], { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' })
  }
  assert.equal(state.history.length, 1)
  assert.equal(state.pendingReport.events.length, 1)

  // 新专注能正常完成
  settle(state, T0 + 50 * MIN)
  assert.equal(state.history.length, 2)
  assert.equal(state.history[0].startedAt, T0 + 25 * MIN)
  assert.equal(state.history[0].status, 'completed')
  assert.equal(state.history[0].focusedMs, 25 * MIN)
  assert.equal(state.world.stats.completedFocusCount, 2)
  assert.equal(state.session.kind, 'break')
  assert.equal(state.pendingReport.events.length, 2)
  assert.equal(
    state.world.coins,
    coinsAfterFirst - 20 + 48 + state.pendingReport.events[1].duplicateGold,
  )
})

// ---------------------------------------------------------------------------
// 10. autoBreak 关闭
// ---------------------------------------------------------------------------

test('10. autoBreak=false：完整结算后 session 为 null，不进入休息', () => {
  const state = fresh()
  assert.deepEqual(updateSettings(state, { autoBreak: false }), { ok: true })
  assert.equal(state.settings.autoBreak, false)
  assert.equal(state.settings.autoReplant, true)

  beginFocus(state, T0)
  assert.equal(state.world.coins, 20)
  settle(state, T0 + 25 * MIN)

  assert.equal(state.session, null)
  assert.equal(state.expedition, null)
  assert.equal(getMode(state), 'idle')
  assert.equal(getRemainingMs(state, T0 + 25 * MIN), 0)
  assert.equal(state.history.length, 1)
  assert.equal(state.history[0].status, 'completed')
  assert.equal(state.history[0].focusedMs, 25 * MIN)
  assert.equal(state.world.stats.completedFocusCount, 1)
  assert.equal(state.world.stats.totalHarvestGold, 48)

  const event = focusEvent(state)
  assert.equal(event.status, 'completed')
  assert.equal(event.autoBreakMs, null)
  assert.equal(event.autoBreakEndsAt, null)
  assert.equal(state.world.coins, 20 + 48 + event.duplicateGold)
  assert.equal(state.pendingReport.events.length, 1)

  // 完成后重复 settle 不再次结算，也不产生第二个事件
  const settledState = clone(state)
  assert.equal(settle(state, T0 + 25 * MIN), false)
  assert.deepEqual(state, settledState)
  assert.deepEqual(endFocusEarly(state, T0 + 25 * MIN), { ok: false, error: 'no-active-focus' })

  // 空闲状态下可以立刻开始下一轮
  assert.deepEqual(startFocus(state, T0 + 25 * MIN, { minutes: 25 }), { ok: true, planted: 4 })
  assert.equal(state.session.kind, 'focus')
})

// ---------------------------------------------------------------------------
// 11. 手动种植
// ---------------------------------------------------------------------------

test('11. 手动种植：成功扣款与 cropId/lastCropId，覆盖所有错误码', () => {
  // 成功路径
  const state = fresh()
  assert.deepEqual(plant(state, T0, { plotIndex: 2, cropId: 'gold' }), { ok: true })
  assert.equal(state.world.coins, 20)
  assert.deepEqual(state.world.plots[2], { cropId: 'gold', growthMs: 0, lastCropId: 'gold' })
  assert.deepEqual(plant(state, T0, { plotIndex: 3, cropId: 'sprout' }), { ok: true })
  assert.equal(state.world.coins, 15)
  assert.deepEqual(state.world.plots[3], { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' })

  // 已占用
  const occupied = fresh()
  assert.deepEqual(plant(occupied, T0, { plotIndex: 0, cropId: 'sprout' }), { ok: false, error: 'plot-occupied' })
  assert.equal(occupied.world.coins, 30)
  assert.deepEqual(occupied.world.plots[0], { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' })

  // 未解锁作物 / 未知作物
  const locked = fresh()
  assert.deepEqual(plant(locked, T0, { plotIndex: 2, cropId: 'star' }), { ok: false, error: 'crop-locked' })
  assert.equal(locked.world.coins, 30)
  assert.equal(locked.world.plots[2].cropId, null)
  assert.deepEqual(plant(locked, T0, { plotIndex: 2, cropId: 'unknown' }), { ok: false, error: 'invalid-crop' })
  assert.equal(locked.world.coins, 30)

  // 金币不足 / 恰好够
  const poor = fresh()
  poor.world.coins = 4
  assert.deepEqual(plant(poor, T0, { plotIndex: 2, cropId: 'sprout' }), { ok: false, error: 'insufficient-gold' })
  assert.equal(poor.world.coins, 4)
  assert.equal(poor.world.plots[2].cropId, null)
  poor.world.coins = 5
  assert.deepEqual(plant(poor, T0, { plotIndex: 2, cropId: 'sprout' }), { ok: true })
  assert.equal(poor.world.coins, 0)
  assert.deepEqual(poor.world.plots[2], { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' })

  // 专注进行中：不允许手动种植，错误优先于作物/地块校验
  const busy = fresh()
  beginFocus(busy, T0)
  const busyCoins = busy.world.coins
  assert.deepEqual(plant(busy, T0, { plotIndex: 2, cropId: 'star' }), { ok: false, error: 'focus-active' })
  assert.deepEqual(plant(busy, T0 + MIN, { plotIndex: 0, cropId: 'sprout' }), { ok: false, error: 'focus-active' })
  assert.equal(busy.world.coins, busyCoins)

  // 地块不可用
  const bounds = fresh()
  assert.deepEqual(plant(bounds, T0, { plotIndex: 4, cropId: 'sprout' }), { ok: false, error: 'plot-unavailable' })
  assert.deepEqual(plant(bounds, T0, { plotIndex: -1, cropId: 'sprout' }), { ok: false, error: 'plot-unavailable' })
  assert.deepEqual(plant(bounds, T0, { plotIndex: 1.5, cropId: 'sprout' }), { ok: false, error: 'plot-unavailable' })
  assert.equal(bounds.world.coins, 30)
  assert.equal(bounds.world.plots[2].cropId, null)
})

// ---------------------------------------------------------------------------
// 12. 升级解锁
// ---------------------------------------------------------------------------

test('12. 升级购买：plot-5/plot-6 前置、star 解锁、windbell 金币与发现条件、不可重复购买', () => {
  // plot-5 / plot-6
  const plots = fresh()
  assert.equal(upgradeView(plots, 'plot-5').owned, false)
  assert.equal(upgradeView(plots, 'plot-5').available, false)
  assert.equal(upgradeView(plots, 'plot-5').reason, 'insufficient-gold')
  assert.equal(upgradeView(plots, 'plot-5').missingGold, 50)
  assert.equal(upgradeView(plots, 'plot-5').missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(plots, T0, 'plot-5'), { ok: false, error: 'insufficient-gold' })

  plots.world.coins = 100
  assert.equal(upgradeView(plots, 'plot-5').available, true)
  assert.equal(upgradeView(plots, 'plot-5').reason, null)
  assert.equal(upgradeView(plots, 'plot-5').missingGold, 0)
  assert.equal(upgradeView(plots, 'plot-6').owned, false)
  assert.equal(upgradeView(plots, 'plot-6').available, false)
  assert.equal(upgradeView(plots, 'plot-6').reason, 'prerequisite')
  assert.equal(upgradeView(plots, 'plot-6').missingGold, 0)
  assert.equal(upgradeView(plots, 'plot-6').missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(plots, T0, 'plot-6'), { ok: false, error: 'upgrade-locked' })
  assert.equal(plots.world.plotCount, 4)
  assert.equal(plots.world.coins, 100)

  assert.deepEqual(buyUpgrade(plots, T0, 'plot-5'), { ok: true })
  assert.equal(plots.world.plotCount, 5)
  assert.equal(plots.world.coins, 20)
  assert.deepEqual(plots.world.purchasedUpgrades, ['plot-5'])
  assert.equal(upgradeView(plots, 'plot-5').owned, true)
  assert.equal(upgradeView(plots, 'plot-5').available, false)
  assert.equal(upgradeView(plots, 'plot-5').reason, 'owned')
  assert.deepEqual(buyUpgrade(plots, T0, 'plot-5'), { ok: false, error: 'upgrade-owned' })

  // 前置满足后 plot-6 仍需金币
  assert.equal(upgradeView(plots, 'plot-6').reason, 'insufficient-gold')
  assert.equal(upgradeView(plots, 'plot-6').missingGold, 140)
  assert.deepEqual(buyUpgrade(plots, T0, 'plot-6'), { ok: false, error: 'insufficient-gold' })
  plots.world.coins = 160
  assert.equal(upgradeView(plots, 'plot-6').available, true)
  assert.deepEqual(buyUpgrade(plots, T0, 'plot-6'), { ok: true })
  assert.equal(plots.world.plotCount, 6)
  assert.equal(plots.world.coins, 0)
  assert.deepEqual(plots.world.purchasedUpgrades, ['plot-5', 'plot-6'])
  assert.deepEqual(buyUpgrade(plots, T0, 'plot-6'), { ok: false, error: 'upgrade-owned' })

  // star 作物
  const star = fresh()
  assert.equal(upgradeView(star, 'star').reason, 'insufficient-gold')
  assert.equal(upgradeView(star, 'star').missingGold, 90)
  assert.deepEqual(buyUpgrade(star, T0, 'star'), { ok: false, error: 'insufficient-gold' })
  star.world.coins = 200
  assert.equal(upgradeView(star, 'star').available, true)
  assert.deepEqual(buyUpgrade(star, T0, 'star'), { ok: true })
  assert.equal(star.world.coins, 80)
  assert.deepEqual(star.world.unlockedCrops, ['sprout', 'gold', 'star'])
  assert.deepEqual(star.world.purchasedUpgrades, ['star'])
  assert.equal(upgradeView(star, 'star').owned, true)
  assert.equal(upgradeView(star, 'star').available, false)
  assert.equal(upgradeView(star, 'star').reason, 'owned')
  assert.deepEqual(buyUpgrade(star, T0, 'star'), { ok: false, error: 'upgrade-owned' })
  // 解锁后可手动种植
  assert.deepEqual(plant(star, T0, { plotIndex: 2, cropId: 'star' }), { ok: true })
  assert.equal(star.world.coins, 56)
  assert.deepEqual(star.world.plots[2], { cropId: 'star', growthMs: 0, lastCropId: 'star' })

  // windbell-valley：需要 4 个独特发现 + 80 金币
  const lowDisc = fresh() // 0 发现、30 金币
  assert.equal(upgradeView(lowDisc, 'windbell-valley').owned, false)
  assert.equal(upgradeView(lowDisc, 'windbell-valley').available, false)
  assert.equal(upgradeView(lowDisc, 'windbell-valley').reason, 'insufficient-discoveries')
  assert.equal(upgradeView(lowDisc, 'windbell-valley').missingDiscoveries, 4)
  assert.equal(upgradeView(lowDisc, 'windbell-valley').missingGold, 50)
  assert.deepEqual(buyUpgrade(lowDisc, T0, 'windbell-valley'), { ok: false, error: 'insufficient-discoveries' })
  assert.deepEqual(lowDisc.world.unlockedDestinations, ['near-forest'])

  const threeRich = fresh() // 3 发现、100 金币
  threeRich.world.coins = 100
  seedDiscoveries(threeRich, 3)
  const threeRichView = upgradeView(threeRich, 'windbell-valley')
  assert.equal(threeRichView.available, false)
  assert.equal(threeRichView.reason, 'insufficient-discoveries')
  assert.equal(threeRichView.missingDiscoveries, 1)
  assert.equal(threeRichView.missingGold, 0)
  assert.deepEqual(buyUpgrade(threeRich, T0, 'windbell-valley'), { ok: false, error: 'insufficient-discoveries' })
  assert.equal(threeRich.world.coins, 100)
  assert.deepEqual(threeRich.world.unlockedDestinations, ['near-forest'])

  const fourPoor = fresh() // 4 发现、30 金币
  seedDiscoveries(fourPoor, 4)
  const fourPoorView = upgradeView(fourPoor, 'windbell-valley')
  assert.equal(fourPoorView.available, false)
  assert.equal(fourPoorView.reason, 'insufficient-gold')
  assert.equal(fourPoorView.missingGold, 50)
  assert.equal(fourPoorView.missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(fourPoor, T0, 'windbell-valley'), { ok: false, error: 'insufficient-gold' })
  assert.equal(fourPoor.world.coins, 30)
  assert.deepEqual(fourPoor.world.unlockedDestinations, ['near-forest'])

  const fourRich = fresh() // 4 发现、200 金币
  fourRich.world.coins = 200
  seedDiscoveries(fourRich, 4)
  assert.equal(upgradeView(fourRich, 'windbell-valley').available, true)
  assert.equal(upgradeView(fourRich, 'windbell-valley').missingGold, 0)
  assert.equal(upgradeView(fourRich, 'windbell-valley').missingDiscoveries, 0)
  assert.equal(upgradeView(fourRich, 'windbell-valley').reason, null)
  assert.deepEqual(buyUpgrade(fourRich, T0, 'windbell-valley'), { ok: true })
  assert.equal(fourRich.world.coins, 120)
  assert.deepEqual(fourRich.world.unlockedDestinations, ['near-forest', 'windbell-valley'])
  assert.equal(upgradeView(fourRich, 'windbell-valley').owned, true)
  assert.equal(upgradeView(fourRich, 'windbell-valley').available, false)
  assert.equal(upgradeView(fourRich, 'windbell-valley').reason, 'owned')
  assert.deepEqual(buyUpgrade(fourRich, T0, 'windbell-valley'), { ok: false, error: 'upgrade-owned' })

  // 未知升级 id
  assert.deepEqual(buyUpgrade(star, T0, 'not-an-upgrade'), { ok: false, error: 'invalid-upgrade' })
})

// ---------------------------------------------------------------------------
// 13. 报告合并、标记已读与首次引导
// ---------------------------------------------------------------------------

test('13. pendingReport 合并多事件、markReportSeen 清空、dismissOnboarding 只改 onboardingDone', () => {
  const state = fresh()
  assert.deepEqual(plant(state, T0, { plotIndex: 2, cropId: 'gold' }), { ok: true })
  // 空闲 40 分钟 ×0.25 = 10 分钟生长：两块晨芽成熟并被收进仓
  settle(state, T0 + 40 * MIN)
  assert.notEqual(state.pendingReport, null)
  const reportId = state.pendingReport.id
  assert.equal(state.pendingReport.events.length, 1)
  assert.equal(state.pendingReport.events[0].type, 'harvest')
  assert.equal(state.pendingReport.events[0].harvestGold, 24)
  assert.equal(state.world.coins, 44)

  beginFocus(state, T0 + 40 * MIN)
  assert.equal(state.world.coins, 29)
  settle(state, T0 + 65 * MIN)
  const endedAt = T0 + 65 * MIN

  // 多次事件合并进同一个 pendingReport
  assert.equal(state.pendingReport.id, reportId, '多次事件应合并到同一份报告')
  assert.equal(state.pendingReport.events.length, 2)
  assert.equal(state.pendingReport.events[0].type, 'harvest')
  assert.equal(state.pendingReport.events[0].harvestGold, 24)
  const focusReport = state.pendingReport.events[1]
  assert.equal(focusReport.type, 'focus')
  assert.equal(focusReport.status, 'completed')
  assert.equal(focusReport.endedAt, endedAt)
  assert.equal(focusReport.harvestGold, 68)
  assert.equal(focusReport.autoBreakMs, SHORT_BREAK_MS)
  assert.equal(typeof state.pendingReport.createdAt, 'number')
  assert.equal(
    focusReport.harvest.reduce((sum, item) => sum + item.gold, 0),
    68,
  )
  assert.equal(focusReport.harvest.find(item => item.cropId === 'sprout').count, 3)
  assert.equal(focusReport.harvest.find(item => item.cropId === 'gold').count, 1)
  assert.equal(state.world.coins, 29 + 68 + focusReport.duplicateGold)
  assert.equal(state.world.stats.totalHarvestGold, 24 + 68)
  assert.equal(state.world.stats.completedFocusCount, 1)

  // markReportSeen 清空
  const beforeSeen = clone(state)
  assert.deepEqual(markReportSeen(state), { ok: true, changed: true })
  assert.equal(state.pendingReport, null)
  assert.deepEqual(state, { ...beforeSeen, pendingReport: null }, 'markReportSeen 只应清空 pendingReport')
  assert.deepEqual(markReportSeen(state), { ok: true, changed: false })
  assert.equal(state.pendingReport, null)

  // dismissOnboarding 只改 onboardingDone（用不经过 startFocus 的空闲收获来制造 pendingReport，
  // 因为当前引擎在 startFocus 时会自动把 onboardingDone 置为 true）
  const onboarding = fresh()
  assert.equal(onboarding.onboardingDone, false)
  assert.deepEqual(plant(onboarding, T0, { plotIndex: 2, cropId: 'gold' }), { ok: true })
  settle(onboarding, T0 + 40 * MIN)
  assert.equal(onboarding.onboardingDone, false, '空闲收获不应改变首次引导状态')
  assert.notEqual(onboarding.pendingReport, null)
  const beforeDismiss = clone(onboarding)
  assert.deepEqual(dismissOnboarding(onboarding), { ok: true, changed: true })
  assert.equal(onboarding.onboardingDone, true)
  const expected = { ...beforeDismiss, onboardingDone: true }
  assert.deepEqual(onboarding, expected, 'dismissOnboarding 只应修改 onboardingDone')
  assert.notEqual(onboarding.pendingReport, null)
  assert.deepEqual(dismissOnboarding(onboarding), { ok: true, changed: false })
  assert.deepEqual(onboarding, expected)

  // 当前引擎行为：成功开始专注也会结束首次引导
  const guided = fresh()
  beginFocus(guided, T0)
  assert.equal(guided.onboardingDone, true)
})

// ---------------------------------------------------------------------------
// 14. 客户端快照
// ---------------------------------------------------------------------------

test('14. getClientSnapshot：包含 state/now/content/derived，derived.mode/remainingMs/upgrades 正确', () => {
  const state = fresh()
  const stateBefore = clone(state)
  const snap = getClientSnapshot(state, T0)
  assert.deepEqual(state, stateBefore, 'getClientSnapshot 不应修改 state')
  assert.deepEqual(Object.keys(snap).sort(), ['content', 'derived', 'now', 'state'])
  assert.equal(snap.state, state)
  assert.equal(snap.now, T0)
  // 设置原样随快照下发，含 capsuleDock 默认值（未贴边）
  assert.equal(snap.state.settings.capsuleDock, null)

  // content
  assert.deepEqual(snap.content.crops, CROPS)
  assert.deepEqual(snap.content.cropOrder, CROP_ORDER)
  assert.equal(snap.content.maxPlotCount, MAX_PLOT_COUNT)
  assert.equal(snap.content.maxPlotCount, 16)
  assert.deepEqual(snap.content.destinations, DESTINATIONS)
  assert.deepEqual(snap.content.destinationOrder, DESTINATION_ORDER)
  assert.deepEqual(snap.content.upgrades, UPGRADES)
  assert.deepEqual(snap.content.upgradeOrder, UPGRADE_ORDER)
  assert.deepEqual(snap.content.discoveries, DISCOVERIES)
  assert.equal(snap.content.en, EN_CONTENT)
  assert.deepEqual(snap.content.focusModes, FOCUS_MODES)
  assert.deepEqual(snap.content.ambientTracks, AMBIENT_TRACKS)
  assert.deepEqual(snap.content.focusPresets, [15, 25, 50])
  assert.equal(snap.content.minFocusMinutes, MIN_FOCUS_MINUTES)
  assert.equal(snap.content.maxFocusMinutes, MAX_FOCUS_MINUTES)
  assert.equal(snap.content.rules.shortBreakMs, SHORT_BREAK_MS)
  assert.equal(snap.content.rules.longBreakMs, LONG_BREAK_MS)
  assert.equal(snap.content.rules.longBreakThresholdMinutes, LONG_BREAK_THRESHOLD_MINUTES)
  assert.equal(snap.content.rules.minEarlyDiscoveryMs, MIN_EARLY_DISCOVERY_MS)
  assert.equal(snap.content.rules.idleCapMs, IDLE_CAP_MS)
  assert.deepEqual(snap.content.rules.growthRates, { focus: 1, break: 0.25, idle: 0.25 })
  assert.deepEqual(snap.content.rules.duplicateGold, { common: 2, rare: 12 })

  // derived：空闲初始状态
  const { derived } = snap
  assert.equal(derived.mode, 'idle')
  assert.equal(derived.remainingMs, 0)
  assert.equal(derived.elapsedMs, 0)
  assert.equal(derived.uniqueDiscoveries, 0)
  assert.equal(derived.totalDiscoveries, DISCOVERIES.length)
  assert.equal(derived.totalDiscoveries, 24)
  assert.deepEqual(derived.startPreview, getStartPreview(state))
  assert.equal(derived.startPreview.enabled, true)
  assert.equal(derived.startPreview.count, 2)
  assert.equal(derived.startPreview.costGold, 10)
  assert.deepEqual(derived.startPreview.rareFallbacks, [])
  assert.deepEqual(derived.upgrades, getUpgradeViews(state))
  assert.deepEqual(derived.upgrades.map(item => item.id), [...UPGRADE_ORDER])
  for (const upgrade of derived.upgrades) {
    assert.equal(typeof upgrade.owned, 'boolean')
    assert.equal(typeof upgrade.available, 'boolean')
    assert.equal(typeof upgrade.missingGold, 'number')
    assert.equal(typeof upgrade.missingDiscoveries, 'number')
    assert.ok(upgrade.reason === null || typeof upgrade.reason === 'string')
    assert.ok(upgrade.requiredDiscoveryId === null || typeof upgrade.requiredDiscoveryId === 'string')
  }
  const byId = Object.fromEntries(derived.upgrades.map(item => [item.id, item]))
  assert.equal(byId['plot-5'].available, false)
  assert.equal(byId['plot-5'].reason, 'insufficient-gold')
  assert.equal(byId['plot-5'].missingGold, 50)
  assert.equal(byId['plot-6'].reason, 'prerequisite')
  assert.equal(byId.star.reason, 'insufficient-gold')
  assert.equal(byId.radish.reason, 'prerequisite')
  assert.equal(byId.berry.reason, 'prerequisite')
  assert.equal(byId.glowgrass.reason, 'prerequisite')
  assert.equal(byId.glowgrass.missingGold, 0)
  assert.equal(byId.glowgrass.requiredDiscoveryId, 'windbell-valley-07')
  assert.equal(byId.glowgrass.missingDiscoveries, 0)
  assert.equal(byId['plot-9'].reason, 'prerequisite')
  assert.equal(byId['plot-16'].reason, 'prerequisite')
  assert.equal(byId['windbell-valley'].reason, 'insufficient-discoveries')

  // 运行中的专注：remainingMs 随 now 减少，且读取快照不修改状态
  beginFocus(state, T0)
  const focusStarted = clone(state)
  const snap5 = getClientSnapshot(state, T0 + 5 * MIN)
  const snap10 = getClientSnapshot(state, T0 + 10 * MIN)
  assert.deepEqual(state, focusStarted, '快照读取不应推进或修改 state')
  assert.equal(snap5.derived.mode, 'focus')
  assert.equal(snap5.derived.remainingMs, 20 * MIN)
  assert.equal(snap5.derived.elapsedMs, 5 * MIN)
  assert.equal(snap10.derived.mode, 'focus')
  assert.equal(snap10.derived.remainingMs, 15 * MIN)
  assert.equal(snap10.derived.elapsedMs, 10 * MIN)
  assert.ok(snap10.derived.remainingMs < snap5.derived.remainingMs)
  assert.equal(snap5.now, T0 + 5 * MIN)
  assert.equal(snap5.derived.remainingMs, getRemainingMs(state, T0 + 5 * MIN))

  // 暂停时 remainingMs 固定；继续并结算后进入 break，再回到 idle
  assert.deepEqual(pauseFocus(state, T0 + 10 * MIN), { ok: true, changed: true })
  assert.equal(getClientSnapshot(state, T0 + 40 * MIN).derived.mode, 'focus')
  assert.equal(getClientSnapshot(state, T0 + 40 * MIN).derived.remainingMs, 15 * MIN)
  assert.equal(getClientSnapshot(state, T0 + 40 * MIN).derived.elapsedMs, 10 * MIN)
  assert.equal(getClientSnapshot(state, T0 + 50 * MIN).derived.remainingMs, 15 * MIN)
  assert.equal(getClientSnapshot(state, T0 + 50 * MIN).derived.elapsedMs, 10 * MIN)

  assert.deepEqual(resumeFocus(state, T0 + 40 * MIN), { ok: true, changed: true })
  settle(state, T0 + 55 * MIN)
  const breakSnap = getClientSnapshot(state, T0 + 55 * MIN)
  assert.equal(breakSnap.derived.mode, 'break')
  assert.equal(breakSnap.derived.remainingMs, 5 * MIN)
  assert.equal(breakSnap.derived.elapsedMs, 0)
  assert.equal(getClientSnapshot(state, T0 + 57 * MIN).derived.remainingMs, 3 * MIN)
  assert.equal(getClientSnapshot(state, T0 + 57 * MIN).derived.elapsedMs, 2 * MIN)

  settle(state, T0 + 60 * MIN)
  const idleSnap = getClientSnapshot(state, T0 + 60 * MIN)
  assert.equal(idleSnap.derived.mode, 'idle')
  assert.equal(idleSnap.derived.remainingMs, 0)
  assert.equal(idleSnap.derived.elapsedMs, 0)
  assert.ok(idleSnap.derived.uniqueDiscoveries >= 1)
  assert.deepEqual(idleSnap.derived.upgrades, getUpgradeViews(state))
})

// ---------------------------------------------------------------------------
// 15. 时间回拨
// ---------------------------------------------------------------------------

test('15. 时间回拨：不回退基线、不改状态、不产生负生长或重复累计，重新越过原基线后正常推进', () => {
  const state = fresh()
  settle(state, T0 + 20 * MIN)
  assert.equal(state.lastSettledAt, T0 + 20 * MIN)
  // 空闲 20 分钟 ×0.25 = 5 分钟生长
  assert.equal(state.world.plots[0].growthMs, 5 * MIN)
  assert.equal(state.world.plots[1].growthMs, 5 * MIN)
  assert.equal(state.world.plots[2].growthMs, 0)
  assert.equal(state.world.coins, 30)
  assert.equal(state.pendingReport, null)

  // 回拨到更早时刻：该次时间差按 0 处理，不回退基线、不改任何状态
  const atTen = clone(state)
  assert.equal(settle(state, T0 + 2 * MIN), false)
  assert.deepEqual(state, atTen, '回拨不应修改任何状态')
  assert.equal(state.lastSettledAt, T0 + 20 * MIN, '回拨不应回退 lastSettledAt')
  for (const plot of state.world.plots) {
    assert.ok(plot.growthMs >= 0, '回拨不应产生负生长')
  }
  assert.equal(state.world.plots[0].growthMs, 5 * MIN, '回拨不应扣减已有进度')
  assert.equal(state.world.plots[1].growthMs, 5 * MIN)
  assert.equal(state.world.coins, 30, '回拨不应新增金币')
  assert.equal(state.world.stats.totalHarvestGold, 0)
  assert.equal(state.pendingReport, null)
  assert.equal(state.world.plots[0].cropId, 'sprout')
  // 重新到达旧基线仍不重复结算
  assert.equal(settle(state, T0 + 20 * MIN), false)
  assert.deepEqual(state, atTen)

  // 越过旧基线后再正常推进：从旧基线继续，不重复累计、不崩溃
  assert.equal(settle(state, T0 + 40 * MIN), true)
  assert.equal(state.lastSettledAt, T0 + 40 * MIN)
  assert.equal(state.world.plots[0].cropId, null)
  assert.equal(state.world.plots[0].growthMs, 0)
  assert.equal(state.world.coins, 30 + 24)
  assert.equal(state.world.stats.totalHarvestGold, 24)
  assert.equal(state.pendingReport.events.length, 1)
  assert.equal(state.pendingReport.events[0].type, 'harvest')
  assert.equal(state.pendingReport.events[0].at, T0 + 40 * MIN)
  assert.equal(settle(state, T0 + 40 * MIN), false)

  // 专注进行中回拨：进度不为负、金币不变，随后仍能正常完成
  const focus = fresh()
  beginFocus(focus, T0)
  settle(focus, T0 + 10 * MIN)
  assert.equal(focus.world.plots[0].growthMs, 10 * MIN)
  assert.equal(focus.session.elapsedMs, 10 * MIN)
  assert.equal(focus.world.coins, 20)

  const focusAtTen = clone(focus)
  assert.equal(settle(focus, T0 + 5 * MIN), false)
  assert.deepEqual(focus, focusAtTen, '专注中回拨同样不改状态')
  assert.equal(focus.lastSettledAt, T0 + 10 * MIN)
  for (let index = 0; index < 4; index += 1) {
    assert.equal(focus.world.plots[index].growthMs, 10 * MIN)
  }
  assert.equal(focus.session.elapsedMs, 10 * MIN)
  assert.equal(focus.world.coins, 20)
  assert.equal(focus.pendingReport, null)
  // 重复回拨 / 回到旧基线：不重复累计已专注时长与生长
  assert.equal(settle(focus, T0 + 1 * MIN), false)
  assert.equal(settle(focus, T0 + 10 * MIN), false)
  assert.deepEqual(focus, focusAtTen)

  settle(focus, T0 + 25 * MIN)
  assert.equal(focus.history.length, 1)
  assert.equal(focus.history[0].status, 'completed')
  assert.equal(focus.history[0].focusedMs, 25 * MIN)
  assert.equal(focus.world.stats.completedFocusCount, 1)
  assert.equal(focus.world.coins, 20 + 48 + focusEvent(focus).duplicateGold)
  assert.equal(focus.session.kind, 'break')
})

// ---------------------------------------------------------------------------
// 16. 探险随机结果可复现 / 只结算一次
// ---------------------------------------------------------------------------

test('16. 探险随机结果可复现：相同会话 id/目的地结果一致，同一会话只结算一次', () => {
  const stateA = fresh()
  beginFocus(stateA, T0, { destinationId: 'near-forest' })
  const sessionId = stateA.session.id
  assert.equal(typeof sessionId, 'string')
  const started = clone(stateA)

  // 两个完全相同的副本（同一 session id/目的地/起始时间），结果一致
  const stateB = clone(started)
  settle(stateA, T0 + 25 * MIN)
  settle(stateB, T0 + 26 * MIN) // 结算调用时刻不同，但会话在 T0+25m 结束

  const historyA = stateA.history[0]
  const historyB = stateB.history[0]
  assert.equal(historyA.id, sessionId)
  assert.equal(historyB.id, sessionId)
  assert.equal(historyA.endedAt, T0 + 25 * MIN)
  assert.ok(historyA.discoveries.length >= 1)
  assert.equal(historyA.discoveries.some(item => item.isNew === true), true)
  assert.deepEqual(historyB, historyA, '相同会话应得到相同的发现结果')
  assert.deepEqual(stateB.pendingReport.events, stateA.pendingReport.events)
  assert.deepEqual(stateB.world.discoveries, stateA.world.discoveries)
  assert.equal(stateB.world.coins, stateA.world.coins)
  assert.deepEqual(stateB.world.stats, stateA.world.stats)

  // 同一 completed 会话重复结算：不再产生任何变化
  const afterFirstSettle = clone(stateA)
  assert.equal(settle(stateA, T0 + 25 * MIN), false)
  assert.deepEqual(stateA, afterFirstSettle, '同一 completed 会话不应被再次结算')
  assert.deepEqual(endFocusEarly(stateA, T0 + 25 * MIN), { ok: true, alreadyCompleted: true })
  assert.deepEqual(stateA, afterFirstSettle)
  assert.equal(stateA.history.length, 1)
  assert.equal(stateA.pendingReport.events.length, 1)

  // 结果由会话 id/目的地决定：手工指定相同 id，两个副本结果一致
  const fixedId = 'replay-session-001'
  const replaySeed = clone(started)
  replaySeed.session.id = fixedId
  replaySeed.expedition.sessionId = fixedId
  const replayA = clone(replaySeed)
  const replayB = clone(replaySeed)
  settle(replayA, T0 + 25 * MIN)
  settle(replayB, T0 + 25 * MIN)
  assert.equal(replayA.history[0].id, fixedId)
  assert.deepEqual(replayB.history[0], replayA.history[0])
  assert.deepEqual(replayB.world.discoveries, replayA.world.discoveries)
  assert.equal(replayB.world.coins, replayA.world.coins)
  assert.ok(replayA.history[0].discoveries.length >= 1)
  assert.ok(replayA.history[0].discoveries.every(item => NEAR_FOREST_IDS.has(item.id)))
  assert.ok(
    replayA.pendingReport.events[0].discoveries.every(item => item.destinationId === 'near-forest'),
  )

  // 同一 id 换成另一个目的地：副本间结果一致，且发现全部来自新目的地池
  const valleySeed = clone(replaySeed)
  valleySeed.session.destinationId = 'windbell-valley'
  valleySeed.expedition.destinationId = 'windbell-valley'
  valleySeed.world.unlockedDestinations.push('windbell-valley')
  const valleyA = clone(valleySeed)
  const valleyB = clone(valleySeed)
  settle(valleyA, T0 + 25 * MIN)
  settle(valleyB, T0 + 25 * MIN)
  assert.deepEqual(valleyB.history[0], valleyA.history[0])
  assert.equal(valleyA.history[0].id, fixedId)
  assert.ok(valleyA.history[0].discoveries.length >= 1)
  assert.ok(valleyA.history[0].discoveries.every(item => WIND_BELL_IDS.has(item.id)))
  assert.ok(
    valleyA.pendingReport.events[0].discoveries.every(
      item => item.destinationId === 'windbell-valley' && WIND_BELL_IDS.has(item.id),
    ),
  )
})

// ---------------------------------------------------------------------------
// 17. 探索稀有度与重复发现折算金币
// ---------------------------------------------------------------------------

test('17. 重复发现折算金币：common=2 / rare=12，金币与存储次数按真实抽取增长', () => {
  assert.deepEqual(DUPLICATE_GOLD, { common: 2, rare: 12 })
  assert.equal(NEAR_FOREST_IDS.size, 8)

  // A) 提前结束（≥5 分钟）只抽 common；池已全部收集时必为重复，按 common 折 2 金币
  const early = fresh()
  const seededIds = collectWholePool(early, 'near-forest', T0)
  assert.equal(seededIds.length, 8)
  assert.equal(getUniqueDiscoveryCount(early), 8)
  beginFocus(early, T0)
  const coinsBeforeEarlySettle = early.world.coins
  assert.equal(coinsBeforeEarlySettle, 20)
  assert.deepEqual(endFocusEarly(early, T0 + 6 * MIN), { ok: true, alreadyCompleted: false })
  const earlyEvent = focusEvent(early)
  assert.equal(earlyEvent.discoveries.length, 1)
  const earlyFound = earlyEvent.discoveries[0]
  assert.equal(earlyFound.rarity, 'common')
  assert.equal(earlyFound.isNew, false)
  assert.equal(earlyFound.duplicate, true)
  assert.equal(earlyFound.convertedGold, 2)
  assert.equal(earlyEvent.duplicateGold, 2)
  assert.equal(earlyEvent.harvestGold, 0)
  assert.equal(early.world.coins, coinsBeforeEarlySettle + 2)
  assert.equal(early.world.coins, 22)
  assert.equal(early.history[0].duplicateGold, 2)
  assert.equal(early.history[0].discoveries[0].isNew, false)
  assert.equal(early.history[0].discoveries[0].convertedGold, 2)
  assert.equal(getUniqueDiscoveryCount(early), 8)
  assert.equal(early.world.discoveries[earlyFound.id].count, 2)
  assert.equal(early.world.discoveries[earlyFound.id].lastFoundAt, T0 + 6 * MIN)
  assert.equal(early.world.discoveries[earlyFound.id].firstFoundAt, T0)
  for (const [id, stored] of Object.entries(early.world.discoveries)) {
    if (id !== earlyFound.id) {
      assert.equal(stored.count, 1)
      assert.equal(stored.lastFoundAt, T0)
    }
  }

  // B) 完整专注：池已全部收集时任何抽取都是重复；在固定的候选会话 id 上验证
  //    common=2 / rare=12，金币增量 = 收获金币 + duplicateGold
  const base = fresh()
  collectWholePool(base, 'near-forest', T0)
  beginFocus(base, T0)
  const coinsBeforeComplete = base.world.coins
  assert.equal(coinsBeforeComplete, 20)
  let sawRare = false
  let sawCommon = false
  for (let index = 0; index < 60; index += 1) {
    const probe = clone(base)
    probe.session.id = `dup-probe-${index}`
    probe.expedition.sessionId = probe.session.id
    settle(probe, T0 + 25 * MIN)
    const event = focusEvent(probe)
    assert.equal(event.status, 'completed')
    assert.equal(event.harvestGold, 48)
    assert.ok(event.discoveries.length >= 1)
    assert.ok(event.discoveries.length <= 2)

    const occurrences = new Map()
    let expectedDuplicateGold = 0
    for (const item of event.discoveries) {
      assert.equal(item.isNew, false)
      assert.equal(item.duplicate, true)
      assert.equal(item.destinationId, 'near-forest')
      assert.ok(NEAR_FOREST_IDS.has(item.id))
      assert.ok(item.rarity === 'common' || item.rarity === 'rare')
      assert.equal(item.convertedGold, DUPLICATE_GOLD[item.rarity])
      if (item.rarity === 'rare') sawRare = true
      if (item.rarity === 'common') sawCommon = true
      expectedDuplicateGold += item.convertedGold
      occurrences.set(item.id, (occurrences.get(item.id) || 0) + 1)
    }

    assert.equal(event.duplicateGold, expectedDuplicateGold)
    assert.equal(probe.history[0].duplicateGold, expectedDuplicateGold)
    assert.deepEqual(
      probe.history[0].discoveries.map(item => item.id),
      event.discoveries.map(item => item.id),
    )
    assert.equal(probe.world.coins, coinsBeforeComplete + 48 + expectedDuplicateGold)
    assert.equal(probe.world.stats.totalHarvestGold, 48)
    assert.equal(probe.world.stats.completedFocusCount, 1)
    assert.equal(getUniqueDiscoveryCount(probe), 8)

    for (const [id, stored] of Object.entries(probe.world.discoveries)) {
      assert.equal(stored.count, 1 + (occurrences.get(id) || 0), `发现 ${id} 的累计次数应随重复增加`)
      assert.equal(stored.firstFoundAt, T0)
      assert.equal(
        stored.lastFoundAt,
        occurrences.has(id) ? T0 + 25 * MIN : T0,
        `发现 ${id} 的 lastFoundAt 只应在被抽到时更新`,
      )
    }
  }
  assert.equal(sawCommon, true, '固定候选 id 中应至少出现一次 common 重复')
  assert.equal(sawRare, true, '固定候选 id 中应至少出现一次 rare 重复（验证 rare 折算 12 金币）')
})

// ---------------------------------------------------------------------------
// 18. 解锁风铃谷后的 startFocus
// ---------------------------------------------------------------------------

test('18. 解锁风铃谷后开始专注：完整结算得到的发现全部来自风铃谷池', () => {
  // 未解锁时拒绝
  const locked = fresh()
  assert.deepEqual(startFocus(locked, T0, { minutes: 25, destinationId: 'windbell-valley' }), {
    ok: false,
    error: 'destination-locked',
  })
  assert.equal(locked.session, null)
  assert.equal(locked.world.coins, 30)

  // 通过正常升级解锁
  const state = fresh()
  state.world.coins = 200
  const seeded = seedDiscoveries(state, 4, 'near-forest', T0)
  assert.equal(getUniqueDiscoveryCount(state), 4)
  assert.deepEqual(buyUpgrade(state, T0, 'windbell-valley'), { ok: true })
  assert.deepEqual(state.world.unlockedDestinations, ['near-forest', 'windbell-valley'])
  assert.equal(state.world.coins, 120)

  let now = T0
  let expectedCoins = 120
  const foundWindbellIds = new Set()
  for (let round = 1; round <= 2; round += 1) {
    const uniqueBefore = getUniqueDiscoveryCount(state)
    const preview = getStartPreview(state)
    assert.deepEqual(
      startFocus(state, now, { minutes: 25, destinationId: 'windbell-valley' }),
      { ok: true, planted: preview.count },
    )
    assert.equal(state.session.destinationId, 'windbell-valley')
    assert.equal(state.expedition.destinationId, 'windbell-valley')
    expectedCoins -= preview.costGold
    assert.equal(state.world.coins, expectedCoins)

    settle(state, now + 25 * MIN)

    assert.equal(state.history.length, round)
    const entry = state.history[0]
    const event = focusEvent(state)
    assert.equal(entry.destinationId, 'windbell-valley')
    assert.equal(event.destinationId, 'windbell-valley')
    assert.equal(event.destinationName, '风铃谷')
    assert.equal(event.status, 'completed')
    assert.equal(event.harvestGold, 48)
    assert.ok(entry.discoveries.length >= 1)
    assert.equal(
      entry.discoveries.some(item => item.isNew === true),
      true,
      `第 ${round} 次风铃谷完整专注应有保底新发现`,
    )

    for (const item of event.discoveries) {
      assert.equal(item.destinationId, 'windbell-valley')
      assert.ok(WIND_BELL_IDS.has(item.id), `发现 ${item.id} 应属于风铃谷池`)
    }
    for (const item of entry.discoveries) {
      assert.ok(WIND_BELL_IDS.has(item.id), `历史中的发现 ${item.id} 应属于风铃谷池`)
      if (item.isNew) {
        assert.equal(foundWindbellIds.has(item.id), false)
        foundWindbellIds.add(item.id)
      }
    }

    const uniqueAfter = getUniqueDiscoveryCount(state)
    assert.ok(uniqueAfter > uniqueBefore, `第 ${round} 次风铃谷完整专注应新增发现`)
    assert.ok(uniqueAfter >= 4 + foundWindbellIds.size)

    // 世界里的所有发现都属于这两个已知目的地（没有越界内容）
    for (const id of Object.keys(state.world.discoveries)) {
      assert.ok(NEAR_FOREST_IDS.has(id) || WIND_BELL_IDS.has(id))
    }

    expectedCoins += event.harvestGold + event.duplicateGold
    assert.equal(state.world.coins, expectedCoins)

    now += 25 * MIN
    if (round < 2) {
      assert.deepEqual(skipBreak(state, now), { ok: true })
      assert.equal(state.session, null)
    }
  }

  assert.ok(foundWindbellIds.size >= 2, '前两次完整专注各至少新增一条风铃谷发现')
  assert.ok(foundWindbellIds.size <= WIND_BELL_IDS.size)
  assert.equal(state.world.stats.completedFocusCount, 2)

  // 原有的 4 条近郊发现未被覆盖或删除
  for (const id of seeded) {
    assert.equal(Object.prototype.hasOwnProperty.call(state.world.discoveries, id), true)
    assert.equal(state.world.discoveries[id].count, 1)
  }
  assert.equal(getUniqueDiscoveryCount(state), 4 + foundWindbellIds.size)
})

// ---------------------------------------------------------------------------
// 19. endFocusEarly 恰好到终点（autoBreak 关闭 / 开启）
// ---------------------------------------------------------------------------

test('19. endFocusEarly 恰好到终点时不重复结算，按完成处理并返回成功', () => {
  // autoBreak=false：结算后没有 session，但这一次收工应被视作“已自然完成”
  const off = fresh()
  assert.deepEqual(updateSettings(off, { autoBreak: false }), { ok: true })
  assert.equal(startFocus(off, T0, { minutes: 25 }).ok, true)
  assert.deepEqual(endFocusEarly(off, T0 + 25 * MIN), { ok: true, alreadyCompleted: true })
  assert.equal(off.session, null)
  assert.equal(off.history.length, 1)
  assert.equal(off.history[0].status, 'completed')
  assert.equal(off.history[0].focusedMs, 25 * MIN)
  assert.equal(off.pendingReport.events.filter(event => event.type === 'focus').length, 1)

  // 已经完成后再调用，才是真正的“没有进行中的专注”
  assert.deepEqual(endFocusEarly(off, T0 + 25 * MIN + 1000), { ok: false, error: 'no-active-focus' })
  assert.equal(off.history.length, 1)

  // autoBreak=true：同样只结算一次，随后留下休息
  const on = fresh()
  assert.equal(startFocus(on, T0, { minutes: 25 }).ok, true)
  assert.deepEqual(endFocusEarly(on, T0 + 25 * MIN), { ok: true, alreadyCompleted: true })
  assert.equal(on.session.kind, 'break')
  assert.equal(on.history.length, 1)
  assert.equal(on.pendingReport.events.filter(event => event.type === 'focus').length, 1)
})

// ---------------------------------------------------------------------------
// 20. 在场时的短轮询收割不弹“欢迎回来”；离开 ≥ 30 秒后的收获才记入报告
// ---------------------------------------------------------------------------

test('20. 每次 20 秒的在场空闲收割静默入账，长时间离开后的收割才生成待展示报告', () => {
  const state = fresh()
  for (let step = 1; step <= 120; step += 1) {
    settle(state, T0 + step * 20 * 1000)
  }
  // 两块初始晨芽经过 40 分钟空闲（×0.25）成熟，金币应已入账，但每段都 <30 秒，
  // 所以不应生成一张会在用户眼前弹出的“欢迎回来”。
  assert.equal(state.world.stats.totalHarvestGold, 24)
  assert.equal(state.world.coins, 54)
  assert.equal(state.pendingReport, null)
  assert.deepEqual(state.world.plots.slice(0, 2), [
    { cropId: null, growthMs: 0, lastCropId: 'sprout' },
    { cropId: null, growthMs: 0, lastCropId: 'sprout' },
  ])

  // 种下金穗后离开 100 分钟：空闲生长 25 分钟，成熟收割并进入待展示报告。
  assert.deepEqual(plant(state, T0 + 40 * MIN, { plotIndex: 2, cropId: 'gold' }), { ok: true })
  assert.equal(state.world.coins, 44)
  assert.equal(state.pendingReport, null)

  settle(state, T0 + 140 * MIN)
  assert.equal(state.world.coins, 76)
  assert.notEqual(state.pendingReport, null)
  assert.equal(state.pendingReport.events.length, 1)
  assert.equal(state.pendingReport.events[0].type, 'harvest')
  assert.deepEqual(state.pendingReport.events[0].harvest, [{ cropId: 'gold', name: '金穗', count: 1, gold: 32 }])
  assert.equal(state.pendingReport.events[0].harvestGold, 32)
})

// ---------------------------------------------------------------------------
// 21. 休息中成熟的作物在休息结算点即可收割（不等下一轮专注结束）
// ---------------------------------------------------------------------------

test('21. 休息中成熟的作物会在休息期间的结算点收获，而不是拖到下一轮专注结束', () => {
  const state = fresh()
  // 直接布置一株“还差 1 分钟成熟”的星蓝花，观察 25 分钟专注＋4 分钟休息。
  state.world.plots[2] = { cropId: 'star', growthMs: 24 * MIN, lastCropId: 'star' }
  assert.equal(startFocus(state, T0, { minutes: 25 }).ok, true)
  settle(state, T0 + 25 * MIN)

  assert.equal(state.session.kind, 'break')
  assert.equal(state.world.plots[2].cropId, 'star')
  assert.equal(state.world.plots[2].growthMs, 49 * MIN)
  const coinsAtBreakStart = state.world.coins

  // 休息 4 分钟（×0.25）→ 星蓝花达到 50 分钟生长，应该在休息结算点收成。
  settle(state, T0 + 29 * MIN)
  assert.equal(state.session.kind, 'break')
  assert.equal(state.world.coins, coinsAtBreakStart + CROPS.star.harvestGold)
  assert.deepEqual(state.world.plots[2], { cropId: null, growthMs: 0, lastCropId: 'star' })
})

// ---------------------------------------------------------------------------
// 22. 2A 内容与规则：24 条发现、6 种作物、16 块地（12 项扩建）、22 项升级与装饰
// ---------------------------------------------------------------------------

test('22. 2A 内容：24 条发现不变、6 种作物、16 格上限、22 项升级（12 扩建 + 4 作物 + 2 路线 + 4 装饰）', () => {
  assert.equal(DISCOVERIES.length, 24)
  assert.equal(new Set(DISCOVERIES.map(item => item.id)).size, 24)
  assert.deepEqual([...DESTINATION_ORDER], ['near-forest', 'windbell-valley', 'firefly-marsh'])
  for (const destinationId of DESTINATION_ORDER) {
    const pool = DISCOVERIES.filter(item => item.destinationId === destinationId)
    assert.equal(pool.length, 8, `${destinationId} 应有 8 条发现`)
    assert.equal(pool.filter(item => item.rarity === 'common').length, 6)
    assert.equal(pool.filter(item => item.rarity === 'rare').length, 2)
    assert.equal(pool.every(item => typeof item.title === 'string' && item.title.length > 0), true)
    assert.equal(pool.every(item => typeof item.text === 'string' && item.text.length > 0), true)
  }
  assert.equal(FIREFLY_MARSH_IDS.size, 8)
  for (let index = 1; index <= 8; index += 1) {
    assert.ok(FIREFLY_MARSH_IDS.has(`firefly-marsh-0${index}`))
  }
  assert.equal(DESTINATIONS['firefly-marsh'].name, '萤火湿地')
  assert.equal(DESTINATIONS['firefly-marsh'].rareChance, 0.42)

  assert.equal(MAX_PLOT_COUNT, 16)
  assert.equal(INITIAL_PLOT_COUNT, 4)
  assert.equal(UPGRADES.length, 22)
  assert.deepEqual([...UPGRADE_ORDER], [
    'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
    'plot-13', 'plot-14', 'plot-15', 'plot-16',
    'star', 'radish', 'berry', 'glowgrass', 'windbell-valley', 'firefly-marsh',
    'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
  ])
  const byId = Object.fromEntries(UPGRADES.map(upgrade => [upgrade.id, upgrade]))

  // 12 个地块扩建：顺序、价格、plotCount、前置与上限 16
  const plotCosts = [80, 160, 280, 480, 650, 850, 1100, 1400, 1750, 2150, 2600, 3100]
  assert.equal(plotCosts.length, 12)
  for (let offset = 0; offset < 12; offset += 1) {
    const number = offset + 5
    const id = `plot-${number}`
    assert.equal(byId[id].kind, 'plot', `${id} 应为地块升级`)
    assert.equal(byId[id].name, `扩建地块 ${number}`)
    assert.equal(byId[id].costGold, plotCosts[offset], `${id} 价格`)
    assert.equal(byId[id].plotCount, number, `${id} plotCount`)
    assert.deepEqual([...byId[id].requires], number === 5 ? [] : [`plot-${number - 1}`])
    assert.equal(byId[id].requiresDiscoveryId, undefined)
  }
  assert.equal(byId['plot-7'].desc, '再整出一块松软的新土，慢慢种成自己喜欢的样子。')
  assert.equal(byId['plot-8'].desc, '多一块地，就多一种想种的作物。')
  assert.equal(byId['plot-16'].plotCount, MAX_PLOT_COUNT)
  assert.equal(UPGRADES.some(upgrade => upgrade.id === 'plot-17'), false)

  // 6 种作物：生长/种子/收获与稀有度（旧作物不变，新作物按 2A 规格）
  assert.deepEqual([...CROP_ORDER], ['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass'])
  assert.deepEqual(Object.keys(CROPS).sort(), [...CROP_ORDER].sort())
  const expectedCrops = {
    sprout: { grow: 10, seed: 5, harvest: 12 },
    radish: { grow: 20, seed: 16, harvest: 52 },
    gold: { grow: 25, seed: 10, harvest: 32 },
    berry: { grow: 35, seed: 20, harvest: 90 },
    star: { grow: 50, seed: 24, harvest: 85 },
    glowgrass: { grow: 80, seed: 40, harvest: 200 },
  }
  for (const [id, stats] of Object.entries(expectedCrops)) {
    assert.equal(CROPS[id].id, id)
    assert.equal(CROPS[id].growMs, stats.grow * MINUTE_MS, `${id} 生长`)
    assert.equal(CROPS[id].seedCost, stats.seed, `${id} 种子`)
    assert.equal(CROPS[id].harvestGold, stats.harvest, `${id} 收获`)
  }
  assert.equal(CROPS.glowgrass.rarity, 'rare')
  for (const id of ['sprout', 'radish', 'gold', 'berry', 'star']) {
    assert.equal(CROPS[id].rarity, undefined, `${id} 不应是稀有作物`)
  }
  assert.equal(CROPS.sprout.unlockedByDefault, true)
  assert.equal(CROPS.gold.unlockedByDefault, true)
  for (const id of ['radish', 'star', 'berry', 'glowgrass']) {
    assert.equal(CROPS[id].unlockedByDefault, false, `${id} 不应默认解锁`)
  }

  // 4 个作物升级：解锁价、前置与稀有发现门槛
  for (const [id, cropId, cost] of [
    ['radish', 'radish', 100],
    ['star', 'star', 120],
    ['berry', 'berry', 180],
    ['glowgrass', 'glowgrass', 260],
  ]) {
    assert.equal(byId[id].kind, 'crop', `${id} 应为作物升级`)
    assert.equal(byId[id].cropId, cropId)
    assert.equal(byId[id].costGold, cost)
  }
  assert.deepEqual([...byId.star.requires], [])
  assert.deepEqual([...byId.radish.requires], ['star'])
  assert.deepEqual([...byId.berry.requires], ['star'])
  assert.deepEqual([...byId.glowgrass.requires], ['radish', 'berry'])
  assert.equal(byId.glowgrass.requiresDiscoveryId, 'windbell-valley-07')
  for (const id of ['radish', 'star', 'berry']) {
    assert.equal(byId[id].requiresDiscoveryId, undefined)
  }
  assert.equal(DISCOVERIES.find(item => item.id === byId.glowgrass.requiresDiscoveryId).title, '夜光种子')

  assert.equal(byId['firefly-marsh'].kind, 'destination')
  assert.equal(byId['firefly-marsh'].name, '萤火湿地路线')
  assert.equal(byId['firefly-marsh'].costGold, 180)
  assert.equal(byId['firefly-marsh'].discoveriesRequired, 12)
  assert.equal(byId['firefly-marsh'].destinationId, 'firefly-marsh')
  assert.deepEqual([...byId['firefly-marsh'].requires], ['windbell-valley'])
  for (const [id, name, cost] of [
    ['deco-lantern', '檐下暖灯', 60],
    ['deco-birdhouse', '树梢鸟屋', 100],
    ['deco-swing', '树下秋千', 140],
    ['deco-mailbox', '路口邮筒', 120],
  ]) {
    assert.equal(byId[id].kind, 'decoration', `${id} 应为装饰`)
    assert.equal(byId[id].name, name)
    assert.equal(byId[id].costGold, cost)
    assert.deepEqual([...byId[id].requires], [])
  }

  // 英文内容映射是稳定 id 形状（不校验具体译文；由 content-en 的负责人维护）
  assert.equal(typeof EN_CONTENT, 'object')
  assert.ok(EN_CONTENT.crops && typeof EN_CONTENT.crops === 'object')
  assert.ok(EN_CONTENT.destinations && typeof EN_CONTENT.destinations === 'object')
  assert.ok(EN_CONTENT.upgrades && typeof EN_CONTENT.upgrades === 'object')
  assert.ok(EN_CONTENT.discoveries && typeof EN_CONTENT.discoveries === 'object')
  for (const id of DESTINATION_ORDER) assert.ok(id in EN_CONTENT.destinations)
  for (const id of UPGRADE_ORDER) assert.ok(id in EN_CONTENT.upgrades)
  for (const discovery of DISCOVERIES) assert.ok(discovery.id in EN_CONTENT.discoveries)
})

// ---------------------------------------------------------------------------
// 23. Flowtime 开始
// ---------------------------------------------------------------------------

test('23. Flowtime 开始：忽略分钟、会话与探险形状、不显示倒计时；固定时长仍写 P0 形状', () => {
  const state = fresh()
  assert.deepEqual(
    startFocus(state, T0, { mode: 'flow', minutes: 'ignored', label: '  Flow 写论文  ', destinationId: 'near-forest' }),
    { ok: true, planted: 2 },
  )
  const { session } = state
  assert.equal(session.kind, 'focus')
  assert.equal(session.flow, true)
  assert.equal(session.startedAt, T0)
  assert.equal(session.plannedMs, null)
  assert.equal(session.endsAt, null)
  assert.equal(session.pausedAt, null)
  assert.equal(session.remainingMs, null)
  assert.equal(session.elapsedMs, 0)
  assert.equal(session.label, 'Flow 写论文')
  assert.equal(session.destinationId, 'near-forest')
  assert.match(session.id, /^focus-/)
  assert.equal(state.expedition.sessionId, session.id)
  assert.equal(state.expedition.destinationId, 'near-forest')
  assert.equal(state.expedition.startedAt, T0)
  assert.equal(state.expedition.returnsAt, null)
  assert.equal(getMode(state), 'focus')
  assert.equal(getRemainingMs(state, T0), 0)
  assert.equal(getRemainingMs(state, T0 + 100 * HOUR_MS), 0)
  assert.equal(getElapsedMs(state, T0), 0)
  assert.equal(state.lastSettledAt, T0)
  assert.equal(state.world.coins, 20)
  assert.equal(state.onboardingDone, true)
  for (let index = 0; index < 4; index += 1) assert.equal(state.world.plots[index].cropId, 'sprout')

  // flow 进行中再次开始任何专注 → focus-active，且不改变状态
  const active = clone(state)
  assert.deepEqual(startFocus(state, T0, { mode: 'flow' }), { ok: false, error: 'focus-active' })
  assert.deepEqual(startFocus(state, T0, { minutes: 25 }), { ok: false, error: 'focus-active' })
  assert.deepEqual(state, active)

  // 固定时长会话保持 P0 形状，并显式标记 flow:false
  const fixed = fresh()
  beginFocus(fixed, T0)
  assert.equal(fixed.session.flow, false)
  assert.equal(fixed.session.plannedMs, 25 * MIN)
  assert.equal(fixed.session.endsAt, T0 + 25 * MIN)
  assert.equal(fixed.session.remainingMs, 25 * MIN)
  assert.equal(fixed.expedition.returnsAt, T0 + 25 * MIN)

  // 非法 mode：拒绝且不开始
  const invalid = fresh()
  const before = clone(invalid)
  assert.deepEqual(startFocus(invalid, T0, { mode: 'pomodoro', minutes: 25 }), { ok: false, error: 'invalid-mode' })
  assert.deepEqual(invalid, before)
  assert.deepEqual(startFocus(invalid, T0, { mode: null }), { ok: false, error: 'invalid-mode' })
  assert.deepEqual(startFocus(invalid, T0, { mode: '' }), { ok: false, error: 'invalid-mode' })
  assert.deepEqual(invalid, before)

  // 固定时长仍按 P0 校验 minutes；flow 忽略分钟（即使非法）
  assert.deepEqual(startFocus(invalid, T0, { minutes: 4 }), { ok: false, error: 'invalid-minutes' })
  assert.deepEqual(startFocus(invalid, T0, { minutes: 121 }), { ok: false, error: 'invalid-minutes' })
  assert.deepEqual(startFocus(invalid, T0, { minutes: 5.5 }), { ok: false, error: 'invalid-minutes' })
  assert.deepEqual(invalid, before)
  assert.deepEqual(startFocus(invalid, T0, { mode: 'flow', minutes: 999 }), { ok: true, planted: 2 })
  assert.equal(invalid.session.flow, true)
  assert.equal(invalid.session.plannedMs, null)
})

// ---------------------------------------------------------------------------
// 24. Flowtime 累计 / 不自动结束
// ---------------------------------------------------------------------------

test('24. Flowtime 累计：按专注倍率生长、elapsedMs 累加、绝不自动结束；快照 elapsedMs 只读', () => {
  const state = fresh()
  beginFlow(state, T0)
  assert.equal(getElapsedMs(state, T0 + 5 * MIN), 5 * MIN)

  assert.equal(settle(state, T0 + 10 * MIN), true)
  assert.equal(state.session.kind, 'focus')
  assert.equal(state.session.elapsedMs, 10 * MIN)
  assert.equal(state.lastSettledAt, T0 + 10 * MIN)
  assert.equal(state.history.length, 0)
  for (let index = 0; index < 4; index += 1) {
    assert.equal(state.world.plots[index].cropId, 'sprout')
    assert.equal(state.world.plots[index].growthMs, 10 * MIN)
  }
  assert.equal(getElapsedMs(state, T0 + 10 * MIN), 10 * MIN)

  // getElapsedMs / getClientSnapshot 纯读取：未 settle 的时间也计入但绝不修改 state
  const before = clone(state)
  assert.equal(getElapsedMs(state, T0 + 13 * MIN), 13 * MIN)
  assert.deepEqual(state, before)
  const snap = getClientSnapshot(state, T0 + 13 * MIN)
  assert.deepEqual(state, before)
  assert.equal(snap.derived.mode, 'focus')
  assert.equal(snap.derived.remainingMs, 0)
  assert.equal(snap.derived.elapsedMs, 13 * MIN)
  assert.equal(snap.content.en, EN_CONTENT)

  // 超过 3 小时也不自动结束、不结算、不产生历史或报告
  assert.equal(settle(state, T0 + 3 * HOUR_MS), true)
  assert.equal(state.session.kind, 'focus')
  assert.equal(state.session.flow, true)
  assert.equal(state.session.elapsedMs, 3 * HOUR_MS)
  assert.equal(state.session.plannedMs, null)
  assert.equal(state.session.endsAt, null)
  assert.equal(state.history.length, 0)
  assert.equal(state.world.stats.completedFocusCount, 0)
  assert.equal(state.world.stats.totalFocusMs, 0)
  assert.equal(state.pendingReport, null)
  // 专注中不自动收割；生长封顶在作物成熟时长
  for (let index = 0; index < 4; index += 1) {
    assert.equal(state.world.plots[index].cropId, 'sprout')
    assert.equal(state.world.plots[index].growthMs, CROPS.sprout.growMs)
  }
  assert.equal(state.world.stats.totalHarvestGold, 0)
  assert.equal(state.world.coins, 20)
  assert.equal(getElapsedMs(state, T0 + 3 * HOUR_MS), 3 * HOUR_MS)
  assert.equal(getRemainingMs(state, T0 + 3 * HOUR_MS), 0)

  // 时间回拨：该次时间差按 0 处理——不回退基线、不改状态、返回 false；
  // 已累计的 elapsedMs 不倒退，重新前进时也不会重复累计回拨区间。
  const atThreeHours = clone(state)
  assert.equal(settle(state, T0 + 1 * HOUR_MS), false)
  assert.deepEqual(state, atThreeHours, '回拨不应修改任何状态')
  assert.equal(state.lastSettledAt, T0 + 3 * HOUR_MS)
  assert.equal(state.session.elapsedMs, 3 * HOUR_MS)
  assert.equal(state.session.kind, 'focus')
  // 仍早于旧基线：继续按 0 处理
  assert.equal(settle(state, T0 + 1 * HOUR_MS + 5 * MIN), false)
  assert.deepEqual(state, atThreeHours)
  // 重新越过旧基线 5 分钟：只新增 5 分钟
  assert.equal(settle(state, T0 + 3 * HOUR_MS + 5 * MIN), true)
  assert.equal(state.lastSettledAt, T0 + 3 * HOUR_MS + 5 * MIN)
  assert.equal(state.session.elapsedMs, 3 * HOUR_MS + 5 * MIN)
  assert.equal(state.history.length, 0)
})

// ---------------------------------------------------------------------------
// 25. Flowtime 暂停 / 继续
// ---------------------------------------------------------------------------

test('25. Flowtime 暂停/继续：暂停不累计、继续后接着计时，没有 endsAt 也能正常完成', () => {
  const state = fresh()
  beginFlow(state, T0, { minutes: 5 }) // flow 忽略分钟
  assert.equal(settle(state, T0 + 6 * MIN), true)
  assert.equal(state.session.elapsedMs, 6 * MIN)
  assert.deepEqual(pauseFocus(state, T0 + 6 * MIN), { ok: true, changed: true })
  assert.equal(state.session.pausedAt, T0 + 6 * MIN)
  assert.equal(state.session.flow, true)
  assert.equal(state.session.plannedMs, null)
  assert.equal(state.session.endsAt, null)
  assert.equal(state.session.remainingMs, null)
  assert.equal(state.session.elapsedMs, 6 * MIN)
  assert.deepEqual(pauseFocus(state, T0 + 6 * MIN), { ok: true, changed: false })

  // 暂停 24 分钟：不累计、不生长、不结束
  assert.equal(settle(state, T0 + 30 * MIN), true)
  assert.equal(state.lastSettledAt, T0 + 30 * MIN)
  assert.equal(state.session.kind, 'focus')
  assert.equal(state.session.pausedAt, T0 + 6 * MIN)
  assert.equal(state.session.elapsedMs, 6 * MIN)
  for (let index = 0; index < 4; index += 1) assert.equal(state.world.plots[index].growthMs, 6 * MIN)
  assert.equal(getElapsedMs(state, T0 + 30 * MIN), 6 * MIN)
  assert.equal(getRemainingMs(state, T0 + 30 * MIN), 0)
  assert.equal(state.history.length, 0)

  assert.deepEqual(resumeFocus(state, T0 + 30 * MIN), { ok: true, changed: true })
  assert.equal(state.session.pausedAt, null)
  assert.equal(state.session.endsAt, null)
  assert.equal(state.session.remainingMs, null)
  assert.deepEqual(resumeFocus(state, T0 + 30 * MIN), { ok: true, changed: false })
  assert.equal(getElapsedMs(state, T0 + 33 * MIN), 9 * MIN) // 只读，未 settle
  assert.equal(settle(state, T0 + 36 * MIN), true)
  assert.equal(state.session.elapsedMs, 12 * MIN) // 6 + 6
  // 晨芽 10 分钟成熟，生长封顶在 growMs（累计专注 12 分钟）
  for (let index = 0; index < 4; index += 1) assert.equal(state.world.plots[index].growthMs, CROPS.sprout.growMs)
  assert.equal(state.world.plots[0].growthMs, 10 * MIN)
  assert.equal(state.history.length, 0)

  // 继续后结束 ≥5 分钟 → 完成
  assert.deepEqual(endFocusEarly(state, T0 + 36 * MIN), { ok: true, alreadyCompleted: false })
  const entry = state.history[0]
  assert.equal(entry.status, 'completed')
  assert.equal(entry.flow, true)
  assert.equal(entry.plannedMs, null)
  assert.equal(entry.focusedMs, 12 * MIN)
  assert.equal(entry.endedAt, T0 + 36 * MIN)
  assert.equal(entry.startedAt, T0)
  assert.equal(state.world.stats.completedFocusCount, 1)
  assert.equal(state.world.stats.totalFocusMs, 12 * MIN)
  assert.equal(state.session.kind, 'break')
})

// ---------------------------------------------------------------------------
// 26. Flowtime 结束 ≥5 分钟
// ---------------------------------------------------------------------------

test('26. Flowtime 结束 ≥5 分钟：completed、1–2 条发现、完整统计、自动休息按实际时长', () => {
  // 25 分钟整（不 >25）→ 完成、5 分钟短休息
  const state = fresh()
  beginFlow(state, T0, { destinationId: 'near-forest' })
  const coinsAfterStart = state.world.coins
  assert.equal(coinsAfterStart, 20)
  assert.equal(settle(state, T0 + 25 * MIN), true)
  assert.equal(state.session.kind, 'focus', '25 分钟时 Flowtime 不应自动结束')
  assert.deepEqual(endFocusEarly(state, T0 + 25 * MIN), { ok: true, alreadyCompleted: false })

  assert.equal(state.history.length, 1)
  const entry = state.history[0]
  assert.equal(entry.kind, 'focus')
  assert.equal(entry.flow, true)
  assert.equal(entry.plannedMs, null)
  assert.equal(entry.status, 'completed')
  assert.equal(entry.startedAt, T0)
  assert.equal(entry.endedAt, T0 + 25 * MIN)
  assert.equal(entry.focusedMs, 25 * MIN)
  assert.equal(entry.destinationId, 'near-forest')
  assert.equal(entry.harvestGold, 48)
  assert.deepEqual(entry.harvest, [{ cropId: 'sprout', name: '晨芽', count: 4, gold: 48 }])

  const event = focusEvent(state)
  assert.notEqual(event, undefined)
  assert.equal(event.type, 'focus')
  assert.equal(event.flow, true)
  assert.equal(event.plannedMs, null)
  assert.equal(event.focusedMs, 25 * MIN)
  assert.equal(event.status, 'completed')
  assert.equal(event.sessionId, entry.id)
  assert.equal(event.endedAt, T0 + 25 * MIN)
  assert.equal(event.destinationId, 'near-forest')
  assert.equal(event.destinationName, '近郊林径')
  assert.equal(event.harvestGold, 48)
  assert.ok(event.discoveries.length >= 1 && event.discoveries.length <= 2)
  assert.equal(event.discoveries.some(item => item.isNew === true), true)
  for (const item of event.discoveries) {
    assert.equal(item.destinationId, 'near-forest')
    assert.ok(NEAR_FOREST_IDS.has(item.id))
    assert.equal(typeof item.text, 'string')
  }
  assert.equal(event.autoBreakMs, SHORT_BREAK_MS)
  assert.equal(event.autoBreakEndsAt, T0 + 30 * MIN)

  assert.equal(state.world.stats.completedFocusCount, 1)
  assert.equal(state.world.stats.earlyFocusCount, 0)
  assert.equal(state.world.stats.totalFocusMs, 25 * MIN)
  assert.equal(state.world.stats.totalHarvestGold, 48)
  assert.equal(state.world.coins, coinsAfterStart + 48 + event.duplicateGold)
  assert.equal(state.session.kind, 'break')
  assert.equal(state.session.startedAt, T0 + 25 * MIN)
  assert.equal(state.session.plannedMs, SHORT_BREAK_MS)
  assert.equal(state.session.endsAt, T0 + 30 * MIN)
  assert.equal(state.session.afterFocusSessionId, entry.id)
  assert.equal(state.expedition, null)

  // 实际专注 30 分钟（>25）→ 完成、10 分钟长休息
  const long = fresh()
  beginFlow(long, T0)
  const longCoins = long.world.coins
  assert.equal(settle(long, T0 + 30 * MIN), true)
  assert.deepEqual(endFocusEarly(long, T0 + 30 * MIN), { ok: true, alreadyCompleted: false })
  const longEntry = long.history[0]
  const longEvent = focusEvent(long)
  assert.equal(longEntry.status, 'completed')
  assert.equal(longEntry.focusedMs, 30 * MIN)
  assert.equal(longEntry.flow, true)
  assert.equal(longEntry.plannedMs, null)
  assert.equal(longEvent.flow, true)
  assert.equal(longEvent.autoBreakMs, LONG_BREAK_MS)
  assert.equal(longEvent.autoBreakEndsAt, T0 + 40 * MIN)
  assert.equal(long.session.kind, 'break')
  assert.equal(long.session.plannedMs, LONG_BREAK_MS)
  assert.equal(long.session.endsAt, T0 + 40 * MIN)
  assert.equal(long.world.coins, longCoins + 48 + longEvent.duplicateGold)

  // autoBreak 关闭：完成但不进入休息
  const off = fresh()
  assert.deepEqual(updateSettings(off, { autoBreak: false }), { ok: true })
  beginFlow(off, T0)
  assert.equal(settle(off, T0 + 10 * MIN), true)
  assert.deepEqual(endFocusEarly(off, T0 + 10 * MIN), { ok: true, alreadyCompleted: false })
  assert.equal(off.history[0].status, 'completed')
  assert.equal(off.history[0].focusedMs, 10 * MIN)
  assert.equal(off.history[0].flow, true)
  assert.equal(off.history[0].plannedMs, null)
  assert.equal(focusEvent(off).autoBreakMs, null)
  assert.equal(focusEvent(off).autoBreakEndsAt, null)
  assert.equal(off.session, null)
  assert.equal(off.expedition, null)
  assert.equal(off.world.stats.completedFocusCount, 1)
  assert.equal(getMode(off), 'idle')
})

// ---------------------------------------------------------------------------
// 27. Flowtime 结束 <5 分钟
// ---------------------------------------------------------------------------

test('27. Flowtime <5 分钟结束：early、无发现、不进入休息；恰好 5 分钟算完成', () => {
  const state = fresh()
  beginFlow(state, T0, { label: '短试' })
  const coinsAfterStart = state.world.coins
  assert.deepEqual(endFocusEarly(state, T0 + 3 * MIN), { ok: true, alreadyCompleted: false })
  const entry = state.history[0]
  assert.equal(entry.status, 'early')
  assert.equal(entry.flow, true)
  assert.equal(entry.plannedMs, null)
  assert.equal(entry.focusedMs, 3 * MIN)
  assert.equal(entry.endedAt, T0 + 3 * MIN)
  assert.deepEqual(entry.harvest, [])
  assert.equal(entry.harvestGold, 0)
  assert.deepEqual(entry.discoveries, [])
  assert.equal(entry.duplicateGold, 0)
  const event = focusEvent(state)
  assert.equal(event.status, 'early')
  assert.equal(event.flow, true)
  assert.equal(event.plannedMs, null)
  assert.equal(event.focusedMs, 3 * MIN)
  assert.equal(event.autoBreakMs, null)
  assert.equal(event.autoBreakEndsAt, null)
  assert.deepEqual(event.discoveries, [])
  assert.equal(state.session, null)
  assert.equal(state.expedition, null)
  assert.equal(getMode(state), 'idle')
  assert.equal(state.world.stats.completedFocusCount, 0)
  assert.equal(state.world.stats.earlyFocusCount, 1)
  assert.equal(state.world.stats.totalFocusMs, 3 * MIN)
  assert.equal(state.world.stats.totalHarvestGold, 0)
  assert.equal(state.world.coins, coinsAfterStart)
  assert.deepEqual(state.world.discoveries, {})
  for (let index = 0; index < 4; index += 1) {
    assert.equal(state.world.plots[index].cropId, 'sprout')
    assert.equal(state.world.plots[index].growthMs, 3 * MIN)
  }
  assert.equal(getUniqueDiscoveryCount(state), 0)

  // 提前 1 毫秒结束：<5 分钟 → early、无发现、无休息
  const almost = fresh()
  beginFlow(almost, T0)
  const almostCoins = almost.world.coins
  assert.deepEqual(endFocusEarly(almost, T0 + MIN_FOCUS_MINUTES * MINUTE_MS - 1), {
    ok: true,
    alreadyCompleted: false,
  })
  assert.equal(almost.history[0].status, 'early')
  assert.equal(almost.history[0].flow, true)
  assert.equal(almost.history[0].plannedMs, null)
  assert.equal(almost.history[0].focusedMs, MIN_FOCUS_MINUTES * MINUTE_MS - 1)
  assert.deepEqual(focusEvent(almost).discoveries, [])
  assert.equal(focusEvent(almost).autoBreakMs, null)
  assert.equal(almost.session, null)
  assert.equal(almost.world.stats.earlyFocusCount, 1)
  assert.equal(almost.world.stats.completedFocusCount, 0)
  assert.equal(almost.world.coins, almostCoins)

  // 恰好 5 分钟 → completed，1–2 条发现，并进入短休息
  const exact = fresh()
  beginFlow(exact, T0)
  assert.deepEqual(endFocusEarly(exact, T0 + MIN_FOCUS_MINUTES * MINUTE_MS), {
    ok: true,
    alreadyCompleted: false,
  })
  const exactEntry = exact.history[0]
  assert.equal(exactEntry.status, 'completed')
  assert.equal(exactEntry.flow, true)
  assert.equal(exactEntry.plannedMs, null)
  assert.equal(exactEntry.focusedMs, MIN_FOCUS_MINUTES * MINUTE_MS)
  assert.equal(exactEntry.harvestGold, 0)
  assert.ok(exactEntry.discoveries.length >= 1 && exactEntry.discoveries.length <= 2)
  assert.equal(exactEntry.discoveries.some(item => item.isNew), true)
  assert.equal(exactEntry.discoveries.every(item => NEAR_FOREST_IDS.has(item.id)), true)
  assert.equal(focusEvent(exact).autoBreakMs, SHORT_BREAK_MS)
  assert.equal(exact.session.kind, 'break')
  assert.equal(exact.session.plannedMs, SHORT_BREAK_MS)
  assert.equal(exact.world.stats.completedFocusCount, 1)
  assert.equal(exact.world.stats.earlyFocusCount, 0)
  assert.equal(exact.world.stats.totalFocusMs, 5 * MIN)
  for (let index = 0; index < 4; index += 1) {
    assert.equal(exact.world.plots[index].cropId, 'sprout')
    assert.equal(exact.world.plots[index].growthMs, 5 * MIN)
  }

  // 提前结束仍按真实成熟情况收获（与 P0 一致）：Flowtime 期间成熟的金穗会在结束时收走
  const matured = fresh()
  matured.world.plots[2] = { cropId: 'gold', growthMs: CROPS.gold.growMs - 2 * MIN, lastCropId: 'gold' }
  beginFlow(matured, T0)
  endFocusEarly(matured, T0 + 3 * MIN)
  assert.equal(matured.history[0].status, 'early')
  assert.equal(matured.history[0].harvestGold, CROPS.gold.harvestGold)
  assert.deepEqual(matured.history[0].harvest, [{ cropId: 'gold', name: '金穗', count: 1, gold: CROPS.gold.harvestGold }])
  assert.deepEqual(matured.history[0].discoveries, [])
  assert.equal(matured.session, null)
  assert.deepEqual(matured.world.plots[2], { cropId: null, growthMs: 0, lastCropId: 'gold' })
})

// ---------------------------------------------------------------------------
// 28. Flowtime 暂停中结束 / 不重复结算
// ---------------------------------------------------------------------------

test('28. Flowtime 暂停中结束与不重复结算（≥5 分钟完成 / <5 分钟 early）', () => {
  // 暂停中结束，已专注 6 分钟 → completed
  const paused = fresh()
  beginFlow(paused, T0)
  assert.equal(settle(paused, T0 + 6 * MIN), true)
  assert.deepEqual(pauseFocus(paused, T0 + 6 * MIN), { ok: true, changed: true })
  assert.equal(settle(paused, T0 + 20 * MIN), true) // 暂停期间不累计
  const pausedCoins = paused.world.coins
  assert.equal(pausedCoins, 20)
  assert.deepEqual(endFocusEarly(paused, T0 + 20 * MIN), { ok: true, alreadyCompleted: false })
  const entry = paused.history[0]
  assert.equal(entry.status, 'completed')
  assert.equal(entry.flow, true)
  assert.equal(entry.plannedMs, null)
  assert.equal(entry.focusedMs, 6 * MIN)
  assert.equal(entry.endedAt, T0 + 20 * MIN)
  assert.ok(entry.discoveries.length >= 1)
  assert.equal(entry.discoveries.every(item => item.isNew), true)
  assert.equal(focusEvent(paused).focusedMs, 6 * MIN)
  assert.equal(focusEvent(paused).autoBreakMs, SHORT_BREAK_MS)
  assert.equal(paused.session.kind, 'break')
  assert.equal(paused.session.startedAt, T0 + 20 * MIN)
  assert.equal(paused.session.plannedMs, SHORT_BREAK_MS)
  assert.equal(paused.world.stats.completedFocusCount, 1)
  assert.equal(paused.world.stats.totalFocusMs, 6 * MIN)
  // 6 分钟专注不足以让晨芽成熟，不收获；金币只因重复发现折算
  assert.equal(entry.harvestGold, 0)
  const pausedEvent = focusEvent(paused)
  assert.equal(paused.world.coins, pausedCoins + pausedEvent.duplicateGold)

  // 休息中再次调用：已结算，不重复产生历史/报告
  const beforeRepeat = clone(paused)
  assert.deepEqual(endFocusEarly(paused, T0 + 20 * MIN), { ok: true, alreadyCompleted: true })
  assert.deepEqual(paused, beforeRepeat)
  // 跳过休息后再次调用：没有进行中的专注
  assert.deepEqual(skipBreak(paused, T0 + 20 * MIN), { ok: true })
  const afterSkip = clone(paused)
  assert.deepEqual(endFocusEarly(paused, T0 + 20 * MIN), { ok: false, error: 'no-active-focus' })
  assert.deepEqual(paused, afterSkip)
  assert.equal(paused.history.length, 1)
  assert.equal(paused.pendingReport.events.filter(item => item.type === 'focus').length, 1)
  assert.equal(paused.world.stats.completedFocusCount, 1)

  // 暂停中结束，已专注 3 分钟 → early、无发现、不自动休息
  const short = fresh()
  beginFlow(short, T0)
  assert.equal(settle(short, T0 + 3 * MIN), true)
  assert.deepEqual(pauseFocus(short, T0 + 3 * MIN), { ok: true, changed: true })
  assert.equal(settle(short, T0 + 30 * MIN), true)
  const shortCoins = short.world.coins
  assert.deepEqual(endFocusEarly(short, T0 + 30 * MIN), { ok: true, alreadyCompleted: false })
  assert.equal(short.history[0].status, 'early')
  assert.equal(short.history[0].flow, true)
  assert.equal(short.history[0].plannedMs, null)
  assert.equal(short.history[0].focusedMs, 3 * MIN)
  assert.equal(short.history[0].endedAt, T0 + 30 * MIN)
  assert.deepEqual(short.history[0].discoveries, [])
  assert.deepEqual(focusEvent(short).discoveries, [])
  assert.equal(focusEvent(short).autoBreakMs, null)
  assert.equal(short.session, null)
  assert.equal(short.world.stats.earlyFocusCount, 1)
  assert.equal(short.world.stats.completedFocusCount, 0)
  assert.equal(short.world.stats.totalFocusMs, 3 * MIN)
  assert.equal(short.world.coins, shortCoins)
  assert.equal(getMode(short), 'idle')

  // autoBreak 关闭时连续调用 endFocusEarly：不重复结算
  const off = fresh()
  assert.deepEqual(updateSettings(off, { autoBreak: false }), { ok: true })
  beginFlow(off, T0)
  assert.equal(settle(off, T0 + 10 * MIN), true)
  assert.deepEqual(endFocusEarly(off, T0 + 10 * MIN), { ok: true, alreadyCompleted: false })
  const settled = clone(off)
  assert.deepEqual(endFocusEarly(off, T0 + 10 * MIN), { ok: false, error: 'no-active-focus' })
  assert.deepEqual(off, settled)
  assert.equal(settle(off, T0 + 10 * MIN), false)
  assert.equal(off.history.length, 1)
  assert.equal(off.pendingReport.events.filter(item => item.type === 'focus').length, 1)
  assert.equal(off.world.stats.completedFocusCount, 1)
})

// ---------------------------------------------------------------------------
// 29. 固定时长记录 flow:false
// ---------------------------------------------------------------------------

test('29. 固定时长的事件/历史写明 flow:false、plannedMs 为计划值（P0 形状与提前结束规则保持）', () => {
  const complete = fresh()
  beginFocus(complete, T0, { minutes: 15 })
  settle(complete, T0 + 15 * MIN)
  assert.equal(complete.history[0].flow, false)
  assert.equal(complete.history[0].plannedMs, 15 * MIN)
  assert.equal(focusEvent(complete).flow, false)
  assert.equal(focusEvent(complete).plannedMs, 15 * MIN)

  const early = fresh()
  beginFocus(early, T0)
  assert.deepEqual(endFocusEarly(early, T0 + 6 * MIN), { ok: true, alreadyCompleted: false })
  assert.equal(early.history[0].flow, false)
  assert.equal(early.history[0].plannedMs, 25 * MIN)
  assert.equal(early.history[0].status, 'early')
  assert.equal(focusEvent(early).flow, false)
  assert.equal(focusEvent(early).plannedMs, 25 * MIN)
  assert.equal(focusEvent(early).autoBreakMs, null)
  // 固定时长 6 分钟提前结束仍按 P0 获得 1 条 common 发现
  assert.equal(early.history[0].discoveries.length, 1)
  assert.equal(early.history[0].discoveries[0].rarity, 'common')
})

// ---------------------------------------------------------------------------
// 30. P1 设置验证
// ---------------------------------------------------------------------------

test('30. P1 设置：默认值、合法更新持久化、非法值整体拒绝且状态不变', () => {
  const state = fresh()
  assert.equal(state.settings.ambientTrack, 'off')
  assert.equal(state.settings.ambientVolume, 0.35)
  assert.equal(state.settings.seasonEffects, true)
  assert.equal(state.settings.capsulePos, null)
  assert.equal(state.settings.capsuleDock, null)
  assert.equal(state.settings.linkDshSession, false)
  assert.equal(state.settings.autoSeedRare, false)

  // 合法更新一次性生效
  assert.deepEqual(updateSettings(state, {
    ambientTrack: 'rain',
    ambientVolume: 0.8,
    seasonEffects: false,
    capsulePos: { x: 0.25, y: 0.75 },
    capsuleDock: 'left',
    linkDshSession: true,
    autoSeedRare: true,
  }), { ok: true })
  assert.equal(state.settings.ambientTrack, 'rain')
  assert.equal(state.settings.ambientVolume, 0.8)
  assert.equal(state.settings.seasonEffects, false)
  assert.deepEqual(state.settings.capsulePos, { x: 0.25, y: 0.75 })
  assert.equal(state.settings.capsuleDock, 'left')
  assert.equal(state.settings.linkDshSession, true)
  assert.equal(state.settings.autoSeedRare, true)
  // P0 设置不被这次更新影响
  assert.equal(state.settings.defaultFocusMin, 25)
  assert.equal(state.settings.autoBreak, true)
  assert.equal(state.settings.autoReplant, true)
  assert.equal(state.settings.sound, true)
  assert.equal(state.settings.notify, true)
  assert.equal(state.settings.showCapsule, true)

  // capsulePos 存的是副本，不持有调用方对象
  const position = { x: 0.1, y: 0.2 }
  assert.deepEqual(updateSettings(state, { capsulePos: position }), { ok: true })
  position.x = 0.9
  assert.deepEqual(state.settings.capsulePos, { x: 0.1, y: 0.2 })

  // 边界值：音量 0–1、位置坐标 0–1 的四个角、所有音轨
  for (const volume of [0, 1, 0.35, 0.0001, 0.9999]) {
    assert.deepEqual(updateSettings(state, { ambientVolume: volume }), { ok: true })
    assert.equal(state.settings.ambientVolume, volume)
  }
  for (const corner of [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 }]) {
    assert.deepEqual(updateSettings(state, { capsulePos: corner }), { ok: true })
    assert.deepEqual(state.settings.capsulePos, corner)
  }
  for (const track of AMBIENT_TRACKS) {
    assert.deepEqual(updateSettings(state, { ambientTrack: track }), { ok: true })
    assert.equal(state.settings.ambientTrack, track)
  }
  // autoSeedRare 可来回切换，默认/关闭均为布尔值
  assert.deepEqual(updateSettings(state, { autoSeedRare: false }), { ok: true })
  assert.equal(state.settings.autoSeedRare, false)
  assert.deepEqual(updateSettings(state, { autoSeedRare: true }), { ok: true })
  assert.equal(state.settings.autoSeedRare, true)
  assert.deepEqual(updateSettings(state, { autoSeedRare: false }), { ok: true })
  assert.equal(state.settings.autoSeedRare, false)
  assert.deepEqual(updateSettings(state, {
    ambientTrack: 'off', ambientVolume: 0.35, seasonEffects: true, capsulePos: null, capsuleDock: null, linkDshSession: false,
  }), { ok: true })
  assert.equal(state.settings.ambientTrack, 'off')
  assert.equal(state.settings.capsulePos, null)
  assert.equal(state.settings.capsuleDock, null)

  // 非法新字段：invalid-settings，且整个 patch 不产生部分更新
  const invalidPatches = [
    { ambientTrack: 'metal' },
    { ambientTrack: '' },
    { ambientTrack: 1 },
    { ambientTrack: null },
    { ambientVolume: -0.01 },
    { ambientVolume: 1.01 },
    { ambientVolume: Number.NaN },
    { ambientVolume: Number.POSITIVE_INFINITY },
    { ambientVolume: '0.5' },
    { ambientVolume: null },
    { seasonEffects: 'yes' },
    { seasonEffects: 0 },
    { autoSeedRare: 'yes' },
    { autoSeedRare: 0 },
    { autoSeedRare: 1 },
    { autoSeedRare: null },
    { autoSeedRare: [] },
    { linkDshSession: 1 },
    { linkDshSession: null },
    { capsulePos: 'bottom-right' },
    { capsulePos: [] },
    { capsulePos: 5 },
    { capsulePos: true },
    { capsulePos: {} },
    { capsulePos: { x: 0.5 } },
    { capsulePos: { y: 0.5 } },
    { capsulePos: { x: 0.5, y: 0.5, z: 0 } },
    { capsulePos: { x: 0.5, y: 0.5, extra: true } },
    { capsulePos: { x: -0.1, y: 0.5 } },
    { capsulePos: { x: 0.5, y: 1.1 } },
    { capsulePos: { x: Number.NaN, y: 0.5 } },
    { capsulePos: { x: 0.5, y: Number.POSITIVE_INFINITY } },
    { capsulePos: { x: '0.5', y: 0.5 } },
    { capsulePos: { x: null, y: 0.5 } },
    { capsuleDock: 'center' },
    { capsuleDock: 'top' },
    { capsuleDock: 'LEFT' },
    { capsuleDock: 'Right' },
    { capsuleDock: '' },
    { capsuleDock: ' left' },
    { capsuleDock: 'left ' },
    { capsuleDock: 0 },
    { capsuleDock: 1 },
    { capsuleDock: true },
    { capsuleDock: false },
    { capsuleDock: ['left'] },
    { capsuleDock: { side: 'left' } },
    { ambientTrack: 'rain', ambientVolume: 1.5 },
    { ambientTrack: 'rain', capsulePos: { x: 2, y: 0 } },
    { capsuleDock: 'right', ambientVolume: 2 },
    { autoBreak: false, seasonEffects: 'no' },
  ]
  for (const patch of invalidPatches) {
    const snapshot = clone(state)
    assert.deepEqual(updateSettings(state, patch), { ok: false, error: 'invalid-settings' }, `应拒绝 ${JSON.stringify(patch)}`)
    assert.deepEqual(state, snapshot, `拒绝后状态应保持不变：${JSON.stringify(patch)}`)
  }
  // undefined 不是合法的“未贴边”；清除必须显式传 null
  {
    const snapshot = clone(state)
    assert.deepEqual(updateSettings(state, { capsuleDock: undefined }), { ok: false, error: 'invalid-settings' })
    assert.deepEqual(state, snapshot)
  }

  // P0 行为保持：defaultFocusMin 非法返回 invalid-minutes；布尔非法返回 invalid-settings
  {
    const snapshot = clone(state)
    assert.deepEqual(updateSettings(state, { defaultFocusMin: 4 }), { ok: false, error: 'invalid-minutes' })
    assert.deepEqual(updateSettings(state, { defaultFocusMin: 121 }), { ok: false, error: 'invalid-minutes' })
    assert.deepEqual(updateSettings(state, { defaultFocusMin: 5.5 }), { ok: false, error: 'invalid-minutes' })
    assert.deepEqual(updateSettings(state, { autoBreak: 'yes' }), { ok: false, error: 'invalid-settings' })
    assert.deepEqual(updateSettings(state, null), { ok: false, error: 'invalid-settings' })
    assert.deepEqual(updateSettings(state, []), { ok: false, error: 'invalid-settings' })
    assert.deepEqual(state, snapshot)
  }

  // 未知键忽略；合法键照常生效
  assert.deepEqual(updateSettings(state, { unknownKey: 1, ambientTrack: 'breeze' }), { ok: true })
  assert.equal('unknownKey' in state.settings, false)
  assert.equal(state.settings.ambientTrack, 'breeze')
  assert.deepEqual(updateSettings(state, { defaultFocusMin: 50 }), { ok: true })
  assert.equal(state.settings.defaultFocusMin, 50)
})

// ---------------------------------------------------------------------------
// 31. plot-7 / plot-8 与 8 块地容量
// ---------------------------------------------------------------------------

test('31. plot-7/plot-8：前置、金币、8 块地容量与自动补种', () => {
  const state = fresh()
  assert.equal(upgradeView(state, 'plot-7').reason, 'prerequisite')
  assert.equal(upgradeView(state, 'plot-8').reason, 'prerequisite')

  // 前置未满足时，即使金币充足也拒绝
  state.world.coins = 10_000
  assert.deepEqual(buyUpgrade(state, T0, 'plot-7'), { ok: false, error: 'upgrade-locked' })
  assert.deepEqual(buyUpgrade(state, T0, 'plot-8'), { ok: false, error: 'upgrade-locked' })
  assert.equal(state.world.plotCount, 4)
  assert.equal(state.world.coins, 10_000)

  assert.deepEqual(buyUpgrade(state, T0, 'plot-5'), { ok: true })
  assert.deepEqual(buyUpgrade(state, T0, 'plot-6'), { ok: true })
  assert.equal(state.world.plotCount, 6)
  assert.equal(state.world.coins, 10_000 - 80 - 160)
  // plot-6 拥有后 plot-7 可买；plot-8 仍缺前置
  assert.equal(upgradeView(state, 'plot-7').available, true)
  assert.equal(upgradeView(state, 'plot-8').reason, 'prerequisite')
  assert.deepEqual(buyUpgrade(state, T0, 'plot-8'), { ok: false, error: 'upgrade-locked' })
  assert.deepEqual(buyUpgrade(state, T0, 'plot-7'), { ok: true })
  assert.equal(state.world.plotCount, 7)
  assert.equal(state.world.coins, 10_000 - 80 - 160 - 280)
  assert.equal(upgradeView(state, 'plot-7').owned, true)
  assert.equal(upgradeView(state, 'plot-8').available, true)
  // 第 7 块地可用（index 6），index 7 仍不可用
  assert.deepEqual(plant(state, T0, { plotIndex: 6, cropId: 'sprout' }), { ok: true })
  assert.deepEqual(plant(state, T0, { plotIndex: 7, cropId: 'sprout' }), { ok: false, error: 'plot-unavailable' })
  assert.deepEqual(buyUpgrade(state, T0, 'plot-8'), { ok: true })
  assert.equal(state.world.plotCount, 8)
  assert.equal(state.world.coins, 10_000 - 80 - 160 - 280 - 480 - CROPS.sprout.seedCost)
  assert.deepEqual(state.world.purchasedUpgrades, ['plot-5', 'plot-6', 'plot-7', 'plot-8'])
  assert.equal(upgradeView(state, 'plot-8').owned, true)
  assert.deepEqual(buyUpgrade(state, T0, 'plot-8'), { ok: false, error: 'upgrade-owned' })
  // 第 8 块地可用（index 7）
  assert.deepEqual(plant(state, T0, { plotIndex: 7, cropId: 'gold' }), { ok: true })
  assert.equal(state.world.plots[7].cropId, 'gold')
  assert.equal(state.world.plots[7].growthMs, 0)

  // 金币不足边界（独立状态）
  const poor = fresh()
  poor.world.coins = 240
  assert.deepEqual(buyUpgrade(poor, T0, 'plot-5'), { ok: true }) // 剩 160
  assert.deepEqual(buyUpgrade(poor, T0, 'plot-6'), { ok: true }) // 剩 0
  poor.world.coins = 279
  assert.equal(upgradeView(poor, 'plot-7').reason, 'insufficient-gold')
  assert.equal(upgradeView(poor, 'plot-7').missingGold, 1)
  assert.deepEqual(buyUpgrade(poor, T0, 'plot-7'), { ok: false, error: 'insufficient-gold' })
  assert.equal(poor.world.plotCount, 6)
  poor.world.coins = 280
  assert.equal(upgradeView(poor, 'plot-7').available, true)
  assert.deepEqual(buyUpgrade(poor, T0, 'plot-7'), { ok: true })
  assert.equal(poor.world.plotCount, 7)
  poor.world.coins = 479
  assert.equal(upgradeView(poor, 'plot-8').reason, 'insufficient-gold')
  assert.equal(upgradeView(poor, 'plot-8').missingGold, 1)
  assert.deepEqual(buyUpgrade(poor, T0, 'plot-8'), { ok: false, error: 'insufficient-gold' })
  assert.equal(poor.world.plotCount, 7)
  // 购买地块不改变解锁作物/目的地
  assert.deepEqual(poor.world.unlockedCrops, ['sprout', 'gold'])
  assert.deepEqual(poor.world.unlockedDestinations, ['near-forest'])

  // 8 块地容量：全部空地时预览 8 块、自动补种 8 块
  const full = fresh()
  full.world.coins = 2000
  for (const id of ['plot-5', 'plot-6', 'plot-7', 'plot-8']) assert.deepEqual(buyUpgrade(full, T0, id), { ok: true })
  assert.equal(full.world.plotCount, 8)
  for (let index = 0; index < 8; index += 1) full.world.plots[index] = { cropId: null, growthMs: 0, lastCropId: null }
  full.world.coins = 100
  const preview = getStartPreview(full)
  assert.equal(preview.enabled, true)
  assert.equal(preview.count, 8)
  assert.equal(preview.costGold, 8 * CROPS.sprout.seedCost)
  assert.deepEqual(preview.plantings.map(item => item.plotIndex), [0, 1, 2, 3, 4, 5, 6, 7])
  assert.deepEqual(preview.skipped, [])
  assert.deepEqual(startFocus(full, T0, { minutes: 25 }), { ok: true, planted: 8 })
  assert.equal(full.world.coins, 100 - 8 * CROPS.sprout.seedCost)
  for (let index = 0; index < 8; index += 1) {
    assert.equal(full.world.plots[index].cropId, 'sprout')
    assert.equal(full.world.plots[index].growthMs, 0)
  }
  assert.equal(getStartPreview(full).count, 0)
})

// ---------------------------------------------------------------------------
// 32. 萤火湿地
// ---------------------------------------------------------------------------

test('32. 萤火湿地：前置/发现/金币条件、解锁后目的地与发现池', () => {
  // 前置（风铃谷）未满足：即使 16 个发现 + 充足金币也拒绝
  const blocked = fresh()
  blocked.world.coins = 1000
  seedDiscoveries(blocked, 8, 'near-forest', T0)
  seedDiscoveries(blocked, 8, 'windbell-valley', T0)
  assert.equal(getUniqueDiscoveryCount(blocked), 16)
  const blockedView = upgradeView(blocked, 'firefly-marsh')
  assert.equal(blockedView.owned, false)
  assert.equal(blockedView.available, false)
  assert.equal(blockedView.reason, 'prerequisite')
  assert.equal(blockedView.missingGold, 0)
  assert.equal(blockedView.missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(blocked, T0, 'firefly-marsh'), { ok: false, error: 'upgrade-locked' })
  assert.deepEqual(blocked.world.unlockedDestinations, ['near-forest'])

  // 先解锁风铃谷
  const state = fresh()
  state.world.coins = 1000
  seedDiscoveries(state, 4, 'near-forest', T0)
  assert.deepEqual(buyUpgrade(state, T0, 'windbell-valley'), { ok: true })
  assert.equal(state.world.coins, 920)
  assert.deepEqual(state.world.unlockedDestinations, ['near-forest', 'windbell-valley'])
  assert.equal(upgradeView(state, 'firefly-marsh').reason, 'insufficient-discoveries')
  assert.equal(upgradeView(state, 'firefly-marsh').missingDiscoveries, 8)
  assert.equal(upgradeView(state, 'firefly-marsh').missingGold, 0)
  assert.deepEqual(buyUpgrade(state, T0, 'firefly-marsh'), { ok: false, error: 'insufficient-discoveries' })
  assert.deepEqual(state.world.unlockedDestinations, ['near-forest', 'windbell-valley'])

  // 11 个唯一发现：仍缺 1
  seedDiscoveries(state, 8, 'near-forest', T0) // 补满近郊 8 条
  seedDiscoveries(state, 3, 'windbell-valley', T0) // 风铃谷 3 条
  assert.equal(getUniqueDiscoveryCount(state), 11)
  assert.equal(upgradeView(state, 'firefly-marsh').missingDiscoveries, 1)
  assert.deepEqual(buyUpgrade(state, T0, 'firefly-marsh'), { ok: false, error: 'insufficient-discoveries' })
  assert.equal(state.world.coins, 920)

  // 12 个发现、金币不足
  state.world.discoveries['windbell-valley-04'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(getUniqueDiscoveryCount(state), 12)
  state.world.coins = 179
  assert.equal(upgradeView(state, 'firefly-marsh').reason, 'insufficient-gold')
  assert.equal(upgradeView(state, 'firefly-marsh').missingGold, 1)
  assert.equal(upgradeView(state, 'firefly-marsh').missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(state, T0, 'firefly-marsh'), { ok: false, error: 'insufficient-gold' })

  // 恰好够：解锁
  state.world.coins = 180
  assert.equal(upgradeView(state, 'firefly-marsh').available, true)
  assert.deepEqual(buyUpgrade(state, T0, 'firefly-marsh'), { ok: true })
  assert.equal(state.world.coins, 0)
  assert.deepEqual(state.world.unlockedDestinations, ['near-forest', 'windbell-valley', 'firefly-marsh'])
  assert.deepEqual(state.world.purchasedUpgrades, ['windbell-valley', 'firefly-marsh'])
  assert.equal(upgradeView(state, 'firefly-marsh').owned, true)
  assert.equal(upgradeView(state, 'firefly-marsh').available, false)
  assert.equal(upgradeView(state, 'firefly-marsh').reason, 'owned')
  assert.deepEqual(buyUpgrade(state, T0, 'firefly-marsh'), { ok: false, error: 'upgrade-owned' })

  // 解锁后可开始专注；完整结算的发现全部来自萤火湿地池
  state.world.coins = 100
  const coinsBeforeStart = state.world.coins
  const preview = getStartPreview(state)
  assert.equal(preview.enabled, true)
  assert.equal(preview.count, 2) // plots 0,1 仍是初始晨芽，2,3 空地
  assert.deepEqual(startFocus(state, T0, { minutes: 25, destinationId: 'firefly-marsh' }), {
    ok: true,
    planted: preview.count,
  })
  assert.equal(state.session.destinationId, 'firefly-marsh')
  assert.equal(state.expedition.destinationId, 'firefly-marsh')
  assert.equal(state.world.lastDestinationId, 'firefly-marsh')
  assert.equal(state.world.coins, coinsBeforeStart - preview.costGold)
  settle(state, T0 + 25 * MIN)
  const entry = state.history[0]
  const event = focusEvent(state)
  assert.equal(entry.destinationId, 'firefly-marsh')
  assert.equal(event.destinationId, 'firefly-marsh')
  assert.equal(event.destinationName, '萤火湿地')
  assert.equal(event.status, 'completed')
  assert.equal(entry.status, 'completed')
  assert.ok(entry.discoveries.length >= 1 && entry.discoveries.length <= 2)
  assert.equal(entry.discoveries.some(item => item.isNew === true), true)
  for (const item of event.discoveries) {
    assert.equal(item.destinationId, 'firefly-marsh')
    assert.ok(FIREFLY_MARSH_IDS.has(item.id), `发现 ${item.id} 应来自萤火湿地`)
    assert.ok(item.rarity === 'common' || item.rarity === 'rare')
  }
  for (const item of entry.discoveries) assert.ok(FIREFLY_MARSH_IDS.has(item.id))
  // 之前收集的 12 条发现仍然保留
  for (let index = 1; index <= 8; index += 1) assert.ok(state.world.discoveries[`near-forest-0${index}`])
  for (let index = 1; index <= 4; index += 1) assert.ok(state.world.discoveries[`windbell-valley-0${index}`])
  assert.ok(getUniqueDiscoveryCount(state) >= 13)
  assert.equal(state.world.stats.completedFocusCount, 1)
})

// ---------------------------------------------------------------------------
// 33. 装饰升级
// ---------------------------------------------------------------------------

test('33. 装饰升级：可购买且记入 purchasedUpgrades、不可重复购买、不改变种植/目的地逻辑', () => {
  const state = fresh()
  assert.equal(upgradeView(state, 'deco-lantern').kind, 'decoration')
  assert.equal(upgradeView(state, 'deco-lantern').owned, false)
  assert.equal(upgradeView(state, 'deco-lantern').reason, 'insufficient-gold')
  assert.equal(upgradeView(state, 'deco-lantern').missingGold, 30)
  assert.deepEqual(buyUpgrade(state, T0, 'deco-lantern'), { ok: false, error: 'insufficient-gold' })
  assert.equal(state.world.coins, 30)
  assert.deepEqual(state.world.purchasedUpgrades, [])

  state.world.coins = 1000
  let expectedCoins = 1000
  const before = {
    plots: clone(state.world.plots),
    crops: [...state.world.unlockedCrops],
    destinations: [...state.world.unlockedDestinations],
    plotCount: state.world.plotCount,
    discoveries: clone(state.world.discoveries),
  }
  for (const [id, cost] of [
    ['deco-lantern', 60], ['deco-birdhouse', 100], ['deco-swing', 140], ['deco-mailbox', 120],
  ]) {
    const view = upgradeView(state, id)
    assert.equal(view.kind, 'decoration')
    assert.equal(view.costGold, cost)
    assert.equal(view.owned, false)
    assert.equal(view.available, true)
    assert.equal(view.reason, null)
    assert.deepEqual([...view.requires], [])
    assert.deepEqual(buyUpgrade(state, T0, id), { ok: true })
    expectedCoins -= cost
    assert.equal(state.world.coins, expectedCoins)
    assert.equal(state.world.purchasedUpgrades.includes(id), true)
    assert.equal(upgradeView(state, id).owned, true)
    assert.equal(upgradeView(state, id).available, false)
    assert.equal(upgradeView(state, id).reason, 'owned')
    assert.deepEqual(buyUpgrade(state, T0, id), { ok: false, error: 'upgrade-owned' })
    assert.equal(state.world.coins, expectedCoins, '重复购买不应再扣款')
    assert.equal(state.world.purchasedUpgrades.filter(item => item === id).length, 1)
  }
  assert.deepEqual(state.world.purchasedUpgrades, ['deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox'])
  assert.equal(state.world.coins, 1000 - 60 - 100 - 140 - 120)
  assert.equal(state.world.plotCount, before.plotCount)
  assert.deepEqual(state.world.unlockedCrops, before.crops)
  assert.deepEqual(state.world.unlockedDestinations, before.destinations)
  assert.deepEqual(state.world.plots, before.plots)
  assert.deepEqual(state.world.discoveries, before.discoveries)

  // 装饰不依赖发现或前置：新存档有 60 金币即可买灯
  const simple = fresh()
  simple.world.coins = 60
  assert.deepEqual(buyUpgrade(simple, T0, 'deco-lantern'), { ok: true })
  assert.equal(simple.world.coins, 0)
  assert.deepEqual(simple.world.purchasedUpgrades, ['deco-lantern'])
  assert.equal(getUniqueDiscoveryCount(simple), 0)
  assert.equal(simple.world.plotCount, 4)
  assert.deepEqual(buyUpgrade(simple, T0, 'deco-mailbox'), { ok: false, error: 'insufficient-gold' })
  // 装饰不进入种植/目的地逻辑
  assert.deepEqual(plant(simple, T0, { plotIndex: 4, cropId: 'sprout' }), { ok: false, error: 'plot-unavailable' })
  assert.equal(upgradeView(simple, 'windbell-valley').owned, false)
  assert.equal(upgradeView(simple, 'firefly-marsh').owned, false)

  // 专注中不能购买装饰
  const busy = fresh()
  beginFocus(busy, T0)
  busy.world.coins = 1000
  assert.deepEqual(buyUpgrade(busy, T0, 'deco-lantern'), { ok: false, error: 'focus-active' })
  assert.equal(busy.world.coins, 1000)
  assert.equal(busy.world.purchasedUpgrades.includes('deco-lantern'), false)

  // 所有装饰都出现在 getUpgradeViews 中
  assert.deepEqual(
    getUpgradeViews(fresh()).filter(item => item.kind === 'decoration').map(item => item.id),
    ['deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox'],
  )
})

// ---------------------------------------------------------------------------
// 34. 只读 agent 工具
// ---------------------------------------------------------------------------

test('34. getToolStatus：idle/focus/paused/flow/break/expired 的只读有界输出，不含 label/历史/设置', () => {
  const TOOL_KEYS = [
    'coins', 'destination', 'elapsedSeconds', 'flow', 'journal', 'mode', 'paused', 'plots',
    'remainingSeconds', 'sessionExpired', 'unlockedCrops', 'unlockedDestinations',
  ]
  const assertBounded = status => {
    assert.deepEqual(Object.keys(status).sort(), TOOL_KEYS)
    const text = JSON.stringify(status)
    assert.ok(Buffer.byteLength(text, 'utf8') < 1024, '工具输出应保持在数百字节内')
    for (const forbidden of ['secret', 'label', 'history', 'settings', 'pendingReport', 'state.json']) {
      assert.equal(text.includes(forbidden), false, `工具输出不应包含 ${forbidden}`)
    }
  }

  // idle
  const idle = fresh()
  const idleBefore = clone(idle)
  const idleStatus = getToolStatus(idle, T0 + 7 * MIN)
  assert.deepEqual(idle, idleBefore)
  assertBounded(idleStatus)
  assert.deepEqual(idleStatus, {
    mode: 'idle',
    paused: false,
    flow: false,
    remainingSeconds: 0,
    elapsedSeconds: 0,
    coins: 30,
    plots: { unlocked: 4, planted: 2 },
    unlockedCrops: ['sprout', 'gold'],
    unlockedDestinations: ['near-forest'],
    journal: { found: 0, total: 24 },
    destination: { id: 'near-forest', name: '近郊林径' },
    sessionExpired: false,
  })

  // fixed focus
  const fixed = fresh()
  beginFocus(fixed, T0, { minutes: 25, label: 'secret-label' })
  const fixedBefore = clone(fixed)
  const focusStatus = getToolStatus(fixed, T0 + 5 * MIN)
  assert.deepEqual(fixed, fixedBefore)
  assertBounded(focusStatus)
  assert.equal(focusStatus.mode, 'focus')
  assert.equal(focusStatus.paused, false)
  assert.equal(focusStatus.flow, false)
  assert.equal(focusStatus.remainingSeconds, 20 * 60)
  assert.equal(focusStatus.elapsedSeconds, 5 * 60)
  assert.equal(focusStatus.sessionExpired, false)
  assert.equal(focusStatus.coins, 20)
  assert.deepEqual(focusStatus.plots, { unlocked: 4, planted: 4 })
  assert.deepEqual(focusStatus.journal, { found: 0, total: 24 })
  assert.deepEqual(focusStatus.destination, { id: 'near-forest', name: '近郊林径' })
  assert.equal(JSON.stringify(focusStatus).includes('secret-label'), false)
  // remainingSeconds 向上取整：剩 20min + 0.5s → 1201
  assert.equal(getToolStatus(fixed, T0 + 5 * MIN - 500).remainingSeconds, 20 * 60 + 1)

  // paused fixed：不显示 expired，剩余/已进行冻结
  pauseFocus(fixed, T0 + 5 * MIN)
  const pausedStatus = getToolStatus(fixed, T0 + 50 * MIN)
  assert.equal(pausedStatus.mode, 'focus')
  assert.equal(pausedStatus.paused, true)
  assert.equal(pausedStatus.flow, false)
  assert.equal(pausedStatus.remainingSeconds, 20 * 60)
  assert.equal(pausedStatus.elapsedSeconds, 5 * 60)
  assert.equal(pausedStatus.sessionExpired, false)

  // expired fixed：已到点但未结算 → sessionExpired=true，且函数不 settle、不改 state
  const expired = fresh()
  beginFocus(expired, T0, { minutes: 5, label: 'expired-secret' })
  const expiredBefore = clone(expired)
  assert.equal(getToolStatus(expired, T0 + 5 * MIN - 1).sessionExpired, false)
  const expiredStatus = getToolStatus(expired, T0 + 5 * MIN)
  assert.deepEqual(expired, expiredBefore, 'getToolStatus 不应 settle 或修改 state')
  assert.equal(expiredStatus.mode, 'focus')
  assert.equal(expiredStatus.flow, false)
  assert.equal(expiredStatus.paused, false)
  assert.equal(expiredStatus.remainingSeconds, 0)
  assert.equal(expiredStatus.elapsedSeconds, 5 * 60)
  assert.equal(expiredStatus.sessionExpired, true)
  assert.equal(JSON.stringify(expiredStatus).includes('expired-secret'), false)

  // flow focus
  const flow = fresh()
  beginFlow(flow, T0, { label: 'flow-secret' })
  assert.equal(settle(flow, T0 + 6 * MIN), true)
  const flowBefore = clone(flow)
  const flowStatus = getToolStatus(flow, T0 + 6 * MIN + 500)
  assert.deepEqual(flow, flowBefore)
  assertBounded(flowStatus)
  assert.equal(flowStatus.mode, 'focus')
  assert.equal(flowStatus.flow, true)
  assert.equal(flowStatus.paused, false)
  assert.equal(flowStatus.remainingSeconds, 0)
  assert.equal(flowStatus.elapsedSeconds, 360)
  assert.equal(flowStatus.sessionExpired, false)
  assert.equal(flowStatus.coins, 20)
  assert.deepEqual(flowStatus.plots, { unlocked: 4, planted: 4 })
  assert.equal(JSON.stringify(flowStatus).includes('flow-secret'), false)

  // paused flow
  pauseFocus(flow, T0 + 6 * MIN + 500)
  const pausedFlowStatus = getToolStatus(flow, T0 + 2 * HOUR_MS)
  assert.equal(pausedFlowStatus.mode, 'focus')
  assert.equal(pausedFlowStatus.flow, true)
  assert.equal(pausedFlowStatus.paused, true)
  assert.equal(pausedFlowStatus.remainingSeconds, 0)
  assert.equal(pausedFlowStatus.elapsedSeconds, 360)
  assert.equal(pausedFlowStatus.sessionExpired, false)

  // flow 结束（6 分钟 → completed → break）→ 跳过休息后 idle，目的地保留上次选择
  endFocusEarly(flow, T0 + 2 * HOUR_MS)
  assert.equal(flow.session.kind, 'break')
  assert.equal(getToolStatus(flow, T0 + 2 * HOUR_MS).mode, 'break')
  skipBreak(flow, T0 + 2 * HOUR_MS)
  const afterFlow = getToolStatus(flow, T0 + 2 * HOUR_MS)
  assert.equal(afterFlow.mode, 'idle')
  assert.equal(afterFlow.flow, false)
  assert.equal(afterFlow.elapsedSeconds, 0)
  assert.equal(afterFlow.remainingSeconds, 0)
  assert.equal(afterFlow.sessionExpired, false)
  assert.equal(afterFlow.destination.id, 'near-forest')
  assert.equal(afterFlow.journal.found, getUniqueDiscoveryCount(flow))
  assert.equal(afterFlow.journal.total, 24)

  // break：进行中与已到点未结算
  const breakState = fresh()
  beginFocus(breakState, T0, { minutes: 25 })
  settle(breakState, T0 + 25 * MIN)
  const breakBefore = clone(breakState)
  const breakStatus = getToolStatus(breakState, T0 + 27 * MIN)
  assert.deepEqual(breakState, breakBefore)
  assert.equal(breakStatus.mode, 'break')
  assert.equal(breakStatus.paused, false)
  assert.equal(breakStatus.flow, false)
  assert.equal(breakStatus.remainingSeconds, 3 * 60)
  assert.equal(breakStatus.elapsedSeconds, 2 * 60)
  assert.equal(breakStatus.sessionExpired, false)
  assert.equal(breakStatus.journal.found, getUniqueDiscoveryCount(breakState))
  assert.equal(breakStatus.destination.id, 'near-forest')
  const expiredBreak = getToolStatus(breakState, T0 + 30 * MIN)
  assert.equal(expiredBreak.mode, 'break')
  assert.equal(expiredBreak.remainingSeconds, 0)
  assert.equal(expiredBreak.elapsedSeconds, 5 * 60)
  assert.equal(expiredBreak.sessionExpired, true)

  // 专注目的地随当前会话变化
  const valley = fresh()
  valley.world.coins = 300
  seedDiscoveries(valley, 4)
  assert.deepEqual(buyUpgrade(valley, T0, 'windbell-valley'), { ok: true })
  beginFocus(valley, T0, { destinationId: 'windbell-valley' })
  const valleyStatus = getToolStatus(valley, T0 + 1 * MIN)
  assert.deepEqual(valleyStatus.destination, { id: 'windbell-valley', name: '风铃谷' })
  assert.ok(valleyStatus.unlockedDestinations.includes('windbell-valley'))
  assert.equal(JSON.stringify(valleyStatus).includes('label'), false)
})

// ---------------------------------------------------------------------------
// 35. getElapsedMs / getRemainingMs
// ---------------------------------------------------------------------------

test('35. getElapsedMs / getRemainingMs：固定专注、暂停、休息、Flowtime 与空闲', () => {
  const state = fresh()
  assert.equal(getElapsedMs(state, T0 + 5 * MIN), 0)
  assert.equal(getRemainingMs(state, T0 + 5 * MIN), 0)
  beginFocus(state, T0, { minutes: 15 })
  assert.equal(getElapsedMs(state, T0), 0)
  assert.equal(getElapsedMs(state, T0 + 5 * MIN), 5 * MIN)
  assert.equal(getRemainingMs(state, T0 + 5 * MIN), 10 * MIN)
  assert.equal(getElapsedMs(state, T0 + 20 * MIN), 15 * MIN) // 不超过计划时长
  pauseFocus(state, T0 + 10 * MIN)
  assert.equal(getElapsedMs(state, T0 + 10 * MIN), 10 * MIN)
  assert.equal(getElapsedMs(state, T0 + 50 * MIN), 10 * MIN)
  assert.equal(getRemainingMs(state, T0 + 50 * MIN), 5 * MIN)
  resumeFocus(state, T0 + 50 * MIN)
  assert.equal(getElapsedMs(state, T0 + 52 * MIN), 12 * MIN)
  assert.equal(getRemainingMs(state, T0 + 52 * MIN), 3 * MIN)
  settle(state, T0 + 55 * MIN)
  assert.equal(state.session.kind, 'break')
  assert.equal(getElapsedMs(state, T0 + 55 * MIN), 0)
  assert.equal(getElapsedMs(state, T0 + 57 * MIN), 2 * MIN)
  assert.equal(getRemainingMs(state, T0 + 57 * MIN), 3 * MIN)
  settle(state, T0 + 60 * MIN)
  assert.equal(getMode(state), 'idle')
  assert.equal(getElapsedMs(state, T0 + 61 * MIN), 0)
  assert.equal(getRemainingMs(state, T0 + 61 * MIN), 0)

  // 暂停的固定会话即使墙钟越过 endsAt 也不 expired / 不增长
  const paused = fresh()
  beginFocus(paused, T0, { minutes: 15 })
  pauseFocus(paused, T0 + 5 * MIN)
  assert.equal(getElapsedMs(paused, T0 + 5 * MIN), 5 * MIN)
  assert.equal(getElapsedMs(paused, T0 + 2 * HOUR_MS), 5 * MIN)
  assert.equal(getRemainingMs(paused, T0 + 2 * HOUR_MS), 10 * MIN)

  // flow：没有上限；暂停冻结；getElapsedMs 只读
  const flow = fresh()
  beginFlow(flow, T0)
  assert.equal(getElapsedMs(flow, T0 + 5 * MIN), 5 * MIN)
  assert.equal(getElapsedMs(flow, T0 + 10 * HOUR_MS), 10 * HOUR_MS)
  assert.equal(getRemainingMs(flow, T0 + 10 * HOUR_MS), 0)
  assert.equal(settle(flow, T0 + 1 * HOUR_MS), true)
  assert.equal(getElapsedMs(flow, T0 + 1 * HOUR_MS), 1 * HOUR_MS)
  assert.equal(getElapsedMs(flow, T0 + 2 * HOUR_MS), 2 * HOUR_MS) // 只读，未 settle
  assert.equal(flow.session.elapsedMs, 1 * HOUR_MS) // 未被 getElapsedMs 修改
  pauseFocus(flow, T0 + 2 * HOUR_MS)
  assert.equal(getElapsedMs(flow, T0 + 2 * HOUR_MS), 2 * HOUR_MS)
  assert.equal(getElapsedMs(flow, T0 + 5 * HOUR_MS), 2 * HOUR_MS)
  assert.equal(getRemainingMs(flow, T0 + 5 * HOUR_MS), 0)
})

// ---------------------------------------------------------------------------
// 36. 作物成熟口径文案（中英文与实际生长分钟一致）
// ---------------------------------------------------------------------------

test('36. 作物成熟文案：中英文均写明实际生长分钟，不出现“日/一轮/两轮/focus session”误导', () => {
  assert.deepEqual([...CROP_ORDER], ['sprout', 'radish', 'gold', 'berry', 'star', 'glowgrass'])
  for (const id of CROP_ORDER) {
    const crop = CROPS[id]
    const minutes = crop.growMs / MINUTE_MS
    assert.equal(Number.isInteger(minutes), true, `${id} 生长时长应为整分钟`)
    assert.ok(
      crop.blurb.includes(`${minutes} 生长分钟`),
      `${id} 中文文案应写明 ${minutes} 生长分钟：${crop.blurb}`,
    )
    assert.equal(/日|一轮|两轮/.test(crop.blurb), false, `${id} 中文文案不应暗示日/轮：${crop.blurb}`)

    const en = EN_CONTENT.crops[id]
    assert.ok(en && typeof en.blurb === 'string' && en.blurb.length > 0, `${id} 应有英文简介`)
    assert.ok(
      en.blurb.includes(`${minutes} growth minutes`),
      `${id} 英文文案应写明 ${minutes} growth minutes：${en.blurb}`,
    )
    assert.equal(
      /\b(days?|rounds?|focus sessions?)\b/i.test(en.blurb),
      false,
      `${id} 英文文案不应暗示天数/轮次：${en.blurb}`,
    )
  }
  // 具体文案回归
  assert.equal(CROPS.sprout.blurb, '10 生长分钟就能成芽，清甜可口。')
  assert.equal(CROPS.gold.blurb, '需要 25 生长分钟成熟的麦穗。')
  assert.equal(CROPS.star.blurb, '需要 50 生长分钟才开的星蓝花。')
  assert.equal(CROPS.radish.blurb, '需要 20 生长分钟就露出白肩膀的白露萝，脆生生带一点甜。')
  assert.equal(CROPS.berry.blurb, '需要 35 生长分钟才红透的山莓，酸里带一点甜。')
  assert.equal(CROPS.glowgrass.blurb, '需要 80 生长分钟才肯在夜里亮起来的夜光草。')
  assert.equal(EN_CONTENT.crops.sprout.blurb, 'Needs 10 growth minutes to sprout; crisp and sweet.')
  assert.equal(EN_CONTENT.crops.gold.blurb, 'An ear of wheat that needs 25 growth minutes to ripen.')
  assert.equal(EN_CONTENT.crops.star.blurb, 'A star-blue flower that needs 50 growth minutes to bloom.')
  assert.equal(
    EN_CONTENT.crops.radish.blurb,
    'A dew radish that needs 20 growth minutes to show its white shoulders; crisp with a trace of sweetness.',
  )
  assert.equal(EN_CONTENT.crops.berry.blurb, 'Wild berries that need 35 growth minutes to turn red; a little tart, a little sweet.')
  assert.equal(EN_CONTENT.crops.glowgrass.blurb, 'Glowgrass that needs 80 growth minutes before it will glow at night.')
})

// ---------------------------------------------------------------------------
// 37. 同一次结算的发现去重
// ---------------------------------------------------------------------------

test('37. 同一次结算的发现去重：一次抽到两条时 id 不同、结果可复现，前两次保底仍在', () => {
  // 回归用例：固定会话 id `dedupe-probe-12` 在旧实现里会两次抽到 near-forest-05。
  // 先收满近郊池，让前两次保底无法替换（没有未收集发现），从而只验证去重本身。
  const buildFixture = () => {
    const state = fresh()
    collectWholePool(state, 'near-forest', T0)
    beginFocus(state, T0, { destinationId: 'near-forest' })
    state.session.id = 'dedupe-probe-12'
    state.expedition.sessionId = 'dedupe-probe-12'
    return state
  }
  const state = buildFixture()
  settle(state, T0 + 25 * MIN)
  const entry = state.history[0]
  assert.equal(entry.discoveries.length, 2, '该固定会话应抽到两条发现')
  const ids = entry.discoveries.map(item => item.id)
  assert.equal(new Set(ids).size, 2, `同一轮抽到的发现 id 必须不同：${JSON.stringify(ids)}`)
  let expectedDuplicateGold = 0
  for (const item of entry.discoveries) {
    assert.equal(item.isNew, false)
    assert.equal(item.duplicate, true)
    assert.ok(NEAR_FOREST_IDS.has(item.id))
    assert.equal(item.convertedGold, DUPLICATE_GOLD[item.rarity])
    expectedDuplicateGold += item.convertedGold
    // 每个 id 只在本次结算中计一次，存储次数由 1 → 2
    assert.equal(state.world.discoveries[item.id].count, 2)
  }
  assert.equal(entry.duplicateGold, expectedDuplicateGold)
  assert.equal(state.world.coins, 20 + 48 + expectedDuplicateGold)
  assert.equal(getUniqueDiscoveryCount(state), 8)

  // 相同会话 id/目的地/开始时间重放：结果完全一致（确定性不因去重而破坏）
  const replayA = buildFixture()
  const replayB = buildFixture()
  settle(replayA, T0 + 25 * MIN)
  settle(replayB, T0 + 25 * MIN)
  // 休息会话与报告 id 带随机性，只比较由会话 id/目的地/开始时间决定的确定性字段
  assert.deepEqual(replayB.history, replayA.history)
  assert.deepEqual(replayB.world, replayA.world)
  assert.deepEqual(replayB.pendingReport.events, replayA.pendingReport.events)
  assert.equal(replayB.world.coins, replayA.world.coins)
  assert.deepEqual(replayA.history[0], state.history[0])
  assert.deepEqual(replayA.world, state.world)
  assert.deepEqual(replayA.pendingReport.events, state.pendingReport.events)

  // 扫描多个 seed（前两次保底阶段、池子部分已收集）：每轮都有至少一条新发现，
  // 且同轮两条发现 id 必不相同；覆盖足够多双发现轮次。
  let twoPickRounds = 0
  for (let index = 0; index < 80; index += 1) {
    const probe = fresh()
    seedDiscoveries(probe, 4, 'near-forest', T0)
    beginFocus(probe, T0, { destinationId: 'near-forest' })
    const sessionId = `dedupe-scan-${index}`
    probe.session.id = sessionId
    probe.expedition.sessionId = sessionId
    const uniqueBefore = getUniqueDiscoveryCount(probe)
    settle(probe, T0 + 25 * MIN)
    const found = probe.history[0].discoveries
    assert.ok(found.length >= 1 && found.length <= 2, `第 ${index} 个 seed 发现数应在 1–2 条`)
    assert.equal(new Set(found.map(item => item.id)).size, found.length, `第 ${index} 个 seed 同轮发现不应重复`)
    assert.equal(found.some(item => item.isNew === true), true, `第 ${index} 个 seed 前两次完整完成应保底至少一条新发现`)
    for (const item of found) assert.ok(NEAR_FOREST_IDS.has(item.id))
    const newCount = found.filter(item => item.isNew).length
    assert.equal(getUniqueDiscoveryCount(probe), uniqueBefore + newCount)
    assert.ok(getUniqueDiscoveryCount(probe) > uniqueBefore)
    if (found.length === 2) twoPickRounds += 1
  }
  assert.ok(twoPickRounds >= 10, `应覆盖足够多的双发现轮次，实际 ${twoPickRounds}`)
})

// ---------------------------------------------------------------------------
// 38. 固定专注记住上次选择
// ---------------------------------------------------------------------------

test('38. 固定专注记住上次选择：成功开始固定专注更新 defaultFocusMin，Flowtime 与非法启动不改', () => {
  // 成功开始固定 50 分钟：从默认 25 更新为 50
  const state = fresh()
  assert.equal(state.settings.defaultFocusMin, 25)
  assert.equal(startFocus(state, T0, { minutes: 50 }).ok, true)
  assert.equal(state.settings.defaultFocusMin, 50)
  assert.equal(state.session.plannedMs, 50 * MIN)

  // 不传 minutes 的“快捷开始”使用当前 setting（50）并保持不变
  const quick = fresh()
  assert.deepEqual(updateSettings(quick, { defaultFocusMin: 50 }), { ok: true })
  assert.equal(startFocus(quick, T0, {}).ok, true)
  assert.equal(quick.session.plannedMs, 50 * MIN)
  assert.equal(quick.settings.defaultFocusMin, 50)

  // 固定时长 15：更新为 15；专注中再次尝试（含非法值）不改
  const other = fresh()
  assert.equal(startFocus(other, T0, { minutes: 15 }).ok, true)
  assert.equal(other.settings.defaultFocusMin, 15)
  const activeBefore = clone(other)
  assert.deepEqual(startFocus(other, T0, { minutes: 50 }), { ok: false, error: 'focus-active' })
  assert.deepEqual(startFocus(other, T0, { minutes: 2 }), { ok: false, error: 'focus-active' })
  assert.deepEqual(other, activeBefore)
  assert.equal(other.settings.defaultFocusMin, 15)

  // 所有输入校验失败都不得改动 defaultFocusMin 或其它状态
  const invalid = fresh()
  const before = clone(invalid)
  for (const minutes of [4, 121, 5.5, 'abc', null, Number.NaN]) {
    assert.deepEqual(startFocus(invalid, T0, { minutes }), { ok: false, error: 'invalid-minutes' })
    assert.equal(invalid.settings.defaultFocusMin, 25)
  }
  assert.deepEqual(startFocus(invalid, T0, { mode: 'pomodoro', minutes: 50 }), { ok: false, error: 'invalid-mode' })
  assert.deepEqual(startFocus(invalid, T0, { mode: null, minutes: 50 }), { ok: false, error: 'invalid-mode' })
  // 分钟合法但目的地校验失败：也不能提前记住 50
  assert.deepEqual(startFocus(invalid, T0, { minutes: 50, destinationId: 'nope' }), {
    ok: false,
    error: 'invalid-destination',
  })
  assert.deepEqual(startFocus(invalid, T0, { minutes: 50, destinationId: 'windbell-valley' }), {
    ok: false,
    error: 'destination-locked',
  })
  assert.deepEqual(invalid, before, '失败的 startFocus 不应修改任何状态')
  assert.equal(invalid.settings.defaultFocusMin, 25)
  assert.equal(invalid.session, null)

  // Flowtime 忽略 minutes，也不改变 defaultFocusMin（无论当前值是什么、传什么 minutes）
  const flow = fresh()
  assert.deepEqual(updateSettings(flow, { defaultFocusMin: 15 }), { ok: true })
  assert.equal(startFocus(flow, T0, { mode: 'flow', minutes: 50 }).ok, true)
  assert.equal(flow.session.flow, true)
  assert.equal(flow.session.plannedMs, null)
  assert.equal(flow.settings.defaultFocusMin, 15)
  // 结束 Flowtime 后再开 Flowtime 仍不改
  assert.equal(endFocusEarly(flow, T0 + 6 * MIN).ok, true)
  assert.equal(skipBreak(flow, T0 + 6 * MIN).ok, true)
  assert.equal(startFocus(flow, T0 + 6 * MIN, { mode: 'flow' }).ok, true)
  assert.equal(flow.settings.defaultFocusMin, 15)

  // 默认 Flowtime 起手（defaultFocusMin 仍为 25）同样保持不变
  const flowDefault = fresh()
  assert.equal(startFocus(flowDefault, T0, { mode: 'flow' }).ok, true)
  assert.equal(flowDefault.settings.defaultFocusMin, 25)
})

// ---------------------------------------------------------------------------
// 39. 回拨回归：重复回拨/前跳不重复累计空闲生长与 Flowtime 已专注时长
// ---------------------------------------------------------------------------

test('39. 回拨回归：重复回拨与前跳不重复累计空闲生长、Flowtime 已专注时长与暂停基线', () => {
  // 空闲生长：每段真实经过的时间只累计一次
  const idle = fresh()
  assert.equal(settle(idle, T0 + 20 * MIN), true)
  const idleAt10 = clone(idle)
  assert.equal(idle.world.plots[0].growthMs, 5 * MIN)
  for (const earlier of [T0 + 9 * MIN, T0 + 5 * MIN, T0 + 2 * MIN, T0]) {
    assert.equal(settle(idle, earlier), false, '回拨应返回 false')
    assert.deepEqual(idle, idleAt10, '回拨不应修改任何状态')
  }
  assert.equal(settle(idle, T0 + 20 * MIN), false, '回到旧基线不重复结算')
  assert.deepEqual(idle, idleAt10)
  // 超过旧基线 4 分钟：只新增 4 分钟空闲（×0.25 = +1 分钟生长）
  assert.equal(settle(idle, T0 + 24 * MIN), true)
  assert.equal(idle.lastSettledAt, T0 + 24 * MIN)
  assert.equal(idle.world.plots[0].growthMs, 6 * MIN)
  // 再次反复回拨 / 前跳：仍不重复累计
  const idleAt12 = clone(idle)
  assert.equal(settle(idle, T0 + 6 * MIN), false)
  assert.equal(settle(idle, T0 + 22 * MIN), false)
  assert.equal(settle(idle, T0 + 24 * MIN), false)
  assert.deepEqual(idle, idleAt12)
  assert.equal(settle(idle, T0 + 28 * MIN), true)
  assert.equal(idle.world.plots[0].growthMs, 7 * MIN)
  assert.equal(idle.world.coins, 30)
  assert.equal(idle.pendingReport, null)

  // Flowtime：已专注时长与作物生长都按真实经过的时间累计一次
  const flow = fresh()
  // 第 3 块地改种金穗（25 分钟成熟），让生长不因晨芽 10 分钟封顶而看不出差异
  flow.world.plots[2] = { cropId: 'gold', growthMs: 0, lastCropId: 'gold' }
  assert.equal(startFocus(flow, T0, { mode: 'flow' }).ok, true)
  assert.equal(settle(flow, T0 + 10 * MIN), true)
  assert.equal(flow.session.elapsedMs, 10 * MIN)
  assert.equal(flow.world.plots[2].growthMs, 10 * MIN)
  const flowAt10 = clone(flow)
  for (const earlier of [T0 + 9 * MIN, T0 + 5 * MIN, T0 + 1 * MIN, T0]) {
    assert.equal(settle(flow, earlier), false)
    assert.deepEqual(flow, flowAt10, 'Flowtime 回拨不应回退或重复累计')
  }
  assert.equal(settle(flow, T0 + 10 * MIN), false)
  assert.deepEqual(flow, flowAt10)
  // 越过旧基线 2 分钟：elapsedMs 12 分钟、金穗生长 12 分钟（不是重复累计的 22/32 分钟）
  assert.equal(settle(flow, T0 + 12 * MIN), true)
  assert.equal(flow.session.elapsedMs, 12 * MIN)
  assert.equal(flow.world.plots[2].growthMs, 12 * MIN)
  assert.equal(flow.history.length, 0)
  // 再回拨：不产生负增长，状态不变
  const flowAt12 = clone(flow)
  assert.equal(settle(flow, T0 + 11 * MIN), false)
  assert.equal(settle(flow, T0 + 2 * MIN), false)
  assert.deepEqual(flow, flowAt12)
  assert.equal(flow.session.elapsedMs, 12 * MIN)
  assert.equal(flow.world.plots[2].growthMs, 12 * MIN)

  // 暂停分支：回拨不回退基线；重新越过旧基线时只移动暂停基线，不累计暂停时间
  assert.deepEqual(pauseFocus(flow, T0 + 12 * MIN), { ok: true, changed: true })
  assert.equal(settle(flow, T0 + 20 * MIN), true)
  assert.equal(flow.lastSettledAt, T0 + 20 * MIN)
  const paused = clone(flow)
  assert.equal(settle(flow, T0 + 15 * MIN), false)
  assert.deepEqual(flow, paused)
  assert.equal(flow.session.elapsedMs, 12 * MIN)
  assert.equal(settle(flow, T0 + 25 * MIN), true)
  assert.equal(flow.lastSettledAt, T0 + 25 * MIN)
  assert.equal(flow.session.elapsedMs, 12 * MIN)
  assert.equal(flow.session.pausedAt, T0 + 12 * MIN)
  assert.equal(flow.world.plots[2].growthMs, 12 * MIN)
})

// ---------------------------------------------------------------------------
// 40. 回拨 + 暂停后恢复：不产生倒挂 endsAt / 负时长 / 错误全额奖励
// ---------------------------------------------------------------------------

test('40. 回拨后恢复暂停：endsAt 以基线起算，倒计时不放大，完整记满 25 分钟专注', () => {
  const state = fresh()
  beginFocus(state, T0, { minutes: 25 })
  assert.deepEqual(pauseFocus(state, T0 + 10 * MIN), { ok: true, changed: true })
  assert.equal(state.lastSettledAt, T0 + 10 * MIN)
  assert.equal(state.session.remainingMs, 15 * MIN)

  // 回拨 20 分钟（大于剩余 15 分钟）后在回拨时刻恢复
  assert.deepEqual(resumeFocus(state, T0 - 10 * MIN), { ok: true, changed: true })
  assert.equal(state.session.pausedAt, null)
  assert.equal(state.session.endsAt, T0 + 25 * MIN, 'endsAt 必须不早于 lastSettledAt')
  assert.equal(state.session.endsAt >= state.lastSettledAt, true)
  assert.equal(getRemainingMs(state, T0 - 10 * MIN), 15 * MIN, '回拨期间倒计时不放大')
  assert.equal(getRemainingMs(state, T0 + 10 * MIN), 15 * MIN)

  const resumed = clone(state)
  for (const earlier of [T0 - 10 * MIN, T0, T0 + 10 * MIN]) {
    assert.equal(settle(state, earlier), false)
    assert.deepEqual(state, resumed)
  }

  // 恢复到基线后重新累计：基线 10m → 20m 只新增 10m
  assert.equal(settle(state, T0 + 20 * MIN), true)
  assert.equal(state.session.kind, 'focus')
  assert.equal(state.session.elapsedMs, 20 * MIN)
  assert.equal(getRemainingMs(state, T0 + 20 * MIN), 5 * MIN)
  const at20 = clone(state)
  assert.equal(settle(state, T0 + 15 * MIN), false)
  assert.deepEqual(state, at20)
  assert.equal(getRemainingMs(state, T0 + 15 * MIN), 5 * MIN, '回拨也不放大剩余时间')

  // 到达 endsAt：按 25 分钟完成，结束时间与历史一致并进入自动休息
  assert.equal(settle(state, T0 + 25 * MIN), true)
  assert.equal(state.session.kind, 'break')
  assert.equal(state.session.endsAt, T0 + 30 * MIN)
  assert.equal(state.history.length, 1)
  const history = state.history[0]
  assert.equal(history.status, 'completed')
  assert.equal(history.startedAt, T0)
  assert.equal(history.endedAt, T0 + 25 * MIN)
  assert.equal(history.focusedMs, 25 * MIN)
  const event = focusEvent(state)
  assert.equal(event.focusedMs, 25 * MIN)
  assert.equal(event.status, 'completed')
})

// ---------------------------------------------------------------------------
// 41. 回拨期间的动作：按基线处理，不倒退 lastSettledAt 或制造倒挂历史
// ---------------------------------------------------------------------------

test('41. 回拨期间暂停/恢复/开始/提前结束/跳过休息均以基线为动作时刻', () => {
  // 专注中回拨后暂停：剩余时间按基线计算，不被回拨放大
  const running = fresh()
  beginFocus(running, T0, { minutes: 25 })
  assert.equal(settle(running, T0 + 10 * MIN), true)
  assert.deepEqual(pauseFocus(running, T0 - 20 * MIN), { ok: true, changed: true })
  assert.equal(running.lastSettledAt, T0 + 10 * MIN)
  assert.equal(running.session.pausedAt, T0 + 10 * MIN)
  assert.equal(running.session.remainingMs, 15 * MIN)
  assert.equal(running.session.endsAt, null)
  // 暂停中回拨后恢复：仍从基线起算剩余 15m
  assert.deepEqual(resumeFocus(running, T0 - 15 * MIN), { ok: true, changed: true })
  assert.equal(running.session.endsAt, T0 + 25 * MIN)
  assert.equal(running.lastSettledAt, T0 + 10 * MIN)

  // 空闲回拨后开始新一轮：不把基线退回过去
  const idle = fresh()
  assert.equal(settle(idle, T0 + 10 * MIN), true)
  assert.equal(startFocus(idle, T0 - 20 * MIN, { minutes: 15 }).ok, true)
  assert.equal(idle.session.startedAt, T0 + 10 * MIN)
  assert.equal(idle.session.endsAt, T0 + 25 * MIN)
  assert.equal(idle.lastSettledAt, T0 + 10 * MIN)
  assert.equal(idle.settings.defaultFocusMin, 15)

  // 回拨后提前结束：结束时间不能早于开始时间/基线，时长按真实已专注时间
  const ending = fresh()
  beginFocus(ending, T0, { minutes: 25 })
  assert.equal(settle(ending, T0 + 10 * MIN), true)
  assert.deepEqual(endFocusEarly(ending, T0 - 20 * MIN), { ok: true, alreadyCompleted: false })
  assert.equal(ending.session, null)
  assert.equal(ending.lastSettledAt, T0 + 10 * MIN)
  assert.equal(ending.history.length, 1)
  assert.equal(ending.history[0].startedAt, T0)
  assert.equal(ending.history[0].endedAt, T0 + 10 * MIN)
  assert.equal(ending.history[0].focusedMs, 10 * MIN)

  // 休息中回拨后跳过休息：基线不回退，不重复结算收获
  const resting = fresh()
  beginFocus(resting, T0, { minutes: 5 })
  assert.equal(settle(resting, T0 + 5 * MIN), true)
  assert.equal(resting.session.kind, 'break')
  assert.deepEqual(skipBreak(resting, T0 - 20 * MIN), { ok: true })
  assert.equal(resting.session, null)
  assert.equal(resting.lastSettledAt, T0 + 5 * MIN)
  assert.equal(resting.history.length, 1)

  // Flowtime：回拨期间暂停/恢复不累计回拨区间，时钟重新越过基线才继续计时
  const flow = fresh()
  beginFlow(flow, T0)
  assert.equal(settle(flow, T0 + 10 * MIN), true)
  assert.deepEqual(pauseFocus(flow, T0 - 20 * MIN), { ok: true, changed: true })
  assert.equal(flow.session.pausedAt, T0 + 10 * MIN)
  assert.deepEqual(resumeFocus(flow, T0 - 15 * MIN), { ok: true, changed: true })
  assert.equal(flow.session.pausedAt, null)
  assert.equal(settle(flow, T0 - 15 * MIN), false)
  assert.equal(settle(flow, T0 + 10 * MIN), false)
  assert.equal(flow.session.elapsedMs, 10 * MIN)
  assert.equal(settle(flow, T0 + 12 * MIN), true)
  assert.equal(flow.session.elapsedMs, 12 * MIN)
})

// ---------------------------------------------------------------------------
// 42. 1A 贴边状态：capsuleDock（null | 'left' | 'right'）
// ---------------------------------------------------------------------------

test('42. capsuleDock：默认 null；仅接受 left/right/null；旧设置缺省不阻塞其它更新', () => {
  // 新存档默认未贴边，字段真实存在于设置对象中
  const state = fresh()
  assert.equal(state.settings.capsuleDock, null)
  assert.equal(Object.hasOwn(state.settings, 'capsuleDock'), true)

  // left → right → null（清除）都可以，且不触碰其它字段
  const before = clone(state.settings)
  assert.deepEqual(updateSettings(state, { capsuleDock: 'left' }), { ok: true })
  assert.equal(state.settings.capsuleDock, 'left')
  assert.deepEqual(updateSettings(state, { capsuleDock: 'right' }), { ok: true })
  assert.equal(state.settings.capsuleDock, 'right')
  assert.deepEqual(updateSettings(state, { capsuleDock: null }), { ok: true })
  assert.equal(state.settings.capsuleDock, null)
  assert.deepEqual(state.settings, before)

  // 与 capsulePos 同批更新：贴边与落点各自生效
  assert.deepEqual(updateSettings(state, {
    capsulePos: { x: 0.02, y: 0.5 },
    capsuleDock: 'left',
  }), { ok: true })
  assert.deepEqual(state.settings.capsulePos, { x: 0.02, y: 0.5 })
  assert.equal(state.settings.capsuleDock, 'left')

  // 非法值（含大小写、带空白、非字符串、undefined）整体拒绝且状态不变
  for (const dock of [
    'center', 'top', 'LEFT', 'Right', ' left', 'left ', '', 0, 1, true, false, ['left'], { side: 'left' },
  ]) {
    const snapshot = clone(state)
    assert.deepEqual(
      updateSettings(state, { capsuleDock: dock }),
      { ok: false, error: 'invalid-settings' },
      `应拒绝 capsuleDock=${JSON.stringify(dock)}`,
    )
    assert.deepEqual(state, snapshot, `拒绝后状态应保持不变：${JSON.stringify(dock)}`)
  }
  {
    const snapshot = clone(state)
    assert.deepEqual(updateSettings(state, { capsuleDock: undefined }), { ok: false, error: 'invalid-settings' })
    assert.deepEqual(state, snapshot)
  }
  // 非法贴边值不会造成同批其它字段的部分更新
  {
    const snapshot = clone(state)
    assert.deepEqual(
      updateSettings(state, { capsuleDock: 'middle', capsulePos: { x: 0.5, y: 0.5 } }),
      { ok: false, error: 'invalid-settings' },
    )
    assert.deepEqual(state, snapshot)
  }

  // 0.2.1 的 v2 旧设置对象没有 capsuleDock：其它设置照常更新；之后可显式设置/清除贴边
  const legacy = fresh()
  delete legacy.settings.capsuleDock
  assert.equal(Object.hasOwn(legacy.settings, 'capsuleDock'), false)
  assert.deepEqual(updateSettings(legacy, { autoBreak: false }), { ok: true })
  assert.equal(legacy.settings.autoBreak, false)
  assert.deepEqual(updateSettings(legacy, { capsuleDock: 'right' }), { ok: true })
  assert.equal(legacy.settings.capsuleDock, 'right')
  assert.deepEqual(updateSettings(legacy, { capsuleDock: null }), { ok: true })
  assert.equal(legacy.settings.capsuleDock, null)

  // 贴边状态随 Client 快照原样下发（快照不裁剪 settings）
  const snap = getClientSnapshot(state, T0)
  assert.equal(snap.state, state)
  assert.equal(snap.state.settings.capsuleDock, 'left')
})

// ---------------------------------------------------------------------------
// 43. 生长倍率回归：空闲/离线 ×0.25、休息 ×0.25、专注 ×1.0
// ---------------------------------------------------------------------------

test('43. 生长倍率回归：同样 4 分钟，专注 ×1.0、休息 ×0.25、空闲/离线 ×0.25', () => {
  assert.deepEqual({ ...GROWTH_RATES }, { focus: 1, break: 0.25, idle: 0.25 })
  const period = 4 * MIN

  // 专注：4 分钟 ×1.0 = 4 分钟生长
  const focus = fresh()
  focus.world.plots[2] = { cropId: 'gold', growthMs: 0, lastCropId: 'gold' }
  assert.equal(startFocus(focus, T0, { minutes: 25 }).ok, true)
  assert.equal(settle(focus, T0 + period), true)
  assert.equal(focus.session.kind, 'focus')
  assert.equal(focus.world.plots[2].growthMs, 4 * MIN)

  // 休息：先完整专注 5 分钟（×1.0），再休息 4 分钟（×0.25 = 1 分钟），累计 6 分钟
  const rest = fresh()
  rest.world.plots[2] = { cropId: 'gold', growthMs: 0, lastCropId: 'gold' }
  assert.equal(startFocus(rest, T0, { minutes: 5 }).ok, true)
  assert.equal(settle(rest, T0 + 5 * MIN), true)
  assert.equal(rest.session.kind, 'break')
  assert.equal(rest.world.plots[2].growthMs, 5 * MIN)
  assert.equal(settle(rest, T0 + 5 * MIN + period), true)
  assert.equal(rest.session.kind, 'break')
  assert.equal(rest.world.plots[2].growthMs, 6 * MIN)

  // 空闲：4 分钟 ×0.25 = 1 分钟生长
  const idle = fresh()
  assert.equal(settle(idle, T0 + period), true)
  assert.equal(idle.session, null)
  assert.equal(idle.world.plots[0].growthMs, 1 * MIN)
  assert.equal(idle.world.plots[1].growthMs, 1 * MIN)
  assert.equal(idle.world.plots[2].growthMs, 0)
})

// ---------------------------------------------------------------------------
// 44. 2A 稀有解锁：glowgrass 前置（star→radish/berry）+ 发现 windbell-valley-07 门槛
// ---------------------------------------------------------------------------

test('44. 2A 稀有种解锁：glowgrass 需要 star→radish/berry 前置与发现 windbell-valley-07，缺失时 discovery-required 先于金币', () => {
  const gateId = 'windbell-valley-07'
  const state = fresh()
  const view = upgradeView(state, 'glowgrass')
  assert.equal(view.kind, 'crop')
  assert.equal(view.cropId, 'glowgrass')
  assert.equal(view.costGold, 260)
  assert.deepEqual([...view.requires], ['radish', 'berry'])
  assert.equal(view.requiresDiscoveryId, gateId)
  assert.equal(view.requiredDiscoveryId, gateId)
  assert.equal(view.owned, false)
  assert.equal(view.available, false)
  // 前置（radish/berry）先于发现门槛与金币
  assert.equal(view.reason, 'prerequisite')
  assert.equal(view.missingGold, 0)
  assert.equal(view.missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(state, T0, 'glowgrass'), { ok: false, error: 'upgrade-locked' })
  assert.equal(state.world.coins, INITIAL_COINS)
  assert.equal(state.world.unlockedCrops.includes('glowgrass'), false)
  assert.deepEqual(state.world.purchasedUpgrades, [])

  // 前置齐但缺发现：缺失发现时 discovery-required 先于金币
  const gated = fresh()
  gated.world.unlockedCrops.push('star', 'radish', 'berry')
  const gatedView = upgradeView(gated, 'glowgrass')
  assert.equal(gatedView.reason, 'discovery-required')
  assert.equal(gatedView.available, false)
  assert.equal(gatedView.missingGold, 260 - INITIAL_COINS)
  assert.equal(gatedView.missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(gated, T0, 'glowgrass'), { ok: false, error: 'discovery-required' })
  assert.equal(gated.world.coins, INITIAL_COINS)
  assert.equal(gated.world.unlockedCrops.includes('glowgrass'), false)
  assert.deepEqual(gated.world.purchasedUpgrades, [])

  // 即使金币充足，缺发现时也拒绝，且不扣款/不解锁/不写 purchasedUpgrades
  gated.world.coins = 5000
  const richBefore = clone(gated)
  assert.equal(upgradeView(gated, 'glowgrass').reason, 'discovery-required')
  assert.equal(upgradeView(gated, 'glowgrass').missingGold, 0)
  assert.deepEqual(buyUpgrade(gated, T0, 'glowgrass'), { ok: false, error: 'discovery-required' })
  assert.deepEqual(gated, richBefore)

  // 其它 23 条发现都已拥有，只缺 windbell-valley-07 → 仍是 discovery-required
  const others = fresh()
  others.world.unlockedCrops.push('star', 'radish', 'berry')
  others.world.coins = 1000
  for (const discovery of DISCOVERIES) {
    if (discovery.id === gateId) continue
    others.world.discoveries[discovery.id] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  }
  assert.equal(getUniqueDiscoveryCount(others), 23)
  assert.equal(upgradeView(others, 'glowgrass').reason, 'discovery-required')
  assert.equal(upgradeView(others, 'glowgrass').missingGold, 0)
  assert.deepEqual(buyUpgrade(others, T0, 'glowgrass'), { ok: false, error: 'discovery-required' })
  assert.equal(others.world.coins, 1000)
  assert.equal(others.world.unlockedCrops.includes('glowgrass'), false)

  // 正常购买链：star → radish / berry（互不依赖）；只差 berry 时即使发现+金币充足仍是 prerequisite
  const found = fresh()
  found.world.coins = 1000
  assert.equal(upgradeView(found, 'radish').reason, 'prerequisite')
  assert.equal(upgradeView(found, 'berry').reason, 'prerequisite')
  assert.deepEqual(buyUpgrade(found, T0, 'star'), { ok: true })
  assert.equal(found.world.coins, 1000 - 120)
  assert.equal(upgradeView(found, 'radish').available, true)
  assert.equal(upgradeView(found, 'berry').available, true)
  assert.deepEqual(buyUpgrade(found, T0, 'radish'), { ok: true })
  assert.equal(found.world.coins, 1000 - 120 - 100)
  found.world.discoveries[gateId] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  found.world.coins = 5000
  assert.equal(upgradeView(found, 'glowgrass').reason, 'prerequisite', '已有发现也先看前置')
  assert.deepEqual(buyUpgrade(found, T0, 'glowgrass'), { ok: false, error: 'upgrade-locked' })
  assert.deepEqual(buyUpgrade(found, T0, 'berry'), { ok: true })
  assert.equal(found.world.coins, 5000 - 180)
  assert.deepEqual(found.world.unlockedCrops, ['sprout', 'gold', 'star', 'radish', 'berry'])

  // 前置齐、已发现该发现后按金币判定：还差 N 金币 → insufficient-gold；够了 → 可买
  found.world.coins = INITIAL_COINS
  const foundView = upgradeView(found, 'glowgrass')
  assert.equal(foundView.reason, 'insufficient-gold')
  assert.equal(foundView.missingGold, 260 - INITIAL_COINS)
  assert.equal(foundView.missingDiscoveries, 0)
  assert.equal(foundView.requiredDiscoveryId, gateId)
  assert.equal(foundView.available, false)
  assert.deepEqual(buyUpgrade(found, T0, 'glowgrass'), { ok: false, error: 'insufficient-gold' })
  found.world.coins = 259
  assert.equal(upgradeView(found, 'glowgrass').reason, 'insufficient-gold')
  assert.equal(upgradeView(found, 'glowgrass').missingGold, 1)
  assert.deepEqual(buyUpgrade(found, T0, 'glowgrass'), { ok: false, error: 'insufficient-gold' })
  assert.equal(found.world.coins, 259)
  found.world.coins = 260
  const buyableView = upgradeView(found, 'glowgrass')
  assert.equal(buyableView.available, true)
  assert.equal(buyableView.reason, null)
  assert.equal(buyableView.missingGold, 0)
  assert.equal(buyableView.requiredDiscoveryId, gateId)
  assert.deepEqual(buyUpgrade(found, T0, 'glowgrass'), { ok: true })
  assert.equal(found.world.coins, 0)
  assert.deepEqual(found.world.unlockedCrops, ['sprout', 'gold', 'star', 'radish', 'berry', 'glowgrass'])
  assert.deepEqual(found.world.purchasedUpgrades, ['star', 'radish', 'berry', 'glowgrass'])
  const ownedView = upgradeView(found, 'glowgrass')
  assert.equal(ownedView.owned, true)
  assert.equal(ownedView.available, false)
  assert.equal(ownedView.reason, 'owned')
  assert.equal(ownedView.requiredDiscoveryId, gateId)
  assert.deepEqual(buyUpgrade(found, T0, 'glowgrass'), { ok: false, error: 'upgrade-owned' })
  // owned 先于发现门槛：已拥有的升级即使发现缺失也返回 owned
  delete found.world.discoveries[gateId]
  assert.equal(upgradeView(found, 'glowgrass').owned, true)
  assert.equal(upgradeView(found, 'glowgrass').reason, 'owned')
  assert.deepEqual(buyUpgrade(found, T0, 'glowgrass'), { ok: false, error: 'upgrade-owned' })

  // 解锁后可手动种植稀有作物：扣 40 金币并更新 lastCropId
  found.world.coins = 40
  assert.deepEqual(plant(found, T0, { plotIndex: 2, cropId: 'glowgrass' }), { ok: true })
  assert.equal(found.world.coins, 0)
  assert.deepEqual(found.world.plots[2], { cropId: 'glowgrass', growthMs: 0, lastCropId: 'glowgrass' })
  assert.deepEqual(plant(found, T0, { plotIndex: 3, cropId: 'glowgrass' }), { ok: false, error: 'insufficient-gold' })

  // 普通作物升级不带 requiredDiscoveryId（非门控项）
  const star = fresh()
  assert.equal(upgradeView(star, 'star').requiresDiscoveryId, undefined)
  assert.equal(upgradeView(star, 'star').requiredDiscoveryId, null)
  assert.equal(upgradeView(star, 'star').reason, 'insufficient-gold')
})

// ---------------------------------------------------------------------------
// 45. 2A autoSeedRare：默认关闭时稀有候选改种晨芽并保留稀有偏好
// ---------------------------------------------------------------------------

test('45. 2A autoSeedRare：关闭时稀有候选改种晨芽且保留 lastCropId，开启后恢复稀有补种', () => {
  const state = fresh()
  assert.equal(DEFAULT_SETTINGS.autoSeedRare, false)
  assert.equal(state.settings.autoSeedRare, false)
  // 准备：已解锁 glowgrass；两块空地上次种的是夜光草
  state.world.unlockedCrops.push('glowgrass')
  state.world.plots[2] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  state.world.plots[3] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }

  const beforePreview = clone(state)
  const preview = getStartPreview(state)
  assert.deepEqual(state, beforePreview, 'getStartPreview 不应修改 state')
  assert.deepEqual(preview, {
    enabled: true,
    plantings: [
      { plotIndex: 2, cropId: 'sprout', seedCost: CROPS.sprout.seedCost },
      { plotIndex: 3, cropId: 'sprout', seedCost: CROPS.sprout.seedCost },
    ],
    count: 2,
    costGold: 2 * CROPS.sprout.seedCost,
    skipped: [],
    rareFallbacks: [
      { plotIndex: 2, cropId: 'glowgrass' },
      { plotIndex: 3, cropId: 'glowgrass' },
    ],
    remainingGold: INITIAL_COINS - 2 * CROPS.sprout.seedCost,
  })
  assert.deepEqual(state, beforePreview, 'getStartPreview 只读（含 rareFallbacks 路径）')

  // 开始专注：按晨芽扣款/种植，但保留 lastCropId 的稀有偏好
  assert.deepEqual(startFocus(state, T0, { minutes: 25 }), { ok: true, planted: 2 })
  assert.equal(state.world.coins, INITIAL_COINS - 2 * CROPS.sprout.seedCost)
  for (const index of [2, 3]) {
    assert.deepEqual(state.world.plots[index], { cropId: 'sprout', growthMs: 0, lastCropId: 'glowgrass' })
  }
  // 非兜底地块照常更新 lastCropId
  for (const index of [0, 1]) {
    assert.deepEqual(state.world.plots[index], { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' })
  }

  // 25 分钟晨芽成熟收获后，2/3 的 lastCropId 仍保留 glowgrass
  settle(state, T0 + 25 * MIN)
  assert.deepEqual(state.history[0].harvest, [{ cropId: 'sprout', name: '晨芽', count: 4, gold: 48 }])
  for (const index of [2, 3]) {
    assert.deepEqual(state.world.plots[index], { cropId: null, growthMs: 0, lastCropId: 'glowgrass' })
  }
  assert.deepEqual(skipBreak(state, T0 + 25 * MIN), { ok: true })

  // 开启 autoSeedRare：上次的稀有作物恢复为自动补种（按 40 金币计）
  state.world.coins = 200
  assert.deepEqual(updateSettings(state, { autoSeedRare: true }), { ok: true })
  const rarePreview = getStartPreview(state)
  assert.deepEqual(rarePreview, {
    enabled: true,
    plantings: [
      { plotIndex: 0, cropId: 'sprout', seedCost: CROPS.sprout.seedCost },
      { plotIndex: 1, cropId: 'sprout', seedCost: CROPS.sprout.seedCost },
      { plotIndex: 2, cropId: 'glowgrass', seedCost: CROPS.glowgrass.seedCost },
      { plotIndex: 3, cropId: 'glowgrass', seedCost: CROPS.glowgrass.seedCost },
    ],
    count: 4,
    costGold: 2 * CROPS.sprout.seedCost + 2 * CROPS.glowgrass.seedCost,
    skipped: [],
    rareFallbacks: [],
    remainingGold: 200 - 2 * CROPS.sprout.seedCost - 2 * CROPS.glowgrass.seedCost,
  })
  assert.deepEqual(startFocus(state, T0 + 25 * MIN, { minutes: 25 }), { ok: true, planted: 4 })
  assert.equal(state.world.coins, 110)
  for (const index of [0, 1]) {
    assert.deepEqual(state.world.plots[index], { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' })
  }
  for (const index of [2, 3]) {
    assert.deepEqual(state.world.plots[index], { cropId: 'glowgrass', growthMs: 0, lastCropId: 'glowgrass' })
  }

  // autoReplant 关闭时返回空预览、无 rareFallbacks，也不种下晨芽
  const off = fresh()
  off.world.unlockedCrops.push('glowgrass')
  off.world.plots[2] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  assert.deepEqual(updateSettings(off, { autoReplant: false }), { ok: true })
  const offPreview = getStartPreview(off)
  assert.deepEqual(offPreview, {
    enabled: false,
    plantings: [],
    count: 0,
    costGold: 0,
    skipped: [],
    rareFallbacks: [],
    remainingGold: off.world.coins,
  })
  assert.deepEqual(startFocus(off, T0, { minutes: 25 }), { ok: true, planted: 0 })
  assert.equal(off.world.plots[2].cropId, null)
  assert.equal(off.world.plots[2].lastCropId, 'glowgrass')
  assert.equal(off.world.coins, INITIAL_COINS)

  // 未解锁的稀有 lastCropId：先按不可用退回晨芽，不计入 rareFallbacks
  const lockedRare = fresh()
  lockedRare.world.plots[2] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  const lockedPreview = getStartPreview(lockedRare)
  assert.deepEqual(lockedPreview.plantings, [
    { plotIndex: 2, cropId: 'sprout', seedCost: CROPS.sprout.seedCost },
    { plotIndex: 3, cropId: 'sprout', seedCost: CROPS.sprout.seedCost },
  ])
  assert.deepEqual(lockedPreview.rareFallbacks, [])
  assert.deepEqual(startFocus(lockedRare, T0, { minutes: 25 }), { ok: true, planted: 2 })
  assert.deepEqual(lockedRare.world.plots[2], { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' })

  // 金币不足：只够部分晨芽时，一块种下、一块 skipped；晨芽价不被稀有价替换；
  // 只有实际种下的兜底才进入 rareFallbacks（skipped 的兜底不计入）
  const poor = fresh()
  poor.world.unlockedCrops.push('glowgrass')
  poor.world.plots[2] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  poor.world.plots[3] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  poor.world.coins = 9
  const poorPreview = getStartPreview(poor)
  assert.deepEqual(poorPreview.plantings, [{ plotIndex: 2, cropId: 'sprout', seedCost: CROPS.sprout.seedCost }])
  assert.deepEqual(poorPreview.skipped, [{ plotIndex: 3, cropId: 'sprout', seedCost: CROPS.sprout.seedCost }])
  assert.equal(poorPreview.count, 1)
  assert.equal(poorPreview.costGold, CROPS.sprout.seedCost)
  assert.equal(poorPreview.remainingGold, 4)
  assert.deepEqual(poorPreview.rareFallbacks, [{ plotIndex: 2, cropId: 'glowgrass' }])
  assert.deepEqual(startFocus(poor, T0, { minutes: 25 }), { ok: true, planted: 1 })
  assert.equal(poor.world.coins, 4)
  assert.deepEqual(poor.world.plots[2], { cropId: 'sprout', growthMs: 0, lastCropId: 'glowgrass' })
  assert.deepEqual(poor.world.plots[3], { cropId: null, growthMs: 0, lastCropId: 'glowgrass' })

  // 连兜底晨芽都买不起：全部 skipped，rareFallbacks 为空（不会出现“会改种晨芽”的说明）
  const broke = fresh()
  broke.world.unlockedCrops.push('glowgrass')
  broke.world.plots[2] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  broke.world.plots[3] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  broke.world.coins = 4
  const brokePreview = getStartPreview(broke)
  assert.deepEqual(brokePreview.plantings, [])
  assert.deepEqual(brokePreview.skipped, [
    { plotIndex: 2, cropId: 'sprout', seedCost: CROPS.sprout.seedCost },
    { plotIndex: 3, cropId: 'sprout', seedCost: CROPS.sprout.seedCost },
  ])
  assert.deepEqual(brokePreview.rareFallbacks, [])
  assert.equal(brokePreview.count, 0)
  assert.equal(brokePreview.costGold, 0)
  assert.equal(brokePreview.remainingGold, 4)
  assert.deepEqual(startFocus(broke, T0, { minutes: 25 }), { ok: true, planted: 0 })
  for (const index of [2, 3]) {
    assert.deepEqual(broke.world.plots[index], { cropId: null, growthMs: 0, lastCropId: 'glowgrass' })
  }
  assert.equal(broke.world.coins, 4)

  // 开启 autoSeedRare 但金币不足买稀有种子：按原跳过逻辑 skip（不退回晨芽、不计 rareFallbacks）
  const rarePoor = fresh()
  rarePoor.world.unlockedCrops.push('glowgrass')
  rarePoor.world.plots[2] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  rarePoor.world.plots[3] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  assert.deepEqual(updateSettings(rarePoor, { autoSeedRare: true }), { ok: true })
  rarePoor.world.coins = 39
  const rarePoorPreview = getStartPreview(rarePoor)
  assert.deepEqual(rarePoorPreview.plantings, [])
  assert.deepEqual(rarePoorPreview.skipped, [
    { plotIndex: 2, cropId: 'glowgrass', seedCost: CROPS.glowgrass.seedCost },
    { plotIndex: 3, cropId: 'glowgrass', seedCost: CROPS.glowgrass.seedCost },
  ])
  assert.deepEqual(rarePoorPreview.rareFallbacks, [])
  assert.equal(rarePoorPreview.count, 0)
  assert.equal(rarePoorPreview.costGold, 0)
  assert.equal(rarePoorPreview.remainingGold, 39)

  // 手动种植会更新 lastCropId（只有自动补种的稀有兜底保留偏好）
  const manual = fresh()
  manual.world.plots[2] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  assert.deepEqual(plant(manual, T0, { plotIndex: 2, cropId: 'gold' }), { ok: true })
  assert.deepEqual(manual.world.plots[2], { cropId: 'gold', growthMs: 0, lastCropId: 'gold' })
  assert.deepEqual(getStartPreview(manual).rareFallbacks, [])

  // 设置与预览字段进入客户端快照
  const snap = getClientSnapshot(state, T0 + 25 * MIN)
  assert.equal(snap.state.settings.autoSeedRare, true)
  assert.deepEqual(snap.derived.startPreview, getStartPreview(state))
  assert.deepEqual(snap.derived.startPreview.rareFallbacks, [])
})

// ---------------------------------------------------------------------------
// 46. 2A 新作物：解锁、生长计时、收获、历史与报告
// ---------------------------------------------------------------------------

test('46. 2A 新作物：radish/star/berry/glowgrass 解锁、生长计时、收获与历史/报告', () => {
  // radish：100 金币，需先拥有 star
  const radish = fresh()
  radish.world.coins = 1000
  assert.equal(upgradeView(radish, 'radish').reason, 'prerequisite')
  assert.equal(upgradeView(radish, 'radish').available, false)
  assert.equal(upgradeView(radish, 'radish').missingGold, 0)
  assert.deepEqual(buyUpgrade(radish, T0, 'radish'), { ok: false, error: 'upgrade-locked' })
  assert.equal(radish.world.unlockedCrops.includes('radish'), false)
  assert.deepEqual(buyUpgrade(radish, T0, 'star'), { ok: true })
  assert.equal(radish.world.coins, 1000 - 120)
  assert.equal(upgradeView(radish, 'radish').available, true)
  assert.equal(upgradeView(radish, 'radish').reason, null)
  assert.equal(upgradeView(radish, 'radish').missingGold, 0)
  assert.deepEqual(buyUpgrade(radish, T0, 'radish'), { ok: true })
  assert.equal(radish.world.coins, 1000 - 120 - 100)
  assert.deepEqual(radish.world.unlockedCrops, ['sprout', 'gold', 'star', 'radish'])
  assert.deepEqual(radish.world.purchasedUpgrades, ['star', 'radish'])
  assert.equal(upgradeView(radish, 'radish').owned, true)
  assert.equal(upgradeView(radish, 'radish').reason, 'owned')
  assert.deepEqual(buyUpgrade(radish, T0, 'radish'), { ok: false, error: 'upgrade-owned' })
  // 已有 star 但金币不足 100 时按 insufficient-gold 拒绝（差 1 金币边界）
  const radishPoor = fresh()
  radishPoor.world.unlockedCrops.push('star')
  radishPoor.world.coins = 99
  assert.equal(upgradeView(radishPoor, 'radish').reason, 'insufficient-gold')
  assert.equal(upgradeView(radishPoor, 'radish').missingGold, 1)
  assert.deepEqual(buyUpgrade(radishPoor, T0, 'radish'), { ok: false, error: 'insufficient-gold' })
  assert.equal(radishPoor.world.unlockedCrops.includes('radish'), false)

  // berry：180 金币，需先拥有 star
  const berry = fresh()
  berry.world.coins = 1000
  assert.equal(upgradeView(berry, 'berry').reason, 'prerequisite')
  assert.equal(upgradeView(berry, 'berry').available, false)
  assert.equal(upgradeView(berry, 'berry').missingGold, 0)
  assert.deepEqual(buyUpgrade(berry, T0, 'berry'), { ok: false, error: 'upgrade-locked' })
  assert.equal(berry.world.unlockedCrops.includes('berry'), false)
  assert.deepEqual(buyUpgrade(berry, T0, 'star'), { ok: true })
  assert.equal(upgradeView(berry, 'berry').reason, null)
  assert.equal(upgradeView(berry, 'berry').available, true)
  assert.equal(upgradeView(berry, 'berry').missingGold, 0)
  assert.deepEqual(buyUpgrade(berry, T0, 'berry'), { ok: true })
  assert.equal(berry.world.coins, 1000 - 120 - 180)
  assert.deepEqual(berry.world.unlockedCrops, ['sprout', 'gold', 'star', 'berry'])
  assert.deepEqual(berry.world.purchasedUpgrades, ['star', 'berry'])
  assert.equal(upgradeView(berry, 'berry').owned, true)
  // 没有星蓝花时，即使金币足够也买不到山莓（前置优先）
  const berryPoor = fresh()
  berryPoor.world.coins = 180
  assert.deepEqual(buyUpgrade(berryPoor, T0, 'berry'), { ok: false, error: 'upgrade-locked' })
  assert.equal(berryPoor.world.coins, 180)
  assert.equal(berryPoor.world.unlockedCrops.includes('berry'), false)
  // 已有 star 时山莓价格边界：179 → 差 1 金币；180 → 可买
  const berryBoundary = fresh()
  berryBoundary.world.unlockedCrops.push('star')
  berryBoundary.world.coins = 179
  assert.equal(upgradeView(berryBoundary, 'berry').reason, 'insufficient-gold')
  assert.equal(upgradeView(berryBoundary, 'berry').missingGold, 1)
  assert.deepEqual(buyUpgrade(berryBoundary, T0, 'berry'), { ok: false, error: 'insufficient-gold' })
  berryBoundary.world.coins = 180
  assert.equal(upgradeView(berryBoundary, 'berry').available, true)
  assert.deepEqual(buyUpgrade(berryBoundary, T0, 'berry'), { ok: true })
  assert.equal(berryBoundary.world.coins, 0)
  assert.deepEqual(berryBoundary.world.unlockedCrops, ['sprout', 'gold', 'star', 'berry'])

  // 全部解锁后在前 4 块地验证新作物的生长/收获/历史/报告
  const field = fresh()
  field.world.coins = 5000
  for (const id of ['star', 'radish', 'berry']) assert.deepEqual(buyUpgrade(field, T0, id), { ok: true })
  field.world.discoveries['windbell-valley-07'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.deepEqual(buyUpgrade(field, T0, 'glowgrass'), { ok: true })
  assert.deepEqual(field.world.unlockedCrops, ['sprout', 'gold', 'star', 'radish', 'berry', 'glowgrass'])
  assert.equal(field.world.coins, 5000 - 120 - 100 - 180 - 260)
  assert.equal(field.world.coins, 4340)
  // 只读工具状态同步反映新解锁的作物
  assert.deepEqual(getToolStatus(field, T0).unlockedCrops, ['sprout', 'gold', 'star', 'radish', 'berry', 'glowgrass'])
  assert.equal(JSON.stringify(getToolStatus(field, T0)).length < 1024, true)

  // 4 块地：0/1 初始晨芽，2 种白露萝，3 种山莓
  assert.deepEqual(plant(field, T0, { plotIndex: 2, cropId: 'radish' }), { ok: true })
  assert.deepEqual(plant(field, T0, { plotIndex: 3, cropId: 'berry' }), { ok: true })
  assert.equal(field.world.coins, 4340 - 16 - 20)
  assert.equal(field.world.coins, 4304)

  // 第一轮 25 分钟：晨芽(10)与白露萝(20)成熟收获，山莓(35)仍差 10 分钟
  assert.deepEqual(startFocus(field, T0, { minutes: 25 }), { ok: true, planted: 0 })
  settle(field, T0 + 25 * MIN)
  const event1 = focusEvent(field)
  const entry1 = field.history[0]
  assert.equal(entry1.status, 'completed')
  assert.equal(entry1.focusedMs, 25 * MIN)
  assert.equal(entry1.harvestGold, 2 * 12 + 52)
  assert.deepEqual(entry1.harvest, [
    { cropId: 'sprout', name: '晨芽', count: 2, gold: 24 },
    { cropId: 'radish', name: '白露萝', count: 1, gold: 52 },
  ])
  assert.equal(event1.harvestGold, 76)
  assert.deepEqual(event1.harvest, entry1.harvest)
  assert.deepEqual(field.world.plots[2], { cropId: null, growthMs: 0, lastCropId: 'radish' })
  assert.equal(field.world.plots[3].cropId, 'berry')
  assert.equal(field.world.plots[3].growthMs, 25 * MIN)
  assert.equal(field.world.coins, 4304 + 76 + event1.duplicateGold)
  assert.equal(field.world.stats.totalHarvestGold, 76)
  assert.equal(field.world.stats.totalFocusMs, 25 * MIN)

  // 第二轮 25 分钟（关闭自动补种以便只观察山莓）：山莓累计 50 分钟 ≥ 35 分钟，成熟收获
  assert.deepEqual(skipBreak(field, T0 + 25 * MIN), { ok: true })
  assert.deepEqual(updateSettings(field, { autoReplant: false }), { ok: true })
  const coinsBefore2 = field.world.coins
  assert.deepEqual(startFocus(field, T0 + 25 * MIN, { minutes: 25 }), { ok: true, planted: 0 })
  // 专注进行到 35 分钟：山莓生长恰好到 35 分钟上限，但专注中不自动收割
  settle(field, T0 + 35 * MIN)
  assert.equal(field.world.plots[3].cropId, 'berry')
  assert.equal(field.world.plots[3].growthMs, CROPS.berry.growMs)
  assert.equal(field.world.plots[3].growthMs, 35 * MIN)
  assert.equal(field.world.stats.totalHarvestGold, 76)
  settle(field, T0 + 50 * MIN)
  const event2 = focusEvent(field)
  const entry2 = field.history[0]
  assert.equal(entry2.status, 'completed')
  assert.equal(entry2.harvestGold, 90)
  assert.deepEqual(entry2.harvest, [{ cropId: 'berry', name: '山莓', count: 1, gold: 90 }])
  assert.equal(event2.harvestGold, 90)
  assert.deepEqual(event2.harvest, entry2.harvest)
  assert.deepEqual(field.world.plots[3], { cropId: null, growthMs: 0, lastCropId: 'berry' })
  assert.equal(field.world.coins, coinsBefore2 + 90 + event2.duplicateGold)
  assert.equal(field.world.stats.totalHarvestGold, 76 + 90)
  assert.equal(field.world.stats.completedFocusCount, 2)
  assert.equal(field.world.stats.totalFocusMs, 50 * MIN)

  // 第三轮 120 分钟：夜光草 80 分钟才成熟，专注中封顶不收割，结束时收获 200
  assert.deepEqual(skipBreak(field, T0 + 50 * MIN), { ok: true })
  const coinsBefore3 = field.world.coins
  assert.deepEqual(plant(field, T0 + 50 * MIN, { plotIndex: 2, cropId: 'glowgrass' }), { ok: true })
  assert.equal(field.world.coins, coinsBefore3 - CROPS.glowgrass.seedCost)
  assert.equal(field.world.coins, coinsBefore2 + 90 + event2.duplicateGold - 40)
  assert.equal(field.world.plots[2].cropId, 'glowgrass')
  assert.deepEqual(startFocus(field, T0 + 50 * MIN, { minutes: 120 }), { ok: true, planted: 0 })
  settle(field, T0 + 110 * MIN) // 专注 60 分钟
  assert.equal(field.world.plots[2].cropId, 'glowgrass')
  assert.equal(field.world.plots[2].growthMs, 60 * MIN)
  settle(field, T0 + 150 * MIN) // 专注 100 分钟：封顶 80 分钟
  assert.equal(field.world.plots[2].cropId, 'glowgrass')
  assert.equal(field.world.plots[2].growthMs, CROPS.glowgrass.growMs)
  assert.equal(field.world.plots[2].growthMs, 80 * MIN)
  assert.equal(field.world.stats.totalHarvestGold, 76 + 90)
  settle(field, T0 + 170 * MIN) // 专注 120 分钟结束
  const event3 = focusEvent(field)
  const entry3 = field.history[0]
  assert.equal(entry3.status, 'completed')
  assert.equal(entry3.focusedMs, 120 * MIN)
  assert.equal(entry3.harvestGold, 200)
  assert.deepEqual(entry3.harvest, [{ cropId: 'glowgrass', name: '夜光草', count: 1, gold: 200 }])
  assert.equal(event3.harvestGold, 200)
  assert.deepEqual(event3.harvest, entry3.harvest)
  assert.equal(event3.autoBreakMs, LONG_BREAK_MS)
  assert.deepEqual(field.world.plots[2], { cropId: null, growthMs: 0, lastCropId: 'glowgrass' })
  assert.equal(field.world.coins, coinsBefore3 - CROPS.glowgrass.seedCost + 200 + event3.duplicateGold)
  assert.equal(field.world.stats.totalHarvestGold, 76 + 90 + 200)
  assert.equal(field.world.stats.completedFocusCount, 3)
  assert.equal(field.world.stats.earlyFocusCount, 0)
  assert.equal(field.world.stats.totalFocusMs, (25 + 25 + 120) * MIN)
  // 历史顺序：最新在前
  assert.equal(field.history.length, 3)
  assert.deepEqual(field.history.map(item => item.harvestGold), [200, 90, 76])
})

// ---------------------------------------------------------------------------
// 47. 2A 16 块地：plot-9..16、上限与 16 块自动补种/收获
// ---------------------------------------------------------------------------

test('47. 2A 16 块地：plot-9..16 顺序/价格/前置/边界，16 块自动补种与 16 块混合收获（6 项）', () => {
  const plotCosts = [80, 160, 280, 480, 650, 850, 1100, 1400, 1750, 2150, 2600, 3100]

  // 从 4 块连续买到 16 块：每步校验前置、价格、plotCount 与不可重复
  const state = fresh()
  state.world.coins = 100_000
  let spent = 0
  for (let offset = 0; offset < 12; offset += 1) {
    const id = `plot-${offset + 5}`
    assert.equal(upgradeView(state, id).owned, false)
    assert.equal(upgradeView(state, id).available, true)
    assert.equal(upgradeView(state, id).reason, null)
    if (offset < 11) {
      const nextId = `plot-${offset + 6}`
      assert.equal(upgradeView(state, nextId).reason, 'prerequisite')
      assert.equal(upgradeView(state, nextId).available, false)
      assert.deepEqual(buyUpgrade(state, T0, nextId), { ok: false, error: 'upgrade-locked' })
    }
    assert.deepEqual(buyUpgrade(state, T0, id), { ok: true })
    spent += plotCosts[offset]
    assert.equal(state.world.plotCount, offset + 5)
    assert.equal(state.world.coins, 100_000 - spent)
    assert.equal(upgradeView(state, id).owned, true)
    assert.equal(upgradeView(state, id).reason, 'owned')
    assert.deepEqual(buyUpgrade(state, T0, id), { ok: false, error: 'upgrade-owned' })
  }
  assert.equal(state.world.plotCount, MAX_PLOT_COUNT)
  assert.equal(state.world.plotCount, 16)
  assert.equal(state.world.coins, 100_000 - plotCosts.reduce((sum, cost) => sum + cost, 0))
  assert.equal(state.world.purchasedUpgrades.length, 12)
  assert.deepEqual(
    state.world.purchasedUpgrades,
    Array.from({ length: 12 }, (_, offset) => `plot-${offset + 5}`),
  )
  assert.equal(upgradeView(state, 'plot-16').owned, true)
  assert.equal(upgradeView(state, 'plot-16').plotCount, 16)
  assert.equal(UPGRADES.some(upgrade => upgrade.id === 'plot-17'), false)
  assert.deepEqual(buyUpgrade(state, T0, 'plot-17'), { ok: false, error: 'invalid-upgrade' })
  assert.equal(state.world.plotCount, 16)
  // 只读工具状态同步反映 16 块地（不写死 4/8）
  const status = getToolStatus(state, T0)
  assert.equal(status.mode, 'idle')
  assert.deepEqual(status.plots, { unlocked: 16, planted: 2 })
  assert.deepEqual(status.unlockedCrops, ['sprout', 'gold'])

  // 解锁后的边界：index 15 可种，index 16 不可用
  assert.deepEqual(plant(state, T0, { plotIndex: 15, cropId: 'sprout' }), { ok: true })
  assert.deepEqual(plant(state, T0, { plotIndex: 16, cropId: 'sprout' }), { ok: false, error: 'plot-unavailable' })
  assert.deepEqual(plant(state, T0, { plotIndex: 4, cropId: 'sprout' }), { ok: true })
  assert.equal(state.world.plots[15].cropId, 'sprout')
  assert.equal(state.world.plots[4].cropId, 'sprout')
  // 购买地块不改变作物/目的地解锁
  assert.deepEqual(state.world.unlockedCrops, ['sprout', 'gold'])
  assert.deepEqual(state.world.unlockedDestinations, ['near-forest'])

  // 每块地的价格边界：差 1 金币 insufficient-gold，恰好够可买（用 plotCount 构造前置）
  const boundary = fresh()
  for (let offset = 0; offset < 12; offset += 1) {
    const id = `plot-${offset + 5}`
    boundary.world.plotCount = offset + 4
    boundary.world.coins = plotCosts[offset] - 1
    const view = upgradeView(boundary, id)
    assert.equal(view.reason, 'insufficient-gold', `${id} 差 1 金币应为 insufficient-gold`)
    assert.equal(view.available, false)
    assert.equal(view.missingGold, 1, `${id} missingGold`)
    assert.deepEqual(buyUpgrade(boundary, T0, id), { ok: false, error: 'insufficient-gold' })
    assert.equal(boundary.world.plotCount, offset + 4)
    assert.equal(boundary.world.coins, plotCosts[offset] - 1)
    boundary.world.coins = plotCosts[offset]
    assert.equal(upgradeView(boundary, id).available, true)
    assert.equal(upgradeView(boundary, id).missingGold, 0)
    assert.deepEqual(buyUpgrade(boundary, T0, id), { ok: true })
    assert.equal(boundary.world.plotCount, offset + 5)
    assert.equal(boundary.world.coins, 0)
    assert.deepEqual(buyUpgrade(boundary, T0, id), { ok: false, error: 'upgrade-owned' })
  }
  assert.equal(boundary.world.plotCount, 16)

  // 16 块全空时的自动补种：16 块晨芽、按 5 金币计价、只读预览
  const full = fresh()
  full.world.coins = 100_000
  for (let offset = 0; offset < 12; offset += 1) {
    assert.deepEqual(buyUpgrade(full, T0, `plot-${offset + 5}`), { ok: true })
  }
  assert.equal(full.world.plotCount, 16)
  for (let index = 0; index < 16; index += 1) {
    full.world.plots[index] = { cropId: null, growthMs: 0, lastCropId: null }
  }
  full.world.coins = 100
  const beforePreview = clone(full)
  const preview = getStartPreview(full)
  assert.deepEqual(full, beforePreview, 'getStartPreview 不应修改 state')
  assert.deepEqual(preview, {
    enabled: true,
    plantings: Array.from({ length: 16 }, (_, index) => ({
      plotIndex: index,
      cropId: 'sprout',
      seedCost: CROPS.sprout.seedCost,
    })),
    count: 16,
    costGold: 16 * CROPS.sprout.seedCost,
    skipped: [],
    rareFallbacks: [],
    remainingGold: 20,
  })
  assert.deepEqual(startFocus(full, T0, { minutes: 25 }), { ok: true, planted: 16 })
  assert.equal(full.world.coins, 20)
  for (let index = 0; index < 16; index += 1) {
    assert.deepEqual(full.world.plots[index], { cropId: 'sprout', growthMs: 0, lastCropId: 'sprout' })
  }
  assert.deepEqual(getStartPreview(full).plantings, [])
  assert.equal(getStartPreview(full).count, 0)
  // 25 分钟后 16 块晨芽全部收获并合并为一项
  settle(full, T0 + 25 * MIN)
  const fullHarvest = [{ cropId: 'sprout', name: '晨芽', count: 16, gold: 16 * 12 }]
  assert.deepEqual(full.history[0].harvest, fullHarvest)
  assert.equal(full.history[0].harvestGold, 16 * 12)
  const fullEvent = focusEvent(full)
  assert.equal(fullEvent.harvestGold, 16 * 12)
  assert.deepEqual(fullEvent.harvest, fullHarvest)
  assert.equal(full.world.stats.totalHarvestGold, 16 * 12)
  assert.equal(full.world.coins, 20 + 16 * 12 + fullEvent.duplicateGold)

  // 16 块混合种植 6 种作物：120 分钟专注后按作物合并为 6 项收获，历史/报告一致
  const mixed = fresh()
  mixed.world.coins = 100_000
  for (let offset = 0; offset < 12; offset += 1) {
    assert.deepEqual(buyUpgrade(mixed, T0, `plot-${offset + 5}`), { ok: true })
  }
  for (const id of ['star', 'radish', 'berry']) assert.deepEqual(buyUpgrade(mixed, T0, id), { ok: true })
  mixed.world.discoveries['windbell-valley-07'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.deepEqual(buyUpgrade(mixed, T0, 'glowgrass'), { ok: true })
  assert.equal(mixed.world.plotCount, 16)
  assert.deepEqual(updateSettings(mixed, { autoReplant: false }), { ok: true })
  const layout = [
    ...Array(3).fill('sprout'),
    ...Array(3).fill('radish'),
    ...Array(3).fill('gold'),
    ...Array(3).fill('berry'),
    ...Array(2).fill('star'),
    ...Array(2).fill('glowgrass'),
  ]
  assert.equal(layout.length, 16)
  for (let index = 0; index < 16; index += 1) {
    mixed.world.plots[index] = { cropId: null, growthMs: 0, lastCropId: null }
  }
  const seedCostSum = layout.reduce((sum, id) => sum + CROPS[id].seedCost, 0)
  const coinsBeforePlant = mixed.world.coins
  for (let index = 0; index < 16; index += 1) {
    assert.deepEqual(plant(mixed, T0, { plotIndex: index, cropId: layout[index] }), { ok: true })
  }
  assert.equal(mixed.world.coins, coinsBeforePlant - seedCostSum)
  assert.deepEqual(startFocus(mixed, T0, { minutes: 120 }), { ok: true, planted: 0 })
  settle(mixed, T0 + 60 * MIN)
  assert.equal(mixed.world.stats.totalHarvestGold, 0, '专注中不自动收割')
  assert.equal(mixed.world.plots[0].growthMs, CROPS.sprout.growMs)
  assert.equal(mixed.world.plots[8].growthMs, CROPS.gold.growMs)
  assert.equal(mixed.world.plots[14].growthMs, 60 * MIN)
  settle(mixed, T0 + 120 * MIN)
  const expectedHarvest = [
    { cropId: 'sprout', name: '晨芽', count: 3, gold: 3 * 12 },
    { cropId: 'radish', name: '白露萝', count: 3, gold: 3 * 52 },
    { cropId: 'gold', name: '金穗', count: 3, gold: 3 * 32 },
    { cropId: 'berry', name: '山莓', count: 3, gold: 3 * 90 },
    { cropId: 'star', name: '星蓝花', count: 2, gold: 2 * 85 },
    { cropId: 'glowgrass', name: '夜光草', count: 2, gold: 2 * 200 },
  ]
  const expectedGold = 3 * 12 + 3 * 52 + 3 * 32 + 3 * 90 + 2 * 85 + 2 * 200
  assert.equal(expectedGold, 1128)
  const mixedEntry = mixed.history[0]
  const mixedEvent = focusEvent(mixed)
  assert.equal(mixedEntry.status, 'completed')
  assert.equal(mixedEntry.focusedMs, 120 * MIN)
  assert.deepEqual(mixedEntry.harvest, expectedHarvest)
  assert.equal(mixedEntry.harvest.length, 6)
  assert.equal(mixedEntry.harvestGold, expectedGold)
  assert.equal(mixedEntry.harvest.reduce((sum, item) => sum + item.count, 0), 16)
  assert.deepEqual(mixedEvent.harvest, expectedHarvest)
  assert.equal(mixedEvent.harvestGold, expectedGold)
  assert.equal(mixed.world.stats.totalHarvestGold, expectedGold)
  for (let index = 0; index < 16; index += 1) {
    assert.equal(mixed.world.plots[index].cropId, null)
  }
})

// ---------------------------------------------------------------------------
// 48. 2B 文案边界：旧 24 条发现正文冻结，升级描述改用云舟
// ---------------------------------------------------------------------------

test('48. 2B 文案边界：旧 24 条发现正文/标题冻结（旅者保留），3 条升级描述改用云舟', () => {
  // 明确列出 2B 之前的 24 个旧 ID；未来 3A 新增发现不应让这份冻结基线失效。
  const frozenIds = [
    'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
    'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
    'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
    'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
    'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
    'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
  ]
  const frozenZhTitles = [
    '卷起的蕨', '空橡果壳', '雨后菇伞', '苔藓小岛', '歪斜路标', '溪畔脚印', '树皮刻痕', '溪湾微光',
    '檐下风铃', '墙头蓝藤', '旧风车', '山谷回声', '纸风车', '云影过坡', '夜光种子', '石阶尽头',
    '水面灯河', '芦苇迷宫', '蛙声合唱', '浮木小桥', '月亮倒影', '夜开花', '萤火约定', '沉在泥里的星',
  ]
  const frozenEnTitles = [
    'The Curled Fern', 'The Empty Acorn Shell', 'Mushroom Caps After Rain', 'The Little Moss Island',
    'The Crooked Signpost', 'Tracks by the Stream', 'Marks in the Bark', 'A Glimmer in the Creek Bend',
    'Wind Chime Under the Eaves', 'Blue Vines on the Wall', 'The Old Windmill', 'Echo in the Valley',
    'Paper Pinwheel', 'Cloud Shadows on the Slope', 'Luminous Seeds', 'The End of the Stone Steps',
    'The Lantern River', 'The Reed Maze', 'The Frog Chorus', 'The Driftwood Bridge',
    'Moon on the Water', 'Night-Blooming Flowers', "The Firefly's Promise", 'A Star in the Mud',
  ]
  assert.equal(frozenIds.length, 24)
  assert.equal(new Set(frozenIds).size, 24)
  assert.equal(frozenZhTitles.length, 24)
  assert.equal(frozenEnTitles.length, 24)

  const zhById = Object.fromEntries(DISCOVERIES.map(item => [item.id, item]))
  for (const id of frozenIds) assert.ok(zhById[id], `旧发现应仍存在：${id}`)
  for (const id of frozenIds) assert.ok(EN_CONTENT.discoveries[id], `旧发现英文应仍存在：${id}`)
  const zhBodies = frozenIds.map(id => zhById[id].text)
  const enBodies = frozenIds.map(id => EN_CONTENT.discoveries[id].text)
  assert.deepEqual(frozenIds.map(id => zhById[id].title), frozenZhTitles)
  assert.deepEqual(frozenIds.map(id => EN_CONTENT.discoveries[id].title), frozenEnTitles)

  // 逐字冻结：正文按固定 ID 顺序取数组后做 SHA-256（中/英/组合）。
  const sha256 = value => createHash('sha256').update(value).digest('hex')
  assert.equal(sha256(JSON.stringify(zhBodies)), '57c5370e08ad3aef3bea8c4278a2af94ada68545623a44832727ceac87eef566')
  assert.equal(sha256(JSON.stringify(enBodies)), '7bcaeafe7b0b92d7029267fa5394fc843f3763cf42244cd29a1a2eb597cbf679')
  assert.equal(
    sha256(JSON.stringify({ zh: zhBodies, en: enBodies })),
    '75d1bb59c022425ec65ec26211e36d4ca13cdd991ee1488ccc6d89e07aba1e0b',
  )

  // 旧正文保留“旅者/traveler”：24 条都有，合计各 25 次（firefly-marsh-07 中英各出现 2 次）。
  assert.equal(zhBodies.filter(body => body.includes('旅者')).length, 24)
  assert.equal(zhBodies.join('').split('旅者').length - 1, 25)
  assert.equal(enBodies.filter(body => body.includes('traveler')).length, 24)
  assert.equal(enBodies.join('').split('traveler').length - 1, 25)
  for (const body of zhBodies) assert.doesNotMatch(body, /云舟|鲸/)
  for (const body of enBodies) assert.doesNotMatch(body, /Yunzhou|whale/i)
  // 旧英文发现正文仍保留 traveler，不做“旅者→云舟”替换。
  assert.match(enBodies[0], /The traveler/)
  assert.match(enBodies[22], /traveler/)

  // 3 条升级描述（非发现正文）改用云舟/Yunzhou，不再出现旅者/traveler。
  const zhUpgrades = Object.fromEntries(UPGRADES.map(item => [item.id, item]))
  const zhUpgradeDescs = {
    glowgrass: '云舟在风铃谷溪滩带回的一点微光，在岛上的土里发了芽。解锁需要 80 生长分钟的夜光草。',
    'windbell-valley': '收集 4 个独特发现后，云舟可以前往风铃谷。',
    'firefly-marsh': '收集 12 个独特发现后，云舟可以前往萤火湿地。',
  }
  const enUpgradeDescs = {
    glowgrass: 'The faint glow Yunzhou carried back from the creek bank in Windbell Valley has taken root on the island. Unlocks glowgrass, which needs 80 growth minutes.',
    'windbell-valley': 'With 4 unique discoveries gathered, Yunzhou can set out for Windbell Valley.',
    'firefly-marsh': 'With 12 unique discoveries gathered, Yunzhou can set out for Firefly Marsh.',
  }
  for (const id of Object.keys(zhUpgradeDescs)) {
    assert.ok(zhUpgrades[id], `升级应存在：${id}`)
    assert.ok(EN_CONTENT.upgrades[id], `升级英文应存在：${id}`)
    assert.equal(zhUpgrades[id].desc, zhUpgradeDescs[id], `中文升级描述：${id}`)
    assert.match(zhUpgrades[id].desc, /云舟/)
    assert.doesNotMatch(zhUpgrades[id].desc, /旅者/)
    assert.equal(EN_CONTENT.upgrades[id].desc, enUpgradeDescs[id], `英文升级描述：${id}`)
    assert.match(EN_CONTENT.upgrades[id].desc, /Yunzhou/)
    assert.doesNotMatch(EN_CONTENT.upgrades[id].desc, /traveler/i)
  }
})
