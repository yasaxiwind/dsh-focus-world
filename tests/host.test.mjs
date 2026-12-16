/**
 * 专注小世界 · Host 纯逻辑与路由集成测试（P1）
 *
 * 运行方式（在 focus-world 目录下）：
 *   node --test tests/host.test.mjs
 *
 * 覆盖：
 * - v1 → v2 迁移与 v1/v2 严格校验（含设置、Flowtime 会话、新升级/发现 id、历史/报告、原型污染）
 * - 存档导出 envelope、导入 envelope/大小限制、导入失败的原子性（不改变当前存档）
 * - 资产名/MIME/大小限制、目录 containment
 * - loadState/saveState 的 v1 备份、.bak 恢复、损坏隔离
 * - 通过假 ctx 调用 apply()：路由注册、只读 agent 工具、action 透传、export/import 路由端到端
 *
 * 不联网、不访问真实 DSH profile（DSH_PROFILE_DIR 指向临时目录并在测试后清理）。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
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
  DEFAULT_SETTINGS,
  DESTINATION_ORDER,
  MAX_PLOT_COUNT,
  MINUTE_MS,
  UPGRADE_ORDER,
} from '../lib/rules.js'
import { DISCOVERIES } from '../lib/discoveries.js'

const T0 = 1_800_000_000_000
const MIN = MINUTE_MS
const EMPTY_PLOT = { cropId: null, growthMs: 0, lastCropId: null }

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

function writeJsonFile(file, value) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

function listFiles(dir, pattern) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(name => pattern.test(name)).sort()
}

/** 删除临时目录；Windows 上文件句柄释放偶尔滞后，稍作重试。 */
async function removeTempDir(dir) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      rmSync(dir, { recursive: true, force: true })
      return
    } catch (error) {
      if (attempt === 5) throw error
      await new Promise(resolve => setTimeout(resolve, 40 * (attempt + 1)))
    }
  }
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
    await removeTempDir(root)
  }
}

