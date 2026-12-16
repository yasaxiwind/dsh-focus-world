/**
 * 专注小世界 · Client 纯逻辑测试（无浏览器）
 *
 * 通过 vm + 最小 React/window 桩加载 client.js，只访问模块导出的
 * __testing 句柄，不执行 apply()、不访问网络/DOM、不读写真实存档。
 * 覆盖：中英字典一致性、内容本地化（含升级数组回归）、DSH 选择器的
 * 隐私最小化读取范围。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function loadClientTesting() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let definition
  const noop = () => {}
  const React = new Proxy({ Fragment: 'Fragment' }, { get: (target, prop) => (prop in target ? target[prop] : noop) })
  const sandbox = {
    window: { __ModuleLoader__: { load(value) { definition = value } } },
    document: {},
    navigator: {},
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URL,
    Blob,
    Intl,
    performance: { now: () => Date.now() },
    Audio: function Audio() {},
    Notification: undefined,
    localStorage: { getItem() { return null }, setItem() {} },
  }
  sandbox.globalThis = sandbox
  vm.runInNewContext(source, sandbox, { filename: 'client.js' })
  assert.ok(definition, 'client.js 应通过 __ModuleLoader__.load 注册工厂')
  const exported = definition.factory(id => (id === 'react' ? React : {}))
  assert.equal(typeof exported.apply, 'function')
  assert.ok(exported.__testing, 'client 应导出 __testing')
  return exported.__testing
}

const T = loadClientTesting()

function placeholders(value) {
  return [...String(value).matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(match => match[1]).sort().join(',')
}

function translateWith(dict) {
  return (key, params) => String(dict[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => (
    params && Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  ))
}

test('client 字典：中英键一一对应、无中文泄漏、占位符一致', () => {
  const zhKeys = Object.keys(T.zh).sort()
  const enKeys = Object.keys(T.en).sort()
  assert.deepEqual(enKeys, zhKeys)
  assert.equal(zhKeys.length, 332)
  for (const key of enKeys) {
    assert.equal(typeof T.en[key], 'string', key)
    assert.equal(typeof T.zh[key], 'string', key)
    assert.equal(/[\u4e00-\u9fff]/.test(T.en[key]), false, `英文值不应含中文：${key}`)
    assert.equal(placeholders(T.en[key]), placeholders(T.zh[key]), `占位符应一致：${key}`)
  }
})

test('文案回归：补种预报、手记口径、重置与英文单复数', () => {
  assert.match(T.zh.planSeeding, /\{crops\}/)
  assert.match(T.en.planSeeding, /\{crops\}/)
  assert.match(T.zh.fieldsAuto, /\{crops\}/)
  assert.match(T.en.fieldsAuto, /\{crops\}/)
  assert.match(T.zh.journalIntro, /5 分钟/)
  assert.match(T.en.journalIntro, /5 minutes/)
  assert.match(T.zh.dangerCopy, /不可恢复/)
  assert.match(T.en.dangerCopy, /can’t be undone/)
  assert.match(T.en.startFootFixed, /under 5 minutes/)
  assert.match(T.zh.startFootFixed, /不足 5 分钟/)
  assert.match(T.en.capsuleHint, /drag/i)
  assert.doesNotMatch(T.zh.capsuleHint, /右下角/)
  assert.match(T.zh.settingDefaultHint, /最近一次专注的模式/)
  assert.match(T.en.settingDefaultHint, /latest session/)
  assert.match(T.zh.planSkipped, /暂时空着/)
  assert.match(T.en.planSkipped, /plots left empty/)
  assert.doesNotMatch(T.zh.planSkipped, /空地暂时留空/)
  assert.match(T.zh.startFootFlow, /不足 5 分钟/)
  assert.match(T.en.startFootFlow, /under 5 minutes/)
  assert.match(T.en.journalIntro, /at least 5 minutes/)
  assert.doesNotMatch(T.en.journalIntro, /Finishing a session/)
  assert.match(T.en.journalUnknownCount, /undiscovered/)
  assert.doesNotMatch(T.en.journalUnknownCount, /unfound/)
  assert.match(T.en.upgradeFocusNote, /unlocking and placing are paused/)
  assert.match(T.zh.ambientHint, /播放中切换音轨/)
  assert.match(T.en.ambientHint, /switching tracks/)
  assert.match(T.zh.errNotifyDenied, /系统或应用/)
  assert.match(T.en.errNotifyDenied, /system or app/)
  assert.match(T.zh.upgradeFocusNote, /这一轮结束/)
  assert.match(T.en.upgradeFocusNote, /round ends/)
  assert.match(T.zh.plotTapHintFocus, /结束后可种/)
  assert.doesNotMatch(T.en.journalSeenAgain, /more times/)
  assert.match(T.en.journalSeenAgain, /Seen again/)
  assert.doesNotMatch(T.en.upgradeNeedDiscoveries, /more discoveries needed/)
  assert.doesNotMatch(T.en.upgradeNeedGold, /more coins needed/)
  assert.equal(T.zh.journalUnknownTitle, '尚未发现')
})

test('lastFocusMode：取最近一轮专注的模式，缺省固定', () => {
  assert.equal(T.lastFocusMode({ history: [] }), 'fixed')
  assert.equal(T.lastFocusMode({ history: [{ kind: 'focus', flow: true }] }), 'flow')
  assert.equal(T.lastFocusMode({ history: [{ kind: 'focus', flow: false }] }), 'fixed')
  assert.equal(T.lastFocusMode({
    history: [
      { kind: 'other', flow: true },
      { kind: 'focus', flow: true },
      { kind: 'focus', flow: false },
    ],
  }), 'flow')
  assert.equal(T.lastFocusMode(null), 'fixed')
})

test('formatSeedCrops：按作物聚合、显示生长分钟并按语言连接', () => {
  const content = {
    crops: {
      sprout: { id: 'sprout', name: '晨芽', growMs: 10 * 60 * 1000 },
      gold: { id: 'gold', name: '金穗', growMs: 25 * 60 * 1000 },
      star: { id: 'star', name: '星蓝花', growMs: 50 * 60 * 1000 },
    },
    cropOrder: ['sprout', 'gold', 'star'],
  }
  const plantings = [
    { plotIndex: 1, cropId: 'sprout', seedCost: 5 },
    { plotIndex: 2, cropId: 'gold', seedCost: 10 },
    { plotIndex: 3, cropId: 'sprout', seedCost: 5 },
  ]
  assert.equal(
    T.formatSeedCrops(plantings, content, translateWith(T.zh), 'zh'),
    '晨芽 ×2（10 生长分钟）、金穗 ×1（25 生长分钟）',
  )
  const enContent = {
    ...content,
    crops: {
      sprout: { ...content.crops.sprout, name: 'Morning Sprout' },
      gold: { ...content.crops.gold, name: 'Golden Ear' },
      star: { ...content.crops.star, name: 'Star-Blue Flower' },
    },
  }
  assert.equal(
    T.formatSeedCrops(plantings, enContent, translateWith(T.en), 'en'),
    'Morning Sprout ×2 (10 growth min), Golden Ear ×1 (25 growth min)',
  )
  assert.equal(T.formatSeedCrops([], content, translateWith(T.zh), 'zh'), '')
})

test('localizedContent：升级数组按 id 本地化（P1 回归）并保留缺失回退', () => {
  const snapshot = {
    content: {
      crops: { sprout: { id: 'sprout', name: '晨芽', blurb: '中文简介', growMs: 600000 } },
      cropOrder: ['sprout'],
      destinations: { 'near-forest': { name: '近郊林径', blurb: '中文简介' } },
      destinationOrder: ['near-forest'],
      // 与 Host getClientSnapshot 的真实形状一致：升级是数组。
      upgrades: [{ id: 'plot-5', name: '扩建地块 5', desc: '中文说明' }],
      upgradeOrder: ['plot-5'],
      discoveries: [{ id: 'near-forest-01', title: '中文标题', text: '中文正文' }],
      en: {
        crops: { sprout: { name: 'Morning Sprout', blurb: 'EN blurb' } },
        destinations: { 'near-forest': { name: 'Edgewood Trail', blurb: 'EN blurb' } },
        upgrades: { 'plot-5': { name: 'Plot 5 Expansion', desc: 'EN description' } },
        discoveries: { 'near-forest-01': { title: 'EN title', text: 'EN text' } },
      },
    },
  }
  const en = T.localizedContent(snapshot, 'en')
  assert.equal(Array.isArray(en.upgrades), false, '本地化后的 upgrades 应按 id 建立映射')
  assert.equal(en.upgrades['plot-5'].name, 'Plot 5 Expansion')
  assert.equal(en.upgrades['plot-5'].desc, 'EN description')
  assert.deepEqual(en.upgradeOrder, ['plot-5'])
  assert.equal(en.crops.sprout.name, 'Morning Sprout')
  assert.equal(en.destinations['near-forest'].name, 'Edgewood Trail')
  assert.equal(en.discoveries[0].title, 'EN title')
  const enWithoutUpgrade = T.localizedContent({
    content: { ...snapshot.content, en: { ...snapshot.content.en, upgrades: {} } },
  }, 'en')
  assert.equal(enWithoutUpgrade.upgrades['plot-5'].name, '扩建地块 5', '英文缺失时回退中文')
  const zh = T.localizedContent(snapshot, 'zh')
  assert.equal(zh.upgrades['plot-5'].name, '扩建地块 5')
})

test('pickDshSessions：只读取展示行的标题与已显示的待办预算（最小化读取）', () => {
  const ids = ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 'sub', 'blank']
  const byId = {}
  const titleAccess = []
  for (let index = 0; index < ids.length; index += 1) {
    const id = ids[index]
    const session = {
      updatedAt: 2000 - index,
      origin: id === 'sub' ? 'subagent' : 'user',
      blank: id === 'blank',
    }
    Object.defineProperty(session, 'displayTitle', {
      enumerable: true,
      get() {
        titleAccess.push(id)
        if (id === 'sub' || id === 'blank' || index >= 8) {
          throw new Error(`不应读取未展示会话的标题：${id}`)
        }
        return `Session ${index}`
      },
    })
    byId[id] = session
  }
  const projectionsBySession = {}
  const todoAccess = []
  for (let index = 0; index < ids.length; index += 1) {
    const id = ids[index]
    Object.defineProperty(projectionsBySession, id, {
      enumerable: true,
      get() {
        todoAccess.push(id)
        if (index >= 3) throw new Error(`不应读取已用尽预算的待办：${id}`)
        return {
          values: {
            todos: [
              { content: 'Task one', status: 'pending' },
              { content: 'Task two', status: 'in_progress' },
              { content: 'Task three', status: 'pending' },
              { content: 'Task four', status: 'pending' },
              { content: 'Task five', status: 'pending' },
              { content: 'Finished', status: 'completed' },
              { content: '   ', status: 'pending' },
            ],
          },
        }
      },
    })
  }

  // vm 创建的行数组来自另一个 realm，转成当前 realm 的普通数据再比较。
  const rows = JSON.parse(JSON.stringify(T.pickDshSessions({ ids, byId, projectionsBySession })))
  assert.deepEqual(rows.map(row => row.id), ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7'])
  assert.deepEqual(rows.map(row => row.title), Array.from({ length: 8 }, (_, index) => `Session ${index}`))
  for (let index = 0; index < 3; index += 1) {
    assert.deepEqual(rows[index].todos, ['Task one', 'Task two', 'Task three', 'Task four'])
  }
  for (let index = 3; index < 8; index += 1) assert.deepEqual(rows[index].todos, [])
  assert.deepEqual(titleAccess, ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7'])
  assert.deepEqual(todoAccess, ['s0', 's1', 's2'])
  assert.equal(rows.some(row => row.id === 'sub' || row.id === 'blank'), false)
})

test('版本与模块标识：client.js VERSION 与包版本一致，模块 id 与包名一致', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(source.includes(`id: '${pkg.name}'`), `client 模块 id 应匹配包名 ${pkg.name}`)
  assert.ok(source.includes(`const VERSION = '${pkg.version}'`), `client VERSION 应匹配包版本 ${pkg.version}`)
})
