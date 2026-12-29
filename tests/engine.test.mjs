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
  getMailView,
  getMode,
  getRemainingMs,
  getStartPreview,
  getToolStatus,
  getUniqueDiscoveryCount,
  getUpgradeSeedPreview,
  getUpgradeViews,
  markReportSeen,
  pauseFocus,
  plant,
  replyMail,
  resumeFocus,
  settle,
  skipBreak,
  startFocus,
  updateSettings,
} from '../lib/engine.js'

import {
  AMBIENT_TRACKS,
  COMPANIONS,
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
  MAIL_REPLY_DELAY_MS,
  MAX_FOCUS_MINUTES,
  MAX_PLOT_COUNT,
  MIN_EARLY_DISCOVERY_MS,
  MIN_FOCUS_MINUTES,
  MINUTE_MS,
  MUSIC_TRACKS,
  SHORT_BREAK_MS,
  UPGRADES,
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
const WICKHOLM_CAPE_IDS = new Set(
  DISCOVERIES.filter(item => item.destinationId === 'wickholm-cape').map(item => item.id),
)
const EMBER_SPRING_IDS = new Set(
  DISCOVERIES.filter(item => item.destinationId === 'ember-spring').map(item => item.id),
)
const SALT_MIRROR_IDS = new Set(
  DISCOVERIES.filter(item => item.destinationId === 'saltmirror-flats').map(item => item.id),
)
const HIGHMOOR_IDS = new Set(
  DISCOVERIES.filter(item => item.destinationId === 'highmoor').map(item => item.id),
)
// 旧 24 条（3C-02/04/05）：显式 id 冻结，避免后续区域（Wickholm / Ember Spring）被算进"旧 24"。
const OLD_24_DISCOVERY_IDS = [
  'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
  'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
  'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
  'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
  'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
  'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
]
const OLD_24_ID_SET = new Set(OLD_24_DISCOVERY_IDS)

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

test('1. 新存档形状（v8）：16 格田地、4 块初始地、2 块预种晨芽、30 金币、15 项设置、初始解锁与空 mail', () => {
  const state = fresh()

  assert.equal(state.schemaVersion, 8)
  assert.equal(state.schemaVersion, SCHEMA_VERSION)
  assert.equal(state.createdAt, T0)
  assert.equal(state.lastSettledAt, T0)
  assert.equal(state.onboardingDone, false)
  assert.equal(state.session, null)
  assert.equal(state.expedition, null)
  assert.deepEqual(state.history, [])
  assert.equal(state.pendingReport, null)
  assert.deepEqual(state.mail, { replies: [], nextReplyAt: null })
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
  // 3D-04 音乐设置默认值（v8）
  assert.equal(state.settings.musicTrack, 'off')
  assert.equal(state.settings.musicVolume, 0.25)
  assert.deepEqual(Object.keys(state.settings).sort(), [
    'ambientTrack', 'ambientVolume', 'autoBreak', 'autoReplant', 'autoSeedRare', 'capsuleDock', 'capsulePos', 'defaultFocusMin',
    'linkDshSession', 'musicTrack', 'musicVolume', 'notify', 'seasonEffects', 'showCapsule', 'sound',
  ])
  assert.equal(Object.keys(state.settings).length, 15)
  assert.deepEqual([...FOCUS_MODES], ['fixed', 'flow'])
  assert.deepEqual([...AMBIENT_TRACKS], ['off', 'rain', 'breeze', 'stream'])
  assert.deepEqual([...MUSIC_TRACKS], ['off', 'saltmirror', 'highmoor', 'between-pages', 'evening-lamp'])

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
  for (const id of ['star', 'radish', 'berry', 'glowgrass', 'rainbud']) {
    assert.equal(world.unlockedCrops.includes(id), false, `${id} 不应初始解锁`)
  }

  assert.deepEqual(world.unlockedDestinations, ['near-forest'])
  assert.deepEqual(world.unlockedDestinations, [...INITIAL_UNLOCKED_DESTINATIONS])
  assert.equal(world.unlockedDestinations.includes('near-forest'), true)
  assert.equal(world.unlockedDestinations.includes('windbell-valley'), false)
  assert.equal(world.unlockedDestinations.includes('ember-spring'), false)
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
  state.mail.replies.push({ replyId: 'axi-1-a', sentAt: T0 })
  state.mail.nextReplyAt = T0 + 1
  assert.equal(other.world.plotCount, 4)
  assert.equal(other.world.plots[2].cropId, null)
  assert.equal(other.settings.autoBreak, true)
  assert.deepEqual(other.mail, { replies: [], nextReplyAt: null })
  assert.notEqual(state.mail, other.mail)
  assert.notEqual(state.mail.replies, other.mail.replies)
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
  assert.deepEqual(snap.content.companions, COMPANIONS)
  assert.deepEqual(snap.content.companions.axi, { id: 'axi', name: '阿汐' })
  assert.deepEqual(snap.content.upgrades, UPGRADES)
  assert.deepEqual(snap.content.upgradeOrder, UPGRADE_ORDER)
  assert.deepEqual(snap.content.discoveries, DISCOVERIES)
  assert.equal(snap.content.mail.letters, MAIL_LETTERS)
  assert.equal(snap.content.mail.keepsake, MAIL_KEEPSAKE)
  assert.deepEqual(Object.keys(snap.content.mail).sort(), ['keepsake', 'letters'])
  assert.equal(snap.content.en, EN_CONTENT)
  assert.ok(snap.content.en.mail.letters && snap.content.en.mail.keepsake)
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
  assert.equal(derived.totalDiscoveries, 64)
  assert.deepEqual(derived.mail, getMailView(state, T0))
  assert.deepEqual(derived.mail, {
    unlocked: false,
    deliveredLetterIds: [],
    currentLetterId: null,
    waiting: false,
    friends: false,
    nextReplyAt: null,
  })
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
  // 3A：新路线在初始状态因缺少 firefly-marsh 前置而不可买，但仍如实给出 20 条发现缺口
  assert.equal(byId['wickholm-cape'].reason, 'prerequisite')
  assert.equal(byId['wickholm-cape'].missingDiscoveries, 20)
  assert.equal(byId['wickholm-cape'].missingGold, 0)
  assert.equal(byId['wickholm-cape'].requiredDiscoveryId, 'firefly-marsh-08')
  assert.equal(byId['wickholm-cape'].destinationId, 'wickholm-cape')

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
// 22. 当前内容与规则：7 目的地、64 条发现、7 种作物、16 块地（12 项扩建）、27 项升级与装饰
// ---------------------------------------------------------------------------

test('22. 当前内容（3D-04）：7 目的地 / 64 条发现（旧五区各 8=6+2、新两区各 12=9+3）/ 7 种作物 / 16 格 / 27 项升级', () => {
  assert.equal(DISCOVERIES.length, 64)
  assert.equal(new Set(DISCOVERIES.map(item => item.id)).size, 64)
  assert.deepEqual([...DESTINATION_ORDER], [
    'near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring',
    'saltmirror-flats', 'highmoor',
  ])
  for (const destinationId of DESTINATION_ORDER) {
    const destination = DESTINATIONS[destinationId]
    assert.equal(destination.id, destinationId)
    assert.equal(typeof destination.name, 'string')
    assert.ok(destination.name.length > 0)
    assert.equal(typeof destination.blurb, 'string')
    assert.ok(destination.blurb.length > 0)
    assert.ok(destination.rareChance > 0, `${destinationId} 的 rareChance 必须 > 0`)
    const pool = DISCOVERIES.filter(item => item.destinationId === destinationId)
    const isNewRegion = destinationId === 'saltmirror-flats' || destinationId === 'highmoor'
    assert.equal(pool.length, isNewRegion ? 12 : 8, `${destinationId} 的发现条数`)
    assert.equal(pool.filter(item => item.rarity === 'common').length, isNewRegion ? 9 : 6)
    assert.equal(pool.filter(item => item.rarity === 'rare').length, isNewRegion ? 3 : 2)
    assert.equal(pool.every(item => typeof item.title === 'string' && item.title.length > 0), true)
    assert.equal(pool.every(item => typeof item.text === 'string' && item.text.length > 0), true)
  }
  assert.equal(DISCOVERIES.filter(item => item.rarity === 'common').length, 48)
  assert.equal(DISCOVERIES.filter(item => item.rarity === 'rare').length, 16)
  assert.equal(FIREFLY_MARSH_IDS.size, 8)
  for (let index = 1; index <= 8; index += 1) {
    assert.ok(FIREFLY_MARSH_IDS.has(`firefly-marsh-0${index}`))
  }
  assert.equal(DESTINATIONS['firefly-marsh'].name, '萤火湿地')
  assert.equal(DESTINATIONS['firefly-marsh'].rareChance, 0.42)

  // 3A 新目的地：潮灯岬
  assert.equal(DESTINATIONS['wickholm-cape'].name, '潮灯岬')
  assert.equal(DESTINATIONS['wickholm-cape'].blurb, '海雾里的岬角：潮水在石阶上留痕，灯还亮着。')
  assert.equal(DESTINATIONS['wickholm-cape'].rareChance, 0.5)
  assert.equal(DESTINATIONS['wickholm-cape'].unlockedByDefault, false)
  assert.equal(DESTINATIONS['wickholm-cape'].art, 'region-wickholm-cape.svg')
  for (const id of ['near-forest', 'windbell-valley', 'firefly-marsh']) {
    assert.equal(DESTINATIONS[id].art, undefined, `旧目的地 ${id} 不应有 art`)
  }

  // 3A 新 8 条发现：稀有度（06/08 稀有）、art 命名、仅 08 带 companionId
  assert.equal(WICKHOLM_CAPE_IDS.size, 8)
  for (let index = 1; index <= 8; index += 1) {
    const id = `wickholm-cape-0${index}`
    assert.ok(WICKHOLM_CAPE_IDS.has(id))
    const discovery = DISCOVERIES.find(item => item.id === id)
    assert.equal(discovery.destinationId, 'wickholm-cape')
    assert.equal(discovery.art, `discovery-wickholm-0${index}.svg`)
    const expectedRarity = index === 6 || index === 8 ? 'rare' : 'common'
    assert.equal(discovery.rarity, expectedRarity, `${id} 稀有度`)
    if (index === 8) assert.equal(discovery.companionId, 'axi')
    else assert.equal(discovery.companionId, undefined, `${id} 不应带 companionId`)
  }
  assert.deepEqual(
    DISCOVERIES.filter(item => item.destinationId === 'wickholm-cape').map(item => item.title),
    ['雾里的灯', '潮水写的台阶', '朝着海的邮筒', '第二只杯子', '没有地址的信', '灯里的黄昏', '守灯日志', '守灯的人'],
  )

  // 3C-12 新目的地：暖泉坳（after wickholm-cape）
  assert.equal(DESTINATIONS['ember-spring'].name, '暖泉坳')
  assert.equal(DESTINATIONS['ember-spring'].blurb, '山坳里留着一片暖：石池上白气缓缓升腾，霜只结在池沿。')
  assert.equal(DESTINATIONS['ember-spring'].rareChance, 0.56)
  assert.equal(DESTINATIONS['ember-spring'].unlockedByDefault, false)
  assert.equal(DESTINATIONS['ember-spring'].art, 'region-ember-spring.svg')
  assert.equal(Object.isFrozen(DESTINATIONS['ember-spring']), true)
  assert.equal(DESTINATIONS['ember-spring'].rareChance > DESTINATIONS['wickholm-cape'].rareChance, true)

  // 3D-04 新目的地：盐镜原、云上坪（按顺序追加在 ember-spring 之后；数值为待数值门锁定的候选）
  const saltmirrorDestination = DESTINATIONS['saltmirror-flats']
  assert.deepEqual(Object.keys(saltmirrorDestination).sort(), ['art', 'blurb', 'id', 'name', 'rareChance', 'unlockedByDefault'])
  assert.deepEqual({ ...saltmirrorDestination }, {
    id: 'saltmirror-flats',
    name: '盐镜原',
    blurb: '雨后的浅盐湖把天空放在脚下：盐壳发白，浅水安静，云从水面慢慢走过。',
    rareChance: 0.30,
    unlockedByDefault: false,
    art: 'region-saltmirror-flats.svg',
  })
  assert.equal(Object.isFrozen(saltmirrorDestination), true)
  const highmoorDestination = DESTINATIONS.highmoor
  assert.deepEqual(Object.keys(highmoorDestination).sort(), ['art', 'blurb', 'id', 'name', 'rareChance', 'unlockedByDefault'])
  assert.deepEqual({ ...highmoorDestination }, {
    id: 'highmoor',
    name: '云上坪',
    blurb: '云层之上的高坪：草甸贴着崖沿，云瀑缓缓淌进崖下的云海。',
    rareChance: 0.30,
    unlockedByDefault: false,
    art: 'region-highmoor.svg',
  })
  assert.equal(Object.isFrozen(highmoorDestination), true)
  assert.equal(DESTINATION_ORDER.indexOf('saltmirror-flats'), DESTINATION_ORDER.indexOf('ember-spring') + 1)
  assert.equal(DESTINATION_ORDER.indexOf('highmoor'), DESTINATION_ORDER.indexOf('saltmirror-flats') + 1)
  assert.deepEqual(DESTINATION_ORDER.map(id => DESTINATIONS[id].rareChance), [0.18, 0.3, 0.42, 0.5, 0.56, 0.30, 0.30])
  // 3C-12 新 8 条发现：01–06 common、07–08 rare；art 使用短名 discovery-ember-0N.svg；无 companionId。
  assert.equal(EMBER_SPRING_IDS.size, 8)
  for (let index = 1; index <= 8; index += 1) {
    const id = `ember-spring-0${index}`
    assert.ok(EMBER_SPRING_IDS.has(id), `${id} 应存在`)
    const discovery = DISCOVERIES.find(item => item.id === id)
    assert.equal(discovery.destinationId, 'ember-spring')
    assert.equal(discovery.art, `discovery-ember-0${index}.svg`)
    assert.equal(discovery.rarity, index >= 7 ? 'rare' : 'common', `${id} 稀有度`)
    assert.equal(Object.hasOwn(discovery, 'companionId'), false, `${id} 不应带 companionId`)
    assert.equal(Object.hasOwn(discovery, 'requiresDiscoveryId'), false)
    assert.deepEqual(Object.keys(discovery).sort(), ['art', 'destinationId', 'id', 'rarity', 'text', 'title'])
  }
  assert.deepEqual(
    DISCOVERIES.filter(item => item.destinationId === 'ember-spring').map(item => item.title),
    ['白气先到', '不结冰的小池', '石缝里的暖', '旧木勺', '水汽写的字', '地底的雨声', '暖处的花', '烘暖的翅膀'],
  )
  // 3D-04 新 24 条发现：每区 01–09 common / 10–12 rare；art 用短名；无 companionId / requiresDiscoveryId。
  for (const spec of [
    { destinationId: 'saltmirror-flats', idPrefix: 'saltmirror-flats-', artPrefix: 'discovery-saltmirror-' },
    { destinationId: 'highmoor', idPrefix: 'highmoor-', artPrefix: 'discovery-highmoor-' },
  ]) {
    const pool = DISCOVERIES.filter(item => item.destinationId === spec.destinationId)
    assert.equal(pool.length, 12)
    assert.deepEqual(pool.map(item => item.id), Array.from({ length: 12 }, (_, index) => `${spec.idPrefix}${String(index + 1).padStart(2, '0')}`))
    for (let index = 1; index <= 12; index += 1) {
      const num = String(index).padStart(2, '0')
      const discovery = pool[index - 1]
      assert.equal(discovery.art, `${spec.artPrefix}${num}.svg`)
      assert.equal(discovery.rarity, index >= 10 ? 'rare' : 'common')
      assert.deepEqual(Object.keys(discovery).sort(), ['art', 'destinationId', 'id', 'rarity', 'text', 'title'])
      assert.equal(Object.hasOwn(discovery, 'companionId'), false)
      assert.equal(Object.hasOwn(discovery, 'requiresDiscoveryId'), false)
    }
  }
  assert.equal(SALT_MIRROR_IDS.size, 12)
  assert.equal(HIGHMOOR_IDS.size, 12)
  assert.deepEqual(DISCOVERIES.filter(item => item.companionId).map(item => item.id), ['wickholm-cape-08'])
  // 旧 24 条：3C-02+3C-04+3C-05 后近郊林径 8 + 风铃谷 8 + 萤火湿地 8 全部有 art（24/24）；
  // 所有旧发现都没有 companionId，总数/正文冻结不变。
  const oldDiscoveries = DISCOVERIES.filter(item => OLD_24_ID_SET.has(item.id))
  assert.equal(oldDiscoveries.length, 24)
  const nearForestDiscoveries = oldDiscoveries.filter(item => item.destinationId === 'near-forest')
  const windbellDiscoveries = oldDiscoveries.filter(item => item.destinationId === 'windbell-valley')
  const fireflyDiscoveries = oldDiscoveries.filter(item => item.destinationId === 'firefly-marsh')
  assert.equal(nearForestDiscoveries.length, 8)
  assert.equal(windbellDiscoveries.length, 8)
  assert.equal(fireflyDiscoveries.length, 8)
  assert.deepEqual(
    nearForestDiscoveries.map(item => item.art),
    Array.from({ length: 8 }, (_, index) => `discovery-near-forest-0${index + 1}.svg`),
  )
  assert.deepEqual(
    windbellDiscoveries.map(item => item.art),
    Array.from({ length: 8 }, (_, index) => `discovery-windbell-valley-0${index + 1}.svg`),
  )
  assert.deepEqual(
    fireflyDiscoveries.map(item => item.art),
    Array.from({ length: 8 }, (_, index) => `discovery-firefly-marsh-0${index + 1}.svg`),
  )
  for (const discovery of oldDiscoveries) {
    if (discovery.destinationId === 'near-forest') {
      assert.equal(discovery.art, `discovery-near-forest-${discovery.id.slice(-2)}.svg`, `近郊林径 art 应匹配编号：${discovery.id}`)
    } else if (discovery.destinationId === 'windbell-valley') {
      assert.equal(discovery.art, `discovery-windbell-valley-${discovery.id.slice(-2)}.svg`, `风铃谷 art 应匹配编号：${discovery.id}`)
    } else {
      assert.equal(discovery.art, `discovery-firefly-marsh-${discovery.id.slice(-2)}.svg`, `萤火湿地 art 应匹配编号：${discovery.id}`)
    }
    assert.equal(Object.hasOwn(discovery, 'companionId'), false, `旧发现 ${discovery.id} 不应有 companionId`)
  }
  // 伙伴身份表（只含阿汐；不是存档状态）
  assert.deepEqual(COMPANIONS, { axi: { id: 'axi', name: '阿汐' } })
  assert.equal(Object.isFrozen(COMPANIONS), true)
  assert.equal(Object.isFrozen(COMPANIONS.axi), true)

  assert.equal(MAX_PLOT_COUNT, 16)
  assert.equal(INITIAL_PLOT_COUNT, 4)
  assert.equal(UPGRADES.length, 27)
  assert.deepEqual([...UPGRADE_ORDER], [
    'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
    'plot-13', 'plot-14', 'plot-15', 'plot-16',
    'star', 'radish', 'berry', 'glowgrass', 'rainbud', 'windbell-valley', 'firefly-marsh', 'wickholm-cape',
    'ember-spring', 'saltmirror-flats', 'highmoor', 'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
  ])
  assert.equal(UPGRADES.filter(item => item.kind === 'destination').length, 6)
  assert.equal(UPGRADES.filter(item => item.kind === 'crop').length, 5)
  assert.equal(UPGRADES.filter(item => item.kind === 'plot').length, 12)
  assert.equal(UPGRADES.filter(item => item.kind === 'decoration').length, 4)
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

  // 7 种作物：生长/种子/收获与稀有度（旧作物不变，新作物按 2A/3C-09 规格）
  assert.deepEqual([...CROP_ORDER], ['sprout', 'rainbud', 'radish', 'gold', 'berry', 'star', 'glowgrass'])
  assert.deepEqual(Object.keys(CROPS).sort(), [...CROP_ORDER].sort())
  const expectedCrops = {
    sprout: { grow: 10, seed: 5, harvest: 12 },
    rainbud: { grow: 15, seed: 10, harvest: 34 },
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
  for (const id of ['sprout', 'rainbud', 'radish', 'gold', 'berry', 'star']) {
    assert.equal(CROPS[id].rarity, undefined, `${id} 不应是稀有作物`)
  }
  assert.equal(CROPS.sprout.unlockedByDefault, true)
  assert.equal(CROPS.gold.unlockedByDefault, true)
  for (const id of ['radish', 'star', 'berry', 'glowgrass', 'rainbud']) {
    assert.equal(CROPS[id].unlockedByDefault, false, `${id} 不应默认解锁`)
  }

  // 5 个作物升级：解锁价、前置与稀有发现门槛
  for (const [id, cropId, cost] of [
    ['radish', 'radish', 100],
    ['star', 'star', 120],
    ['berry', 'berry', 180],
    ['glowgrass', 'glowgrass', 260],
    ['rainbud', 'rainbud', 100],
  ]) {
    assert.equal(byId[id].kind, 'crop', `${id} 应为作物升级`)
    assert.equal(byId[id].cropId, cropId)
    assert.equal(byId[id].costGold, cost)
  }
  assert.deepEqual([...byId.star.requires], [])
  assert.deepEqual([...byId.radish.requires], ['star'])
  assert.deepEqual([...byId.berry.requires], ['star'])
  assert.deepEqual([...byId.glowgrass.requires], ['radish', 'berry'])
  assert.deepEqual([...byId.rainbud.requires], ['star'])
  assert.equal(byId.glowgrass.requiresDiscoveryId, 'windbell-valley-07')
  for (const id of ['radish', 'star', 'berry', 'rainbud']) {
    assert.equal(byId[id].requiresDiscoveryId, undefined)
  }
  assert.equal(DISCOVERIES.find(item => item.id === byId.glowgrass.requiresDiscoveryId).title, '夜光种子')
  // rainbud 种子升级紧随 glowgrass、位于 windbell-valley 之前；旧索引相对顺序不变。
  assert.equal(UPGRADE_ORDER.indexOf('rainbud'), UPGRADE_ORDER.indexOf('glowgrass') + 1)
  assert.equal(UPGRADE_ORDER.indexOf('rainbud'), UPGRADE_ORDER.indexOf('windbell-valley') - 1)

  assert.equal(byId['firefly-marsh'].kind, 'destination')
  assert.equal(byId['firefly-marsh'].name, '萤火湿地路线')
  assert.equal(byId['firefly-marsh'].costGold, 180)
  assert.equal(byId['firefly-marsh'].discoveriesRequired, 12)
  assert.equal(byId['firefly-marsh'].destinationId, 'firefly-marsh')
  assert.deepEqual([...byId['firefly-marsh'].requires], ['windbell-valley'])
  // 3A 新路线：萤火湿地之后、装饰之前；320 金币 + 20 发现 + firefly-marsh-08 + 前置 firefly-marsh
  const capeRoute = byId['wickholm-cape']
  assert.equal(capeRoute.kind, 'destination')
  assert.equal(capeRoute.name, '潮灯岬路线')
  assert.equal(
    capeRoute.desc,
    '集齐 20 个独特发现，并寻回「沉在泥里的星」后，云舟可以循着应答的灯前往潮灯岬。',
  )
  assert.equal(capeRoute.costGold, 320)
  assert.equal(capeRoute.discoveriesRequired, 20)
  assert.deepEqual([...capeRoute.requires], ['firefly-marsh'])
  assert.equal(capeRoute.requiresDiscoveryId, 'firefly-marsh-08')
  assert.equal(capeRoute.destinationId, 'wickholm-cape')
  assert.equal(DISCOVERIES.find(item => item.id === capeRoute.requiresDiscoveryId).title, '沉在泥里的星')
  assert.equal(UPGRADE_ORDER.indexOf('wickholm-cape'), UPGRADE_ORDER.indexOf('firefly-marsh') + 1)
  // 3C-12 新路线：潮灯岬之后、装饰之前；440 金币 + 28 发现 + 前置 wickholm-cape；无 requiresDiscoveryId（Candidate A）。
  const emberRoute = byId['ember-spring']
  assert.equal(emberRoute.kind, 'destination')
  assert.equal(emberRoute.name, '暖泉坳路线')
  assert.equal(emberRoute.desc, '收集 28 个独特发现后，循着石缝里透出的暖意，云舟可以前往暖泉坳。')
  assert.equal(emberRoute.costGold, 440)
  assert.equal(emberRoute.discoveriesRequired, 28)
  assert.deepEqual([...emberRoute.requires], ['wickholm-cape'])
  assert.equal(emberRoute.destinationId, 'ember-spring')
  assert.equal(Object.hasOwn(emberRoute, 'requiresDiscoveryId'), false)
  assert.equal(emberRoute.requiresDiscoveryId, undefined)
  assert.equal(Object.hasOwn(emberRoute, 'discoveriesRequired'), true)
  assert.equal(UPGRADE_ORDER.indexOf('ember-spring'), UPGRADE_ORDER.indexOf('wickholm-cape') + 1)
  // 3D-04 新路线：ember-spring 之后、deco-lantern 之前；36/600 与 48/780 为待数值门锁定的候选值；
  // 两条新路线都没有 requiresDiscoveryId 属性，前置只认路线 id。
  const saltmirrorRoute = byId['saltmirror-flats']
  assert.deepEqual(Object.keys(saltmirrorRoute).sort(), ['costGold', 'desc', 'destinationId', 'discoveriesRequired', 'id', 'kind', 'name', 'requires'])
  assert.equal(saltmirrorRoute.kind, 'destination')
  assert.equal(saltmirrorRoute.name, '盐镜原路线')
  assert.equal(saltmirrorRoute.desc, '收集 36 个独特发现后，循着白盐上那一线亮光，云舟可以前往盐镜原。')
  assert.equal(saltmirrorRoute.costGold, 600)
  assert.equal(saltmirrorRoute.discoveriesRequired, 36)
  assert.deepEqual([...saltmirrorRoute.requires], ['ember-spring'])
  assert.equal(saltmirrorRoute.destinationId, 'saltmirror-flats')
  assert.equal(Object.hasOwn(saltmirrorRoute, 'requiresDiscoveryId'), false)
  assert.equal(saltmirrorRoute.requiresDiscoveryId, undefined)
  const highmoorRoute = byId.highmoor
  assert.deepEqual(Object.keys(highmoorRoute).sort(), ['costGold', 'desc', 'destinationId', 'discoveriesRequired', 'id', 'kind', 'name', 'requires'])
  assert.equal(highmoorRoute.kind, 'destination')
  assert.equal(highmoorRoute.name, '云上坪路线')
  assert.equal(highmoorRoute.desc, '收集 48 个独特发现后，循着高处清亮的风，云舟可以前往云上坪。')
  assert.equal(highmoorRoute.costGold, 780)
  assert.equal(highmoorRoute.discoveriesRequired, 48)
  assert.deepEqual([...highmoorRoute.requires], ['saltmirror-flats'])
  assert.equal(highmoorRoute.destinationId, 'highmoor')
  assert.equal(Object.hasOwn(highmoorRoute, 'requiresDiscoveryId'), false)
  assert.equal(highmoorRoute.requiresDiscoveryId, undefined)
  assert.equal(UPGRADE_ORDER.indexOf('saltmirror-flats'), UPGRADE_ORDER.indexOf('ember-spring') + 1)
  assert.equal(UPGRADE_ORDER.indexOf('highmoor'), UPGRADE_ORDER.indexOf('saltmirror-flats') + 1)
  assert.equal(UPGRADE_ORDER.indexOf('deco-lantern'), UPGRADE_ORDER.indexOf('highmoor') + 1)
  assert.equal(UPGRADE_ORDER.indexOf('deco-lantern'), UPGRADE_ORDER.indexOf('ember-spring') + 3)
  assert.equal(UPGRADES.reduce((sum, item) => sum + item.costGold, 0), 18180)
  // 旧 25 项升级的相对顺序与价格不变（只是新增了 saltmirror-flats / highmoor 两条路线）。
  assert.deepEqual(UPGRADE_ORDER.filter(id => id !== 'saltmirror-flats' && id !== 'highmoor'), [
    'plot-5', 'plot-6', 'plot-7', 'plot-8', 'plot-9', 'plot-10', 'plot-11', 'plot-12',
    'plot-13', 'plot-14', 'plot-15', 'plot-16',
    'star', 'radish', 'berry', 'glowgrass', 'rainbud', 'windbell-valley', 'firefly-marsh', 'wickholm-cape',
    'ember-spring', 'deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox',
  ])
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
  assert.ok(EN_CONTENT.companions && typeof EN_CONTENT.companions === 'object')
  for (const id of DESTINATION_ORDER) assert.ok(id in EN_CONTENT.destinations)
  for (const id of UPGRADE_ORDER) assert.ok(id in EN_CONTENT.upgrades)
  for (const discovery of DISCOVERIES) assert.ok(discovery.id in EN_CONTENT.discoveries)
  for (const id of Object.keys(COMPANIONS)) assert.ok(id in EN_CONTENT.companions)
  assert.equal(EN_CONTENT.destinations['wickholm-cape'].name, 'Wickholm Cape')
  assert.equal(
    EN_CONTENT.destinations['wickholm-cape'].blurb,
    'A cape in the sea mist, where the tide marks the steps and a lamp stays awake.',
  )
  assert.equal(EN_CONTENT.upgrades['wickholm-cape'].name, 'Wickholm Cape Route')
  assert.equal(EN_CONTENT.destinations['ember-spring'].name, 'Ember Spring')
  assert.equal(
    EN_CONTENT.destinations['ember-spring'].blurb,
    'A sheltered hollow where the ground still holds warmth: pale steam rises from stone pools, and frost gathers only at the rim.',
  )
  assert.equal(EN_CONTENT.upgrades['ember-spring'].name, 'Ember Spring Route')
  assert.equal(
    EN_CONTENT.upgrades['ember-spring'].desc,
    'With 28 unique discoveries gathered, Yunzhou can follow the warmth rising from the seams and set out for Ember Spring.',
  )
  assert.equal(EN_CONTENT.upgrades['ember-spring'].desc.includes('rare'), false)
  // 3D-04 新目的地/路线英文精确锁定
  assert.equal(EN_CONTENT.destinations['saltmirror-flats'].name, 'Saltmirror Flats')
  assert.equal(
    EN_CONTENT.destinations['saltmirror-flats'].blurb,
    'A shallow salt lake after rain lays the sky underfoot: the crust turns white, the water lies still, and clouds pass slowly across its surface.',
  )
  assert.equal(EN_CONTENT.destinations.highmoor.name, 'Highmoor')
  assert.equal(
    EN_CONTENT.destinations.highmoor.blurb,
    'A high moor above the clouds: grass hugs the cliff edge, and a slow cloudfall spills into the cloud sea below.',
  )
  assert.deepEqual(EN_CONTENT.upgrades['saltmirror-flats'], {
    name: 'Saltmirror Flats Route',
    desc: 'With 36 unique discoveries gathered, Yunzhou can follow the thin line of light across the white salt and set out for Saltmirror Flats.',
  })
  assert.deepEqual(EN_CONTENT.upgrades.highmoor, {
    name: 'Highmoor Route',
    desc: 'With 48 unique discoveries gathered, Yunzhou can follow the clear wind above the clouds and set out for Highmoor.',
  })
  assert.equal(EN_CONTENT.companions.axi.name, 'Axi')
})

// ---------------------------------------------------------------------------
// 51–57. 3B 邮局：内容契约、解锁门槛、回信状态机、错误矩阵、无副作用与时钟回拨
// ---------------------------------------------------------------------------

/** 3B：构造一个已发现 08（阿汐已遇见）的初始存档。 */
function mailReady(now = T0) {
  const state = fresh(now)
  state.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID] = { firstFoundAt: now, lastFoundAt: now, count: 1 }
  return state
}

test('51. 3B 内容契约：4 封 + 留页、8 个完整 reply id、opener 键、段落数、英文映射与文案哈希冻结', () => {
  assert.equal(MAIL_REPLY_DELAY_MS, 8 * HOUR_MS)
  assert.equal(MAIL_REPLY_DELAY_MS, 28_800_000)
  assert.equal(MAIL_COMPANION_ID, 'axi')
  assert.equal(MAIL_UNLOCK_DISCOVERY_ID, 'wickholm-cape-08')

  const letterIds = ['axi-1', 'axi-2', 'axi-3', 'axi-4']
  const replyIds = [
    'axi-1-a', 'axi-1-b', 'axi-2-a', 'axi-2-b', 'axi-3-a', 'axi-3-b', 'axi-4-a', 'axi-4-b',
  ]
  assert.deepEqual(MAIL_LETTERS.map(letter => letter.id), letterIds)
  assert.deepEqual(MAIL_LETTERS.map(letter => letter.order), [1, 2, 3, 4])
  assert.equal(MAIL_LETTERS.length, 4)
  assert.equal(new Set(letterIds).size, 4)
  assert.deepEqual(MAIL_LETTERS.flatMap(letter => letter.replies.map(reply => reply.id)), replyIds)
  assert.equal(new Set(replyIds).size, 8)

  const enMail = EN_CONTENT.mail
  assert.ok(enMail && typeof enMail === 'object')
  assert.deepEqual(Object.keys(enMail).sort(), ['keepsake', 'letters'])
  assert.deepEqual(Object.keys(enMail.letters).sort(), [...letterIds].sort())

  const baseLetterKeys = ['body', 'companionId', 'from', 'id', 'order', 'replies', 'salutation', 'signOff', 'title', 'to']
  const baseEnLetterKeys = ['body', 'replies', 'salutation', 'signOff', 'title']

  for (const [index, letter] of MAIL_LETTERS.entries()) {
    assert.equal(letter.order, index + 1)
    assert.equal(letter.companionId, 'axi')
    assert.equal(letter.from, 'axi')
    assert.equal(letter.to, 'islander')
    assert.equal(typeof letter.title, 'string')
    assert.ok(letter.title.length > 0)
    assert.equal(typeof letter.salutation, 'string')
    assert.ok(letter.salutation.length > 0)
    assert.ok(Array.isArray(letter.body))
    assert.ok(letter.body.length > 0)
    for (const paragraph of letter.body) {
      assert.equal(typeof paragraph, 'string')
      assert.ok(paragraph.trim().length > 0, `${letter.id} 正文段落不应为空`)
    }
    assert.equal(letter.signOff, '——阿汐')
    assert.ok(Array.isArray(letter.replies))
    assert.equal(letter.replies.length, 2)
    for (const [replyIndex, reply] of letter.replies.entries()) {
      assert.deepEqual(Object.keys(reply).sort(), ['id', 'letterId', 'text'])
      assert.equal(reply.letterId, letter.id)
      assert.equal(reply.id, `${letter.id}-${replyIndex === 0 ? 'a' : 'b'}`)
      assert.equal(typeof reply.text, 'string')
      assert.ok(reply.text.length > 0)
    }

    if (index === 0) {
      assert.deepEqual(Object.keys(letter).sort(), [...baseLetterKeys, 'opener'].sort())
      assert.equal(typeof letter.opener, 'string')
      assert.ok(letter.opener.length > 0)
      assert.equal('openerVariants' in letter, false, '第 1 封只有静态 opener')
    } else {
      assert.deepEqual(Object.keys(letter).sort(), [...baseLetterKeys, 'openerVariants'].sort())
      assert.equal('opener' in letter, false)
      const previousReplyIds = MAIL_LETTERS[index - 1].replies.map(reply => reply.id)
      assert.deepEqual(Object.keys(letter.openerVariants).sort(), [...previousReplyIds].sort())
      for (const previousId of previousReplyIds) {
        const opener = letter.openerVariants[previousId]
        assert.equal(typeof opener, 'string')
        assert.ok(opener.length > 0, `${letter.id} 的 ${previousId} opener 不应为空`)
      }
    }

    const en = enMail.letters[letter.id]
    assert.ok(en, `英文应有 ${letter.id}`)
    assert.deepEqual(
      Object.keys(en).sort(),
      [...baseEnLetterKeys, index === 0 ? 'opener' : 'openerVariants'].sort(),
    )
    assert.equal(typeof en.title, 'string')
    assert.ok(en.title.length > 0)
    assert.equal(typeof en.salutation, 'string')
    assert.ok(en.salutation.length > 0)
    assert.equal(en.signOff, '— Axi')
    assert.equal(en.salutation, 'To you on the island,')
    assert.equal(en.body.length, letter.body.length, `英文正文段落数应一致：${letter.id}`)
    for (const paragraph of en.body) {
      assert.equal(typeof paragraph, 'string')
      assert.ok(paragraph.trim().length > 0)
      assert.doesNotMatch(paragraph, /[\u3400-\u9fff]/)
    }
    if (index === 0) {
      assert.equal(typeof en.opener, 'string')
      assert.ok(en.opener.length > 0)
    } else {
      assert.deepEqual(Object.keys(en.openerVariants).sort(), Object.keys(letter.openerVariants).sort())
      for (const previousId of Object.keys(letter.openerVariants)) {
        assert.equal(typeof en.openerVariants[previousId], 'string')
        assert.ok(en.openerVariants[previousId].length > 0)
        assert.doesNotMatch(en.openerVariants[previousId], /[\u3400-\u9fff]/)
      }
    }
    assert.deepEqual(Object.keys(en.replies).sort(), letter.replies.map(reply => reply.id).sort())
    for (const reply of letter.replies) {
      assert.equal(typeof en.replies[reply.id], 'string')
      assert.ok(en.replies[reply.id].length > 0)
      assert.doesNotMatch(en.replies[reply.id], /[\u3400-\u9fff]/)
    }
  }

  const keepsake = MAIL_KEEPSAKE
  assert.deepEqual(
    Object.keys(keepsake).sort(),
    ['body', 'companionId', 'eyebrow', 'from', 'id', 'kind', 'openerVariants', 'replyQuoteFrom', 'signature', 'title', 'to'].sort(),
  )
  assert.equal(keepsake.id, 'axi-keepsake')
  assert.equal(keepsake.kind, 'keepsake')
  assert.equal(keepsake.companionId, 'axi')
  assert.equal(keepsake.from, 'axi')
  assert.equal(keepsake.to, 'islander')
  assert.equal(keepsake.replyQuoteFrom, 'axi-4')
  assert.equal(keepsake.eyebrow, '阿汐留页')
  assert.equal(keepsake.title, '给岛上的朋友')
  assert.equal(keepsake.signature, '——阿汐')
  assert.equal('replies' in keepsake, false, '留页没有回复选项')
  assert.equal('opener' in keepsake, false)
  assert.deepEqual(Object.keys(keepsake.openerVariants).sort(), ['axi-4-a', 'axi-4-b'])
  for (const value of Object.values(keepsake.openerVariants)) {
    assert.equal(typeof value, 'string')
    assert.ok(value.length > 0)
  }
  assert.ok(Array.isArray(keepsake.body) && keepsake.body.length === 3)
  for (const paragraph of keepsake.body) assert.ok(typeof paragraph === 'string' && paragraph.length > 0)

  const enKeepsake = enMail.keepsake
  assert.deepEqual(
    Object.keys(enKeepsake).sort(),
    ['body', 'eyebrow', 'openerVariants', 'signature', 'title'].sort(),
  )
  assert.equal(enKeepsake.eyebrow, 'A page kept by Axi')
  assert.equal(enKeepsake.title, 'For a Friend on the Island')
  assert.equal(enKeepsake.signature, '— Axi')
  assert.equal(enKeepsake.body.length, keepsake.body.length)
  assert.deepEqual(Object.keys(enKeepsake.openerVariants).sort(), ['axi-4-a', 'axi-4-b'])
  for (const value of Object.values(enKeepsake.openerVariants)) {
    assert.equal(typeof value, 'string')
    assert.doesNotMatch(value, /[\u3400-\u9fff]/)
  }
  for (const paragraph of enKeepsake.body) assert.doesNotMatch(paragraph, /[\u3400-\u9fff]/)
  for (const text of [enKeepsake.eyebrow, enKeepsake.title, enKeepsake.signature]) {
    assert.doesNotMatch(text, /[\u3400-\u9fff]/)
  }

  // 只有一位伙伴、没有第 5 封 / 第 9 个回复；内容引用闭合。
  assert.equal(JSON.stringify({ letters: MAIL_LETTERS, keepsake: MAIL_KEEPSAKE }).includes('axi-5'), false)
  assert.equal(JSON.stringify(enMail).includes('axi-5'), false)
  const companions = new Set([
    ...MAIL_LETTERS.map(letter => letter.companionId),
    ...MAIL_LETTERS.map(letter => letter.from),
    keepsake.companionId,
    keepsake.from,
  ])
  assert.deepEqual([...companions], ['axi'])
  assert.equal(MAIL_LETTERS.every(letter => letter.companionId === 'axi' && letter.from === 'axi'), true)

  // 语气与语言边界：无“旅者/traveler”、不用第三人称代词指阿汐、英文无中文。
  const zhStory = JSON.stringify({ letters: MAIL_LETTERS, keepsake: MAIL_KEEPSAKE })
  assert.doesNotMatch(zhStory, /旅者|旅行者/)
  assert.doesNotMatch(zhStory, /她|他/)
  assert.doesNotMatch(JSON.stringify(enMail), /traveler|traveller/i)
  assert.equal(JSON.stringify(enMail).includes(' 阿汐'), false)

  // 文案冻结：以上内容整体（中 + 英 + 结构）的 SHA-256 与 copy deck 转写的定稿一致。
  const sha256 = value => createHash('sha256').update(value).digest('hex')
  assert.equal(
    sha256(JSON.stringify({ letters: MAIL_LETTERS, keepsake: MAIL_KEEPSAKE, en: enMail })),
    '5eab12d66ee5813feab77d74f825b5928a59770654927e6a3d56cb7368dc1974',
  )
  assert.equal(sha256(JSON.stringify({ letters: MAIL_LETTERS, keepsake: MAIL_KEEPSAKE })), 'cc0270e296b1e98cb1d2cc3d9a5d4d2f34fdefa99fdbcede0e0bc890b7ddf2ff')
  assert.equal(sha256(JSON.stringify(enMail)), 'a7e0973dcac7d436b50608eb7637b44b813127ff3d2d7af865934eac1eaf50ca')
})

test('52. 3B 解锁门槛与首封：未见 08 → 全空/false 且 mail-locked；只见其他发现仍锁定；08 → 第 1 封立即可用', () => {
  const emptyView = {
    unlocked: false,
    deliveredLetterIds: [],
    currentLetterId: null,
    waiting: false,
    friends: false,
    nextReplyAt: null,
  }

  const locked = fresh()
  const lockedBefore = clone(locked)
  assert.deepEqual(getMailView(locked, T0), emptyView)
  assert.deepEqual(getMailView(locked, T0 + 500 * HOUR_MS), emptyView)
  assert.deepEqual(getMailView(locked), emptyView)
  assert.deepEqual(replyMail(locked, T0, { letterId: 'axi-1', replyId: 'axi-1-a' }), { ok: false, error: 'mail-locked' })
  assert.deepEqual(replyMail(locked, T0, {}), { ok: false, error: 'mail-locked' })
  assert.deepEqual(replyMail(locked, T0, null), { ok: false, error: 'mail-locked' })
  assert.deepEqual(locked, lockedBefore, '锁定拒绝不应修改 state')

  // 任一其他发现（含 3A 潮灯岬 01–07）都不解锁邮局；只有 08 是门槛。
  for (const discovery of DISCOVERIES) {
    if (discovery.id === MAIL_UNLOCK_DISCOVERY_ID) continue
    const probe = fresh()
    probe.world.discoveries[discovery.id] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
    assert.equal(getMailView(probe, T0).unlocked, false, `只有 08 可解锁：${discovery.id}`)
    assert.deepEqual(replyMail(probe, T0, { letterId: 'axi-1', replyId: 'axi-1-a' }), { ok: false, error: 'mail-locked' })
  }
  const other = fresh()
  other.world.discoveries['wickholm-cape-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.deepEqual(getMailView(other, T0), emptyView)

  // 已见 08：第 1 封没有初始等待——不伪造 nextReplyAt/sentAt。
  const ready = mailReady()
  const readyBefore = clone(ready)
  assert.deepEqual(ready.mail, { replies: [], nextReplyAt: null })
  assert.deepEqual(getMailView(ready, T0), {
    unlocked: true,
    deliveredLetterIds: ['axi-1'],
    currentLetterId: 'axi-1',
    waiting: false,
    friends: false,
    nextReplyAt: null,
  })
  assert.deepEqual(getMailView(ready, T0 + 10 * HOUR_MS).currentLetterId, 'axi-1')
  assert.deepEqual(ready, readyBefore, 'getMailView 必须是纯函数')
})

test('53. 3B 首轮回信：sentAt/nextReplyAt 精确 8h、等待视图与边界、等待中拒绝且状态不变、无奖励或副作用', () => {
  for (const option of ['a', 'b']) {
    const state = mailReady()
    state.world.coins = 77
    const before = clone(state)
    const replyId = `axi-1-${option}`
    assert.deepEqual(replyMail(state, T0, { letterId: 'axi-1', replyId }), { ok: true })
    assert.deepEqual(state.mail, {
      replies: [{ replyId, sentAt: T0 }],
      nextReplyAt: T0 + MAIL_REPLY_DELAY_MS,
    })
    assert.equal(state.mail.nextReplyAt, T0 + 8 * HOUR_MS)
    // 唯一变化是 mail：金币、世界、设置、会话、历史、报告均未动。
    assert.deepEqual({ ...state, mail: before.mail }, before)
    assert.equal(state.world.coins, 77)
    assert.deepEqual(Object.keys(state.mail.replies[0]).sort(), ['replyId', 'sentAt'])

    // 未到 nextReplyAt：waiting，无 current；delivered 仍只有第 1 封。
    const waitingView = {
      unlocked: true,
      deliveredLetterIds: ['axi-1'],
      currentLetterId: null,
      waiting: true,
      friends: false,
      nextReplyAt: T0 + MAIL_REPLY_DELAY_MS,
    }
    assert.deepEqual(getMailView(state, T0), waitingView)
    assert.deepEqual(getMailView(state, T0 + MAIL_REPLY_DELAY_MS - 1), waitingView)
    const stateBeforeReads = clone(state)
    assert.deepEqual(getMailView(state, T0 + 1), waitingView)
    assert.deepEqual(state, stateBeforeReads, 'getMailView 不得修改 state')

    // 等待中 settle 不会写 mail、不会提前“领信”。
    settle(state, T0 + 30 * MIN)
    settle(state, T0 + MAIL_REPLY_DELAY_MS - 1)
    assert.deepEqual(state.mail, stateBeforeReads.mail, '时间推进不应改写 mail')
    assert.deepEqual(getMailView(state, T0 + MAIL_REPLY_DELAY_MS - 1), waitingView)

    // 等待中：下一封 → mail-waiting；重复/更早 → mail-not-current；均不改 state。
    const beforeRejects = clone(state)
    assert.deepEqual(replyMail(state, T0 + MAIL_REPLY_DELAY_MS - 1, { letterId: 'axi-2', replyId: 'axi-2-a' }), { ok: false, error: 'mail-waiting' })
    assert.deepEqual(replyMail(state, T0 + MAIL_REPLY_DELAY_MS - 1, { letterId: 'axi-1', replyId }), { ok: false, error: 'mail-not-current' })
    assert.deepEqual(replyMail(state, T0 + MAIL_REPLY_DELAY_MS - 1, { letterId: 'axi-3', replyId: 'axi-3-a' }), { ok: false, error: 'mail-not-current' })
    assert.deepEqual(state, beforeRejects)

    // 边界含等号：now === nextReplyAt 即下一封可回。
    const due = T0 + MAIL_REPLY_DELAY_MS
    assert.deepEqual(getMailView(state, due), {
      unlocked: true,
      deliveredLetterIds: ['axi-1', 'axi-2'],
      currentLetterId: 'axi-2',
      waiting: false,
      friends: false,
      nextReplyAt: due,
    })
    assert.deepEqual(replyMail(state, due, { letterId: 'axi-2', replyId: 'axi-2-b' }), { ok: true })
    assert.deepEqual(state.mail, {
      replies: [
        { replyId, sentAt: T0 },
        { replyId: 'axi-2-b', sentAt: due },
      ],
      nextReplyAt: due + MAIL_REPLY_DELAY_MS,
    })
    // 比到点晚 1ms 的视图同样可用（不产生积压/多封）。
    const later = getMailView(state, due + 1)
    assert.equal(later.waiting, true)
    assert.deepEqual(later.deliveredLetterIds, ['axi-1', 'axi-2'])
  }
})

test('54. 3B 完整四轮 + 留页：两种选项路线都走通；到点才有下一封；四封后不再产生内容，回复 → mail-complete', () => {
  const letterIds = ['axi-1', 'axi-2', 'axi-3', 'axi-4']
  const delay = MAIL_REPLY_DELAY_MS
  for (const pattern of [['a', 'a', 'a', 'a'], ['b', 'b', 'b', 'b']]) {
    const state = mailReady()
    let at = T0
    for (let round = 0; round < 4; round += 1) {
      const letterId = letterIds[round]
      const replyId = `${letterId}-${pattern[round]}`
      assert.deepEqual(getMailView(state, at), {
        unlocked: true,
        deliveredLetterIds: letterIds.slice(0, round + 1),
        currentLetterId: letterId,
        waiting: false,
        friends: false,
        nextReplyAt: round === 0 ? null : at,
      })
      assert.deepEqual(replyMail(state, at, { letterId, replyId }), { ok: true })
      assert.deepEqual(
        state.mail.replies,
        pattern.slice(0, round + 1).map((option, index) => ({
          replyId: `axi-${index + 1}-${option}`,
          sentAt: T0 + index * delay,
        })),
      )
      assert.equal(state.mail.nextReplyAt, at + delay)

      // 到点前 1ms：等待中，无 current。
      const waiting = getMailView(state, at + delay - 1)
      assert.equal(waiting.waiting, true)
      assert.equal(waiting.currentLetterId, null)
      assert.equal(waiting.friends, false)
      assert.deepEqual(waiting.deliveredLetterIds, letterIds.slice(0, round + 1))
      if (round < 3) {
        assert.deepEqual(getMailView(state, at + delay), {
          unlocked: true,
          deliveredLetterIds: letterIds.slice(0, round + 2),
          currentLetterId: letterIds[round + 1],
          waiting: false,
          friends: false,
          nextReplyAt: at + delay,
        })
      } else {
        // 第 4 次回信后：到点前仍是 waiting；到点后 friends，不出现 axi-5。
        assert.deepEqual(replyMail(state, at + delay - 1, { letterId, replyId }), { ok: false, error: 'mail-waiting' })
        assert.deepEqual(getMailView(state, at + delay), {
          unlocked: true,
          deliveredLetterIds: letterIds,
          currentLetterId: null,
          waiting: false,
          friends: true,
          nextReplyAt: at + delay,
        })
      }
      at += delay
    }

    // 四轮完成（4 × 8h）：四封信均在 delivered；留页是派生的 friends，不是第 5 封。
    assert.equal(at, T0 + 4 * delay)
    const done = getMailView(state, at)
    assert.equal(done.friends, true)
    assert.equal(done.currentLetterId, null)
    assert.equal(done.waiting, false)
    assert.equal(done.deliveredLetterIds.includes('axi-keepsake'), false)
    assert.equal(state.mail.replies.length, 4)
    assert.equal(state.mail.nextReplyAt, at)
    const completed = clone(state)

    // 留页后：任何有效回信尝试 → mail-complete（不过前态不变）；无效输入仍是 invalid-mail-reply。
    for (const letterId of letterIds) {
      assert.deepEqual(replyMail(state, at, { letterId, replyId: `${letterId}-a` }), { ok: false, error: 'mail-complete' })
      assert.deepEqual(replyMail(state, at + 100 * HOUR_MS, { letterId, replyId: `${letterId}-b` }), { ok: false, error: 'mail-complete' })
    }
    assert.deepEqual(replyMail(state, at, { letterId: 'axi-5', replyId: 'axi-5-a' }), { ok: false, error: 'invalid-mail-reply' })
    assert.deepEqual(replyMail(state, at, { letterId: 'axi-1', replyId: 'axi-2-a' }), { ok: false, error: 'invalid-mail-reply' })
    assert.deepEqual(state, completed)

    // 再久也不会出现新内容：没有 current、没有第 5 封、没有额外 delivered；snapshot 只读。
    for (const later of [at + 1, at + delay, at + 500 * HOUR_MS]) {
      assert.deepEqual(getMailView(state, later), done)
    }
    const beforeRead = clone(state)
    const snap = getClientSnapshot(state, at + delay)
    assert.deepEqual(state, beforeRead)
    assert.deepEqual(snap.derived.mail, done)
    assert.equal(snap.content.mail.letters.length, 4)
  }
})

test('55. 3B 错误码矩阵：invalid-mail-reply/mail-not-current/mail-waiting/mail-complete 精确返回，拒绝时 state 逐字节不变，客户端时间字段被忽略', () => {
  // invalid-mail-reply：输入畸形 / 未知信 / 该信的伪造选项。
  const available = mailReady()
  const before = clone(available)
  const invalidInputs = [
    undefined, null, [], 'x', {}, 7,
    { letterId: 'axi-1' },
    { replyId: 'axi-1-a' },
    { letterId: 1, replyId: 'axi-1-a' },
    { letterId: 'axi-1', replyId: 1 },
    { letterId: 'axi-1', replyId: null },
    { letterId: 'axi-1', replyId: '' },
    { letterId: 'axi-5', replyId: 'axi-5-a' },
    { letterId: 'axi-1', replyId: 'a' },
    { letterId: 'axi-1', replyId: 'axi-1-c' },
    { letterId: 'axi-1', replyId: 'axi-2-a' },
    { letterId: 'axi-2', replyId: 'axi-1-a' },
    { letterId: 'other', replyId: 'axi-1-a' },
  ]
  for (const input of invalidInputs) {
    assert.deepEqual(
      replyMail(available, T0, input),
      { ok: false, error: 'invalid-mail-reply' },
      `invalid-mail-reply: ${JSON.stringify(input)}`,
    )
    assert.deepEqual(available, before, 'invalid-mail-reply 不应修改 state')
  }

  // 越序：可用的是 axi-1，尝试 2/3/4（即使选项本身合法）→ mail-not-current。
  for (const [letterId, replyId] of [
    ['axi-2', 'axi-2-a'], ['axi-3', 'axi-3-a'], ['axi-4', 'axi-4-a'],
  ]) {
    assert.deepEqual(replyMail(available, T0, { letterId, replyId }), { ok: false, error: 'mail-not-current' })
    assert.deepEqual(available, before)
  }

  // 额外客户端字段（时间/状态伪造）在成功路径被忽略：sentAt 永远取 Host 的 now。
  assert.deepEqual(replyMail(available, T0, {
    letterId: 'axi-1',
    replyId: 'axi-1-a',
    sentAt: 1,
    nextReplyAt: 1,
    mail: { replies: [], nextReplyAt: null },
  }), { ok: true })
  assert.deepEqual(available.mail, {
    replies: [{ replyId: 'axi-1-a', sentAt: T0 }],
    nextReplyAt: T0 + MAIL_REPLY_DELAY_MS,
  })

  // 到点后（可用 axi-2）：旧信、跳过一封 → mail-not-current。
  const due1 = T0 + MAIL_REPLY_DELAY_MS
  for (const [letterId, replyId] of [
    ['axi-1', 'axi-1-a'], ['axi-1', 'axi-1-b'], ['axi-3', 'axi-3-a'], ['axi-4', 'axi-4-b'],
  ]) {
    const nowBefore = clone(available)
    assert.deepEqual(replyMail(available, due1, { letterId, replyId }), { ok: false, error: 'mail-not-current' })
    assert.deepEqual(available, nowBefore)
  }

  // 第 2 封回完、等待中：下一封 → mail-waiting；其余 → mail-not-current；state 不变。
  assert.deepEqual(replyMail(available, due1, { letterId: 'axi-2', replyId: 'axi-2-a' }), { ok: true })
  const waiting2 = clone(available)
  assert.deepEqual(replyMail(available, due1 + 1, { letterId: 'axi-3', replyId: 'axi-3-a' }), { ok: false, error: 'mail-waiting' })
  assert.deepEqual(replyMail(available, due1 + 1, { letterId: 'axi-2', replyId: 'axi-2-a' }), { ok: false, error: 'mail-not-current' })
  assert.deepEqual(replyMail(available, due1 + 1, { letterId: 'axi-1', replyId: 'axi-1-b' }), { ok: false, error: 'mail-not-current' })
  assert.deepEqual(replyMail(available, due1 + 1, { letterId: 'axi-4', replyId: 'axi-4-a' }), { ok: false, error: 'mail-not-current' })
  assert.deepEqual(available, waiting2)
})

test('56. 3B 无奖励/无副作用与工具隐私：回信不 settle、不改金币/发现/作物/统计/历史/设置；getToolStatus 键与输出不变', () => {
  // 在一个进行中的专注里回信：replyMail 不得 settle、不得改任何非 mail 字段。
  const active = mailReady()
  active.world.coins = 5000
  active.settings.autoReplant = false
  active.world.stats.completedFocusCount = 4
  active.world.purchasedUpgrades.push('deco-lantern')
  beginFocus(active, T0, { minutes: 50, label: 'tool-secret' })
  const beforeActive = clone(active)
  assert.deepEqual(replyMail(active, T0 + 10 * MIN, { letterId: 'axi-1', replyId: 'axi-1-b' }), { ok: true })
  assert.equal(active.lastSettledAt, beforeActive.lastSettledAt, 'replyMail 不应推进 lastSettledAt')
  assert.equal(active.world.plots[0].growthMs, beforeActive.world.plots[0].growthMs)
  assert.deepEqual(active.session, beforeActive.session)
  assert.deepEqual({ ...active, mail: beforeActive.mail }, beforeActive)
  assert.equal(active.world.coins, 5000)
  assert.deepEqual(active.world.discoveries, beforeActive.world.discoveries)
  assert.equal(active.pendingReport, null)
  assert.deepEqual(active.history, [])

  // 无任何奖励/解锁/新发现/新设置变化：回信前后世界集合不变。
  assert.deepEqual(Object.keys(active.world), Object.keys(beforeActive.world))
  assert.deepEqual(active.world.unlockedCrops, beforeActive.world.unlockedCrops)
  assert.deepEqual(active.world.unlockedDestinations, beforeActive.world.unlockedDestinations)
  assert.deepEqual(active.world.purchasedUpgrades, beforeActive.world.purchasedUpgrades)

  // 在真实完成过专注（有历史/报告/新发现）的存档里回信：只有 mail 变。
  const played = mailReady()
  assert.deepEqual(startFocus(played, T0, { minutes: 25 }), { ok: true, planted: 2 })
  settle(played, T0 + 25 * MIN)
  assert.notEqual(played.pendingReport, null)
  assert.ok(played.history.length >= 1)
  played.world.discoveries[MAIL_UNLOCK_DISCOVERY_ID] ||= { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  const beforePlayed = clone(played)
  assert.deepEqual(replyMail(played, T0 + 25 * MIN, { letterId: 'axi-1', replyId: 'axi-1-a' }), { ok: true })
  assert.deepEqual({ ...played, mail: beforePlayed.mail }, beforePlayed)

  // 工具隐私：12 个键、<1024 字节、无邮件/伙伴/信件文本；同一时刻回信前后输出一致，且纯读。
  const TOOL_KEYS = [
    'coins', 'destination', 'elapsedSeconds', 'flow', 'journal', 'mode', 'paused', 'plots',
    'remainingSeconds', 'sessionExpired', 'unlockedCrops', 'unlockedDestinations',
  ]
  const beforeToolState = clone(active)
  const toolNow = T0 + 10 * MIN
  const status = getToolStatus(active, toolNow)
  assert.deepEqual(Object.keys(status).sort(), TOOL_KEYS)
  assert.deepEqual(active, beforeToolState)
  const toolText = JSON.stringify(status)
  assert.ok(Buffer.byteLength(toolText, 'utf8') < 1024)
  for (const forbidden of [
    'mail', 'Mail', 'Axi', 'axi-', '阿汐', 'nextReplyAt', 'replyId', 'sentAt', 'replies',
    '有地址的信', '云舟从岛上', '窗台上的第二只杯子', 'axi-keepsake',
  ]) {
    assert.equal(toolText.includes(forbidden), false, `getToolStatus 不应包含 ${forbidden}`)
  }
  // 回信前后（同一 now、金币等均未变）工具输出完全一致：没有任何邮件可见性。
  const untouched = mailReady()
  untouched.world.coins = 5000
  untouched.settings.autoReplant = false
  untouched.world.stats.completedFocusCount = 4
  untouched.world.purchasedUpgrades.push('deco-lantern')
  beginFocus(untouched, T0, { minutes: 50, label: 'tool-secret' })
  assert.deepEqual(getToolStatus(untouched, toolNow), status)

  // 快照派生视图随 now/回信变化，但只读且 content 引用稳定。
  const snapBefore = clone(active)
  const snapWait = getClientSnapshot(active, toolNow)
  assert.deepEqual(active, snapBefore)
  assert.deepEqual(snapWait.derived.mail, getMailView(active, toolNow))
  assert.equal(snapWait.derived.mail.waiting, true)
  assert.equal(snapWait.content.mail.letters, MAIL_LETTERS)
  assert.equal(snapWait.content.mail.keepsake, MAIL_KEEPSAKE)
  const snapDue = getClientSnapshot(active, T0 + 10 * MIN + 8 * HOUR_MS)
  assert.equal(snapDue.derived.mail.currentLetterId, 'axi-2')
  assert.equal(snapDue.derived.mail.waiting, false)
})

test('57. 3B 时钟回拨与纯读：到点后回拨只临时回退派生视图，不改 state；恢复时钟即再显示；不产生积压', () => {
  const state = mailReady()
  assert.deepEqual(replyMail(state, T0, { letterId: 'axi-1', replyId: 'axi-1-b' }), { ok: true })
  const due = T0 + MAIL_REPLY_DELAY_MS
  const dueView = getMailView(state, due)
  assert.equal(dueView.currentLetterId, 'axi-2')
  assert.equal(dueView.waiting, false)
  const frozen = clone(state)

  // 时钟回拨：只临时回到 waiting，mail 中仍保留原 sentAt/nextReplyAt。
  const rolledBack = getMailView(state, due - 1)
  assert.equal(rolledBack.waiting, true)
  assert.equal(rolledBack.currentLetterId, null)
  assert.deepEqual(rolledBack.deliveredLetterIds, ['axi-1'])
  assert.deepEqual(state, frozen, 'getMailView 不应因回拨写 state')
  assert.deepEqual(getMailView(state, due), dueView)

  // 回拨区间内拒绝回信（未到点），不修改 state。
  assert.deepEqual(replyMail(state, due - 1, { letterId: 'axi-2', replyId: 'axi-2-a' }), { ok: false, error: 'mail-waiting' })
  assert.deepEqual(state, frozen)

  // 晚很多：仍只前进到下一封，不产生多封积压。
  const late = getMailView(state, due + 100 * HOUR_MS)
  assert.deepEqual(late.deliveredLetterIds, ['axi-1', 'axi-2'])
  assert.equal(late.currentLetterId, 'axi-2')
  assert.equal(late.waiting, false)

  // 到点后回复 → 新 nextReplyAt 以“这次实际回信的 now”为准，不从旧 due 累加。
  const lateNow = due + 100 * HOUR_MS
  assert.deepEqual(replyMail(state, lateNow, { letterId: 'axi-2', replyId: 'axi-2-b' }), { ok: true })
  assert.equal(state.mail.nextReplyAt, lateNow + MAIL_REPLY_DELAY_MS)
  assert.equal(state.mail.replies.length, 2)
  assert.equal(state.mail.replies[0].sentAt, T0)
  assert.equal(state.mail.replies[1].sentAt, lateNow)
})

test('58. 3B 文案独立口径：四封标题/称呼/段落数、留页与全部 opener 变体（中英逐项）', () => {
  const titlesZh = ['有地址的信', '窗台上的第二只杯子', '没有船的日子', '多出来的一下']
  const titlesEn = ['A Letter with an Address', 'The Second Cup on the Sill', 'Days Without Boats', 'The Extra One']
  const bodyCounts = [3, 3, 4, 3]
  assert.deepEqual(MAIL_LETTERS.map(letter => letter.title), titlesZh)
  assert.deepEqual(MAIL_LETTERS.map(letter => EN_CONTENT.mail.letters[letter.id].title), titlesEn)
  assert.deepEqual(MAIL_LETTERS.map(letter => letter.body.length), bodyCounts)
  assert.deepEqual(MAIL_LETTERS.map(letter => EN_CONTENT.mail.letters[letter.id].body.length), bodyCounts)
  for (const letter of MAIL_LETTERS) {
    const en = EN_CONTENT.mail.letters[letter.id]
    assert.equal(letter.salutation, '岛上的你：')
    assert.equal(en.salutation, 'To you on the island,')
    assert.equal(letter.signOff, '——阿汐')
    assert.equal(en.signOff, '— Axi')
    // 两封回信文本互不相同、都有实质内容；英文不含中文。
    assert.equal(new Set(letter.replies.map(reply => reply.text)).size, 2)
    for (const reply of letter.replies) {
      assert.ok(reply.text.length > 20)
      assert.equal(typeof en.replies[reply.id], 'string')
      assert.ok(en.replies[reply.id].length > 20)
      assert.equal(/[\u3400-\u9fff]/.test(en.replies[reply.id]), false)
    }
  }

  // 第 2–4 封的 openerVariants 键必须是上一封的完整 reply id，变体互不相同且中英齐全。
  let variantCount = 0
  for (let index = 1; index < MAIL_LETTERS.length; index += 1) {
    const letter = MAIL_LETTERS[index]
    const enLetter = EN_CONTENT.mail.letters[letter.id]
    const previousIds = MAIL_LETTERS[index - 1].replies.map(reply => reply.id)
    assert.deepEqual(Object.keys(letter.openerVariants), previousIds)
    assert.deepEqual(Object.keys(enLetter.openerVariants), previousIds)
    assert.equal(new Set(previousIds.map(id => letter.openerVariants[id])).size, previousIds.length)
    for (const id of previousIds) {
      assert.ok(letter.openerVariants[id].length > 20, `${letter.id} 的 ${id} opener 过短`)
      assert.equal(typeof enLetter.openerVariants[id], 'string')
      assert.ok(enLetter.openerVariants[id].length > 20)
      assert.equal(/[\u3400-\u9fff]/.test(enLetter.openerVariants[id]), false)
      variantCount += 1
    }
  }
  assert.equal(variantCount, 6)
  assert.equal(typeof MAIL_LETTERS[0].opener, 'string')
  assert.equal(typeof EN_CONTENT.mail.letters['axi-1'].opener, 'string')
  assert.ok(MAIL_LETTERS[0].opener.length > 20)
  assert.ok(EN_CONTENT.mail.letters['axi-1'].opener.length > 20)

  // 留页的定稿标题/眉题/段落数/署名/两种 opener 变体。
  assert.equal(MAIL_KEEPSAKE.eyebrow, '阿汐留页')
  assert.equal(EN_CONTENT.mail.keepsake.eyebrow, 'A page kept by Axi')
  assert.equal(MAIL_KEEPSAKE.title, '给岛上的朋友')
  assert.equal(EN_CONTENT.mail.keepsake.title, 'For a Friend on the Island')
  assert.equal(MAIL_KEEPSAKE.body.length, 3)
  assert.equal(EN_CONTENT.mail.keepsake.body.length, 3)
  assert.equal(MAIL_KEEPSAKE.signature, '——阿汐')
  assert.equal(EN_CONTENT.mail.keepsake.signature, '— Axi')
  assert.deepEqual(Object.keys(MAIL_KEEPSAKE.openerVariants), ['axi-4-a', 'axi-4-b'])
  assert.equal(new Set(Object.values(MAIL_KEEPSAKE.openerVariants)).size, 2)
  for (const [id, value] of Object.entries(MAIL_KEEPSAKE.openerVariants)) {
    assert.ok(value.length > 20)
    assert.ok(EN_CONTENT.mail.keepsake.openerVariants[id].length > 20)
    assert.equal(/[\u3400-\u9fff]/.test(EN_CONTENT.mail.keepsake.openerVariants[id]), false)
  }
  // 留页正文不含倒计时/奖励类措辞，也不含第 5 封或第 9 个 reply id。
  const story = JSON.stringify({ zh: { letters: MAIL_LETTERS, keepsake: MAIL_KEEPSAKE }, en: EN_CONTENT.mail })
  assert.doesNotMatch(story, /倒计时|countdown|奖励|reward|心形|heart|等级|level|进度|progress/i)
  assert.equal(story.includes('axi-5'), false)
  assert.equal(story.includes('axi-keepsake-'), false)
})

test('59. 3B 全 16 条混合回信路线：逐轮到点、opener 键闭合、留页派生的终局，绝不产生第 5 封', () => {
  const letterIds = ['axi-1', 'axi-2', 'axi-3', 'axi-4']
  const delay = MAIL_REPLY_DELAY_MS
  const routes = new Set()
  for (let mask = 0; mask < 16; mask += 1) {
    const picks = [0, 1, 2, 3].map(index => ((mask >> index) & 1 ? 'b' : 'a'))
    const state = mailReady()
    for (let round = 0; round < 4; round += 1) {
      const at = T0 + round * delay
      const letter = MAIL_LETTERS[round]
      const replyId = `${letter.id}-${picks[round]}`
      const view = getMailView(state, at)
      const label = `路线 ${picks.join('')} 第 ${round + 1} 轮`
      assert.equal(view.unlocked, true, label)
      assert.equal(view.currentLetterId, letter.id, label)
      assert.equal(view.waiting, false, label)
      assert.equal(view.friends, false, label)
      assert.deepEqual(view.deliveredLetterIds, letterIds.slice(0, round + 1), label)
      assert.equal(view.nextReplyAt, round === 0 ? null : at, label)
      if (round > 0) {
        // 上一封的完整 id 必须命中下一封的 opener 变体（中英都要有，不允许缺键回退）。
        const previousReplyId = `${letterIds[round - 1]}-${picks[round - 1]}`
        assert.equal(typeof letter.openerVariants[previousReplyId], 'string', label)
        assert.equal(typeof EN_CONTENT.mail.letters[letter.id].openerVariants[previousReplyId], 'string', label)
      }

      const before = clone(state)
      assert.deepEqual(replyMail(state, at, { letterId: letter.id, replyId }), { ok: true }, label)
      assert.deepEqual(
        state.mail.replies,
        picks.slice(0, round + 1).map((pick, index) => ({
          replyId: `axi-${index + 1}-${pick}`,
          sentAt: T0 + index * delay,
        })),
        label,
      )
      assert.equal(state.mail.nextReplyAt, at + delay, label)
      assert.deepEqual({ ...state, mail: before.mail }, before, `${label}：replyMail 只改 mail`)
      assert.equal(state.world.coins, before.world.coins, label)

      // 到点前 1ms 等待；到点即下一封（第 4 轮后为留页）。
      const justBefore = getMailView(state, at + delay - 1)
      assert.equal(justBefore.waiting, true, label)
      assert.equal(justBefore.currentLetterId, null, label)
      assert.equal(justBefore.friends, false, label)
      assert.deepEqual(justBefore.deliveredLetterIds, letterIds.slice(0, round + 1), label)
    }

    const due = T0 + 4 * delay
    assert.equal(getMailView(state, due - 1).waiting, true)
    assert.equal(getMailView(state, due - 1).friends, false)
    const end = getMailView(state, due)
    assert.equal(end.unlocked, true)
    assert.equal(end.friends, true)
    assert.equal(end.waiting, false)
    assert.equal(end.currentLetterId, null)
    assert.deepEqual(end.deliveredLetterIds, letterIds)
    assert.equal(end.deliveredLetterIds.includes('axi-keepsake'), false)
    // 留页的 opener 变体按最后一封的完整 reply id 命中，中英都不缺。
    const finalReplyId = `axi-4-${picks[3]}`
    assert.equal(typeof MAIL_KEEPSAKE.openerVariants[finalReplyId], 'string')
    assert.equal(typeof EN_CONTENT.mail.keepsake.openerVariants[finalReplyId], 'string')
    // 留页到达后：任何合法回信都被拒绝为 mail-complete；没有第 5 封。
    for (const letterId of letterIds) {
      assert.deepEqual(
        replyMail(state, due, { letterId, replyId: `${letterId}-a` }),
        { ok: false, error: 'mail-complete' },
      )
    }
    const snap = getClientSnapshot(state, due)
    assert.deepEqual(snap.derived.mail, end)
    assert.equal(snap.content.mail.letters.length, 4)
    assert.equal(JSON.stringify(snap.content.mail).includes('axi-5'), false)
    assert.equal(state.mail.replies.length, 4)
    routes.add(picks.join(''))
  }
  assert.equal(routes.size, 16)
})

test('60. 3B 回信错误码优先级与逐阶段不可变：locked > 输入/选项 > 等待/完成 > not-current', () => {
  const delay = MAIL_REPLY_DELAY_MS
  const locked = fresh()
  const lockedBefore = clone(locked)
  for (const input of [
    undefined, null, {}, { letterId: 'axi-2', replyId: 'axi-2-a' },
    { letterId: 'axi-1', replyId: 'axi-1-z' }, { letterId: 1, replyId: 2 },
  ]) {
    assert.deepEqual(replyMail(locked, T0, input), { ok: false, error: 'mail-locked' })
  }
  assert.deepEqual(locked, lockedBefore)

  // 第 1 封可回时：配对不合法优先于“不是当前信”；畸形/伪造一律 invalid-mail-reply。
  const available = mailReady()
  const availableBefore = clone(available)
  assert.deepEqual(replyMail(available, T0, { letterId: 'axi-1', replyId: 'axi-1-z' }), { ok: false, error: 'invalid-mail-reply' })
  assert.deepEqual(replyMail(available, T0, { letterId: 'axi-2', replyId: 'axi-2-z' }), { ok: false, error: 'invalid-mail-reply' })
  assert.deepEqual(replyMail(available, T0, { letterId: 'axi-2', replyId: 'axi-2-a' }), { ok: false, error: 'mail-not-current' })
  assert.deepEqual(available, availableBefore)

  // 已回第 1 封、等待第 2 封时（now 比 nextReplyAt 早 1ms）。
  assert.deepEqual(replyMail(available, T0, { letterId: 'axi-1', replyId: 'axi-1-b' }), { ok: true })
  const waiting = clone(available)
  const tWait = T0 + delay - 1
  assert.deepEqual(replyMail(available, tWait, { letterId: 'axi-2', replyId: 'axi-2-a' }), { ok: false, error: 'mail-waiting' })
  assert.deepEqual(replyMail(available, tWait, { letterId: 'axi-2', replyId: 'axi-2-z' }), { ok: false, error: 'invalid-mail-reply' })
  assert.deepEqual(replyMail(available, tWait, { letterId: 'axi-2', replyId: 'axi-1-a' }), { ok: false, error: 'invalid-mail-reply' })
  assert.deepEqual(replyMail(available, tWait, { letterId: 'axi-1', replyId: 'axi-1-a' }), { ok: false, error: 'mail-not-current' })
  assert.deepEqual(replyMail(available, tWait, { letterId: 'axi-3', replyId: 'axi-3-a' }), { ok: false, error: 'mail-not-current' })
  assert.deepEqual(replyMail(available, tWait, { letterId: 'axi-5', replyId: 'axi-5-a' }), { ok: false, error: 'invalid-mail-reply' })
  assert.deepEqual(available, waiting, '等待中拒绝不得改 state')

  // 四封都已回、等待留页时：合法配对先报 mail-waiting（整体等待 > not-current）；
  // 留页到达后合法配对 → mail-complete；畸形输入始终 invalid-mail-reply。
  const four = mailReady()
  for (let index = 0; index < 4; index += 1) {
    assert.deepEqual(
      replyMail(four, T0 + index * delay, { letterId: `axi-${index + 1}`, replyId: `axi-${index + 1}-a` }),
      { ok: true },
    )
  }
  const fourBefore = clone(four)
  const tAfterFour = T0 + 4 * delay - 1
  for (const letterId of ['axi-1', 'axi-2', 'axi-3', 'axi-4']) {
    assert.deepEqual(replyMail(four, tAfterFour, { letterId, replyId: `${letterId}-b` }), { ok: false, error: 'mail-waiting' })
  }
  assert.deepEqual(replyMail(four, tAfterFour, { letterId: 'axi-4', replyId: 'axi-4-z' }), { ok: false, error: 'invalid-mail-reply' })
  assert.deepEqual(four, fourBefore)
  for (const letterId of ['axi-1', 'axi-2', 'axi-3', 'axi-4']) {
    assert.deepEqual(replyMail(four, T0 + 4 * delay, { letterId, replyId: `${letterId}-a` }), { ok: false, error: 'mail-complete' })
  }
  assert.deepEqual(replyMail(four, T0 + 4 * delay, { letterId: 'axi-9', replyId: 'axi-9-a' }), { ok: false, error: 'invalid-mail-reply' })
  assert.deepEqual(four, fourBefore)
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
    journal: { found: 0, total: 64 },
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
  assert.deepEqual(focusStatus.journal, { found: 0, total: 64 })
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
  assert.equal(afterFlow.journal.total, 64)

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

  // 3A 新目的地：潮灯岬会话与工具栏总数 32
  const cape = fresh()
  cape.world.unlockedDestinations.push('wickholm-cape')
  beginFocus(cape, T0, { destinationId: 'wickholm-cape' })
  const capeStatus = getToolStatus(cape, T0 + 1 * MIN)
  assertBounded(capeStatus)
  assert.deepEqual(capeStatus.destination, { id: 'wickholm-cape', name: '潮灯岬' })
  assert.ok(capeStatus.unlockedDestinations.includes('wickholm-cape'))
  assert.deepEqual(capeStatus.journal, { found: 0, total: 64 })
  assert.equal(JSON.stringify(capeStatus).includes('label'), false)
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
  assert.deepEqual([...CROP_ORDER], ['sprout', 'rainbud', 'radish', 'gold', 'berry', 'star', 'glowgrass'])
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
  assert.equal(CROPS.rainbud.blurb, '雨还没落，笋尖先探出来；15 生长分钟就能收一茬，咬下去一口脆生生的春。')
  assert.equal(EN_CONTENT.crops.sprout.blurb, 'Needs 10 growth minutes to sprout; crisp and sweet.')
  assert.equal(EN_CONTENT.crops.gold.blurb, 'An ear of wheat that needs 25 growth minutes to ripen.')
  assert.equal(EN_CONTENT.crops.star.blurb, 'A star-blue flower that needs 50 growth minutes to bloom.')
  assert.equal(
    EN_CONTENT.crops.radish.blurb,
    'A dew radish that needs 20 growth minutes to show its white shoulders; crisp with a trace of sweetness.',
  )
  assert.equal(EN_CONTENT.crops.berry.blurb, 'Wild berries that need 35 growth minutes to turn red; a little tart, a little sweet.')
  assert.equal(EN_CONTENT.crops.glowgrass.blurb, 'Glowgrass that needs 80 growth minutes before it will glow at night.')
  assert.equal(
    EN_CONTENT.crops.rainbud.blurb,
    'A crisp shoot that pokes up before the rain. 15 growth minutes to a clean, green crunch.',
  )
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

  // 其它 39 条发现（含 3A/3C-12 新 16 条）都已拥有，只缺 windbell-valley-07 → 仍是 discovery-required
  const others = fresh()
  others.world.unlockedCrops.push('star', 'radish', 'berry')
  others.world.coins = 1000
  for (const discovery of DISCOVERIES) {
    if (discovery.id === gateId) continue
    others.world.discoveries[discovery.id] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  }
  assert.equal(getUniqueDiscoveryCount(others), DISCOVERIES.length - 1)
  assert.equal(DISCOVERIES.length - 1, 63)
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

// ---------------------------------------------------------------------------
// 49. 3A 潮灯岬路线：判定顺序、真实缺口、购买与目的地
// ---------------------------------------------------------------------------

test('49. 3A 潮灯岬路线：owned→前置→指定发现→发现数量→金币；前置/指定发现分支仍返回真实 missingDiscoveries', () => {
  const route = 'wickholm-cape'
  const gateId = 'firefly-marsh-08'

  // 1) 初始状态：缺前置 → prerequisite；真实缺口 20（不是 0）
  const initial = fresh()
  initial.world.coins = 10_000
  const initialView = upgradeView(initial, route)
  assert.equal(initialView.kind, 'destination')
  assert.equal(initialView.available, false)
  assert.equal(initialView.reason, 'prerequisite')
  assert.equal(initialView.missingGold, 0)
  assert.equal(initialView.missingDiscoveries, 20)
  assert.equal(initialView.requiredDiscoveryId, gateId)
  assert.deepEqual(buyUpgrade(initial, T0, route), { ok: false, error: 'upgrade-locked' })
  assert.equal(initial.world.coins, 10_000)
  assert.equal(initial.world.unlockedDestinations.includes(route), false)
  assert.equal(initial.world.purchasedUpgrades.includes(route), false)

  // 2) 缺前置，但指定发现与数量都满足：仍 prerequisite，此时真实缺口为 0
  const prereqOnly = fresh()
  prereqOnly.world.coins = 10_000
  for (const discovery of DISCOVERIES) {
    prereqOnly.world.discoveries[discovery.id] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  }
  assert.equal(getUniqueDiscoveryCount(prereqOnly), 64)
  const prereqOnlyView = upgradeView(prereqOnly, route)
  assert.equal(prereqOnlyView.reason, 'prerequisite')
  assert.equal(prereqOnlyView.missingDiscoveries, 0)
  assert.equal(prereqOnlyView.missingGold, 0)
  assert.deepEqual(buyUpgrade(prereqOnly, T0, route), { ok: false, error: 'upgrade-locked' })

  // 3) 前置齐（拥有 firefly-marsh），缺指定发现：discovery-required 先于数量与金币；
  //    coins 30 时 missingGold 仍如实给出 290；missingDiscoveries 为真实缺口 20。
  const gated = fresh()
  gated.world.coins = 30
  gated.world.unlockedDestinations.push('windbell-valley', 'firefly-marsh')
  gated.world.purchasedUpgrades.push('windbell-valley', 'firefly-marsh')
  const gatedView = upgradeView(gated, route)
  assert.equal(gatedView.reason, 'discovery-required')
  assert.equal(gatedView.missingGold, 290)
  assert.equal(gatedView.missingDiscoveries, 20)
  assert.equal(gatedView.available, false)
  assert.deepEqual(buyUpgrade(gated, T0, route), { ok: false, error: 'discovery-required' })
  assert.equal(gated.world.coins, 30)
  assert.equal(gated.world.unlockedDestinations.includes(route), false)

  // 4) 前置齐 + 金币充足 + 发现数量足够，但缺指定发现：仍 discovery-required（数量不抢跑），缺口 0
  const rareOnly = fresh()
  rareOnly.world.coins = 10_000
  rareOnly.world.unlockedDestinations.push('windbell-valley', 'firefly-marsh')
  rareOnly.world.purchasedUpgrades.push('windbell-valley', 'firefly-marsh')
  for (const discovery of DISCOVERIES) {
    if (discovery.id === gateId) continue
    rareOnly.world.discoveries[discovery.id] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  }
  assert.equal(getUniqueDiscoveryCount(rareOnly), 63)
  const rareView = upgradeView(rareOnly, route)
  assert.equal(rareView.reason, 'discovery-required')
  assert.equal(rareView.missingDiscoveries, 0)
  assert.equal(rareView.missingGold, 0)
  assert.deepEqual(buyUpgrade(rareOnly, T0, route), { ok: false, error: 'discovery-required' })

  // 5) 前置齐 + 指定发现已有，但发现数量不足：insufficient-discoveries，缺口 = 20 - 已拥有数
  const counted = fresh()
  counted.world.coins = 10_000
  counted.world.unlockedDestinations.push('windbell-valley', 'firefly-marsh')
  counted.world.purchasedUpgrades.push('windbell-valley', 'firefly-marsh')
  seedDiscoveries(counted, 8, 'near-forest', T0)
  seedDiscoveries(counted, 8, 'windbell-valley', T0)
  counted.world.discoveries[gateId] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(getUniqueDiscoveryCount(counted), 17)
  const countedView = upgradeView(counted, route)
  assert.equal(countedView.reason, 'insufficient-discoveries')
  assert.equal(countedView.missingDiscoveries, 3)
  assert.equal(countedView.missingGold, 0)
  assert.deepEqual(buyUpgrade(counted, T0, route), { ok: false, error: 'insufficient-discoveries' })

  // 6) 19 条（含指定发现）→ 仍缺 1；补到 20 条后只剩金币
  counted.world.discoveries['firefly-marsh-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  counted.world.discoveries['firefly-marsh-02'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(getUniqueDiscoveryCount(counted), 19)
  assert.equal(upgradeView(counted, route).missingDiscoveries, 1)
  counted.world.discoveries['firefly-marsh-03'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(getUniqueDiscoveryCount(counted), 20)
  counted.world.coins = 319
  const poorView = upgradeView(counted, route)
  assert.equal(poorView.reason, 'insufficient-gold')
  assert.equal(poorView.missingGold, 1)
  assert.equal(poorView.missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(counted, T0, route), { ok: false, error: 'insufficient-gold' })

  // 7) 恰好 320 金币 + 20 条发现 + 指定发现 + 前置 → 可购买
  counted.world.coins = 330
  const readyView = upgradeView(counted, route)
  assert.equal(readyView.available, true)
  assert.equal(readyView.reason, null)
  assert.equal(readyView.missingGold, 0)
  assert.equal(readyView.missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(counted, T0, route), { ok: true })
  assert.equal(counted.world.coins, 10)
  assert.ok(counted.world.unlockedDestinations.includes(route))
  assert.ok(counted.world.purchasedUpgrades.includes(route))
  const ownedView = upgradeView(counted, route)
  assert.equal(ownedView.owned, true)
  assert.equal(ownedView.available, false)
  assert.equal(ownedView.reason, 'owned')
  assert.equal(ownedView.missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(counted, T0, route), { ok: false, error: 'upgrade-owned' })

  // 8) 购买前无法前往；购买后可开始专注，完整结算的发现全部来自潮灯岬池
  const lockedStart = fresh()
  assert.deepEqual(startFocus(lockedStart, T0, { destinationId: route }), { ok: false, error: 'destination-locked' })

  assert.deepEqual(startFocus(counted, T0, { minutes: 25, destinationId: route }), { ok: true, planted: 2 })
  assert.equal(counted.session.destinationId, route)
  assert.equal(counted.expedition.destinationId, route)
  assert.equal(counted.world.lastDestinationId, route)
  const beforeFound = getUniqueDiscoveryCount(counted)
  settle(counted, T0 + 25 * MIN)
  const entry = counted.history[0]
  const event = focusEvent(counted)
  assert.equal(entry.destinationId, route)
  assert.equal(event.destinationId, route)
  assert.equal(event.destinationName, '潮灯岬')
  assert.equal(event.status, 'completed')
  assert.ok(entry.discoveries.length >= 1 && entry.discoveries.length <= 2)
  assert.equal(entry.discoveries.some(item => item.isNew === true), true)
  for (const item of event.discoveries) {
    assert.equal(item.destinationId, route)
    assert.ok(WICKHOLM_CAPE_IDS.has(item.id), `发现 ${item.id} 应来自潮灯岬`)
    assert.ok(item.rarity === 'common' || item.rarity === 'rare')
  }
  for (const item of entry.discoveries) assert.ok(WICKHOLM_CAPE_IDS.has(item.id))
  assert.ok(getUniqueDiscoveryCount(counted) > beforeFound)
})

// ---------------------------------------------------------------------------
// 50. 3A 新内容：8 条发现定稿、无旅者/traveler、伙伴与英文
// ---------------------------------------------------------------------------

test('50. 3A 新内容：8 条发现中英文定稿、无旅者/traveler、仅 08 带伙伴、区域/路线/伙伴英文', () => {
  const ids = [
    'wickholm-cape-01', 'wickholm-cape-02', 'wickholm-cape-03', 'wickholm-cape-04',
    'wickholm-cape-05', 'wickholm-cape-06', 'wickholm-cape-07', 'wickholm-cape-08',
  ]
  const zhTitles = [
    '雾里的灯', '潮水写的台阶', '朝着海的邮筒', '第二只杯子',
    '没有地址的信', '灯里的黄昏', '守灯日志', '守灯的人',
  ]
  const enTitles = [
    'The Lamp in the Mist', 'The Steps the Tide Writes', 'The Postbox Facing the Sea', 'The Second Cup',
    'A Letter Without an Address', 'Dusk in the Lamp', 'The Keeper’s Log', 'The Keeper of the Lamp',
  ]
  const zhBodies = [
    '雾先从水面淡开。先露出一小片天，再是一道岬角，最后，一盏灯从雾里浮出来：光柱慢慢扫过云舟的尾鳍，扫过去，又折回来，像要确认什么。云舟把灯笼举高了一点，雾里便多出一小圈金色。',
    '潮退下去，石阶一级级露出来，从灯塔门口一直铺到水边。每级都有一道浅浅的白痕，旁边用粉笔记着日子；最高一级写着“今夜”，字迹被潮气洇得发软。云舟贴着台阶往下飞，影子落在石阶上；回头时，潮水已经贴上来，把那一小片影子一级一级收回去。',
    '路尽头的石墙上嵌着一只旧邮筒，筒口朝着海，不朝着路。一封没塞好的信从缝里露出一角，信封上没写门牌，只写着“海收”。云舟用云翼碰了碰铁皮，里面沙沙响了一声；那些信没有被取走，也没有被退回，像一筒排好队、等潮水来认领的悄悄话。',
    '灯塔下的小屋收拾得过分齐整：门边的扫帚立得笔直，窗框上的铜扣一律朝左，连木柴都码得一样齐。窗台上却摆着两只杯子，一只盛茶，一只空着；空杯里落了一小片灯光，像有人刚替谁倒好，又转身去添灯。云舟在窗外停下，灯笼晃了一下，空杯里的光也轻轻晃了一下。',
    '窗边铺着一张裁得方方正正的纸，四角各压着一颗小石子。纸上的字很轻，像怕吵醒墨：“给雾里来的客人：路窄，慢慢飞。茶在窗台，凉了再沏。”云舟凑近读了两遍；第二遍时，纸条的一角自己卷起来，像在点头。',
    '灯塔顶上的灯室里没有火。玻璃罩中，暖光是一小片黄昏，贴着灯芯慢慢转，把灯芯的影子拉成一条细长的海岸线。云舟把鼻尖凑近；那片黄昏也靠过来，像另一只安静的小动物，隔着玻璃回望。',
    '灯塔下有一扇没关严的窗。云舟凑近窗缝，风正好翻动窗台上的册子，停在最新一页：“第七夜，雾。没有船。有一盏小灯从湿地那头来，停了一会儿，又走了。”“第八夜，雾。那盏小灯又来了。我答了三次，它答了两次。”页脚新添了一行，墨还没干：“今晚若还来，就留窗。”',
    '天快亮时，木廊上站着一个披着海雾色旧外套的人，手里也提着一盏小灯。那人没有招手，只把灯举高，闪了三下。云舟的灯笼亮了三下，又补了一下。“这次一个都没少。”那人说，嘴角弯了一下，“多出来的一下，我也记进日志里了。我叫阿汐，守这盏灯。”雾被风吹开一条缝，门里的暖光漫出来，在地上铺了一小片黄昏。云舟跟着那盏小灯，飞进了灯塔。',
  ]
  const enBodies = [
    'The mist began to thin from the water up. First came a little sky, then a cape, and last of all a lamp, rising out of the fog. Its beam swung slowly across Yunzhou’s tail, moved on, and swung back, as if to make sure. Yunzhou lifted the lantern a little higher, and a small ring of gold opened in the mist.',
    'When the tide drew back, the stone steps came out one by one, from the lighthouse door down to the water. Each step bore a faint white line with a date chalked beside it; the top step read “tonight,” the chalk gone soft in the damp. Yunzhou flew low along the steps, a shadow sliding over the stone. When Yunzhou turned back, the tide had already caught up and was taking that shadow back, one step at a time.',
    'At the end of the path, an old postbox was set into the stone wall with its mouth turned to the sea, not the road. One letter had not been pushed all the way in; a corner of the envelope showed, addressed to no street, only “for the sea.” Yunzhou brushed the iron with a cloud wing. Something rustled inside. None of the letters had been taken. None had been sent back. They only waited there, lined up and quiet, like a whole box of messages for the tide.',
    'The little house below the lighthouse was tidy to a fault: the broom by the door stood straight, every brass latch on the windows pointed left, and the firewood was stacked just so. Yet two cups sat on the windowsill, one full of tea, the other empty. A small piece of lamplight lay in the empty cup, as if someone had just poured for a guest and turned back to tend the lamp. Yunzhou paused at the window; the lantern swayed once, and the light in the empty cup swayed back.',
    'A square of paper lay by the window, a small stone holding down each corner. The handwriting was light, as if afraid of waking the ink: “To the guest who comes through the mist: the path is narrow, so fly slowly. Tea is on the windowsill. If it cools, I’ll pour another.” Yunzhou leaned in and read it twice. The second time, one corner of the paper curled up by itself, like a nod.',
    'There was no flame in the lantern room at the top of the lighthouse. Inside the glass, the warm light was a small piece of dusk, turning slowly around the wick and drawing the wick’s shadow into a long, thin coastline. Yunzhou brought a nose close to the pane; the dusk came close too, like another quiet animal, looking back through the glass.',
    'A window below the lighthouse had been left open a crack. Yunzhou drifted close, and the wind turned the notebook on the sill to its newest page. “Seventh night, fog. No boats. One small light came from the marsh, stayed a while, and left.” “Eighth night, fog. The small light came again. I answered three times. It answered twice.” At the bottom, a fresh line was still wet: “If it comes tonight, I will leave the window open.”',
    'Just before dawn, someone stood on the wooden walkway at the top of the lighthouse, in an old coat the color of sea fog, a small lamp in one hand. They did not wave. They lifted the lamp and flashed it three times. Yunzhou’s lantern flashed three times, then once more. “All three this time,” the keeper said, the corner of their mouth lifting. “The extra one goes in the log too. I’m Axi. I keep this light.” The wind opened a seam in the mist, and light from the doorway spilled out, laying a small piece of dusk on the floor. Yunzhou followed the little lamp inside.',
  ]
  assert.equal(ids.length, 8)
  assert.equal(new Set(ids).size, 8)
  assert.equal(zhTitles.length, 8)
  assert.equal(enTitles.length, 8)
  assert.equal(zhBodies.length, 8)
  assert.equal(enBodies.length, 8)

  for (const [index, id] of ids.entries()) {
    const zh = DISCOVERIES.find(item => item.id === id)
    assert.ok(zh, `新发现应存在：${id}`)
    assert.equal(zh.destinationId, 'wickholm-cape')
    assert.equal(zh.art, `discovery-wickholm-0${index + 1}.svg`)
    assert.equal(zh.title, zhTitles[index])
    assert.equal(zh.text, zhBodies[index])
    assert.equal(zh.rarity, index === 5 || index === 7 ? 'rare' : 'common')
    const en = EN_CONTENT.discoveries[id]
    assert.ok(en, `新发现英文应存在：${id}`)
    assert.equal(en.title, enTitles[index])
    assert.equal(en.text, enBodies[index])
  }

  // 新 8 条不使用旧 24 条的“旅者/traveler”口吻，也没有 Tidelight 旧名
  for (const body of zhBodies) assert.doesNotMatch(body, /旅者|旅行者/)
  for (const body of enBodies) assert.doesNotMatch(body, /traveler|traveller/i)
  assert.equal(JSON.stringify({ zhTitles, enTitles, zhBodies, enBodies }).includes('Tidelight'), false)
  assert.equal(JSON.stringify(EN_CONTENT).includes('Tidelight'), false)

  // 仅 08 与阿汐相遇；08 中文提到阿汐，英文用 Axi 与 they
  const encounter = DISCOVERIES.filter(item => item.companionId)
  assert.deepEqual(encounter.map(item => item.id), ['wickholm-cape-08'])
  assert.equal(encounter[0].companionId, 'axi')
  assert.match(encounter[0].text, /阿汐/)
  assert.match(EN_CONTENT.discoveries['wickholm-cape-08'].text, /Axi/)
  assert.match(EN_CONTENT.discoveries['wickholm-cape-08'].text, /\bThey\b/)
  for (const title of [...zhTitles, ...enTitles]) assert.doesNotMatch(title, /旅者|traveler/i)

  // 旧 24 条仍保留旅者/traveler（与测试 48 的冻结哈希一起锁定旧稿）
  const oldZh = DISCOVERIES.filter(item => OLD_24_ID_SET.has(item.id))
  assert.equal(oldZh.length, 24)
  assert.equal(oldZh.filter(item => item.text.includes('旅者')).length, 24)
  for (const item of oldZh) assert.match(EN_CONTENT.discoveries[item.id].text, /traveler/)

  // 区域/路线/伙伴英文定稿
  assert.equal(EN_CONTENT.destinations['wickholm-cape'].name, 'Wickholm Cape')
  assert.equal(
    EN_CONTENT.destinations['wickholm-cape'].blurb,
    'A cape in the sea mist, where the tide marks the steps and a lamp stays awake.',
  )
  assert.equal(EN_CONTENT.upgrades['wickholm-cape'].name, 'Wickholm Cape Route')
  assert.equal(
    EN_CONTENT.upgrades['wickholm-cape'].desc,
    'With 20 unique discoveries gathered and the rare discovery “A Star in the Mud” found, Yunzhou can follow the answering light to Wickholm Cape.',
  )
  assert.equal(EN_CONTENT.companions.axi.name, 'Axi')
})

// ---------------------------------------------------------------------------
// 61–65. 3C-09 雨前笋 / Rainbud Shoot（标准非稀有、15 分钟；数量断言随 3D-04 当前 v8 更新）
// ---------------------------------------------------------------------------

test('61. 3C-09 雨前笋定义、升级价格/前置、中英文定稿与全升级总价；旧六种不变', () => {
  assert.equal(SCHEMA_VERSION, 8)
  const crop = CROPS.rainbud
  assert.equal(Object.isFrozen(crop), true)
  assert.deepEqual(crop, {
    id: 'rainbud',
    name: '雨前笋',
    blurb: '雨还没落，笋尖先探出来；15 生长分钟就能收一茬，咬下去一口脆生生的春。',
    growMs: 15 * MIN,
    seedCost: 10,
    harvestGold: 34,
    unlockedByDefault: false,
  })
  assert.equal(Object.hasOwn(crop, 'rarity'), false, '雨前笋是标准作物：不得写 rarity 属性（包括 common）')
  assert.equal(crop.growMs, 900000)
  assert.equal(crop.harvestGold - crop.seedCost, 24)
  assert.equal(crop.blurb.includes('15 生长分钟'), true)
  assert.equal(/日|一轮|两轮/.test(crop.blurb), false)

  const upgrade = UPGRADES.find(item => item.id === 'rainbud')
  assert.ok(upgrade)
  assert.equal(Object.isFrozen(upgrade), true)
  assert.deepEqual(upgrade, {
    id: 'rainbud',
    kind: 'crop',
    name: '雨前笋种子',
    desc: '解锁雨前笋种子：15 生长分钟成熟，适合 15 分钟专注；更长的专注里每轮只收一茬。',
    costGold: 100,
    cropId: 'rainbud',
    requires: ['star'],
  })
  assert.equal(Object.hasOwn(upgrade, 'requiresDiscoveryId'), false)
  assert.equal(Object.hasOwn(upgrade, 'discoveriesRequired'), false)
  assert.equal(upgrade.requiresDiscoveryId, undefined)
  assert.equal(upgrade.discoveriesRequired, undefined)
  assert.equal(upgrade.desc.includes('15 生长分钟'), true)
  assert.equal(upgrade.desc.includes('适合 15 分钟专注'), true)
  assert.equal(upgrade.desc.includes('更长的专注里每轮只收一茬'), true)

  // EN 内容精确锁定
  assert.deepEqual(EN_CONTENT.crops.rainbud, {
    name: 'Rainbud Shoot',
    blurb: 'A crisp shoot that pokes up before the rain. 15 growth minutes to a clean, green crunch.',
  })
  assert.deepEqual(EN_CONTENT.upgrades.rainbud, {
    name: 'Rainbud Shoot Seeds',
    desc: 'Unlocks Rainbud Shoot seeds: 15 growth minutes to harvest, a fit for 15-minute focus. Longer focus sessions still harvest it only once.',
  })
  assert.equal(EN_CONTENT.crops.rainbud.blurb.includes('15 growth minutes'), true)
  assert.equal(EN_CONTENT.upgrades.rainbud.desc.includes('15 growth minutes'), true)
  assert.equal(EN_CONTENT.upgrades.rainbud.desc.includes('15-minute focus'), true)
  assert.equal(EN_CONTENT.upgrades.rainbud.desc.includes('Longer focus sessions still harvest it only once.'), true)

  // 计数、顺序与全升级总价
  assert.equal(Object.keys(CROPS).length, 7)
  assert.equal(CROP_ORDER.length, 7)
  assert.deepEqual([...CROP_ORDER], ['sprout', 'rainbud', 'radish', 'gold', 'berry', 'star', 'glowgrass'])
  assert.equal(UPGRADES.length, 27)
  assert.equal(UPGRADES.filter(item => item.kind === 'crop').length, 5)
  assert.equal(UPGRADES.reduce((sum, item) => sum + item.costGold, 0), 18180)
  assert.equal(UPGRADES.filter(item => item.id !== 'rainbud').reduce((sum, item) => sum + item.costGold, 0), 18080)
  assert.equal(UPGRADE_ORDER.indexOf('rainbud'), UPGRADE_ORDER.indexOf('glowgrass') + 1)
  assert.equal(UPGRADE_ORDER.indexOf('rainbud'), UPGRADE_ORDER.indexOf('windbell-valley') - 1)
  assert.equal(UPGRADE_ORDER.indexOf('glowgrass'), UPGRADE_ORDER.indexOf('berry') + 1)
  assert.equal(UPGRADE_ORDER.indexOf('windbell-valley'), UPGRADE_ORDER.indexOf('rainbud') + 1)

  // 旧六种作物：数值、文案、稀有度与顺序全部保持不变
  assert.deepEqual(CROPS.sprout, {
    id: 'sprout', name: '晨芽', blurb: '10 生长分钟就能成芽，清甜可口。',
    growMs: 10 * MIN, seedCost: 5, harvestGold: 12, unlockedByDefault: true,
  })
  assert.deepEqual(CROPS.gold, {
    id: 'gold', name: '金穗', blurb: '需要 25 生长分钟成熟的麦穗。',
    growMs: 25 * MIN, seedCost: 10, harvestGold: 32, unlockedByDefault: true,
  })
  assert.deepEqual(CROPS.star, {
    id: 'star', name: '星蓝花', blurb: '需要 50 生长分钟才开的星蓝花。',
    growMs: 50 * MIN, seedCost: 24, harvestGold: 85, unlockedByDefault: false,
  })
  assert.deepEqual(CROPS.radish, {
    id: 'radish', name: '白露萝', blurb: '需要 20 生长分钟就露出白肩膀的白露萝，脆生生带一点甜。',
    growMs: 20 * MIN, seedCost: 16, harvestGold: 52, unlockedByDefault: false,
  })
  assert.deepEqual(CROPS.berry, {
    id: 'berry', name: '山莓', blurb: '需要 35 生长分钟才红透的山莓，酸里带一点甜。',
    growMs: 35 * MIN, seedCost: 20, harvestGold: 90, unlockedByDefault: false,
  })
  assert.deepEqual(CROPS.glowgrass, {
    id: 'glowgrass', name: '夜光草', blurb: '需要 80 生长分钟才肯在夜里亮起来的夜光草。',
    growMs: 80 * MIN, seedCost: 40, harvestGold: 200, rarity: 'rare', unlockedByDefault: false,
  })
})

test('62. 3C-09 雨前笋解锁门槛（需星蓝花、100 金币、无发现门槛）、工具状态；未手动种植前不自动补种', () => {
  const state = fresh()
  assert.equal(upgradeView(state, 'rainbud').reason, 'prerequisite')
  assert.equal(upgradeView(state, 'rainbud').available, false)
  assert.equal(upgradeView(state, 'rainbud').missingGold, 0)
  assert.deepEqual(buyUpgrade(state, T0, 'rainbud'), { ok: false, error: 'upgrade-locked' })
  assert.equal(state.world.coins, 30)
  assert.equal(state.world.unlockedCrops.includes('rainbud'), false)

  state.world.coins = 1000
  assert.deepEqual(buyUpgrade(state, T0, 'star'), { ok: true })
  const view = upgradeView(state, 'rainbud')
  assert.equal(view.available, true)
  assert.equal(view.reason, null)
  assert.equal(view.missingGold, 0)
  assert.equal(view.requiredDiscoveryId, null)
  assert.deepEqual(buyUpgrade(state, T0, 'rainbud'), { ok: true })
  assert.equal(state.world.coins, 1000 - 120 - 100)
  assert.equal(state.world.coins, 780)
  assert.deepEqual(state.world.unlockedCrops, ['sprout', 'gold', 'star', 'rainbud'])
  assert.deepEqual(state.world.purchasedUpgrades, ['star', 'rainbud'])
  assert.deepEqual(state.world.discoveries, {}, '购买雨前笋不需要发现，也不赠送发现')
  assert.equal(upgradeView(state, 'rainbud').owned, true)
  assert.equal(upgradeView(state, 'rainbud').reason, 'owned')
  assert.deepEqual(buyUpgrade(state, T0, 'rainbud'), { ok: false, error: 'upgrade-owned' })
  assert.equal(state.world.coins, 780)

  // 仅解锁不会自动补种：尚无 lastCropId === 'rainbud' 的地块，2/3 号空地仍补晨芽。
  const preview = getStartPreview(state)
  assert.equal(preview.plantings.some(item => item.cropId === 'rainbud'), false)
  assert.deepEqual(preview.plantings, [
    { plotIndex: 2, cropId: 'sprout', seedCost: 5 },
    { plotIndex: 3, cropId: 'sprout', seedCost: 5 },
  ])

  // 只有 star 前置、没有指定发现门槛：金币差 1 与恰好 100 的边界
  const poor = fresh()
  poor.world.unlockedCrops.push('star')
  poor.world.coins = 99
  assert.equal(upgradeView(poor, 'rainbud').reason, 'insufficient-gold')
  assert.equal(upgradeView(poor, 'rainbud').missingGold, 1)
  assert.deepEqual(buyUpgrade(poor, T0, 'rainbud'), { ok: false, error: 'insufficient-gold' })
  assert.equal(poor.world.coins, 99)
  poor.world.coins = 100
  assert.equal(upgradeView(poor, 'rainbud').available, true)
  assert.deepEqual(buyUpgrade(poor, T0, 'rainbud'), { ok: true })
  assert.equal(poor.world.coins, 0)
  assert.equal(poor.world.unlockedCrops.includes('rainbud'), true)

  // 只读工具：仍是 12 键，unlockedCrops 可含 rainbud，发现总数 64（3D-04）
  const tool = getToolStatus(state, T0)
  assert.deepEqual(Object.keys(tool).sort(), [
    'coins', 'destination', 'elapsedSeconds', 'flow', 'journal', 'mode', 'paused',
    'plots', 'remainingSeconds', 'sessionExpired', 'unlockedCrops', 'unlockedDestinations',
  ])
  assert.deepEqual(tool.unlockedCrops, ['sprout', 'gold', 'star', 'rainbud'])
  assert.equal(tool.journal.total, 64)
  assert.equal(tool.journal.found, 0)
  const toolBefore = structuredClone(tool)
  assert.deepEqual(getToolStatus(state, T0), toolBefore)
})

test('63. 3C-09 雨前笋：锁定不可种、手动种植扣 10、15 分钟成熟、收获 34（净 24）、长专注只收一茬', () => {
  const locked = fresh()
  assert.deepEqual(plant(locked, T0, { plotIndex: 2, cropId: 'rainbud' }), { ok: false, error: 'crop-locked' })
  assert.equal(locked.world.coins, 30)
  assert.equal(locked.world.plots[2].cropId, null)

  const state = fresh()
  state.world.coins = 500
  assert.deepEqual(buyUpgrade(state, T0, 'star'), { ok: true })
  assert.deepEqual(buyUpgrade(state, T0, 'rainbud'), { ok: true })
  assert.deepEqual(updateSettings(state, { autoReplant: false }), { ok: true })
  assert.deepEqual(plant(state, T0, { plotIndex: 2, cropId: 'rainbud' }), { ok: true })
  assert.equal(state.world.coins, 500 - 120 - 100 - 10)
  assert.equal(state.world.coins, 270)
  assert.deepEqual(state.world.plots[2], { cropId: 'rainbud', growthMs: 0, lastCropId: 'rainbud' })

  assert.deepEqual(startFocus(state, T0, { minutes: 25 }), { ok: true, planted: 0 })
  settle(state, T0 + 5 * MIN)
  assert.equal(state.world.plots[2].growthMs, 5 * MIN)
  settle(state, T0 + 6 * MIN)
  assert.equal(state.world.plots[2].growthMs, 6 * MIN)
  assert.equal(state.world.plots[2].cropId, 'rainbud')
  settle(state, T0 + 15 * MIN)
  assert.equal(state.world.plots[2].growthMs, 15 * MIN)
  assert.equal(state.world.plots[2].growthMs, CROPS.rainbud.growMs)
  assert.equal(state.world.plots[2].cropId, 'rainbud', '专注进行中即使成熟也不收割')
  assert.equal(state.history.length, 0)
  settle(state, T0 + 25 * MIN)

  const entry = state.history[0]
  const event = focusEvent(state)
  assert.equal(entry.status, 'completed')
  assert.equal(entry.focusedMs, 25 * MIN)
  assert.equal(entry.harvestGold, 24 + 34)
  assert.deepEqual(entry.harvest, [
    { cropId: 'sprout', name: '晨芽', count: 2, gold: 24 },
    { cropId: 'rainbud', name: '雨前笋', count: 1, gold: 34 },
  ])
  assert.equal(event.harvestGold, 58)
  assert.deepEqual(event.harvest, entry.harvest)
  assert.deepEqual(state.world.plots[2], { cropId: null, growthMs: 0, lastCropId: 'rainbud' })
  assert.equal(state.world.plots[2].lastCropId, 'rainbud')
  assert.equal(state.world.stats.totalHarvestGold, 58)
  assert.equal(state.world.stats.completedFocusCount, 1)
  assert.equal(state.world.coins, 270 + 58 + entry.duplicateGold)
  assert.equal(entry.harvest.find(item => item.cropId === 'rainbud').gold - CROPS.rainbud.seedCost, 24)

  // 50 分钟长专注：15 分钟即成熟封顶，但只在结束时收一次 34。
  const long = fresh()
  long.world.coins = 300
  long.world.unlockedCrops.push('rainbud')
  assert.deepEqual(updateSettings(long, { autoReplant: false }), { ok: true })
  assert.deepEqual(plant(long, T0, { plotIndex: 2, cropId: 'rainbud' }), { ok: true })
  assert.deepEqual(startFocus(long, T0, { minutes: 50 }), { ok: true, planted: 0 })
  settle(long, T0 + 20 * MIN)
  assert.equal(long.world.plots[2].cropId, 'rainbud')
  assert.equal(long.world.plots[2].growthMs, CROPS.rainbud.growMs)
  assert.equal(long.history.length, 0)
  settle(long, T0 + 50 * MIN)
  assert.equal(long.history.length, 1)
  assert.deepEqual(
    long.history[0].harvest.filter(item => item.cropId === 'rainbud'),
    [{ cropId: 'rainbud', name: '雨前笋', count: 1, gold: 34 }],
  )
  assert.equal(long.history[0].harvest.find(item => item.cropId === 'rainbud').count, 1)
  assert.equal(long.world.plots[2].cropId, null)
  assert.equal(long.world.plots[2].lastCropId, 'rainbud')
  assert.equal(long.world.stats.totalHarvestGold, 58)
})

test('64. 3C-09 标准自动补种：手动种过才补雨前笋；autoSeedRare 开关无差别；锁定/缺钱/off 回退', () => {
  const base = fresh()
  base.world.coins = 500
  assert.deepEqual(buyUpgrade(base, T0, 'star'), { ok: true })
  assert.deepEqual(buyUpgrade(base, T0, 'rainbud'), { ok: true })
  assert.deepEqual(updateSettings(base, { autoReplant: false }), { ok: true })
  assert.deepEqual(plant(base, T0, { plotIndex: 2, cropId: 'rainbud' }), { ok: true })
  assert.deepEqual(startFocus(base, T0, { minutes: 25 }), { ok: true, planted: 0 })
  settle(base, T0 + 25 * MIN)
  assert.deepEqual(skipBreak(base, T0 + 25 * MIN), { ok: true })
  assert.equal(base.session, null)
  assert.deepEqual(base.world.plots.slice(0, 4).map(plot => plot.lastCropId), ['sprout', 'sprout', 'rainbud', null])
  assert.equal(base.world.plots.slice(0, 4).every(plot => plot.cropId === null), true)
  assert.deepEqual(updateSettings(base, { autoReplant: true }), { ok: true })

  const coinsBefore = base.world.coins
  const beforePreview = structuredClone(base)
  const preview = getStartPreview(base)
  assert.deepEqual(base, beforePreview, 'getStartPreview 必须只读')
  assert.equal(preview.enabled, true)
  assert.deepEqual(preview.plantings, [
    { plotIndex: 0, cropId: 'sprout', seedCost: 5 },
    { plotIndex: 1, cropId: 'sprout', seedCost: 5 },
    { plotIndex: 2, cropId: 'rainbud', seedCost: 10 },
    { plotIndex: 3, cropId: 'sprout', seedCost: 5 },
  ])
  assert.equal(preview.count, 4)
  assert.equal(preview.costGold, 25)
  assert.deepEqual(preview.skipped, [])
  assert.deepEqual(preview.rareFallbacks, [], '标准作物雨前笋绝不进入 rareFallbacks')
  assert.equal(preview.remainingGold, coinsBefore - 25)

  // autoSeedRare false/true 对雨前笋完全一致
  for (const autoSeedRare of [false, true]) {
    const variant = structuredClone(base)
    assert.deepEqual(updateSettings(variant, { autoSeedRare }), { ok: true })
    assert.deepEqual(getStartPreview(variant), preview, `autoSeedRare=${autoSeedRare} 时预览应一致`)
    assert.deepEqual(startFocus(variant, T0 + 25 * MIN, { minutes: 25 }), { ok: true, planted: 4 })
    assert.equal(variant.world.coins, coinsBefore - 25)
    assert.deepEqual(variant.world.plots.slice(0, 4).map(plot => plot.cropId), ['sprout', 'sprout', 'rainbud', 'sprout'])
    assert.deepEqual(variant.world.plots.slice(0, 4).map(plot => plot.lastCropId), ['sprout', 'sprout', 'rainbud', 'sprout'])
    assert.deepEqual(variant.world.plots.slice(0, 4).map(plot => plot.growthMs), [0, 0, 0, 0])
  }

  // 未解锁的候选（含旧档手动改写）回退晨芽，不进入 rareFallbacks
  const lockedCandidate = structuredClone(base)
  lockedCandidate.world.unlockedCrops = lockedCandidate.world.unlockedCrops.filter(id => id !== 'rainbud')
  const lockedPreview = getStartPreview(lockedCandidate)
  assert.deepEqual(lockedPreview.plantings[2], { plotIndex: 2, cropId: 'sprout', seedCost: 5 })
  assert.equal(lockedPreview.plantings.every(item => item.cropId === 'sprout'), true)
  assert.equal(lockedPreview.costGold, 20)
  assert.deepEqual(lockedPreview.rareFallbacks, [])

  // 金币不足：雨前笋以真实 id 进入 skipped，地块保持空，开盘后不扣款不种植
  const poor = structuredClone(base)
  poor.world.coins = 7
  for (const index of [0, 1, 3]) poor.world.plots[index].cropId = 'sprout'
  const poorPreview = getStartPreview(poor)
  assert.deepEqual(poorPreview.plantings, [])
  assert.equal(poorPreview.count, 0)
  assert.equal(poorPreview.costGold, 0)
  assert.deepEqual(poorPreview.skipped, [{ plotIndex: 2, cropId: 'rainbud', seedCost: 10 }])
  assert.deepEqual(poorPreview.rareFallbacks, [])
  assert.equal(poorPreview.remainingGold, 7)
  const poorPlotsBefore = structuredClone(poor.world.plots)
  assert.deepEqual(startFocus(poor, T0 + 25 * MIN, { minutes: 25 }), { ok: true, planted: 0 })
  assert.equal(poor.world.coins, 7)
  assert.equal(poor.world.plots[2].cropId, null)
  assert.equal(poor.world.plots[2].lastCropId, 'rainbud')
  assert.deepEqual(poor.world.plots[0], poorPlotsBefore[0])
  assert.deepEqual(poor.world.plots[1], poorPlotsBefore[1])
  assert.deepEqual(poor.world.plots[3], poorPlotsBefore[3])

  // autoReplant 关闭：不自动补种，画面/金币保持不变
  const off = structuredClone(base)
  assert.deepEqual(updateSettings(off, { autoReplant: false }), { ok: true })
  const offPreview = getStartPreview(off)
  assert.equal(offPreview.enabled, false)
  assert.equal(offPreview.count, 0)
  assert.deepEqual(offPreview.plantings, [])
  assert.deepEqual(offPreview.skipped, [])
  assert.deepEqual(offPreview.rareFallbacks, [])
  assert.equal(offPreview.remainingGold, off.world.coins)
  assert.deepEqual(startFocus(off, T0 + 25 * MIN, { minutes: 25 }), { ok: true, planted: 0 })
  assert.equal(off.world.coins, coinsBefore)
  assert.equal(off.world.plots[2].cropId, null)
})

test('65. 3C-09 雨前笋生长倍率：空闲/休息 ×0.25、专注 ×1、暂停冻结', () => {
  const state = fresh()
  state.world.coins = 200
  state.world.unlockedCrops.push('rainbud')
  assert.deepEqual(updateSettings(state, { autoReplant: false }), { ok: true })
  assert.deepEqual(plant(state, T0, { plotIndex: 2, cropId: 'rainbud' }), { ok: true })

  // 空闲 4 分钟 → 生长 1 分钟（×0.25）
  settle(state, T0 + 4 * MIN)
  assert.equal(state.world.plots[2].growthMs, 1 * MIN)

  // 5 分钟专注：专注 ×1；暂停期间冻结；结束后休息 ×0.25
  assert.deepEqual(startFocus(state, T0 + 4 * MIN, { minutes: 5 }), { ok: true, planted: 0 })
  settle(state, T0 + 6 * MIN)
  assert.equal(state.world.plots[2].growthMs, 3 * MIN)
  assert.equal(state.world.plots[2].cropId, 'rainbud')
  assert.deepEqual(pauseFocus(state, T0 + 6 * MIN), { ok: true, changed: true })
  settle(state, T0 + 20 * MIN)
  assert.equal(state.world.plots[2].growthMs, 3 * MIN, '暂停中不生长')
  assert.deepEqual(resumeFocus(state, T0 + 20 * MIN), { ok: true, changed: true })
  settle(state, T0 + 23 * MIN)
  assert.equal(state.session?.kind, 'break')
  assert.equal(state.world.plots[2].growthMs, 6 * MIN)
  assert.equal(state.world.plots[2].cropId, 'rainbud')
  assert.equal(state.history[0].status, 'completed')
  assert.equal(state.history[0].harvestGold, 0)

  // 5 分钟休息（×0.25）→ +1.25 分钟，总 7.25 分钟；仍未成熟
  settle(state, T0 + 28 * MIN)
  assert.equal(state.session, null)
  assert.equal(state.world.plots[2].growthMs, 7.25 * MIN)
  assert.equal(state.world.plots[2].cropId, 'rainbud')
})

// ---------------------------------------------------------------------------
// 66–67. 3C-12 暖泉坳 / Ember Spring 数据、文案与路线门槛（v7 冻结；当前 v8 只扩展后续内容）
// ---------------------------------------------------------------------------

test('66. 3C-12 Ember Spring 内容：8 条发现中英文定稿、稀有度 01–06 common / 07–08 rare、无 companionId、无禁用词与剧透', () => {
  const ids = [
    'ember-spring-01',
    'ember-spring-02',
    'ember-spring-03',
    'ember-spring-04',
    'ember-spring-05',
    'ember-spring-06',
    'ember-spring-07',
    'ember-spring-08',
  ]
  const zhTitles = [
    '白气先到',
    '不结冰的小池',
    '石缝里的暖',
    '旧木勺',
    '水汽写的字',
    '地底的雨声',
    '暖处的花',
    '烘暖的翅膀',
  ]
  const enTitles = [
    'The Steam Arrives First',
    'The Pool That Never Freezes',
    'Warmth in the Seams',
    'The Old Ladle',
    'Written in Steam',
    'Rain Underground',
    'The Warm-Place Flower',
    'Warm Wings',
  ]
  const zhBodies = [
    '还没看见水，先看见白气。山坳的口子窄，云舟刚贴着岩壁转进去，一线白气就迎面漫过来，带着暖石头的味道。灯笼的玻璃上蒙了一层水汽，那点星光晕成软软的一团；云舟往前飞了一点，白气后面，隐约传来细细的水声。',
    '山坳深处有一口圆圆的小池，池水清得能看见底下每一粒石子。池沿结着一圈薄霜，白白的，界线分明；霜只停在石头边缘，再往里一寸也不肯走。池水却是温的，连一丝冰也没有，白气贴着水面慢慢升起来。云舟沿着池沿飞了半圈，云翼尖擦过的地方，霜化了一小片，露出底下温润的石色。',
    '背风的大石上还留着最后一点残雪，藏在石缝的阴影里，要化不化。云舟落下去，把一侧云翼轻轻搭在石面上。石头是暖的，那股暖从石缝里透上来，顺着云翼慢慢爬开；贴着石的雪先化了，变成一小汪清水，沿着石缝往下渗，缝口还冒起一缕几乎看不见的白气。',
    '池边一块平整的暖石上，搁着一把旧木勺。勺口被水磨得圆润，勺柄上有一道浅浅的握痕，木头叫热气熏得发红。云舟落低了些，绕着它看了半圈：四周静悄悄的，只有勺底存着一小汪水，还映着慢慢升起的白气。像是有人在这里舀过水、歇过脚，又把木勺轻轻放回原处，走了很久了。',
    '池子对面的冷石板上，水汽慢慢聚成一道弯曲的白痕，像一个字，又像一条没流完的小溪。云舟凑近去看，还没看清，下一缕热气就漫了上来，把白痕润湿、拉长，重新化成一粒粒水珠，顺着石面滑走了。这里没有留下什么；字是水汽写的，水汽自己又把它收了回去。',
    '低处的石池比别处都小，水面上却一直冒着一串串细小的气泡。气泡升到池面就碎了，发出淅淅沥沥的轻响，像一场雨隔着厚厚的石头，在很深的地方下着。云舟贴着池沿停下来，听了好一会儿；池水是温的，那雨声却凉丝丝的，仿佛地底的暖一路走来，走得太远，听起来就成了雨。',
    '白气最浓的池沿上，从发烫的石缝里探出几朵淡色的小花。花瓣薄得透光，几乎是奶白的，花心却有一点暖橘；石沿外面还结着霜，它们却像不知道冷，一朵挨着一朵，开得不慌不忙。云舟把鼻尖轻轻凑过去，花心回了一点暖，花瓣上的水汽颤了颤，没有落下来。',
    '山坳最深处有一块大石，被地底的暖意烘得温热，石面又宽又平。云舟飞过去，慢慢收拢云翼，又在石面上松松地摊开，让暖意从腹部一寸寸漫上来。灯笼放在身旁，光收得很低，只照亮石面一小圈；眼睛半合着，白气从鼻尖前缓缓升起，又散开。这一回它哪里也不急着去——山坳把它拢在怀里，它也安安静静地，在这里暖着。',
  ]
  const enBodies = [
    'Before the water came into view, there was steam in the air. The mouth of the hollow was narrow; Yunzhou had only just slipped in along the rock wall when a pale thread of steam drifted across its path, carrying the smell of warm stone. A thin veil of moisture gathered on the lantern glass, and the starlight inside softened into a small round blur. Yunzhou drifted a little further in; behind the steam, a fine trickle of water could be heard.',
    'Deep in the hollow lay a small, round pool, so clear that every pebble on its floor showed. A thin ring of frost hugged the rim, white and sharply drawn; it went no farther than the stone’s edge. Just inside the rim, the water was warm, without a trace of ice, and steam rose slowly along the surface. Yunzhou flew half a circle along the rim; where a cloud wing tip brushed the stone, the frost gave way and showed the warm color beneath.',
    'On the big leeward boulder, a last scrap of snow still lingered in the shade of a crack, half unwilling to melt. Yunzhou settled and laid one cloud wing gently against the stone. The rock was warm; the warmth seeped up through the seam and crept slowly along the wing. Where it touched, the snow nearest the stone melted first, turning into a small pool of clear water that trickled down into the crack, and a thread of steam rose from the seam, so faint it was almost invisible.',
    'On a flat, warm stone beside the pool rested an old wooden ladle. Its bowl was worn round by water, its handle carried a shallow dent where a grip had held it, and the wood was flushed red by the steam. Yunzhou dropped lower and circled halfway around it: all was quiet, with no voices anywhere, only a little water left in the bowl, still holding the reflection of the rising steam. Someone had once scooped from the pool and rested here, then set the ladle back down and gone — a long while ago.',
    'On the cold slab across the pool, the steam slowly gathered into a crooked white mark, like a written character, like a little stream that had not finished running. Yunzhou leaned closer, but before its shape could settle, the next breath of warmth drifted over, moistened the mark, stretched it longer, and turned it back into beads of water that slid down the stone. Nothing was left behind; the steam had written it, and the steam had taken it back.',
    'The low pool was smaller than the others, yet a steady string of tiny bubbles kept rising through it. Each bubble broke at the surface with a soft patter, like rain falling far below thick stone. Yunzhou settled by the rim and listened for a long while; the water was warm, but the rain-sound was cool, as if the warmth from deep underground had come so far to get here that it arrived sounding like rain.',
    'At the rim where the steam rose thickest, a few pale flowers leaned out of a hot crack in the stone. Their petals were thin enough to let light through, almost cream, with a speck of warm orange at each heart; frost still ringed the stone outside, but the flowers seemed not to know the cold — heads close together, opening in no hurry. Yunzhou brought a nose gently near, and the hearts gave back a little warmth; the dewdrops on the petals trembled, but did not fall.',
    'Deep in the hollow lay a broad, flat slab, warmed through by the ground beneath. Yunzhou flew down and slowly folded its cloud wings in, then let them loosen and spread across the stone, so the warmth could creep up through its belly, inch by inch. The lantern came to rest beside it with its light turned low, just enough to hold a small ring of stone. Eyes half closed, Yunzhou let the pale steam rise past its nose and drift away. This time it was in no hurry to go anywhere; the hollow held it close, and it stayed there, quiet and warm.',
  ]
  // 追加在旧 32 条之后，顺序固定（3D-04 起后面再接 24 条，总数 64）。
  assert.deepEqual(DISCOVERIES.slice(32, 40).map(item => item.id), ids)
  assert.equal(DISCOVERIES.length, 64)
  assert.equal(ids.length, 8)
  assert.equal(new Set(ids).size, 8)

  for (const [index, id] of ids.entries()) {
    const zh = DISCOVERIES.find(item => item.id === id)
    assert.ok(zh, `暖泉坳发现应存在：${id}`)
    assert.deepEqual(Object.keys(zh).sort(), ['art', 'destinationId', 'id', 'rarity', 'text', 'title'])
    assert.equal(zh.destinationId, 'ember-spring')
    assert.equal(zh.art, `discovery-ember-0${index + 1}.svg`)
    assert.equal(zh.title, zhTitles[index])
    assert.equal(zh.text, zhBodies[index])
    assert.equal(zh.rarity, index < 6 ? 'common' : 'rare')
    assert.equal(Object.hasOwn(zh, 'companionId'), false)
    const en = EN_CONTENT.discoveries[id]
    assert.ok(en, `暖泉坳英文应存在：${id}`)
    assert.equal(en.title, enTitles[index])
    assert.equal(en.text, enBodies[index])
  }

  // 稀有发现 07/08 的标题与英文名锁定（相交旧版命名模式 06/08 不同）。
  assert.deepEqual(
    DISCOVERIES.filter(item => item.destinationId === 'ember-spring' && item.rarity === 'rare').map(item => item.id),
    ['ember-spring-07', 'ember-spring-08'],
  )
  assert.equal(DISCOVERIES.find(item => item.id === 'ember-spring-07').title, '暖处的花')
  assert.equal(DISCOVERIES.find(item => item.id === 'ember-spring-08').title, '烘暖的翅膀')
  assert.equal(EN_CONTENT.discoveries['ember-spring-07'].title, 'The Warm-Place Flower')
  assert.equal(EN_CONTENT.discoveries['ember-spring-08'].title, 'Warm Wings')

  // 新文案不沿用旧 24 条的"旅者/traveler"口吻。
  for (const body of zhBodies) assert.doesNotMatch(body, /旅者|旅行者/)
  for (const body of enBodies) assert.doesNotMatch(body, /traveler|traveller/i)
  for (const title of [...zhTitles, ...enTitles]) assert.doesNotMatch(title, /旅者|traveler/i)

  // 无 Axi / Mail / Wickholm / keeper / 灯塔 / 信件 等剧透词；Ember 路线可在 wickholm-cape-08 之前到达。
  const allZh = [...zhTitles, ...zhBodies]
  const allEn = [...enTitles, ...enBodies]
  for (const word of ['阿汐', '信', '邮', '灯塔', '守灯', '风铃', '风车', '萤火', '沼泽', '蕨', '橡果', '蘑菇', '苔', '路标', '月亮', '温泉', '客栈', '旅馆', '猴子', '毛巾', '水桶', '春', '秋', '冬', '夏']) {
    assert.equal(allZh.some(text => text.includes(word)), false, `Ember 文案不应含禁用词：${word}`)
  }
  for (const re of [/Axi\b/, /\bletters?\b/i, /\bmail\b/i, /postbox/i, /postcard/i, /envelope/i, /\bstamp/i, /\bpen\b/i, /\bink\b/i, /lighthouse/i, /keeper/i, /\blamp\b/i, /wind ?chime/i, /windmill/i, /pinwheel/i, /firefl/i, /marsh/i, /fern/i, /acorn/i, /mushroom/i, /moss/i, /signpost/i, /\bmoon\b/i, /onsen/i, /\binn\b/i, /monkey/i, /towel/i, /bucket/i, /\bwinter\b/i, /\bautumn\b/i, /\bsummer\b/i]) {
    assert.equal(allEn.some(text => re.test(text)), false, `Ember 文案不应命中禁用词：${re}`)
  }
  for (const text of [...zhBodies, ...enBodies]) {
    assert.doesNotMatch(text, /[0-9０-９]/, 'Ember 正文不写数字')
    assert.doesNotMatch(text, /[!！]/, 'Ember 正文不用感叹号')
  }

  // 暖泉坳 8 条全部有 art、8 条不同；任何 companionId 仍只有 wickholm-cape-08。
  const emberArt = DISCOVERIES.filter(item => item.destinationId === 'ember-spring').map(item => item.art)
  assert.equal(new Set(emberArt).size, 8)
  for (let index = 0; index < 8; index += 1) assert.equal(emberArt[index], `discovery-ember-0${index + 1}.svg`)
  assert.deepEqual(DISCOVERIES.filter(item => item.companionId).map(item => item.id), ['wickholm-cape-08'])

  // 目的地记录：全部 G0 锁定字段；追加在 wickholm-cape 之后。
  assert.deepEqual(Object.keys(DESTINATIONS['ember-spring']).sort(), ['art', 'blurb', 'id', 'name', 'rareChance', 'unlockedByDefault'])
  assert.deepEqual({ ...DESTINATIONS['ember-spring'] }, {
    id: 'ember-spring',
    name: '暖泉坳',
    blurb: '山坳里留着一片暖：石池上白气缓缓升腾，霜只结在池沿。',
    rareChance: 0.56,
    unlockedByDefault: false,
    art: 'region-ember-spring.svg',
  })
  assert.equal(DESTINATION_ORDER.indexOf('ember-spring'), DESTINATION_ORDER.indexOf('wickholm-cape') + 1)
  assert.equal(DESTINATION_ORDER[4], 'ember-spring')
  assert.deepEqual([...DESTINATION_ORDER].slice(0, 4), ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape'])
  // 旧五区 rareChance 阶梯：0.18 / 0.30 / 0.42 / 0.50 → 0.56；仍 > 0 且 < 1。
  assert.deepEqual(DESTINATION_ORDER.slice(0, 5).map(id => DESTINATIONS[id].rareChance), [0.18, 0.3, 0.42, 0.5, 0.56])
  assert.equal(EN_CONTENT.destinations['ember-spring'].name, 'Ember Spring')
  assert.equal(
    EN_CONTENT.destinations['ember-spring'].blurb,
    'A sheltered hollow where the ground still holds warmth: pale steam rises from stone pools, and frost gathers only at the rim.',
  )

  // 新路线中英锁定；无稀有门槛（Candidate A），没有 requiresDiscoveryId 属性。
  const route = UPGRADES.find(item => item.id === 'ember-spring')
  assert.deepEqual(Object.keys(route).sort(), ['costGold', 'desc', 'destinationId', 'discoveriesRequired', 'id', 'kind', 'name', 'requires'])
  assert.equal(route.kind, 'destination')
  assert.equal(route.name, '暖泉坳路线')
  assert.equal(route.desc, '收集 28 个独特发现后，循着石缝里透出的暖意，云舟可以前往暖泉坳。')
  assert.equal(route.costGold, 440)
  assert.equal(route.discoveriesRequired, 28)
  assert.deepEqual([...route.requires], ['wickholm-cape'])
  assert.equal(route.destinationId, 'ember-spring')
  assert.equal(Object.hasOwn(route, 'requiresDiscoveryId'), false)
  assert.equal(EN_CONTENT.upgrades['ember-spring'].name, 'Ember Spring Route')
  assert.equal(
    EN_CONTENT.upgrades['ember-spring'].desc,
    'With 28 unique discoveries gathered, Yunzhou can follow the warmth rising from the seams and set out for Ember Spring.',
  )
})

test('67. 3C-12 暖泉坳路线门槛：前置 → 28 个独特发现 → 440 金币；无 requiresDiscoveryId，不依赖 wickholm-cape-08/Mail；购买后可选可飞', () => {
  const route = 'ember-spring'

  // 1) 初始：缺前置 → prerequisite；仍如实给出真实缺口 28（不是 0）。
  const initial = fresh()
  initial.world.coins = 10_000
  const initialView = upgradeView(initial, route)
  assert.equal(initialView.kind, 'destination')
  assert.equal(initialView.available, false)
  assert.equal(initialView.reason, 'prerequisite')
  assert.equal(initialView.missingGold, 0)
  assert.equal(initialView.missingDiscoveries, 28)
  assert.equal(initialView.requiredDiscoveryId, null)
  assert.equal(Object.hasOwn(initialView, 'requiresDiscoveryId'), false)
  assert.deepEqual(buyUpgrade(initial, T0, route), { ok: false, error: 'upgrade-locked' })
  assert.equal(initial.world.coins, 10_000)
  assert.equal(initial.world.unlockedDestinations.includes(route), false)

  // 2) 前置齐但 0 发现：因无稀有门槛，跳过 discovery-required，直接 insufficient-discoveries（真实缺口 28）。
  const noFinds = fresh()
  noFinds.world.coins = 30
  noFinds.world.unlockedDestinations.push('windbell-valley', 'firefly-marsh', 'wickholm-cape')
  noFinds.world.purchasedUpgrades.push('windbell-valley', 'firefly-marsh', 'wickholm-cape')
  const noFindsView = upgradeView(noFinds, route)
  assert.equal(noFindsView.reason, 'insufficient-discoveries')
  assert.equal(noFindsView.missingDiscoveries, 28)
  assert.equal(noFindsView.missingGold, 410)
  assert.deepEqual(buyUpgrade(noFinds, T0, route), { ok: false, error: 'insufficient-discoveries' })
  assert.equal(noFinds.world.coins, 30)
  assert.equal(noFinds.world.unlockedDestinations.includes(route), false)

  // 3) 前置 + 27 条发现 + 足够金币：仍缺 1 条；缺口 = 28 − 27。
  const almost = fresh()
  almost.world.coins = 10_000
  almost.world.unlockedDestinations.push('windbell-valley', 'firefly-marsh', 'wickholm-cape')
  almost.world.purchasedUpgrades.push('windbell-valley', 'firefly-marsh', 'wickholm-cape')
  seedDiscoveries(almost, 8, 'near-forest', T0)
  seedDiscoveries(almost, 8, 'windbell-valley', T0)
  seedDiscoveries(almost, 8, 'firefly-marsh', T0)
  seedDiscoveries(almost, 3, 'wickholm-cape', T0)
  assert.equal(getUniqueDiscoveryCount(almost), 27)
  const almostView = upgradeView(almost, route)
  assert.equal(almostView.reason, 'insufficient-discoveries')
  assert.equal(almostView.missingDiscoveries, 1)
  assert.equal(almostView.missingGold, 0)
  assert.deepEqual(buyUpgrade(almost, T0, route), { ok: false, error: 'insufficient-discoveries' })
  almost.world.discoveries['wickholm-cape-04'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(getUniqueDiscoveryCount(almost), 28)

  // 4) 28 条 + 439 金币：只剩 1 金币门槛 → insufficient-gold。
  almost.world.coins = 439
  const poorView = upgradeView(almost, route)
  assert.equal(poorView.reason, 'insufficient-gold')
  assert.equal(poorView.missingGold, 1)
  assert.equal(poorView.missingDiscoveries, 0)
  assert.equal(poorView.requiredDiscoveryId, null)
  assert.deepEqual(buyUpgrade(almost, T0, route), { ok: false, error: 'insufficient-gold' })
  assert.equal(almost.world.coins, 439)

  // 5) 恰好 440 金币 + 28 条发现（未收 wickholm-cape-08、Mail 仍锁定）+ 前置 → 可购买。
  assert.equal(almost.world.discoveries['wickholm-cape-08'], undefined)
  assert.equal(getMailView(almost, T0).unlocked, false)
  almost.world.coins = 440
  const readyView = upgradeView(almost, route)
  assert.equal(readyView.available, true)
  assert.equal(readyView.reason, null)
  assert.equal(readyView.missingGold, 0)
  assert.equal(readyView.missingDiscoveries, 0)
  assert.equal(readyView.requiredDiscoveryId, null)
  assert.deepEqual(buyUpgrade(almost, T0, route), { ok: true })
  assert.equal(almost.world.coins, 0)
  assert.ok(almost.world.unlockedDestinations.includes(route))
  assert.ok(almost.world.purchasedUpgrades.includes(route))
  // 购买 Ember 路线不授予任何发现、不改变 Mail、不要求 08。
  assert.equal(almost.world.discoveries['wickholm-cape-08'], undefined)
  assert.equal(getMailView(almost, T0).unlocked, false)
  assert.deepEqual(almost.mail, { replies: [], nextReplyAt: null })
  const ownedView = upgradeView(almost, route)
  assert.equal(ownedView.owned, true)
  assert.equal(ownedView.available, false)
  assert.equal(ownedView.reason, 'owned')
  assert.deepEqual(buyUpgrade(almost, T0, route), { ok: false, error: 'upgrade-owned' })
  assert.equal(almost.world.coins, 0)

  // 6) 购买前不可选 Ember；购买后可开始专注，结算出来的新发现只来自 Ember 池（只可能补 4 条旧 28 之后的 Ember 卡或重复）。
  const locked = fresh()
  assert.deepEqual(startFocus(locked, T0, { destinationId: route }), { ok: false, error: 'destination-locked' })
  almost.world.coins = 10 // 购买后留一点种子钱，让两块空地自动补种晨芽
  assert.deepEqual(startFocus(almost, T0, { minutes: 25, destinationId: route }), { ok: true, planted: 2 })
  assert.equal(almost.session.destinationId, route)
  assert.equal(almost.expedition.destinationId, route)
  assert.equal(almost.world.lastDestinationId, route)
  settle(almost, T0 + 25 * MIN)
  const entry = almost.history[0]
  const event = focusEvent(almost)
  assert.equal(entry.destinationId, route)
  assert.equal(event.destinationId, route)
  assert.equal(event.destinationName, '暖泉坳')
  assert.ok(entry.discoveries.length >= 1 && entry.discoveries.length <= 2)
  for (const item of entry.discoveries) {
    assert.ok(item.id.startsWith('ember-spring-'), `只应来自 Ember 池：${item.id}`)
  }
  for (const item of event.discoveries) assert.ok(item.rarity === 'common' || item.rarity === 'rare')
})

test('N1-A getUpgradeSeedPreview：只读预演买后种金，按现有空地/稀有续种规则返回紧凑缺口', () => {
  // The reported natural path after three 25-minute sprout rounds: 124 coins,
  // four empty plots that last grew sprouts. Buying Star-Blue for 120 leaves 4.
  const state = createInitialState(T0)
  state.world.coins = 124
  for (let index = 0; index < 4; index += 1) {
    state.world.plots[index] = { cropId: null, growthMs: 0, lastCropId: 'sprout' }
  }
  const before = structuredClone(state)
  const star = getUpgradeSeedPreview(state, 'star')
  assert.equal(star.enabled, true)
  assert.equal(star.coinsAfter, 4)
  assert.equal(star.count, 0)
  assert.equal(star.costGold, 0)
  assert.equal(star.skippedCount, 4)
  assert.equal(star.rareFallbackCount, 0)
  assert.equal(star.remainingGold, 4)
  assert.deepEqual(state, before, 'getUpgradeSeedPreview 不应修改状态')
  assert.deepEqual(getUpgradeSeedPreview(state, 'not-an-upgrade'), null)

  // A plot purchase also adds its own empty, default-sprout slot to the preview.
  const plotState = createInitialState(T0)
  plotState.world.coins = 160
  plotState.world.purchasedUpgrades = ['plot-5']
  plotState.world.plotCount = 5
  plotState.world.unlockedCrops = ['sprout', 'gold']
  const plotPreview = getUpgradeSeedPreview(plotState, 'plot-6')
  assert.equal(plotPreview.coinsAfter, 0)
  assert.equal(plotPreview.skippedCount, 4, 'three already-empty plots + the new sixth plot; two preplanted sprouts need no seed')
  assert.equal(plotPreview.count, 0)
  assert.deepEqual(plotState, (() => {
    const expected = createInitialState(T0)
    expected.world.coins = 160
    expected.world.purchasedUpgrades = ['plot-5']
    expected.world.plotCount = 5
    expected.world.unlockedCrops = ['sprout', 'gold']
    expected.onboardingDone = false
    return expected
  })(), 'plot preview must not mutate the state')

  // Auto-seed rare switches the cost/skip forecast without touching settings.
  const rare = createInitialState(T0)
  rare.world.coins = 200
  rare.world.unlockedCrops = ['sprout', 'gold', 'glowgrass']
  rare.world.plotCount = 4
  for (let index = 0; index < 4; index += 1) {
    rare.world.plots[index] = { cropId: null, growthMs: 0, lastCropId: 'glowgrass' }
  }
  rare.settings.autoSeedRare = false
  const rareOff = getUpgradeSeedPreview(rare, 'windbell-valley') // costs 80; 120 remains
  assert.equal(rareOff.coinsAfter, 120)
  assert.equal(rareOff.count, 4)
  assert.equal(rareOff.costGold, 20)
  assert.equal(rareOff.skippedCount, 0)
  rare.settings.autoSeedRare = true
  const rareOn = getUpgradeSeedPreview(rare, 'windbell-valley')
  assert.equal(rareOn.coinsAfter, 120)
  assert.equal(rareOn.count, 3)
  assert.equal(rareOn.costGold, 120)
  assert.equal(rareOn.skippedCount, 1)
  assert.equal(rare.settings.autoSeedRare, true)
  rare.settings.autoReplant = false
  const off = getUpgradeSeedPreview(rare, 'windbell-valley')
  assert.equal(off.enabled, false)
  assert.equal(off.count, 0)
  assert.equal(off.skippedCount, 0)

  // Snapshot carries compact previews for all 25 upgrades, without state writes.
  const snap = getClientSnapshot(createInitialState(T0), T0)
  assert.deepEqual(Object.keys(snap.derived.upgradeSeedPreviews), [...UPGRADE_ORDER])
  assert.equal(snap.derived.upgradeSeedPreviews.star.coinsAfter, 0)
  assert.equal(snap.derived.upgradeSeedPreviews.star.skippedCount, 2)
  assert.equal(Object.hasOwn(snap.derived.upgradeSeedPreviews.star, 'plantings'), false)
})

// === 3D-04 engine tests (schema v8 / Saltmirror Flats / Highmoor) ===

test('68. 3D-04 盐镜原：12 条发现中英文逐字锁定（9 普通 + 3 稀有）、art 短名、无额外字段、目的地字段', () => {
  const ids = [
    "saltmirror-flats-01",
    "saltmirror-flats-02",
    "saltmirror-flats-03",
    "saltmirror-flats-04",
    "saltmirror-flats-05",
    "saltmirror-flats-06",
    "saltmirror-flats-07",
    "saltmirror-flats-08",
    "saltmirror-flats-09",
    "saltmirror-flats-10",
    "saltmirror-flats-11",
    "saltmirror-flats-12"
  ]
  const zhTitles = [
    "天空在脚下",
    "盐花",
    "正午的白",
    "薄壳下的水",
    "盐工的旧耙",
    "盐浪",
    "雨停以后",
    "鸟留在盐上的字",
    "镜的边",
    "镜里的灯",
    "一整片天",
    "盐做的星"
  ]
  const enTitles = [
    "The Sky Underfoot",
    "Salt Flowers",
    "The Whiteness at Noon",
    "Water Under the Crust",
    "The Salt-Maker’s Rake",
    "Salt Waves",
    "After the Rain",
    "What the Birds Wrote",
    "Where the Mirror Ends",
    "The Lantern in the Mirror",
    "The Whole Sky",
    "A Star of Salt"
  ]
  const zhBodies = [
    "雨是刚停的。盐镜原上积着一层极浅的水，云舟贴着水面飞过时，整片天忽然到了脚下——云在腹下慢慢挪移，比头顶那片更近，也更静。云舟把一侧云翼压低，水纹从翼尖荡开，把云推成一圈一圈的倒影；水里只有天光、云影和盐的白，亮得清楚，却什么也不留。",
    "盐壳的裂纹边上，结着一簇簇细小的盐花。它们贴着地面长，一瓣压着一瓣，棱角薄而透亮，像被风磨出来的小窗格；天光落在上面，每一瓣都亮了一下。云舟放低鼻尖去闻，盐花没有气味，只有一点干净的水汽；它没有去碰，只悬在上方看，直到那些细小的亮一点点并进整片盐白里。",
    "正午的盐镜原白得没有边。天是白的，地也是白的，远处的盐壳和近处的浅水接在一起，云舟飞过时，几乎分不清哪里是天、哪里是地。它把眼睛眯成一条缝，才看见翼尖下有一道淡淡的影子跟着走；灯笼里那点星光也亮着，像一片白里落下的一粒暖。再细看，盐面上还有一线被水冲开的纹路，细细地引着方向。",
    "盐壳看起来是实的，风一过，底下却传来空空的回响。云舟贴着壳面飞，听见细细的水声在薄薄一层白盐下走，忽远忽近，像藏在空壳里的一条细流。它用一侧云翼尖轻轻一点，壳面只陷下一个小凹，暗色的水从裂纹里渗出来，过了一会儿，又被新结的盐慢慢盖回去。云舟把身体贴低，鼻尖几乎碰到盐面，听见下面的水换了个方向。",
    "盐垄一排排躺着，宽窄几乎一样，像很久以前有人把盐仔细拢成了行。垄头斜靠着一把旧木耙，木齿被盐磨短了，长柄被握得温润发亮。云舟落低了些，沿着盐垄慢慢飞，云翼带起的风只吹动了最边上一小撮盐粒；它没有去碰那把耙，只在垄间绕了半圈。盐垄尽头空着，没有屋子，也没有人，风从盐垄上过去，一行一行地数。",
    "起风时，盐镜原上翻起了一道道白浪。那不是水，是风推着细小的盐粒贴着壳面滚动，走一步，堆起一道浅浅的浪脊，再走一步，又把上一道抹平。云舟顺着风低飞，盐粒轻轻打在下腹和翼缘，沙沙的，像一场很轻的雨。它没有往高处去，只跟着那排白纹走，看见每一道浪都在风停的地方安静下来，散回平平的一层盐。",
    "雨停以后，盐镜原上的水开始往盐壳底下退。低处的浅洼先亮起来，一洼一洼的，各自盛着一小片天。云舟沿着水退的方向低飞，看见天光把水面照得发亮；最边上那一小洼慢慢缩小，最后只剩一枚亮亮的盐粒。它停下来等了一会儿，前面的浅洼又亮起，每一洼里都留着一小块天，直到水退尽了，天才跟着最后一圈水光收回去。",
    "薄盐上留着一串鸟爪印，细细的，一撇一捺，远处看去竟像有了意思。云舟在高处绕了半圈，看见那些印子顺着盐壳一路排开，疏一阵、密一阵，远远看像一行没写完的字。它把鼻尖凑近，才看清每一道爪印都很浅，尖头深些，后跟淡些，风再过几遍就会把它们抹平；云舟没有去猜那是什么字，只在上面多停了一会儿。",
    "浅水到这里就停住了，再往前是一整片干盐壳，白得发涩；两样东西只隔着一条细细的湿边。水面那边，天和云都是软的，风一吹就轻轻晃；盐壳这边，白得硬朗，裂纹边缘翘着薄薄的盐片。云舟沿着这条边飞，一侧云翼在水上，一侧在盐上，翼尖的影子一会儿被水吃掉，一会儿落在壳面；它飞得很慢，把这条边从近处一直看到天边。",
    "天色转暗时，盐镜原上的水只剩薄薄一层，亮得像另一小片天。云舟低低飞过，灯笼里那一点星光落进水里，在水面上亮起小小的一团光晕。水轻轻一颤，光晕就碎成几瓣，散开，又慢慢拢回来；里面没有别的，只有云舟自己的那盏灯。它把灯笼举高了一点，水里那点光也跟着升起，始终跟着它，不吵，也不催。",
    "风忽然停了。盐镜原上的浅水一处一处连起来，最后连成一整片，把头顶的天完完整整收在下面。云在上面走，也在下面走；同样的云，同样的白，只是底下那一层更近，连云边的亮都看得清。云舟悬在两片天之间，飞得很低，云翼几乎擦着水面；它往哪边飞，哪边的天就轻轻让开，又合拢，像从来没有被分开过。",
    "盐壳上一小簇晶体迎着光，针尖大的亮点一粒粒亮起来。云舟放低鼻尖，才看清那些亮点不是天上落下来的，是长在盐的棱角上：有的藏在晶面里，有的转过某个角度才亮一下，像盐自己结出了一小片星空。它把灯笼移远些，光还在；鼻尖再凑近些，才听见晶粒间细小的脆响。天在很高处，盐在眼前，星却像从这一片白里长出来的。"
  ]
  const enBodies = [
    "The rain had only just stopped. A thin sheet of water lay over Saltmirror Flats, and as Yunzhou skimmed along its surface, the whole sky was suddenly underfoot — clouds drifting beneath its belly, nearer than the sky overhead and quieter. Yunzhou dipped one cloud wing; ripples spread from the wing tip and pushed the clouds into slow rings of reflection. In the water there was only daylight, cloud shadow, and the white of salt — bright and clear, yet keeping nothing.",
    "At the edges of the salt crust’s cracks grew clusters of tiny salt flowers. They spread flat against the ground, petal pressed on petal, their facets thin and clear like little panes polished by wind; when the daylight touched them, each one brightened. Yunzhou brought its nose down to sniff, but the salt flowers had no scent, only a trace of clean moisture. It did not touch them; it only hovered above and watched until that small brightness merged into the wide white of the salt.",
    "At noon, Saltmirror Flats is white without an edge. The sky is white and the ground is white; far crust and near shallow water run into each other, and as Yunzhou flies across, it can hardly tell where sky ends and land begins. It narrows its eyes to a slit before it can make out a faint shadow following below a wing tip; the small star in its lantern still glows, a grain of warmth in so much white. Looking closer, it finds one thread of pattern on the salt where water has run, leading the way.",
    "The salt crust looked solid, yet when the wind passed, a hollow echo came from beneath it. Skimming the surface, Yunzhou could hear a thin thread of water moving under that shallow white layer, now near, now far, like a small stream hidden inside an empty shell. It tapped the crust gently with one cloud wing tip; the surface dipped into a shallow dent, dark water seeped up through a crack, and after a moment, new salt slowly sealed it over. Yunzhou lowered its body until its nose almost touched the salt, and heard the water below change direction.",
    "The salt rows lay in long, even lines, nearly the same width from end to end, as if someone had once gathered the salt carefully into rows. At the head of one row leaned an old wooden rake, its teeth worn short by salt, its handle polished smooth by use. Yunzhou dropped lower and flew slowly along the rows; its cloud wings stirred only a pinch of grains at the edge. It left the rake untouched and circled halfway around it. At the far end there was no house and no one; the wind passed over the rows, counting line by line.",
    "When the wind rose, white waves began to run across Saltmirror Flats. They were not water: the wind was pushing tiny salt grains along the crust, piling a low ridge with each step and smoothing the last one away with the next. Yunzhou flew low with the wind, grains tapping softly against its belly and the edges of its wings, a dry rustle like a very light rain. It stayed low, following the white lines until each wave quieted where the wind stopped and fell back into a flat sheet of salt.",
    "After the rain stopped, the water on Saltmirror Flats began to withdraw under the salt crust. The shallow hollows in the low ground brightened first, one after another, each holding a small piece of sky. Yunzhou flew low along the water’s retreat and watched the daylight brighten the pools; at the edge, the last small pool slowly shrank until only a single bright grain of salt remained. Yunzhou paused and waited, and ahead another shallow hollow lit up. Each one kept a little piece of sky until the water was gone, and only then did the sky draw back with the last ring of light.",
    "A string of bird tracks lay on the thin salt, fine strokes and dots that from a distance seemed almost to mean something. Yunzhou circled halfway around above them and saw the marks run along the crust in stretches, now sparse, now thick, like a line of writing left unfinished. It brought its nose near and saw how shallow each print was, deeper at the pointed tip and fainter at the back, the kind of mark a few more passes of wind would smooth away. Yunzhou did not try to guess what the writing said; it only lingered above a little longer.",
    "Here the shallow water stopped, and beyond it stretched a dry salt crust, a white that felt almost rough; only a thin wet hem divided the two. On the water side, sky and cloud were soft and shivered in the wind; on the crust side, the white stood firm, thin flakes curling up along the cracks. Yunzhou flew slowly along the border, one cloud wing over the water, one over the salt; the shadow of a wing tip was swallowed by the water, then fell on the crust, as it followed that edge from close by to the horizon.",
    "As the light began to dim, only a thin film of water remained on Saltmirror Flats, bright as another small piece of sky. Yunzhou flew low, and the starlight in its lantern fell into the water, kindling a small halo on the surface. The water shivered once; the halo broke into petals, scattered, and slowly gathered back together. There was nothing else in it, only Yunzhou’s own lantern. Yunzhou lifted the lantern a little, and the light in the water rose with it, staying near — quiet, unhurried.",
    "The wind stopped at once. The shallow waters of Saltmirror Flats joined here and there until they became one whole sheet, holding the whole sky beneath it. Clouds moved overhead and underfoot; the same clouds, the same white, only the lower layer was nearer, each bright edge clear. Yunzhou hovered between these two skies, flying low, cloud wings almost brushing the water. Wherever it turned, the sky on that side gently gave way and joined again, as if it had never been parted.",
    "A small cluster of crystals on the salt caught the light, and pinprick points kindled one by one. Yunzhou lowered its nose to see these points had not fallen from the sky: they grew on the edges of the salt, some hidden in a crystal face, some showing only at a certain angle, as if the salt itself had grown a field of stars. It moved its lantern farther off, and the lights remained; with its nose closer, it heard a tiny crackle between the grains. The sky was high above, the salt before its eyes, yet the stars seemed to grow from that whiteness."
  ]
  const rarities = [
    'common', 'common', 'common', 'common', 'common', 'common', 'common', 'common', 'common',
    'rare', 'rare', 'rare',
  ]
  assert.equal(ids.length, 12)
  assert.equal(new Set(ids).size, 12)
  assert.deepEqual(
    DISCOVERIES.filter(item => item.destinationId === 'saltmirror-flats').map(item => item.id),
    ids,
  )
  for (let index = 0; index < ids.length; index += 1) {
    const num = String(index + 1).padStart(2, '0')
    const zh = DISCOVERIES.find(item => item.id === ids[index])
    assert.ok(zh, `盐镜原发现应存在：${ids[index]}`)
    assert.deepEqual(zh, {
      id: ids[index],
      destinationId: 'saltmirror-flats',
      rarity: rarities[index],
      art: `discovery-saltmirror-${num}.svg`,
      title: zhTitles[index],
      text: zhBodies[index],
    })
    assert.deepEqual(Object.keys(zh).sort(), ['art', 'destinationId', 'id', 'rarity', 'text', 'title'])
    assert.equal(Object.hasOwn(zh, 'companionId'), false)
    assert.equal(Object.hasOwn(zh, 'requiresDiscoveryId'), false)
    const en = EN_CONTENT.discoveries[ids[index]]
    assert.deepEqual(en, { title: enTitles[index], text: enBodies[index] })
    assert.equal(Object.keys(en).sort().join(','), 'text,title')
  }
  assert.deepEqual(
    DISCOVERIES.filter(item => item.destinationId === 'saltmirror-flats' && item.rarity === 'rare').map(item => item.id),
    ['saltmirror-flats-10', 'saltmirror-flats-11', 'saltmirror-flats-12'],
  )
  // Copy-review final titles: SM05 typographic apostrophe U+2019; SM10 "The Lantern in the Mirror".
  assert.equal(enTitles[4], 'The Salt-Maker\u2019s Rake')
  assert.equal(enTitles[4].includes('\u2019'), true)
  assert.equal(enTitles[4].includes("'"), false)
  assert.equal(zhTitles[4], '盐工的旧耙')
  assert.equal(zhTitles[9], '镜里的灯')
  assert.equal(enTitles[9], 'The Lantern in the Mirror')
  // 新文案不沿用旧 24 条的“旅者/traveler”口吻；无数字、无感叹号。
  for (const [title, body] of [...zhTitles.map((t, i) => [t, zhBodies[i]]), ...enTitles.map((t, i) => [t, enBodies[i]])]) {
    assert.doesNotMatch(title, /旅者|旅行者|traveler|traveller/i)
    assert.doesNotMatch(title, /[0-9０-９!！]/)
    assert.doesNotMatch(body, /旅者|旅行者|traveler|traveller/i)
    assert.doesNotMatch(body, /[0-9０-９!！]/)
  }
  // 目的地：追加在 ember-spring 之后；rareChance 0.30 为待数值门锁定的候选。
  assert.deepEqual({ ...DESTINATIONS['saltmirror-flats'] }, {
    id: 'saltmirror-flats',
    name: '盐镜原',
    blurb: '雨后的浅盐湖把天空放在脚下：盐壳发白，浅水安静，云从水面慢慢走过。',
    rareChance: 0.30,
    unlockedByDefault: false,
    art: 'region-saltmirror-flats.svg',
  })
  assert.deepEqual(EN_CONTENT.destinations['saltmirror-flats'], {
    name: 'Saltmirror Flats',
    blurb: 'A shallow salt lake after rain lays the sky underfoot: the crust turns white, the water lies still, and clouds pass slowly across its surface.',
  })
  assert.equal(DESTINATION_ORDER.indexOf('saltmirror-flats'), DESTINATION_ORDER.indexOf('ember-spring') + 1)
  // 新路线：36 个独特发现、600 金币、前置 ember-spring；无 requiresDiscoveryId 属性。
  const route = UPGRADES.find(item => item.id === 'saltmirror-flats')
  assert.deepEqual({ ...route, requires: [...route.requires] }, {
    id: 'saltmirror-flats',
    kind: 'destination',
    name: '盐镜原路线',
    desc: '收集 36 个独特发现后，循着白盐上那一线亮光，云舟可以前往盐镜原。',
    costGold: 600,
    discoveriesRequired: 36,
    requires: ['ember-spring'],
    destinationId: 'saltmirror-flats',
  })
  assert.equal(Object.hasOwn(route, 'requiresDiscoveryId'), false)
  assert.equal(Object.hasOwn(route, 'costGold'), true)
  assert.deepEqual(EN_CONTENT.upgrades['saltmirror-flats'], {
    name: 'Saltmirror Flats Route',
    desc: 'With 36 unique discoveries gathered, Yunzhou can follow the thin line of light across the white salt and set out for Saltmirror Flats.',
  })
})

test('69. 3D-04 云上坪：12 条发现中英文逐字锁定（9 普通 + 3 稀有）、HM02/HM10 定稿标题、无额外字段、目的地字段', () => {
  const ids = [
    "highmoor-01",
    "highmoor-02",
    "highmoor-03",
    "highmoor-04",
    "highmoor-05",
    "highmoor-06",
    "highmoor-07",
    "highmoor-08",
    "highmoor-09",
    "highmoor-10",
    "highmoor-11",
    "highmoor-12"
  ]
  const zhTitles = [
    "云梯",
    "雨落在下面",
    "云瀑",
    "高处的草",
    "半山的静",
    "云上的小湖",
    "风从这里出发",
    "最高的星",
    "云退开的时候",
    "岛在下面",
    "回望",
    "云海开花"
  ]
  const enTitles = [
    "The Cloud Stair",
    "The Rain Below",
    "The Cloudfall",
    "The Grass Above Weather",
    "The Quiet Halfway",
    "The Tarn Above Clouds",
    "Where the Wind Starts",
    "The Highest Star",
    "When the Clouds Draw Back",
    "The Island Below",
    "Looking Back",
    "The Cloud Sea Blooms"
  ]
  const zhBodies = [
    "高处的云是一层一层叠着的。最低那层还含着雨气，湿凉地擦过云翼，在翼尖凝出细小的水珠；再往上，云薄了，风变得干爽，从鼻尖和云翼间穿过去，水珠一点点收干；最高处只剩几缕淡白的云丝，排成一级一级的阶。云舟顺着云阶往上浮，穿过最后一层时，眼前忽然宽了——云海在身下铺开，空气清亮得发蓝。",
    "雨落在云层下面。云舟从云顶望下去，只看见一片灰白的云面，偶尔被风掀开一角，露出底下斜斜的雨丝，一束束落向更低处。雨声隔着厚厚的云传上来，闷闷的，像一场发生在很远处的雨。云舟把腹部贴近云面，慢慢滑过去，云翼平伸，翼尖和腹下都是干的；它稍稍偏过头，用鼻尖碰了碰云顶，只觉到一点凉。",
    "崖沿的云攒得厚了，就从高处漫下去。没有水声，只有极轻的呼呼声，像一整匹白绸被风慢慢抽开；云头落到半空先散成絮，又被上升的风托回来，在崖壁上堆成一层层白。云舟悬在崖侧，看一条云瀑从草甸边缘一直垂进云海，落到底也听不见响。它把云翼收拢了一点，让风托住自己；看得出神，才想起该继续往上飞。",
    "坪上的草长不高，只密密地贴着地面。风从崖口过来时，草甸先伏下去，翻出一层层银白的叶背，风一过又慢慢立起。云舟把云翼尖放低，擦过草梢；草叶软而韧，茎下却是薄薄一层土，夹着碎石子。白色的根须露出来，紧紧攀住石头，把整片草甸拢在坪上。它俯下鼻尖闻了闻：只有清苦的草气，和太阳晒过薄土的暖。",
    "半山腰有一块平缓石台，边角被风磨圆了。云舟顶着向上的气流，到这里气流忽然薄了，云翼一松，身子往下一沉，又稳住。台上没有花，也没有水，石缝里只有薄土和几粒小石子。它收拢云翼停下，四周静得能听见灯笼里星火的噼啪声；风歇了一会儿，连云瀑的声音也退远了。它把鼻尖贴在凉石面上，等呼吸慢下来，又继续往上飞。",
    "高坪的凹处有一汪小湖，水不深，四边被草密密围着，像一只盛了天的粗陶碗。天上的云只有一小片落在这里，风一过就皱成细亮的纹，停一停，又慢慢聚拢。湖边能看见水底的圆石和细沙，水是凉的，带着草根的气息。云舟低下头，用鼻尖碰了碰水面；那一点天晃了晃，没有散，仍旧安安稳稳地盛在草叶围成的小圆里。",
    "崖口两边的草朝同一个方向伏着，中间的窄缺口还在送风。云舟飞近时，凉气顶住鼻尖，它退了退；那风不像从远处吹来，倒像刚在这里起身——草叶先动，云丝随后拉成细线，伸向崖外。它调转身子，鼻尖迎向风来的方向，云翼被吹得向后张开，灯笼里的光伏低了。风从它身边挤过，往云海去了；它记下这个来处，又顶着风往里飞。",
    "天色沉下来时，坪上的草先暗了，云海收起白日的亮，沉成深蓝。崖顶上方，一颗星先亮了，不闪，也不急着唤出别的星，只安静停着。云舟仰起鼻尖：那么小，那么高，像再往上飞一点就能碰到；可它飞高了一段，星还在原处，一点也没变大。云舟不再追，只悬在风里看——星光落进灯笼的玻璃，凉凉的一点，和原有的暖光挨在一起。",
    "云海不是一整块。风从两边吹来，把它缓缓推开，裂出一道不规则的缝；缝口起初只有一线暗，渐渐宽了，露出底下很远的一片水，蓝得发深。水上浮着一点亮，小得像一粒落在深蓝里的星，旁边还有几道被风拉长的白线。云舟悬在缝的上方，把鼻尖压低，没有立刻往下飞；那一点亮在远处安静地亮着。它看了很久，才慢慢移开眼睛。",
    "云退开些。极深的水上浮着一小块深绿，边缘被光勾出轮廓，树成淡影，小得像落在蓝上的一粒草籽。云舟认得那座岛，平时就在那儿停歇。岛的一侧亮着一点灯，暖黄，隔这么远仍稳稳亮着。云舟停在云缝上方，没往下冲，只把鼻尖低了低，看很久。以前它总从岛上抬头看云，今天头一回往下看，才知道自己住的地方这样小，这样静。",
    "崖沿的草压得很低，云在崖下缓缓流。云舟正朝高处飞，飞出一小段，又慢慢偏过身子，把鼻尖转回身后那片蓝。极远处，小岛只剩一点微亮的金，像一粒被天光含着的星。它没有往回飞，也没有多停；只把云翼稳住，回头看了好一会儿，让云从身下过去。风从身后推它，它把身子转正，继续往上飞；身后那一点亮，仍在原处。",
    "雾从云海漫上崖沿时，草甸外圈的小花开了。不是一丛，是密密一片，从草根铺到崖边，淡紫、奶白，每朵只有米粒大。冷雾擦过花瓣，水珠挂在边沿，迟迟不落；云舟把鼻尖放低，凑近一朵，闻到很淡的甜，又凉又干净。根扎在草皮下的石缝里，风来时就低一低头；雾一漫上来，便一朵接一朵地开，把云与草的交界染成淡紫。"
  ]
  const enBodies = [
    "The clouds up high lay in layers. The lowest still held the smell of rain; it brushed damp and cool across Yunzhou’s cloud wings and left beads at the tips. Higher up, the clouds thinned and the wind turned dry; it passed between nose and wings, and the beads dried one by one. At the top only a few pale threads of cloud lingered, like steps rising one above another. Yunzhou drifted up along them; when it passed the last layer, the view opened — the cloud sea spread below, and the air was so clear it looked blue.",
    "Below the clouds, it was raining. Looking down from the cloud tops, Yunzhou saw only a pale gray floor of cloud. Now and then the wind lifted a corner and showed the rain underneath, slanting down in long gray threads into the gray below. The sound rose through the thick cloud, muffled, like rain falling a long way off. Yunzhou lowered its belly close to the cloud and slid forward, cloud wings held level, wing tips and underside perfectly dry. It tilted its head and touched the cloud top with its nose; all it felt was a small coolness.",
    "Where cloud gathered thick at the cliff edge, it spilled over. No sound of water, only a very soft rush, like a wide bolt of white cloth slowly drawn out by wind. The front of the cloudfall broke into tufts halfway down, lifted back by a rising draft, and piled in layers against the cliff. Yunzhou hovered beside the rim and watched a whole fall of cloud drop from the meadow’s edge into the cloud sea, reaching the bottom without a sound. It gathered its cloud wings and let the wind hold it. It watched, absorbed, until it remembered to fly on.",
    "The grass on the moor grew short, packed close to the ground. When wind came off the cliff, the meadow bent first, turning up a layer of silver leaf-backs, then slowly lifted again. Yunzhou dipped a cloud wing tip and brushed across the grass tops. The blades were soft but tough; beneath the stems lay only a thin skin of soil with small stones, and pale roots showed between the tufts, gripping the rock and holding the whole meadow to the moor. Yunzhou bent its nose down and breathed in: nothing but cool, bitter grass and the warmth of sun on thin soil.",
    "Halfway up the mountain was a level stone shelf, its edges worn round by wind. Yunzhou had climbed against an upward current; here the current thinned, its cloud wings slackened, and it dipped before catching itself. There were no flowers, and no water — only a little soil and a few small stones in the cracks. Yunzhou folded its cloud wings and settled. So still that it could hear the crackle of the star in its lantern. The wind paused, and even the cloudfall drew far away. It rested its nose on the cool stone, waited for its breathing to slow, and flew on.",
    "In a hollow of the moor lay a small, shallow tarn, ringed closely with grass like a rough clay bowl filled with sky. Only a small patch of cloud rested in it; a breath of wind wrinkled the surface into bright fine lines, then stilled, and the lines slowly closed again. The shallows showed round stones and fine sand; the water was cold and smelled faintly of grass roots. Yunzhou lowered its head and touched the surface with its nose. The patch of sky swayed, but did not break, and settled back into the small circle the grass held for it.",
    "On both sides of the notch the grass leaned one way; through the gap, air pushed out. As Yunzhou came near, a coolness pressed its nose and it backed away. This wind did not feel as if it had come from far off; it felt as if it had just risen here — first grass moved, then cloud threads were drawn straight, reaching past the cliff. Yunzhou turned its nose toward the wind’s source and let its cloud wings open back; lantern light bent low. The wind pressed past, out over the cloud sea. Yunzhou kept the source in mind and flew into the wind.",
    "As the sky darkened, the moor grass dimmed first, and the cloud sea lost its daytime brightness, turning deep blue. One star came out above the cliff. It did not flicker or hurry to draw out others; it simply stayed. Yunzhou lifted its nose to look. It was so small, so high, that a little more flight might have reached it; yet when Yunzhou flew higher, the star stayed where it was, not a shade larger. Yunzhou stopped chasing and hung in the wind to watch. Starlight settled on its lantern glass, a small cool point beside the warm light already there.",
    "The cloud sea was not one solid piece. Wind from two directions pushed it slowly apart, opening an uneven seam. At first it was only a dark line; then it widened, showing water far below, deep blue. A single point of light rested on the water, small as a star fallen into that blue; beside it a few white lines were drawn long by the wind. Yunzhou hovered above the seam and lowered its nose but did not fly down at once. The point of light shone quietly, very far off. Yunzhou watched a long while before slowly drawing its eyes away.",
    "The clouds drew back a little more. On the very deep water floated a small patch of dark green, its edge traced by light, its trees faint shadows — a grass seed on blue. Yunzhou knew that island; it rested there. On one side a single warm yellow light showed, steady even from here. Yunzhou stopped above the seam and did not dive. It lowered its nose a little and looked a long while. It had always looked up at cloud from the island; looking down from cloud for the first time, it saw how small its own place was, and how still.",
    "The grass at the cliff edge was pressed low by wind, and the clouds below drifted slowly. Yunzhou was flying upward; a short way on, it slowly turned and brought its nose back toward the blue behind. Far off, the small island was only a faint point of gold, like a star held in daylight. It did not fly back, nor linger; it held its cloud wings steady, looked back a while, and let the clouds pass beneath. The wind pushed at its back. It faced forward and flew on; the small light behind stayed where it was.",
    "When fog crept up from the cloud sea to the cliff edge, the small flowers at the meadow’s rim opened. Not one clump but a dense spread from grass roots to edge, pale violet and milk white, each no bigger than a rice grain. Cold fog brushed the petals; beads hung at their edges, unwilling to fall. Yunzhou brought its nose to one bloom and breathed a faint sweetness, cool and clean. Their roots held in broken stone under the turf; when wind came, the flowers bent. As fog came up, they opened one after another, coloring the border of cloud and grass pale violet."
  ]
  const rarities = [
    'common', 'common', 'common', 'common', 'common', 'common', 'common', 'common', 'common',
    'rare', 'rare', 'rare',
  ]
  assert.equal(ids.length, 12)
  assert.equal(new Set(ids).size, 12)
  assert.deepEqual(
    DISCOVERIES.filter(item => item.destinationId === 'highmoor').map(item => item.id),
    ids,
  )
  for (let index = 0; index < ids.length; index += 1) {
    const num = String(index + 1).padStart(2, '0')
    const zh = DISCOVERIES.find(item => item.id === ids[index])
    assert.ok(zh, `云上坪发现应存在：${ids[index]}`)
    assert.deepEqual(zh, {
      id: ids[index],
      destinationId: 'highmoor',
      rarity: rarities[index],
      art: `discovery-highmoor-${num}.svg`,
      title: zhTitles[index],
      text: zhBodies[index],
    })
    assert.deepEqual(Object.keys(zh).sort(), ['art', 'destinationId', 'id', 'rarity', 'text', 'title'])
    assert.equal(Object.hasOwn(zh, 'companionId'), false)
    assert.equal(Object.hasOwn(zh, 'requiresDiscoveryId'), false)
    const en = EN_CONTENT.discoveries[ids[index]]
    assert.deepEqual(en, { title: enTitles[index], text: enBodies[index] })
    assert.equal(Object.keys(en).sort().join(','), 'text,title')
  }
  assert.deepEqual(
    DISCOVERIES.filter(item => item.destinationId === 'highmoor' && item.rarity === 'rare').map(item => item.id),
    ['highmoor-10', 'highmoor-11', 'highmoor-12'],
  )
  // Copy-review final titles: HM02 "The Rain Below" (was The Feet of Rain); HM10 "The Island Below".
  assert.equal(zhTitles[1], '雨落在下面')
  assert.equal(enTitles[1], 'The Rain Below')
  assert.equal(zhTitles[9], '岛在下面')
  assert.equal(enTitles[9], 'The Island Below')
  // 新文案不沿用旧 24 条的“旅者/traveler”口吻；无数字、无感叹号。
  for (const [title, body] of [...zhTitles.map((t, i) => [t, zhBodies[i]]), ...enTitles.map((t, i) => [t, enBodies[i]])]) {
    assert.doesNotMatch(title, /旅者|旅行者|traveler|traveller/i)
    assert.doesNotMatch(title, /[0-9０-９!！]/)
    assert.doesNotMatch(body, /旅者|旅行者|traveler|traveller/i)
    assert.doesNotMatch(body, /[0-9０-９!！]/)
  }
  // 目的地：追加在 saltmirror-flats 之后；rareChance 0.30 为待数值门锁定的候选。
  assert.deepEqual({ ...DESTINATIONS.highmoor }, {
    id: 'highmoor',
    name: '云上坪',
    blurb: '云层之上的高坪：草甸贴着崖沿，云瀑缓缓淌进崖下的云海。',
    rareChance: 0.30,
    unlockedByDefault: false,
    art: 'region-highmoor.svg',
  })
  assert.deepEqual(EN_CONTENT.destinations.highmoor, {
    name: 'Highmoor',
    blurb: 'A high moor above the clouds: grass hugs the cliff edge, and a slow cloudfall spills into the cloud sea below.',
  })
  assert.equal(DESTINATION_ORDER.indexOf('highmoor'), DESTINATION_ORDER.indexOf('saltmirror-flats') + 1)
  assert.equal(DESTINATION_ORDER[DESTINATION_ORDER.length - 1], 'highmoor')
  // 新路线：48 个独特发现、780 金币、前置 saltmirror-flats；无 requiresDiscoveryId 属性。
  const route = UPGRADES.find(item => item.id === 'highmoor')
  assert.deepEqual({ ...route, requires: [...route.requires] }, {
    id: 'highmoor',
    kind: 'destination',
    name: '云上坪路线',
    desc: '收集 48 个独特发现后，循着高处清亮的风，云舟可以前往云上坪。',
    costGold: 780,
    discoveriesRequired: 48,
    requires: ['saltmirror-flats'],
    destinationId: 'highmoor',
  })
  assert.equal(Object.hasOwn(route, 'requiresDiscoveryId'), false)
  assert.deepEqual(EN_CONTENT.upgrades.highmoor, {
    name: 'Highmoor Route',
    desc: 'With 48 unique discoveries gathered, Yunzhou can follow the clear wind above the clouds and set out for Highmoor.',
  })
})

test('70. 3D-04 两条新路线门槛：36→37 与 48→49 边界、前置链、无 requiresDiscoveryId/Mail 依赖、购买不赠送内容', () => {
  const ownRoute = (state, id) => {
    if (!state.world.unlockedDestinations.includes(id)) state.world.unlockedDestinations.push(id)
    if (!state.world.purchasedUpgrades.includes(id)) state.world.purchasedUpgrades.push(id)
  }
  const seedOld = (state, total) => {
    let left = total
    for (const destinationId of ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring']) {
      const take = Math.min(8, left)
      if (take > 0) seedDiscoveries(state, take, destinationId, T0)
      left -= take
      if (left <= 0) break
    }
    return left
  }

  // 1) 初始：缺前置 → prerequisite；仍如实给出真实缺口 36/48，无 requiresDiscoveryId。
  const initial = fresh()
  initial.world.coins = 10_000
  const initialSalt = upgradeView(initial, 'saltmirror-flats')
  assert.equal(initialSalt.kind, 'destination')
  assert.equal(initialSalt.available, false)
  assert.equal(initialSalt.reason, 'prerequisite')
  assert.equal(initialSalt.missingGold, 0)
  assert.equal(initialSalt.missingDiscoveries, 36)
  assert.equal(initialSalt.requiredDiscoveryId, null)
  assert.equal(Object.hasOwn(initialSalt, 'requiresDiscoveryId'), false)
  assert.deepEqual(buyUpgrade(initial, T0, 'saltmirror-flats'), { ok: false, error: 'upgrade-locked' })
  assert.equal(initial.world.coins, 10_000)
  const initialHigh = upgradeView(initial, 'highmoor')
  assert.equal(initialHigh.reason, 'prerequisite')
  assert.equal(initialHigh.missingDiscoveries, 48)
  assert.equal(initialHigh.missingGold, 0)
  assert.equal(initialHigh.requiredDiscoveryId, null)
  assert.equal(Object.hasOwn(initialHigh, 'requiresDiscoveryId'), false)
  assert.deepEqual(buyUpgrade(initial, T0, 'highmoor'), { ok: false, error: 'upgrade-locked' })

  // 2) 只拥有 ember-spring，0 发现：因无稀有门槛，直接 insufficient-discoveries（真实缺口 36）。
  const low = fresh()
  low.world.coins = 30
  ownRoute(low, 'ember-spring')
  const lowView = upgradeView(low, 'saltmirror-flats')
  assert.equal(lowView.reason, 'insufficient-discoveries')
  assert.equal(lowView.missingDiscoveries, 36)
  assert.equal(lowView.missingGold, 570)
  assert.equal(lowView.requiredDiscoveryId, null)
  assert.deepEqual(buyUpgrade(low, T0, 'saltmirror-flats'), { ok: false, error: 'insufficient-discoveries' })
  assert.equal(low.world.coins, 30)
  assert.equal(low.world.unlockedDestinations.includes('saltmirror-flats'), false)

  // 3) 前置 ember-spring 已购：35 条发现缺 1；36 条即可（旧五区各 8 共 40，仅取 36 条，无需 Ember 8/8）。
  const almost = fresh()
  almost.world.coins = 10_000
  ownRoute(almost, 'ember-spring')
  for (const destinationId of ['near-forest', 'windbell-valley', 'firefly-marsh']) {
    seedDiscoveries(almost, 8, destinationId, T0)
  }
  seedDiscoveries(almost, 7, 'wickholm-cape', T0)
  seedDiscoveries(almost, 4, 'ember-spring', T0)
  assert.equal(almost.world.discoveries['wickholm-cape-08'], undefined)
  assert.equal(getUniqueDiscoveryCount(almost), 35)
  const almostView = upgradeView(almost, 'saltmirror-flats')
  assert.equal(almostView.reason, 'insufficient-discoveries')
  assert.equal(almostView.missingDiscoveries, 1)
  assert.equal(almostView.missingGold, 0)
  almost.world.discoveries['ember-spring-05'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(getUniqueDiscoveryCount(almost), 36)
  // 36 条 + 599 金币：只剩 1 金币门槛 → insufficient-gold。
  almost.world.coins = 599
  const poorView = upgradeView(almost, 'saltmirror-flats')
  assert.equal(poorView.reason, 'insufficient-gold')
  assert.equal(poorView.missingGold, 1)
  assert.equal(poorView.missingDiscoveries, 0)
  assert.equal(poorView.requiredDiscoveryId, null)
  assert.deepEqual(buyUpgrade(almost, T0, 'saltmirror-flats'), { ok: false, error: 'insufficient-gold' })
  assert.equal(almost.world.coins, 599)
  // 恰好 600 金币 + 36 条发现（未收 wickholm-cape-08、Mail 仍锁定）→ 可购买。
  assert.equal(almost.world.discoveries['wickholm-cape-08'], undefined)
  assert.equal(getMailView(almost, T0).unlocked, false)
  almost.world.coins = 600
  const readyView = upgradeView(almost, 'saltmirror-flats')
  assert.equal(readyView.available, true)
  assert.equal(readyView.reason, null)
  assert.equal(readyView.missingGold, 0)
  assert.equal(readyView.missingDiscoveries, 0)
  const discoveredBefore = Object.keys(almost.world.discoveries).sort()
  assert.deepEqual(buyUpgrade(almost, T0, 'saltmirror-flats'), { ok: true })
  assert.equal(almost.world.coins, 0)
  assert.ok(almost.world.unlockedDestinations.includes('saltmirror-flats'))
  assert.ok(almost.world.purchasedUpgrades.includes('saltmirror-flats'))
  assert.deepEqual(Object.keys(almost.world.discoveries).sort(), discoveredBefore, '购买路线不得赠送发现')
  assert.equal(almost.world.unlockedDestinations.includes('highmoor'), false)
  assert.equal(getMailView(almost, T0).unlocked, false)
  assert.deepEqual(almost.mail, { replies: [], nextReplyAt: null })
  // 购买后 highmoor 仍缺 12 条（36 → 48）；37 条时缺 11。
  assert.equal(upgradeView(almost, 'highmoor').reason, 'insufficient-discoveries')
  assert.equal(upgradeView(almost, 'highmoor').missingDiscoveries, 12)
  almost.world.discoveries['saltmirror-flats-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(getUniqueDiscoveryCount(almost), 37)
  assert.equal(upgradeView(almost, 'highmoor').missingDiscoveries, 11)
  // 再次购买返回 upgrade-owned，不重复扣款。
  assert.deepEqual(buyUpgrade(almost, T0, 'saltmirror-flats'), { ok: false, error: 'upgrade-owned' })
  assert.equal(almost.world.coins, 0)

  // 4) 购买盐镜原后可进入；结算发现只来自盐镜原池。
  const entering = fresh()
  entering.world.coins = 600
  ownRoute(entering, 'ember-spring')
  seedOld(entering, 36)
  assert.deepEqual(buyUpgrade(entering, T0, 'saltmirror-flats'), { ok: true })
  entering.world.coins = 10
  assert.deepEqual(startFocus(entering, T0, { minutes: 25, destinationId: 'saltmirror-flats' }), { ok: true, planted: 2 })
  assert.equal(entering.session.destinationId, 'saltmirror-flats')
  settle(entering, T0 + 25 * MIN)
  const saltEntry = entering.history[0]
  assert.equal(saltEntry.destinationId, 'saltmirror-flats')
  assert.ok(saltEntry.discoveries.length >= 1 && saltEntry.discoveries.length <= 2)
  for (const item of saltEntry.discoveries) assert.ok(item.id.startsWith('saltmirror-flats-'), `只应来自盐镜原池：${item.id}`)
  assert.equal(focusEvent(entering).destinationName, '盐镜原')

  // 5) highmoor：只拥有前置路线但未满 48 → insufficient-discoveries，真实缺口按 48 − 已发现数。
  const highBase = fresh()
  highBase.world.coins = 10_000
  for (const id of ['windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring', 'saltmirror-flats']) ownRoute(highBase, id)
  // 旧五区 39 条（wickholm-cape-08 故意不收，Mail 保持锁定）+ 盐镜原 9 条 = 48 条也可开启 highmoor；
  // 这里先测 47 条边界：旧五区 39 + 盐镜原 8 = 47，盐镜原未满 12/12。
  for (const destinationId of ['near-forest', 'windbell-valley', 'firefly-marsh', 'ember-spring']) {
    seedDiscoveries(highBase, 8, destinationId, T0)
  }
  seedDiscoveries(highBase, 7, 'wickholm-cape', T0)
  assert.equal(highBase.world.discoveries['wickholm-cape-08'], undefined)
  assert.equal(getUniqueDiscoveryCount(highBase), 39)
  for (let n = 1; n <= 8; n += 1) {
    const id = `saltmirror-flats-0${n}`
    highBase.world.discoveries[id] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  }
  assert.equal(getUniqueDiscoveryCount(highBase), 47)
  const missingOne = upgradeView(highBase, 'highmoor')
  assert.equal(missingOne.reason, 'insufficient-discoveries')
  assert.equal(missingOne.missingDiscoveries, 1)
  assert.equal(missingOne.missingGold, 0)
  assert.equal(missingOne.requiredDiscoveryId, null)
  // 49 条：已达 48 门槛且仍满足（缺省 0，不会出现负数）。
  highBase.world.discoveries['saltmirror-flats-09'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(getUniqueDiscoveryCount(highBase), 48)
  assert.equal(upgradeView(highBase, 'highmoor').missingDiscoveries, 0)
  highBase.world.discoveries['saltmirror-flats-10'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 }
  assert.equal(getUniqueDiscoveryCount(highBase), 49)
  assert.equal(upgradeView(highBase, 'highmoor').missingDiscoveries, 0)

  // 6) 恰好 48 条（旧五区 39 + 盐镜原 9，盐镜原仅 9/12，未收 wickholm-cape-08）：
  //    无 Mail 依赖，47 → 48 后仅剩金币门槛；779 拒绝、780 可购买。
  delete highBase.world.discoveries['saltmirror-flats-10']
  assert.equal(getUniqueDiscoveryCount(highBase), 48)
  assert.equal(highBase.world.discoveries['wickholm-cape-08'], undefined)
  assert.equal(getMailView(highBase, T0).unlocked, false)
  // 盐镜原仅找到 9/12（01–09），不是 12/12，仍可开启云上坪。
  assert.equal(Object.keys(highBase.world.discoveries).filter(id => id.startsWith('saltmirror-flats-')).length, 9)
  highBase.world.coins = 779
  const highPoor = upgradeView(highBase, 'highmoor')
  assert.equal(highPoor.reason, 'insufficient-gold')
  assert.equal(highPoor.missingGold, 1)
  assert.equal(highPoor.missingDiscoveries, 0)
  assert.deepEqual(buyUpgrade(highBase, T0, 'highmoor'), { ok: false, error: 'insufficient-gold' })
  assert.equal(highBase.world.coins, 779)
  highBase.world.coins = 780
  const highReady = upgradeView(highBase, 'highmoor')
  assert.equal(highReady.available, true)
  assert.equal(highReady.reason, null)
  assert.equal(highReady.missingGold, 0)
  assert.equal(highReady.missingDiscoveries, 0)
  const highFoundBefore = Object.keys(highBase.world.discoveries).sort()
  assert.deepEqual(buyUpgrade(highBase, T0, 'highmoor'), { ok: true })
  assert.equal(highBase.world.coins, 0)
  assert.ok(highBase.world.unlockedDestinations.includes('highmoor'))
  assert.ok(highBase.world.purchasedUpgrades.includes('highmoor'))
  assert.deepEqual(Object.keys(highBase.world.discoveries).sort(), highFoundBefore, '购买 highmoor 路线不得赠送发现')
  assert.equal(getMailView(highBase, T0).unlocked, false)
  assert.deepEqual(highBase.mail, { replies: [], nextReplyAt: null })
  assert.deepEqual(buyUpgrade(highBase, T0, 'highmoor'), { ok: false, error: 'upgrade-owned' })
  assert.equal(highBase.world.coins, 0)

  // 7) 购买 highmoor 后可进入；结算发现只来自云上坪池。
  highBase.world.coins = 10
  assert.deepEqual(startFocus(highBase, T0, { minutes: 25, destinationId: 'highmoor' }), { ok: true, planted: 2 })
  assert.equal(highBase.session.destinationId, 'highmoor')
  settle(highBase, T0 + 25 * MIN)
  const highEntry = highBase.history[0]
  assert.equal(highEntry.destinationId, 'highmoor')
  assert.ok(highEntry.discoveries.length >= 1 && highEntry.discoveries.length <= 2)
  for (const item of highEntry.discoveries) assert.ok(item.id.startsWith('highmoor-'), `只应来自云上坪池：${item.id}`)
  assert.equal(focusEvent(highBase).destinationName, '云上坪')

  // 8) highmoor 的 requires 只认路线 id；无 saltmirror-flats 路线时 prerequisite 先于发现数/金币。
  const noSaltRoute = fresh()
  noSaltRoute.world.coins = 10_000
  for (const id of ['windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring']) ownRoute(noSaltRoute, id)
  seedOld(noSaltRoute, 40)
  const noSaltView = upgradeView(noSaltRoute, 'highmoor')
  assert.equal(noSaltView.reason, 'prerequisite')
  assert.equal(noSaltView.missingDiscoveries, 8)
  assert.equal(noSaltView.missingGold, 0)
  assert.deepEqual(buyUpgrade(noSaltRoute, T0, 'highmoor'), { ok: false, error: 'upgrade-locked' })

  // 9) 两条新路线均未声明 requiresDiscoveryId（包括 undefined 与 hasOwn），也无稀有门槛字段。
  for (const id of ['saltmirror-flats', 'highmoor']) {
    const upgrade = UPGRADES.find(item => item.id === id)
    assert.equal(Object.hasOwn(upgrade, 'requiresDiscoveryId'), false)
    assert.equal(upgrade.requiresDiscoveryId, undefined)
    assert.equal(UPGRADE_ORDER.includes(id), true)
  }
})

test('71. 3D-04 音乐设置：MUSIC_TRACKS 枚举、musicTrack/musicVolume 默认值、updateSettings 校验/原子性与快照', () => {
  assert.deepEqual([...MUSIC_TRACKS], ['off', 'saltmirror', 'highmoor', 'between-pages', 'evening-lamp'])
  assert.equal(Object.isFrozen(MUSIC_TRACKS), true)
  assert.equal(DEFAULT_SETTINGS.musicTrack, 'off')
  assert.equal(DEFAULT_SETTINGS.musicVolume, 0.25)
  assert.equal(Object.keys(DEFAULT_SETTINGS).length, 15)
  // 旧设置原样保留。
  assert.deepEqual([...AMBIENT_TRACKS], ['off', 'rain', 'breeze', 'stream'])
  assert.equal(DEFAULT_SETTINGS.ambientTrack, 'off')
  assert.equal(DEFAULT_SETTINGS.ambientVolume, 0.35)

  const state = fresh()
  assert.equal(state.settings.musicTrack, 'off')
  assert.equal(state.settings.musicVolume, 0.25)
  const originalSettings = clone(state.settings)
  // 接受每个合法曲目枚举与 0–1 边界音量；其它设置不变，也不新增键。
  for (const track of MUSIC_TRACKS) {
    assert.deepEqual(updateSettings(state, { musicTrack: track }), { ok: true })
    assert.equal(state.settings.musicTrack, track)
    assert.deepEqual(Object.keys(state.settings).sort(), Object.keys(originalSettings).sort())
  }
  for (const volume of [0, 0.25, 0.5, 1]) {
    assert.deepEqual(updateSettings(state, { musicVolume: volume }), { ok: true })
    assert.equal(state.settings.musicVolume, volume)
  }
  assert.deepEqual(updateSettings(state, { musicTrack: 'between-pages', musicVolume: 0.4 }), { ok: true })
  assert.equal(state.settings.musicTrack, 'between-pages')
  assert.equal(state.settings.musicVolume, 0.4)
  assert.equal(state.settings.ambientTrack, originalSettings.ambientTrack)
  assert.equal(state.settings.ambientVolume, originalSettings.ambientVolume)
  assert.equal(Object.keys(state.settings).length, 15)
  // 未知键忽略，合法音乐修改仍生效。
  assert.deepEqual(updateSettings(state, { musicTrack: 'evening-lamp', unknownSetting: true }), { ok: true })
  assert.equal(state.settings.musicTrack, 'evening-lamp')
  assert.equal(Object.hasOwn(state.settings, 'unknownSetting'), false)

  // 非法曲目/音量整体拒绝，状态完全不变（包括同一 patch 里另一个合法字段）。
  const beforeReject = clone(state)
  const badTracks = ['rain', 'stream', '', 'OFF', 'Saltmirror', null, undefined, 0, true, {}, [], ['off']]
  for (const musicTrack of badTracks) {
    assert.deepEqual(updateSettings(state, { musicTrack }), { ok: false, error: 'invalid-settings' }, `musicTrack=${String(musicTrack)}`)
    assert.deepEqual(state, beforeReject)
  }
  const badVolumes = [-0.01, 1.01, NaN, Infinity, -Infinity, '0.5', null, undefined, true, {}, []]
  for (const musicVolume of badVolumes) {
    assert.deepEqual(updateSettings(state, { musicVolume }), { ok: false, error: 'invalid-settings' }, `musicVolume=${String(musicVolume)}`)
    assert.deepEqual(state, beforeReject)
  }
  assert.deepEqual(updateSettings(state, { musicTrack: 'highmoor', musicVolume: 2 }), { ok: false, error: 'invalid-settings' })
  assert.deepEqual(state, beforeReject)
  assert.deepEqual(updateSettings(state, { musicVolume: 0.3, musicTrack: 'not-a-track' }), { ok: false, error: 'invalid-settings' })
  assert.deepEqual(state, beforeReject)

  // 引擎不改变旧环境音设置行为；状态本身保留当前音乐设置。
  const snap = getClientSnapshot(state, T0)
  assert.deepEqual(snap.content.ambientTracks, AMBIENT_TRACKS)
  assert.equal(snap.state.settings.musicTrack, 'evening-lamp')
  assert.equal(snap.state.settings.musicVolume, 0.4)
})

test('72. 3D-04 冻结与总数：旧 40 条/旧 25 项升级/旧 5 目的地哈希不变；64 条=48 普通+16 稀有；27 项=18,180 金币', () => {
  const sha256 = value => createHash('sha256').update(value).digest('hex')
  const old40 = DISCOVERIES.filter(item => !item.id.startsWith('saltmirror-flats-') && !item.id.startsWith('highmoor-'))
  const oldEn40 = Object.fromEntries(old40.map(item => [item.id, EN_CONTENT.discoveries[item.id]]))
  const old25 = UPGRADES.filter(item => item.id !== 'saltmirror-flats' && item.id !== 'highmoor')
  const oldDestinations = ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring']
  assert.equal(old40.length, 40)
  assert.equal(new Set(old40.map(item => item.id)).size, 40)
  assert.equal(old25.length, 25)
  assert.equal(old25.reduce((sum, item) => sum + item.costGold, 0), 16800)
  // 旧五区仍各 8 条（6 普通 + 2 稀有），新两区各 12 条（9 普通 + 3 稀有）。
  for (const destinationId of oldDestinations) {
    const pool = DISCOVERIES.filter(item => item.destinationId === destinationId)
    assert.equal(pool.length, 8)
    assert.equal(pool.filter(item => item.rarity === 'common').length, 6)
    assert.equal(pool.filter(item => item.rarity === 'rare').length, 2)
  }
  for (const destinationId of ['saltmirror-flats', 'highmoor']) {
    const pool = DISCOVERIES.filter(item => item.destinationId === destinationId)
    assert.equal(pool.length, 12)
    assert.equal(pool.filter(item => item.rarity === 'common').length, 9)
    assert.equal(pool.filter(item => item.rarity === 'rare').length, 3)
  }
  assert.equal(DISCOVERIES.length, 64)
  assert.equal(DISCOVERIES.filter(item => item.rarity === 'common').length, 48)
  assert.equal(DISCOVERIES.filter(item => item.rarity === 'rare').length, 16)
  assert.equal(UPGRADES.length, 27)
  assert.equal(UPGRADES.reduce((sum, item) => sum + item.costGold, 0), 18180)
  // 旧数据逐字冻结（内容字段 + 顺序/价格/前置/发现门槛；新增只追加在末尾/插入新路线）。
  assert.equal(sha256(JSON.stringify(old40)), '15c3d526c8d8adeebfb12612ab56c0e527cfe43f04b900ebd74e08960188ce47')
  assert.equal(sha256(JSON.stringify(oldEn40)), '598087d381ec300212f0303cac6019b48d74e41a5550f91d40cdf2d6b86445cb')
  assert.equal(
    sha256(JSON.stringify({ zh: old40, en: oldEn40 })),
    'f97cd06aec5958dd65b3cee89ad37b022aeaed222e86697a648ae01d8532be97',
  )
  assert.equal(sha256(JSON.stringify(old25)), 'ad0ed96a7b7ae604b6e82b29b5853fce2beea014d3732b4d297c93d1adf95b94')
  assert.equal(
    sha256(JSON.stringify(Object.fromEntries(oldDestinations.map(id => [id, DESTINATIONS[id]])))),
    '92cc43e15ca2c93d1ac71701b80954384fa327fe87c4da03e8e5f725ddf634df',
  )
  // 英文映射恰与当前内容集一一对应（无缺项、无多余键）。
  assert.deepEqual(Object.keys(EN_CONTENT.destinations).sort(), [...DESTINATION_ORDER].sort())
  assert.deepEqual(Object.keys(EN_CONTENT.upgrades).sort(), [...UPGRADE_ORDER].sort())
  assert.deepEqual(Object.keys(EN_CONTENT.discoveries).sort(), DISCOVERIES.map(item => item.id).sort())
  assert.deepEqual(Object.keys(EN_CONTENT.crops).sort(), [...CROP_ORDER].sort())
  // 旧发现 companionId 仍仅 wickholm-cape-08；旧设置 3 条环境音不变。
  assert.deepEqual(DISCOVERIES.filter(item => item.companionId).map(item => item.id), ['wickholm-cape-08'])
  assert.equal(new Set(DISCOVERIES.map(item => item.id)).size, 64)
})