/** 用假 ctx 运行 apply()，捕获注册的路由、工具与 effect。 */
function createHost() {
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
  apply(ctx)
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
// 1. v1 → v2 迁移与校验（正向）
// ---------------------------------------------------------------------------

test('1. 校验与迁移：有效 v2 通过；v1 fixture 完整迁移并保留所有用户数据', () => {
  assert.equal(T.STATE_VERSION, 2)
  assert.equal(T.isValidStateV2(engine.createInitialState(T0)), true)

  const v1 = makeV1State(T0)
  assert.equal(T.isValidStateV1(v1), true)
  assert.equal(T.isValidStateV2(v1), false)
  assert.equal(T.isValidState(v1), false)

  // v2 有效状态：返回深拷贝，不共享引用，不修改输入
  const v2 = engine.createInitialState(T0)
  const v2Before = structuredClone(v2)
  const v2Result = T.validateAndMigrateState(v2)
  assert.equal(v2Result.ok, true)
  assert.equal(v2Result.migratedFrom, 2)
  assert.deepEqual(v2Result.state, v2Before)
  assert.notEqual(v2Result.state, v2)
  assert.deepEqual(v2, v2Before)

  // v1 迁移
  const original = structuredClone(v1)
  const result = T.validateAndMigrateState(v1)
  assert.equal(result.ok, true)
  assert.equal(result.migratedFrom, 1)
  assert.deepEqual(v1, original, '校验/迁移不应修改输入')
  const migrated = result.state
  assert.notEqual(migrated, v1)
  assert.equal(migrated.schemaVersion, 2)
  assert.equal(migrated.createdAt, v1.createdAt)
  assert.equal(migrated.lastSettledAt, v1.lastSettledAt)
  assert.equal(migrated.onboardingDone, v1.onboardingDone)

  // 设置：P0 字段原样保留 + P1 字段默认值
  assert.deepEqual(migrated.settings, {
    defaultFocusMin: 15,
    autoBreak: false,
    autoReplant: false,
    sound: false,
    notify: false,
    showCapsule: false,
    ambientTrack: DEFAULT_SETTINGS.ambientTrack,
    ambientVolume: DEFAULT_SETTINGS.ambientVolume,
    seasonEffects: DEFAULT_SETTINGS.seasonEffects,
    capsulePos: DEFAULT_SETTINGS.capsulePos,
    linkDshSession: DEFAULT_SETTINGS.linkDshSession,
  })
  assert.equal(migrated.settings.ambientTrack, 'off')
  assert.equal(migrated.settings.ambientVolume, 0.35)
  assert.equal(migrated.settings.seasonEffects, true)
  assert.equal(migrated.settings.capsulePos, null)
  assert.equal(migrated.settings.linkDshSession, false)

  // 世界：金币/作物/发现/升级/历史/设置全部保留；plots 补齐 2 个空地块
  assert.equal(migrated.world.coins, v1.world.coins)
  assert.equal(migrated.world.plotCount, 6)
  assert.equal(migrated.world.plots.length, 8)
  assert.deepEqual(migrated.world.plots.slice(0, 6), original.world.plots)
  for (let index = 6; index < 8; index += 1) {
    assert.deepEqual(migrated.world.plots[index], EMPTY_PLOT)
  }
  assert.deepEqual(migrated.world.unlockedCrops, original.world.unlockedCrops)
  assert.deepEqual(migrated.world.unlockedDestinations, original.world.unlockedDestinations)
  assert.equal(migrated.world.lastDestinationId, original.world.lastDestinationId)
  assert.deepEqual(migrated.world.purchasedUpgrades, original.world.purchasedUpgrades)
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

  // 迁移结果通过 v2 严格校验，且可再次通过（幂等）
  assert.equal(T.isValidStateV2(migrated), true)
  const again = T.validateAndMigrateState(migrated)
  assert.equal(again.ok, true)
  assert.equal(again.migratedFrom, 2)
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
  assert.equal(pausedMigrated.state.session.endsAt, null)
  assert.equal(pausedMigrated.state.session.pausedAt, T0 - 1000)
  assert.equal(pausedMigrated.state.session.remainingMs, 20 * MIN)
  assert.equal(pausedMigrated.state.expedition.returnsAt, T0 + 20 * MIN)

  // 暂停的 flow 会话迁移后仍有效
  const flowPaused = makeFlowBase()
  engine.settle(flowPaused, T0 + 6 * MIN)
  engine.pauseFocus(flowPaused, T0 + 6 * MIN)
  assert.equal(T.validateAndMigrateState(flowPaused).ok, true)
})

// ---------------------------------------------------------------------------
// 2. v1 严格拒绝
// ---------------------------------------------------------------------------

test('2. v1 严格校验：非 P0 形状、P1 新内容、缺字段或多余字段一律拒绝', () => {
  const cases = [
    ['缺少 schemaVersion', state => { delete state.schemaVersion }],
    ['schemaVersion 未知', state => { state.schemaVersion = 3 }],
    ['plots 已补齐到 8（不是 v1 形状）', state => { state.world.plots.push(structuredClone(EMPTY_PLOT), structuredClone(EMPTY_PLOT)) }],
    ['plots 只有 5 块', state => { state.world.plots.pop() }],
    ['plotCount 为 7', state => { state.world.plotCount = 7 }],
    ['含新设置 ambientTrack', state => { state.settings.ambientTrack = 'off' }],
    ['设置缺 showCapsule', state => { delete state.settings.showCapsule }],
    ['含萤火湿地发现', state => { state.world.discoveries['firefly-marsh-01'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 } }],
    ['含 firefly-marsh 升级', state => { state.world.purchasedUpgrades.push('firefly-marsh') }],
    ['含 plot-7 升级', state => { state.world.purchasedUpgrades.push('plot-7') }],
    ['含装饰升级', state => { state.world.purchasedUpgrades.push('deco-lantern') }],
    ['解锁了 firefly-marsh 目的地', state => { state.world.unlockedDestinations.push('firefly-marsh') }],
    ['lastDestinationId 为 firefly-marsh', state => { state.world.lastDestinationId = 'firefly-marsh' }],
    ['历史记录带 flow 字段', state => { state.history[0].flow = false }],
    ['会话带 flow 字段', state => { state.session.flow = false }],
    ['报告事件带 flow 字段', state => { state.pendingReport.events[0].flow = false }],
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
// 3. v2 正向：引擎生命周期 / 老记录 / 全部新 id
// ---------------------------------------------------------------------------

test('3. v2 正向：引擎全生命周期状态、缺省 flow 的老记录、全部新升级/目的地/发现 id 均通过', () => {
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
    assert.equal(T.isValidStateV2(state), true, `引擎状态应通过校验：${label}`)
    assert.equal(T.validateAndMigrateState(state).ok, true, `validateAndMigrateState：${label}`)
  }

  // v2 中缺省 flow 的历史/报告（老 P0 记录）仍按 fixed 处理
  const legacyRecords = makeCompletedBase()
  delete legacyRecords.history[0].flow
  delete legacyRecords.pendingReport.events[0].flow
  assert.equal('flow' in legacyRecords.history[0], false)
  assert.equal('flow' in legacyRecords.pendingReport.events[0], false)
  assert.equal(T.isValidStateV2(legacyRecords), true)

  // 固定会话 flow:false 与缺省 flow 都有效
  const fixedNoFlow = makeFixedBase()
  delete fixedNoFlow.session.flow
  assert.equal(T.isValidStateV2(fixedNoFlow), true)

  // 全部新升级、第三目的地、发现与暂停的固定会话
  const full = engine.createInitialState(T0)
  full.world.plotCount = 8
  full.world.unlockedCrops = ['sprout', 'gold', 'star']
  full.world.unlockedDestinations = [...DESTINATION_ORDER]
  full.world.lastDestinationId = 'firefly-marsh'
  full.world.purchasedUpgrades = [...UPGRADE_ORDER]
  full.world.discoveries = Object.fromEntries(
    DISCOVERIES.map(discovery => [discovery.id, { firstFoundAt: T0, lastFoundAt: T0, count: 1 }]),
  )
  full.settings = {
    ...DEFAULT_SETTINGS,
    ambientTrack: 'stream',
    ambientVolume: 0,
    seasonEffects: false,
    capsulePos: { x: 0, y: 1 },
    linkDshSession: true,
  }
  assert.equal(full.world.purchasedUpgrades.length, 11)
  assert.equal(T.isValidStateV2(full), true)

  // P0 迁移后的暂停固定会话（endsAt null）在 v2 中也有效
  const pausedFixed = makeFixedBase()
  engine.settle(pausedFixed, T0 + 5 * MIN)
  engine.pauseFocus(pausedFixed, T0 + 5 * MIN)
  assert.equal(pausedFixed.session.endsAt, null)
  assert.equal(T.isValidStateV2(pausedFixed), true)

  // 暂停的 flow 与 flow 目的地 firefly-marsh 有效
  const fireflyFlow = engine.createInitialState(T0)
  fireflyFlow.world.unlockedDestinations.push('firefly-marsh')
  engine.startFocus(fireflyFlow, T0, { mode: 'flow', destinationId: 'firefly-marsh' })
  engine.pauseFocus(fireflyFlow, T0 + MIN)
  assert.equal(T.isValidStateV2(fireflyFlow), true)
})

// ---------------------------------------------------------------------------
// 4. v2 严格拒绝：设置 / 世界 / 地块
// ---------------------------------------------------------------------------

test('4. v2 严格校验（设置/世界/地块）：缺失、未知枚举、越界、未知 id、多余字段全部拒绝', () => {
  const initial = engine.createInitialState(T0)

  // --- 设置 ---
  for (const key of ['ambientTrack', 'ambientVolume', 'seasonEffects', 'capsulePos', 'linkDshSession']) {
    rejectV2(`设置缺 ${key}`, initial, state => { delete state.settings[key] })
  }
  const settingsCases = [
    ['ambientTrack 未知', state => { state.settings.ambientTrack = 'metal' }],
    ['ambientTrack 非字符串', state => { state.settings.ambientTrack = null }],
    ['ambientVolume 小于 0', state => { state.settings.ambientVolume = -0.01 }],
    ['ambientVolume 大于 1', state => { state.settings.ambientVolume = 1.01 }],
    ['ambientVolume 字符串', state => { state.settings.ambientVolume = '0.5' }],
    ['ambientVolume NaN', state => { state.settings.ambientVolume = Number.NaN }],
    ['ambientVolume Infinity', state => { state.settings.ambientVolume = Number.POSITIVE_INFINITY }],
    ['seasonEffects 非布尔', state => { state.settings.seasonEffects = 1 }],
    ['linkDshSession 字符串', state => { state.settings.linkDshSession = 'false' }],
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
  for (const [label, mutate] of settingsCases) rejectV2(label, initial, mutate)

  // --- 世界 / 地块 / 发现 ---
  const worldCases = [
    ['未知顶层字段', state => { state.world.extra = 1 }],
    ['金币为负', state => { state.world.coins = -1 }],
    ['金币是字符串', state => { state.world.coins = '30' }],
    ['金币 NaN', state => { state.world.coins = Number.NaN }],
    ['plotCount 为 0', state => { state.world.plotCount = 0 }],
    ['plotCount 为 9', state => { state.world.plotCount = 9 }],
    ['plotCount 非整数', state => { state.world.plotCount = 4.5 }],
    ['plots 长度 7', state => { state.world.plots.pop() }],
    ['plots 长度 9', state => { state.world.plots.push(structuredClone(EMPTY_PLOT)) }],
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
    ['purchasedUpgrades 未知', state => { state.world.purchasedUpgrades.push('plot-9') }],
    ['purchasedUpgrades 重复', state => { state.world.purchasedUpgrades = ['plot-5', 'plot-5'] }],
    ['purchasedUpgrades 未解锁的装饰名', state => { state.world.purchasedUpgrades.push('deco-unknown') }],
    ['discoveries 非对象', state => { state.world.discoveries = [] }],
    ['discoveries 未知 id', state => { state.world.discoveries['near-forest-99'] = { firstFoundAt: T0, lastFoundAt: T0, count: 1 } }],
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
  for (const [label, mutate] of worldCases) rejectV2(label, initial, mutate)

  // 未知顶层/缺失顶层字段
  for (const [label, mutate] of [
    ['顶层多字段', state => { state.extra = 1 }],
    ['缺 onboardingDone', state => { delete state.onboardingDone }],
    ['createdAt 字符串', state => { state.createdAt = 'x' }],
    ['lastSettledAt NaN', state => { state.lastSettledAt = Number.NaN }],
    ['schemaVersion 3', state => { state.schemaVersion = 3 }],
    ['schemaVersion 1（v2 形状）', state => { state.schemaVersion = 1 }],
    ['session 字符串', state => { state.session = 'none' }],
    ['history 非数组', state => { state.history = {} }],
    ['pendingReport 数组', state => { state.pendingReport = [] }],
    ['expedition 数组', state => { state.expedition = [] }],
    ['expedition 缺字段', state => { state.expedition = { id: 'e' } }],
    ['onboardingDone 非布尔', state => { state.onboardingDone = 1 }],
  ]) {
    rejectV2(label, initial, mutate)
  }
})

// ---------------------------------------------------------------------------
// 5. v2 严格拒绝：会话 / 探险
// ---------------------------------------------------------------------------

test('5. v2 严格校验（会话/探险）：flow 允许 null 形状，fixed/break 仍要求有限数字且禁止未知枚举', () => {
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
  ]) rejectV2(label, fixedActive, mutate)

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
  ]) rejectV2(label, fixedPausedState, mutate)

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
  ]) rejectV2(label, flowActive, mutate)

  for (const [label, mutate] of [
    ['暂停 flow 但 plannedMs 为数字', state => { state.session.plannedMs = 0 }],
    ['暂停 flow 但 flow=false', state => { state.session.flow = false }],
    ['暂停 flow 但 pausedAt 缺失', state => { delete state.session.pausedAt }],
    ['暂停 flow 但 elapsedMs 为负', state => { state.session.elapsedMs = -1 }],
  ]) rejectV2(label, flowPausedState, mutate)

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
  ]) rejectV2(label, breakState, mutate)

  // --- 探险 ---
  for (const [label, mutate] of [
    ['expedition 多余字段', state => { state.expedition.extra = 1 }],
    ['returnsAt 字符串', state => { state.expedition.returnsAt = 'x' }],
    ['destinationId 未知', state => { state.expedition.destinationId = 'moon' }],
    ['sessionId 为空', state => { state.expedition.sessionId = '' }],
    ['id 为空', state => { state.expedition.id = '' }],
    ['startedAt 字符串', state => { state.expedition.startedAt = 'x' }],
    ['缺 returnsAt', state => { delete state.expedition.returnsAt }],
  ]) rejectV2(label, fixedActive, mutate)
  // v2 中 flow 的 returnsAt 为 null 有效（已在测试 3 覆盖）
})

// ---------------------------------------------------------------------------
// 6. v2 严格拒绝：历史 / 报告 / 原型污染
// ---------------------------------------------------------------------------

test('6. v2 严格校验（历史/报告/原型污染）：畸形条目被拒绝，不接受任意对象', () => {
  const completed = makeCompletedBase()
  const flowCompleted = makeFlowCompletedBase()
  const fixedEntry = completed.history[0]
  assert.ok(fixedEntry.harvest.length >= 1)
  assert.ok(fixedEntry.discoveries.length >= 1)
  assert.equal(flowCompleted.history[0].flow, true)
  assert.equal(flowCompleted.history[0].plannedMs, null)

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
  ]) rejectV2(label, completed, mutate)

  for (const [label, mutate] of [
    ['flow 历史 plannedMs 为数字', state => { state.history[0].plannedMs = 20 * MIN }],
    ['flow 历史 flow=false', state => { state.history[0].flow = false }],
    ['flow 历史 status 未知', state => { state.history[0].status = 'done' }],
  ]) rejectV2(label, flowCompleted, mutate)
  assert.equal(T.isValidStateV2(flowCompleted), true)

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
  ]) rejectV2(label, completed, mutate)

  for (const [label, mutate] of [
    ['flow 报告 plannedMs 为数字', state => { state.pendingReport.events[0].plannedMs = 20 * MIN }],
    ['flow 报告 flow=false', state => { state.pendingReport.events[0].flow = false }],
    ['flow 报告 flow 非布尔', state => { state.pendingReport.events[0].flow = 'yes' }],
  ]) rejectV2(label, flowCompleted, mutate)
  assert.equal(T.isValidStateV2(flowCompleted), true)

  // 固定记录缺省 flow 的 v2 状态有效（测试 3 已覆盖），flow=false 也有效
  const fixedWithFalse = makeCompletedBase()
  assert.equal(fixedWithFalse.history[0].flow, false)
  assert.equal(fixedWithFalse.pendingReport.events[0].flow, false)
  assert.equal(T.isValidStateV2(fixedWithFalse), true)

  // --- 原型污染键：JSON.parse 产生的自有 __proto__/constructor/prototype 必须被拒绝 ---
  const serialized = JSON.stringify(engine.createInitialState(T0))
  const injected = [
    serialized.replace('"onboardingDone":', '"__proto__":{"polluted":true},"onboardingDone":'),
    serialized.replace('"ambientVolume":0.35', '"ambientVolume":0.35,"constructor":{"prototype":{"polluted":true}}'),
    serialized.replace('"plotCount":4', '"plotCount":4,"prototype":{"polluted":true}'),
  ]
  for (const text of injected) {
    const parsed = JSON.parse(text)
    assert.equal(T.isValidStateV2(parsed), false, '带原型污染键的状态应被拒绝')
    assert.equal(T.validateAndMigrateState(parsed).ok, false)
    assert.equal(({}).polluted, undefined)
    assert.equal(Object.prototype.polluted, undefined)
  }
  // 正常 JSON 往返仍有效
  assert.equal(T.isValidStateV2(JSON.parse(serialized)), true)
})

// ---------------------------------------------------------------------------
// 7. 持久化：v1 迁移备份 / .bak 恢复 / 损坏隔离
// ---------------------------------------------------------------------------

test('7. 持久化：v1 读取迁移前先写 state.v1-* 安全副本；.bak 可恢复 v1/v2；损坏主文件被隔离', async () => {
  await withProfile(async ({ dataDir }) => {
    const paths = T.statePaths()
    assert.equal(paths.dir, dataDir)

    // (a) 首次运行：新 v2 存档
    const first = T.loadState()
    assert.equal(first.loadedFrom, 'new')
    assert.equal(first.migratedFrom, null)
    assert.equal(first.state.schemaVersion, 2)
    assert.equal(first.state.world.plots.length, 8)
    assert.equal(T.isValidStateV2(first.state), true)
    T.saveState(first.state)
    assert.equal(T.isValidStateV2(JSON.parse(readFileSync(paths.state, 'utf8'))), true)
    assert.equal(existsSync(paths.backup), false)
    await removeTempDir(dataDir)
    mkdirSync(dataDir, { recursive: true })

    // (b) v1 主文件：loadState 迁移 + 写 v1 安全副本，但此刻不覆盖原 state.json
    const v1 = makeV1State(T0)
    writeJsonFile(paths.state, v1)
    const loaded = T.loadState()
    assert.equal(loaded.loadedFrom, 'state')
    assert.equal(loaded.migratedFrom, 1)
    assert.equal(loaded.state.schemaVersion, 2)
    assert.equal(loaded.state.world.plots.length, 8)
    assert.equal(loaded.state.world.coins, v1.world.coins)
    const v1Backups = listFiles(dataDir, /^state\.v1-.*\.json$/)
    assert.equal(v1Backups.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, v1Backups[0]), 'utf8')), v1)
    assert.deepEqual(JSON.parse(readFileSync(paths.state, 'utf8')), v1, 'loadState 不应在写备份前覆盖原 v1 文件')

    // saveState 后：主文件 v2；.bak 是覆盖前的 v1；安全副本仍在
    T.saveState(loaded.state)
    const savedV2 = JSON.parse(readFileSync(paths.state, 'utf8'))
    assert.equal(T.isValidStateV2(savedV2), true)
    assert.equal(savedV2.schemaVersion, 2)
    assert.equal(savedV2.world.plots.length, 8)
    assert.equal(savedV2.world.discoveries['windbell-valley-02'].count, 2)
    assert.equal(T.isValidStateV1(JSON.parse(readFileSync(paths.backup, 'utf8'))), true)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 1)

    // (c) 主文件损坏 + .bak 为有效 v1：隔离损坏主文件，从 .bak 迁移并写安全副本
    await removeTempDir(dataDir)
    mkdirSync(dataDir, { recursive: true })
    writeFileSync(paths.state, '{not valid json', 'utf8')
    const backupV1 = makeV1State(T0)
    writeJsonFile(paths.backup, backupV1)
    const recovered = T.loadState()
    assert.equal(recovered.loadedFrom, 'backup')
    assert.equal(recovered.migratedFrom, 1)
    assert.equal(recovered.state.schemaVersion, 2)
    assert.equal(recovered.state.world.coins, backupV1.world.coins)
    const corrupt = listFiles(dataDir, /^state\.corrupt-.*\.json$/)
    assert.equal(corrupt.length, 1)
    assert.equal(readFileSync(join(dataDir, corrupt[0]), 'utf8'), '{not valid json')
    assert.equal(existsSync(paths.state), false, '损坏主文件已被移走')
    const recoveryV1Copy = listFiles(dataDir, /^state\.v1-.*\.json$/)
    assert.equal(recoveryV1Copy.length, 1)
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, recoveryV1Copy[0]), 'utf8')), backupV1)
    T.saveState(recovered.state)
    assert.equal(T.isValidStateV2(JSON.parse(readFileSync(paths.state, 'utf8'))), true)
    assert.equal(T.isValidStateV1(JSON.parse(readFileSync(paths.backup, 'utf8'))), true)

    // (d) 主文件是 schema 非法（JSON 可解析）+ .bak 为 v2：回退 v2，不写 v1 副本
    await removeTempDir(dataDir)
    mkdirSync(dataDir, { recursive: true })
    writeJsonFile(paths.state, { schemaVersion: 2, broken: true })
    const backupV2 = engine.createInitialState(T0)
    backupV2.world.coins = 4321
    writeJsonFile(paths.backup, backupV2)
    const recoveredV2 = T.loadState()
    assert.equal(recoveredV2.loadedFrom, 'backup')
    assert.equal(recoveredV2.migratedFrom, 2)
    assert.deepEqual(recoveredV2.state, backupV2)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 1)
    assert.equal(listFiles(dataDir, /^state\.v1-.*\.json$/).length, 0)
    assert.equal(existsSync(paths.state), false)

    // (e) 主文件无效且 .bak 也损坏：新存档，且两者都被隔离/保留
    await removeTempDir(dataDir)
    mkdirSync(dataDir, { recursive: true })
    writeFileSync(paths.state, 'garbage', 'utf8')
    writeFileSync(paths.backup, 'also garbage', 'utf8')
    const none = T.loadState()
    assert.equal(none.loadedFrom, 'new')
    assert.equal(none.state.schemaVersion, 2)
    assert.equal(listFiles(dataDir, /^state\.corrupt-.*\.json$/).length, 1)
    assert.equal(readFileSync(paths.backup, 'utf8'), 'also garbage')
  })
})

// ---------------------------------------------------------------------------
// 8. 导出 envelope 与导入校验（纯逻辑）
// ---------------------------------------------------------------------------

test('8. 导出 envelope 结构；validateImportEnvelope 只接受 formatVersion 1 的 focus-world-save', () => {
  const state = engine.createInitialState(T0)
  const envelope = T.buildExportEnvelope(state, T0)
  assert.deepEqual(Object.keys(envelope).sort(), ['appVersion', 'exportedAt', 'format', 'formatVersion', 'state'])
  assert.equal(envelope.format, 'focus-world-save')
  assert.equal(envelope.format, 'focus-world-save')
  assert.equal(envelope.formatVersion, 1)
  assert.equal(envelope.appVersion, '0.2.0')
  assert.equal(envelope.appVersion, T.APP_VERSION)
  assert.equal(envelope.exportedAt, new Date(T0).toISOString())
  assert.equal(envelope.state, state)
  assert.equal('ok' in envelope, false)

  // 有效 v2 envelope
  const parsedV2 = T.validateImportEnvelope(envelope)
  assert.equal(parsedV2.ok, true)
  assert.equal(parsedV2.migratedFrom, 2)
  assert.deepEqual(parsedV2.state, state)
  assert.notEqual(parsedV2.state, state)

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
  assert.equal(parsedV1.state.schemaVersion, 2)
  assert.equal(parsedV1.state.world.plots.length, 8)
  assert.equal(parsedV1.state.world.coins, 123)
  assert.equal(T.isValidStateV2(parsedV1.state), true)

  // flow 会话的 v2 envelope 也有效
  assert.equal(T.validateImportEnvelope(T.buildExportEnvelope(makeFlowBase(), T0)).ok, true)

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
    ['state 未知版本', (() => { const e = clone(); e.state.schemaVersion = 3; return e })()],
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
  assert.equal(okResult.state.schemaVersion, 2)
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

test('10. 资产：仅允许 svg/wav/ogg、MIME 正确、目录 containment、单文件 4 MiB 上限', async () => {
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
    await removeTempDir(dir)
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
    assert.deepEqual(status.journal, { found: 0, total: 24 })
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

test('12. action 路由：透传 mode 与新设置、错误 code 稳定且失败不改存档、resetSave 生成 v2', async () => {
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
        seasonEffects: false,
        linkDshSession: true,
      },
    })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.settings.ambientTrack, 'rain')
    assert.equal(res.json.snapshot.state.settings.ambientVolume, 0.6)
    assert.deepEqual(res.json.snapshot.state.settings.capsulePos, { x: 0.2, y: 0.8 })
    assert.equal(res.json.snapshot.state.settings.seasonEffects, false)
    assert.equal(res.json.snapshot.state.settings.linkDshSession, true)
    const diskSettings = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8')).settings
    assert.equal(diskSettings.ambientTrack, 'rain')
    assert.equal(diskSettings.ambientVolume, 0.6)
    assert.deepEqual(diskSettings.capsulePos, { x: 0.2, y: 0.8 })

    // 新设置非法 → invalid-settings；设置与进行中的 Flowtime 都不变
    const beforeBadSettings = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8')).settings
    res = await postAction(host, { type: 'updateSettings', patch: { ambientVolume: 2 } })
    assert.equal(res.response.status, 400)
    assert.deepEqual(res.json, { ok: false, error: T.errorFor('invalid-settings'), done: false })
    res = await postAction(host, { type: 'updateSettings', patch: { capsulePos: { x: 2, y: 0 } } })
    assert.equal(res.response.status, 400)
    assert.equal(res.json.error.code, 'invalid-settings')
    const afterBadSettings = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.deepEqual(afterBadSettings.settings, beforeBadSettings)
    assert.equal(afterBadSettings.settings.ambientTrack, 'rain')
    assert.equal(afterBadSettings.settings.ambientVolume, 0.6)
    assert.deepEqual(afterBadSettings.settings.capsulePos, { x: 0.2, y: 0.8 })
    assert.equal(afterBadSettings.session.flow, true)

    // 结束 Flowtime（<5 分钟 → early）
    res = await postAction(host, { type: 'endFocusEarly' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.session, null)
    assert.equal(res.json.snapshot.state.history[0].flow, true)
    assert.equal(res.json.snapshot.state.history[0].plannedMs, null)
    assert.equal(res.json.snapshot.state.history[0].status, 'early')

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

    // resetSave → v2 新存档（含新设置默认值与 8 个地块槽位）
    res = await postAction(host, { type: 'resetSave' })
    assert.equal(res.response.status, 200)
    assert.equal(res.json.snapshot.state.schemaVersion, 2)
    assert.equal(res.json.snapshot.state.world.plots.length, 8)
    assert.deepEqual(res.json.snapshot.state.settings, { ...DEFAULT_SETTINGS })
    const savedReset = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(savedReset.schemaVersion, 2)
    assert.equal(savedReset.world.plots.length, 8)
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
    assert.equal(body.appVersion, '0.2.0')
    assert.equal(Number.isFinite(Date.parse(body.exportedAt)), true)
    assert.equal(body.state.schemaVersion, 2)
    assert.equal(body.state.session.flow, true)
    assert.equal(body.state.session.label, 'export-flow')
    // 导出时按 now settle：elapsedMs 至少增长等待时长，并写回 state.json
    assert.ok(
      body.state.session.elapsedMs >= importedElapsed + 40,
      `导出前应 settle：${body.state.session.elapsedMs} vs ${importedElapsed}`,
    )
    const onDisk = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(onDisk.session.elapsedMs, body.state.session.elapsedMs)
    // 导出结果是合法导入 envelope
    assert.equal(T.validateImportEnvelope(body).ok, true)
  })
})

// ---------------------------------------------------------------------------
// 14. import 路由：成功路径
// ---------------------------------------------------------------------------

test('14. import 路由：成功替换并返回 snapshot、v1 迁移、按 now settle、写前置备份与 .bak', async () => {
  await withProfile(async ({ dataDir }) => {
    const host = createHost()
    const initialEnvelope = (await getExport(host)).json
    const initialCoins = initialEnvelope.state.world.coins
    assert.equal(initialCoins, 30)

    // 修改导出的 v2 存档：金币、新设置、发现、地块
    const next = structuredClone(initialEnvelope.state)
    next.world.coins = 777
    next.settings.ambientTrack = 'stream'
    next.settings.ambientVolume = 0.9
    next.settings.capsulePos = { x: 0.1, y: 0.2 }
    next.settings.seasonEffects = false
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
    assert.equal(result.json.snapshot.state.settings.seasonEffects, false)
    assert.equal(result.json.snapshot.state.world.discoveries['near-forest-01'].count, 1)
    assert.equal(result.json.snapshot.derived.uniqueDiscoveries, 1)
    assert.equal(result.json.snapshot.state.world.plots[2].cropId, 'gold')
    // 前置备份（旧状态 coins 30）+ .bak（旧存档）；在后续任何 GET/settle 覆盖 .bak 之前检查
    const preImport = listFiles(dataDir, /^state\.pre-import-.*\.json$/)
    assert.equal(preImport.length, 1)
    assert.equal(JSON.parse(readFileSync(join(dataDir, preImport[0]), 'utf8')).world.coins, initialCoins)
    const bak = JSON.parse(readFileSync(join(dataDir, 'state.json.bak'), 'utf8'))
    assert.equal(bak.world.coins, initialCoins)
    assert.equal(T.isValidStateV2(bak), true)
    // 存档与内存状态同步
    const snapped = await getSnapshot(host)
    assert.equal(snapped.json.snapshot.state.world.coins, 777)
    const onDisk = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(onDisk.world.coins, 777)
    assert.equal(onDisk.schemaVersion, 2)

    // 导入 v1 envelope（P0 导出）：迁移到 v2，保留用户数据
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
    assert.equal(v1Snapshot.state.schemaVersion, 2)
    assert.equal(v1Snapshot.state.world.plots.length, 8)
    assert.equal(v1Snapshot.state.world.plotCount, 6)
    assert.equal(v1Snapshot.state.world.coins, 123)
    assert.deepEqual(v1Snapshot.state.settings, {
      ...v1Fixture.settings,
      ambientTrack: 'off',
      ambientVolume: 0.35,
      seasonEffects: true,
      capsulePos: null,
      linkDshSession: false,
    })
    assert.equal(v1Snapshot.state.world.discoveries['windbell-valley-02'].count, 2)
    assert.equal(v1Snapshot.state.session.kind, 'focus')
    assert.equal(v1Snapshot.state.session.label, '旧存档')
    assert.equal(v1Snapshot.state.session.destinationId, 'windbell-valley')
    assert.equal(v1Snapshot.state.history[0].label, '旧固定轮')
    const diskAfterV1 = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(diskAfterV1.schemaVersion, 2)
    assert.equal(diskAfterV1.world.plots.length, 8)
    assert.equal(diskAfterV1.world.coins, 123)

    // 导入时按 now settle：导入一个已经到点的固定专注（10 分钟前开始、5 分钟时长）
    const now = Date.now()
    const expiredState = engine.createInitialState(now - 10 * MIN)
    engine.startFocus(expiredState, now - 10 * MIN, { minutes: 5 })
    assert.equal(expiredState.session.kind, 'focus')
    const expiredEnvelope = T.buildExportEnvelope(expiredState, now)
    const settledImport = await postImportText(host, JSON.stringify(expiredEnvelope))
    assert.equal(settledImport.response.status, 200)
    const settledState = settledImport.json.snapshot.state
    assert.equal(settledState.schemaVersion, 2)
    assert.equal(settledState.session, null, '导入后应按 now 结算到点会话')
    assert.equal(settledState.history.length, 1)
    assert.equal(settledState.history[0].status, 'completed')
    assert.equal(settledState.history[0].flow, false)
    assert.equal(settledState.history[0].plannedMs, 5 * MIN)
    assert.equal(settledState.world.stats.completedFocusCount, 1)
    assert.equal(settledState.world.stats.totalFocusMs, 5 * MIN)
    assert.equal(T.isValidStateV2(settledState), true)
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
      ['state 未知版本', JSON.stringify({ ...envelope, state: { schemaVersion: 3 } })],
      ['state 设置非法', JSON.stringify((() => { const e = structuredClone(envelope); e.state.settings.ambientVolume = 9; return e })())],
      ['state flow 会话形状错误', JSON.stringify((() => {
        const e = structuredClone(envelope)
        const flow = makeFlowBase()
        flow.session.plannedMs = 25 * MIN
        e.state = flow
        return e
      })())],
      ['state 历史畸形', JSON.stringify((() => { const e = structuredClone(envelope); e.state.history = ['bad']; return e })())],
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
    assert.equal(latest.schemaVersion, 2)
    for (const name of backups) {
      assert.equal(T.isValidStateV2(JSON.parse(readFileSync(join(dataDir, name), 'utf8'))), true, `${name} 应为合法 v2 状态`)
    }
  })
})

// ---------------------------------------------------------------------------
// 16. asset 路由
// ---------------------------------------------------------------------------

test('16. asset 路由：真实 SVG 正常返回（MIME/no-store），遍历/未知/非白名单 404', async () => {
  await withProfile(async () => {
    const host = createHost()
    const coin = await callRoute(host, 'GET', '/api/focus-world/asset?name=coin.svg')
    assert.equal(coin.response.status, 200)
    assert.equal(coin.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8')
    assert.equal(coin.response.headers.get('cache-control'), 'no-store')
    assert.match(coin.text, /<svg/)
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

test('17. apply 启动：读取 v1 存档先写安全副本再覆盖为 v2；所有错误 code 有中文兜底', async () => {
  await withProfile(async ({ dataDir }) => {
    const now = Date.now()
    const v1 = makeV1State(now)
    writeJsonFile(join(dataDir, 'state.json'), v1)
    const host = createHost()
    // state.json 已覆盖为 v2；.bak 保留 v1；state.v1-* 安全副本保留 v1
    const stateFile = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf8'))
    assert.equal(stateFile.schemaVersion, 2)
    assert.equal(stateFile.world.plots.length, 8)
    assert.equal(stateFile.world.coins, v1.world.coins)
    assert.equal(stateFile.world.discoveries['windbell-valley-02'].count, 2)
    assert.equal(stateFile.session.kind, 'focus')
    assert.equal(stateFile.session.label, '旧存档')
    assert.equal(T.isValidStateV2(stateFile), true)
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
      linkDshSession: false,
    })
    // 快照看到迁移后的 v2 状态与内容
    const snap = await getSnapshot(host)
    assert.equal(snap.json.snapshot.state.schemaVersion, 2)
    assert.equal(snap.json.snapshot.state.settings.defaultFocusMin, 15)
    assert.equal(snap.json.snapshot.state.world.plotCount, 6)
    assert.equal(snap.json.snapshot.state.world.plots.length, 8)
    assert.equal(snap.json.snapshot.derived.upgrades.length, 11)
    assert.equal(snap.json.snapshot.content.en !== undefined, true)
    // 只读工具看到迁移后的数据，不包含标签/历史
    const toolOutput = JSON.parse(await host.tools[0].execute({}, {}))
    assert.equal(toolOutput.mode, 'focus')
    assert.equal(toolOutput.coins, v1.world.coins)
    assert.equal(toolOutput.flow, false)
    assert.equal(toolOutput.plots.unlocked, 6)
    assert.equal(toolOutput.journal.found, 2)
    assert.equal(toolOutput.destination.id, 'windbell-valley')
    assert.equal(toolOutput.destination.name, '风铃谷')
    assert.equal(toolOutput.unlockedDestinations.includes('windbell-valley'), true)
    assert.equal(toolOutput.unlockedDestinations.includes('firefly-marsh'), false)
    assert.equal(JSON.stringify(toolOutput).includes('旧存档'), false)
  })

  // P0 + P1 错误码都有非空中文字符串；未知 code 有兜底
  for (const code of [
    'focus-active', 'no-active-focus', 'no-active-break', 'invalid-minutes', 'invalid-mode',
    'invalid-destination', 'destination-locked', 'plot-unavailable', 'plot-occupied', 'invalid-crop',
    'crop-locked', 'insufficient-gold', 'invalid-upgrade', 'upgrade-owned', 'upgrade-locked',
    'insufficient-discoveries', 'invalid-settings', 'invalid-request', 'unknown-action',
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

    // 用同名目录占据 .bak 路径，使 copyFileSync 必然失败。
    const bakPath = join(dataDir, 'state.json.bak')
    await removeTempDir(bakPath)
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
      assert.deepEqual(listFiles(dataDir, /\.tmp$/), [], '失败后不应遗留临时文件')
    } finally {
      await removeTempDir(bakPath)
    }

    // 内存仍为导入前的状态；此前失败未替换 state。
    const snap = await getSnapshot(host)
    assert.equal(snap.json.snapshot.state.world.coins, 30)
    assert.equal(snap.json.snapshot.state.settings.ambientTrack, 'breeze')
    assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).world.coins, 30)
    assert.deepEqual(listFiles(dataDir, /\.tmp$/), [])
  })
})
