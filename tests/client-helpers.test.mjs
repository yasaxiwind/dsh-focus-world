/**
 * 专注小世界 · Client 纯逻辑测试（无浏览器）
 *
 * 通过 vm + 最小 React/window 桩加载 client.js，只访问模块导出的
 * __testing 句柄，不执行 apply()、不访问网络/DOM、不读写真实存档。
 * 覆盖：中英字典一致性、内容本地化（含升级数组回归）、DSH 选择器的
 * 隐私最小化读取范围，以及 1A 的时段分段、胶囊世界状态、贴边判定、
 * 完成气泡文案/通知身份、手记完成页键。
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
  assert.equal(zhKeys.length, 366)
  for (const key of ['whaleAlt', 'fieldsHintPaused']) {
    assert.equal(typeof T.zh[key], 'string', `应新增中文 key：${key}`)
    assert.equal(typeof T.en[key], 'string', `应新增英文 key：${key}`)
  }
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
  assert.match(T.en.upgradeFocusNote, /unlocking and placing are paused/)
  assert.match(T.zh.ambientHint, /播放中切换音轨/)
  assert.match(T.en.ambientHint, /switching tracks/)
  assert.match(T.zh.errNotifyDenied, /系统或应用/)
  assert.match(T.en.errNotifyDenied, /system or app/)
  assert.match(T.zh.upgradeFocusNote, /这一轮结束/)
  assert.match(T.en.upgradeFocusNote, /round ends/)
  assert.match(T.zh.plotTapHintFocus, /结束后可种/)
  assert.equal(T.zh.journalSeenAgain, '又遇见了它。')
  assert.equal(T.en.journalSeenAgain, 'Met it again.')
  assert.doesNotMatch(T.en.journalSeenAgain, /\{n\}/)
  assert.doesNotMatch(T.en.upgradeNeedDiscoveries, /more discoveries needed/)
  assert.doesNotMatch(T.en.upgradeNeedGold, /more coins needed/)
  assert.equal(T.zh.chipFound, '已记下 {found} 条')
  assert.equal(T.en.chipFound, 'Recorded {found}')
  assert.equal(T.zh.reportSummaryFound, '已记下 {found} 条')
  assert.equal(T.en.reportSummaryFound, 'Recorded {found}')
  assert.doesNotMatch(T.zh.chipFound, /\{total\}/)
  assert.doesNotMatch(T.en.reportSummaryFound, /\{total\}/)
  assert.equal(T.zh.journalLockedDiscoveries, undefined)
  assert.equal(T.zh.journalUnknownTitle, undefined)
  assert.equal(T.zh.journalLockedNote, '等路通了，手记会自己多出几页。')
  assert.equal(T.zh.journalEmptyUnlocked, '这一带还很安静。下一趟回来，也许会多出点什么。')
  assert.equal(T.zh.seasonEffectsLabel, '场景氛围')
  assert.match(T.zh.capsuleHint, /收入侧边/)
  assert.match(T.en.capsuleHint, /side tab/)
  assert.equal(T.zh.plotBoardEyebrow, '草地告示牌')
  assert.equal(T.en.plotBoardEyebrow, 'Meadow notice')
  assert.equal(T.zh.plotBoardView, '点击查看')
  assert.equal(T.en.plotBoardView, 'View cost')
  assert.equal(T.zh.plotUnlockTitle, '扩建第 {index} 块地？')
  assert.equal(T.en.plotUnlockTitle, 'Expand plot {index}?')
  assert.equal(T.zh.plotUnlockConfirm, '花 {cost} 金币扩建')
  assert.equal(T.en.plotUnlockConfirm, 'Expand for {cost} coins')
  assert.equal(T.zh.plotUnlockPrereq, '先完成「{name}」')
  assert.equal(T.en.plotUnlockPrereq, 'Unlock {name} first')
  assert.match(T.zh.plotBoardAria, /扩建告示牌/)
  assert.match(T.en.plotBoardAria, /expansion notice board/i)
  assert.match(T.en.plotBoardAria, /costs \{cost\} coins/i)
  assert.equal(T.zh.plotBoardName, '扩建地块 {index}')
  assert.equal(T.en.plotBoardName, 'Plot {index}')
  assert.equal(T.zh.plotBoardNeedGold, '还差 {n} 金币')
  assert.equal(T.en.plotBoardNeedGold, 'Need {n} more')
  assert.equal(T.zh.upgradeNeedRareDiscovery, '需要稀有发现「{name}」')
  assert.equal(T.en.upgradeNeedRareDiscovery, 'Requires the rare discovery “{name}”')
  assert.equal(T.zh.upgradeRareDiscoveryFound, '已遇见稀有发现「{name}」')
  assert.equal(T.en.upgradeRareDiscoveryFound, 'Rare discovery found: “{name}”')
  assert.equal(T.zh.upgradeWaitingRareDiscovery, '还没遇见「{name}」')
  assert.equal(T.en.upgradeWaitingRareDiscovery, 'Not found yet: “{name}”')
  assert.equal(T.zh.errDiscoveryRequired, '还没遇见解锁它的稀有发现。')
  assert.match(T.en.errDiscoveryRequired, /rare discovery/i)
  assert.equal(T.zh.autoSeedRareLabel, '稀有种子也自动补种')
  assert.equal(T.en.autoSeedRareLabel, 'Auto-seed rare seeds too')
  assert.match(T.zh.autoSeedRareHint, /改种晨芽/)
  assert.match(T.en.autoSeedRareHint, /Morning Sprout/)
  assert.match(T.zh.planRareFallback, /晨芽/)
  assert.match(T.en.planRareFallback, /Morning Sprout/)
  assert.match(T.zh.fieldsRareFallback, /下次开始时/)
  assert.match(T.en.fieldsRareFallback, /next session/)
  assert.match(T.zh.pickerRareHint, /设置/)
  assert.match(T.en.pickerRareHint, /Settings/)

  // 2B：新增鲸鱼/暂停提示 key，角色分工与云舟文案；旧规则“5 分钟”口径保持不变。
  assert.equal(T.zh.whaleAlt, '云舟，一只带着星光灯笼的小鲸鱼')
  assert.equal(T.en.whaleAlt, 'Yunzhou, a little whale carrying a star lantern')
  assert.equal(T.zh.fieldsHintPaused, '已暂停，小苔也在歇脚')
  assert.equal(T.en.fieldsHintPaused, 'Paused — Xiaotai is taking a breather too')
  assert.equal(T.zh.helperRoleLabel, '小苔 · 照看田地')
  assert.equal(T.en.helperRoleLabel, 'Xiaotai · tending the fields')
  assert.equal(T.zh.capsuleWorldIdle, '{crop} · 小苔在田边')
  assert.equal(T.en.capsuleWorldIdle, '{crop} · Xiaotai by the fields')
  assert.equal(T.zh.welcomeBullet1, '开始专注，小苔照看田地，鲸鱼云舟会替你出门。')
  assert.equal(T.en.welcomeBullet1, 'Start a session: Xiaotai tends the fields, and Yunzhou the whale sets off.')
  assert.equal(T.zh.destTitle, '云舟去哪里？')
  assert.equal(T.en.destTitle, 'Where should Yunzhou go?')
  assert.equal(T.zh.destHint, '云舟会陪你走完这一轮')
  assert.equal(T.en.destHint, 'Yunzhou will be with you for the whole round')
  assert.equal(T.zh.breakSub, '小岛慢下来，云舟也回来了')
  assert.equal(T.en.breakSub, 'The island slows down, and Yunzhou is back')
  assert.equal(T.zh.reportTooShort, '这一轮不到 5 分钟，云舟空着手回来了。')
  assert.equal(T.en.reportTooShort, 'Under 5 minutes, so Yunzhou came back empty-handed.')
  assert.match(T.zh.reportTooShort, /不到 5 分钟/)
  assert.match(T.en.reportTooShort, /Under 5 minutes/)
  assert.equal(T.zh.journalIntro, '旅者云舟带回来的小东西。完成专注，或专注满 5 分钟后收工，都会至少带回一条发现；完整完成时偶尔多带一条。')
  assert.equal(T.en.journalIntro, 'Little things the traveler Yunzhou brings back. Finishing after at least 5 minutes of focus brings at least one discovery; a completed session sometimes brings one more.')
  assert.equal(T.zh.journalLockedTitle, '云舟还没有去过{destination}。')
  assert.equal(T.en.journalLockedTitle, 'Yunzhou hasn’t been to {destination} yet.')
  assert.equal(T.zh.notifyBody, '小岛收下了这一轮，云舟也回来了。')
  assert.equal(T.en.notifyBody, 'The island has received this session, and Yunzhou is back.')
  assert.equal(T.zh.capsuleWorldFocus, '{crop} · 云舟在{destination}')
  assert.equal(T.en.capsuleWorldFocus, '{crop} · Yunzhou in {destination}')
  assert.equal(T.zh.capsuleWorldBreak, '{crop} · 云舟回来了')
  assert.equal(T.en.capsuleWorldBreak, '{crop} · Yunzhou is back')
  assert.equal(T.zh.fieldsHintIdle, '点空地，小苔来种下一轮')
  assert.equal(T.en.fieldsHintIdle, 'Tap an empty plot — Xiaotai will plant the next round')
  assert.equal(T.zh.fieldsHintFocus, '专注中，小苔在田边照料')
  assert.equal(T.en.fieldsHintFocus, 'Focusing — Xiaotai is tending the fields')

  // 2B 文案边界：除手记介绍的桥接词外，客户端 UI 词典不再出现“旅者/traveler”。
  for (const [key, value] of Object.entries(T.zh)) {
    if (key === 'journalIntro') continue
    assert.doesNotMatch(value, /旅者/, `中文 UI 文案不应含“旅者”：${key}`)
  }
  for (const [key, value] of Object.entries(T.en)) {
    if (key === 'journalIntro') continue
    assert.doesNotMatch(value, /traveler/i, `英文 UI 文案不应含 traveler：${key}`)
  }
  assert.match(T.zh.journalIntro, /旅者云舟/)
  assert.match(T.en.journalIntro, /traveler Yunzhou/)
  assert.match(T.zh.journalIntro, /专注满 5 分钟后收工/)
  assert.match(T.en.journalIntro, /Finishing after at least 5 minutes of focus/)
})

test('deriveTimeOfDay：本机时间四段与边界', () => {
  const at = (hour, minute = 0) => new Date(2026, 0, 15, hour, minute, 0, 0)
  const cases = [
    [0, 0, 'night'],
    [4, 59, 'night'],
    [5, 0, 'morning'],
    [11, 59, 'morning'],
    [12, 0, 'afternoon'],
    [16, 59, 'afternoon'],
    [17, 0, 'dusk'],
    [19, 59, 'dusk'],
    [20, 0, 'night'],
    [23, 59, 'night'],
  ]
  for (const [hour, minute, expected] of cases) {
    assert.equal(T.deriveTimeOfDay(at(hour, minute)), expected, `${hour}:${String(minute).padStart(2, '0')}`)
  }
})

test('capsuleWorldText：空地/生长/成熟、专注/休息与锁定地块', () => {
  const crops = {
    sprout: { id: 'sprout', name: '晨芽', growMs: 10 * 60 * 1000 },
    gold: { id: 'gold', name: '金穗', growMs: 25 * 60 * 1000 },
    star: { id: 'star', name: '星蓝花', growMs: 50 * 60 * 1000 },
  }
  const destinations = {
    'near-forest': { name: '近郊林径' },
    'windbell-valley': { name: '风铃谷' },
    'firefly-marsh': { name: '萤火湿地' },
  }
  const content = { crops, destinations, rules: { growthRates: { idle: 0.25, focus: 1, break: 0.25 } } }
  const emptyPlots = Array.from({ length: 8 }, () => ({ cropId: null, growthMs: 0, lastCropId: null }))
  const now = 1_000_000
  const snapshot = ({ session = null, plotCount = 4, plots = emptyPlots } = {}) => ({
    now,
    content: { rules: content.rules },
    state: { session, world: { plotCount, plots } },
  })
  const zh = translateWith(T.zh)
  assert.equal(T.capsuleWorldText(snapshot(), content, now, zh), '田里空着 · 小苔在田边')
  const growing = emptyPlots.map((plot, index) => (index === 0 ? { ...plot, cropId: 'gold' } : plot))
  assert.equal(T.capsuleWorldText(snapshot({ plots: growing }), content, now, zh), '金穗正在长 · 小苔在田边')
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'focus', destinationId: 'near-forest' } }), content, now, zh),
    '金穗正在长 · 云舟在近郊林径',
  )
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'focus', destinationId: 'windbell-valley', pausedAt: now } }), content, now, zh),
    '金穗正在长 · 云舟在风铃谷',
  )
  // Flowtime 专注与暂停共用 away 文案；文案只由 mode/destination/crop 决定。
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'focus', flow: true, destinationId: 'windbell-valley' } }), content, now, zh),
    '金穗正在长 · 云舟在风铃谷',
  )
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'focus', flow: true, destinationId: 'firefly-marsh', pausedAt: now } }), content, now, zh),
    '金穗正在长 · 云舟在萤火湿地',
  )
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'break' } }), content, now, zh),
    '金穗正在长 · 云舟回来了',
  )
  const ripe = emptyPlots.map((plot, index) => (index === 0 ? { ...plot, cropId: 'gold', growthMs: crops.gold.growMs } : plot))
  assert.equal(T.capsuleWorldText(snapshot({ plots: ripe }), content, now, zh), '金穗已经熟了 · 小苔在田边')
  // Locked plots are ignored; a ripe crop on a locked plot must not win.
  const lockedRipe = emptyPlots.map((plot, index) => {
    if (index === 0) return { ...plot, cropId: 'sprout', growthMs: 0 }
    if (index === 1) return { ...plot, cropId: 'gold', growthMs: crops.gold.growMs }
    return plot
  })
  assert.equal(T.capsuleWorldText(snapshot({ plotCount: 1, plots: lockedRipe }), content, now, zh), '晨芽正在长 · 小苔在田边')
  // Live interpolation: snapshot.now + elapsed * rateFor(snapshot). Focus
  // grows at x1, idle at x0.25, and a paused focus session is frozen.
  const focusGrowing = snapshot({ plots: growing, session: { kind: 'focus', destinationId: 'near-forest' } })
  assert.equal(T.capsuleWorldText(focusGrowing, content, now + crops.gold.growMs - 1, zh), '金穗正在长 · 云舟在近郊林径')
  assert.equal(T.capsuleWorldText(focusGrowing, content, now + crops.gold.growMs, zh), '金穗已经熟了 · 云舟在近郊林径')
  assert.equal(T.capsuleWorldText(snapshot({ plots: growing }), content, now + crops.gold.growMs, zh), '金穗正在长 · 小苔在田边')
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'focus', destinationId: 'near-forest', pausedAt: now } }), content, now + crops.gold.growMs * 4, zh),
    '金穗正在长 · 云舟在近郊林径',
  )
  // Equal progress keeps the lower plot index; unknown crop ids are skipped.
  const tied = emptyPlots.map((plot, index) => {
    if (index === 0) return { ...plot, cropId: 'sprout', growthMs: 0 }
    if (index === 1) return { ...plot, cropId: 'gold', growthMs: 0 }
    return plot
  })
  assert.equal(T.capsuleWorldText(snapshot({ plots: tied }), content, now, zh), '晨芽正在长 · 小苔在田边')
  const withUnknown = emptyPlots.map((plot, index) => {
    if (index === 0) return { ...plot, cropId: 'mystery', growthMs: 0 }
    if (index === 1) return { ...plot, cropId: 'gold', growthMs: 0 }
    return plot
  })
  assert.equal(T.capsuleWorldText(snapshot({ plots: withUnknown }), content, now, zh), '金穗正在长 · 小苔在田边')
  const enContent = {
    ...content,
    crops: {
      ...crops,
      sprout: { ...crops.sprout, name: 'Morning Sprout' },
      gold: { ...crops.gold, name: 'Golden Ear' },
      star: { ...crops.star, name: 'Star-Blue Flower' },
    },
    destinations: {
      'near-forest': { name: 'Edgewood Trail' },
      'windbell-valley': { name: 'Windbell Valley' },
      'firefly-marsh': { name: 'Firefly Marsh' },
    },
  }
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing }), enContent, now, translateWith(T.en)),
    'Golden Ear is growing · Xiaotai by the fields',
  )
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'focus', destinationId: 'near-forest' } }), enContent, now, translateWith(T.en)),
    'Golden Ear is growing · Yunzhou in Edgewood Trail',
  )
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'focus', destinationId: 'windbell-valley', pausedAt: now } }), enContent, now, translateWith(T.en)),
    'Golden Ear is growing · Yunzhou in Windbell Valley',
  )
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'focus', flow: true, destinationId: 'firefly-marsh' } }), enContent, now, translateWith(T.en)),
    'Golden Ear is growing · Yunzhou in Firefly Marsh',
  )
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'focus', flow: true, destinationId: 'windbell-valley', pausedAt: now } }), enContent, now, translateWith(T.en)),
    'Golden Ear is growing · Yunzhou in Windbell Valley',
  )
  assert.equal(
    T.capsuleWorldText(snapshot({ plots: growing, session: { kind: 'break' } }), enContent, now, translateWith(T.en)),
    'Golden Ear is growing · Yunzhou is back',
  )
  // Without content.rules (older/partial snapshots), the idle fallback is
  // x0.25 too: at 2x growMs the crop is still growing, and ripens at 4x.
  const noRules = { now, state: { session: null, world: { plotCount: 4, plots: growing } } }
  assert.equal(T.capsuleWorldText(noRules, content, now + crops.gold.growMs * 2, zh), '金穗正在长 · 小苔在田边')
  assert.equal(T.capsuleWorldText(noRules, content, now + crops.gold.growMs * 4, zh), '金穗已经熟了 · 小苔在田边')
})

test('2B 鲸鱼姿态与场景资产：WHALE_ASSETS、whalePoseForSession、whaleSceneAsset', () => {
  // 三个纯函数/常量都必须通过 __testing 暴露，防止场景/胶囊/把手引用不一致。
  assert.equal(typeof T.WHALE_ASSETS, 'object')
  assert.equal(typeof T.whalePoseForSession, 'function')
  assert.equal(typeof T.whaleSceneAsset, 'function')

  const ASSET_NAME = /^[a-z0-9-]+\.(svg|wav|ogg)$/
  assert.deepEqual({ ...T.WHALE_ASSETS }, {
    idle: 'whale-idle.svg',
    away: 'whale-away.svg',
    back: 'whale-back.svg',
    icon: 'whale-icon.svg',
  })
  assert.equal(Object.isFrozen(T.WHALE_ASSETS), true, 'WHALE_ASSETS 应冻结')
  assert.equal(Object.keys(T.WHALE_ASSETS).length, 4)
  assert.equal(new Set(Object.values(T.WHALE_ASSETS)).size, 4, '四个鲸鱼资产文件名应互不相同')
  for (const [role, name] of Object.entries(T.WHALE_ASSETS)) {
    assert.equal(ASSET_NAME.test(name), true, `资产名应为 Host 允许的形状（${role}）：${name}`)
    assert.match(name, /^whale-[a-z]+\.svg$/, `鲸鱼资产应为 whale-*.svg：${name}`)
  }
  assert.equal(T.WHALE_ASSETS.icon, 'whale-icon.svg')

  // null/undefined/idle/focus（含暂停与 Flowtime）/break/未知 kind → idle/away/back。
  const cases = [
    [null, 'idle', 'whale-idle.svg'],
    [undefined, 'idle', 'whale-idle.svg'],
    [{ kind: 'idle' }, 'idle', 'whale-idle.svg'],
    [{ kind: 'focus' }, 'away', 'whale-away.svg'],
    [{ kind: 'focus', destinationId: 'near-forest' }, 'away', 'whale-away.svg'],
    [{ kind: 'focus', pausedAt: 1_800_000_000_000 }, 'away', 'whale-away.svg'],
    [{ kind: 'focus', flow: true }, 'away', 'whale-away.svg'],
    [{ kind: 'focus', flow: true, pausedAt: 1_800_000_000_000 }, 'away', 'whale-away.svg'],
    [{ kind: 'break' }, 'back', 'whale-back.svg'],
    [{ kind: 'unknown' }, 'idle', 'whale-idle.svg'],
    [{}, 'idle', 'whale-idle.svg'],
    ['focus', 'idle', 'whale-idle.svg'],
  ]
  for (const [session, pose, asset] of cases) {
    assert.equal(T.whalePoseForSession(session), pose, `姿态：${JSON.stringify(session)}`)
    assert.equal(T.whaleSceneAsset(session), asset, `场景资产：${JSON.stringify(session)}`)
    assert.equal(T.whaleSceneAsset(session), T.WHALE_ASSETS[pose])
  }
  // 场景姿态只用 idle/away/back，不误用胶囊图标。
  assert.equal(cases.every(([, , asset]) => asset !== T.WHALE_ASSETS.icon), true)
})

test('plotBoardCopy / plotUpgradeForIndex / plotUnlockAvailability：告示牌与确认窗状态', () => {
  const zh = translateWith(T.zh)
  const en = translateWith(T.en)
  const upgrades = [
    { id: 'plot-5', kind: 'plot', plotCount: 5, costGold: 80, name: '扩建地块 5' },
    { id: 'plot-6', kind: 'plot', plotCount: 6, costGold: 160, name: '扩建地块 6' },
    { id: 'plot-7', kind: 'plot', plotCount: 7, costGold: 280, name: '扩建地块 7' },
    { id: 'plot-8', kind: 'plot', plotCount: 8, costGold: 480, name: '扩建地块 8' },
    ...Array.from({ length: 8 }, (_, offset) => ({
      id: `plot-${9 + offset}`,
      kind: 'plot',
      plotCount: 9 + offset,
      costGold: 700 + offset * 200,
      name: `扩建地块 ${9 + offset}`,
    })),
    { id: 'star', kind: 'crop', costGold: 120, name: '星蓝花种子' },
  ]
  assert.equal(T.plotUpgradeForIndex(upgrades, 4)?.id, 'plot-5')
  assert.equal(T.plotUpgradeForIndex(upgrades, 7)?.id, 'plot-8')
  assert.equal(T.plotUpgradeForIndex(upgrades, 5)?.id, 'plot-6')
  assert.equal(T.plotUpgradeForIndex(upgrades, 6)?.id, 'plot-7')
  assert.equal(T.plotUpgradeForIndex(upgrades, 8)?.id, 'plot-9')
  assert.equal(T.plotUpgradeForIndex(upgrades, 15)?.id, 'plot-16')
  assert.equal(T.plotUpgradeForIndex(upgrades, 16), null)
  assert.equal(T.plotUpgradeForIndex(upgrades, -1), null)
  assert.equal(T.plotUpgradeForIndex(upgrades, 4.5), null)
  assert.equal(T.plotUpgradeForIndex(upgrades, Number.NaN), null)
  assert.equal(T.plotUpgradeForIndex(null, 4), null)

  const board = (overrides = {}) => ({
    id: 'plot-5',
    kind: 'plot',
    plotCount: 5,
    costGold: 80,
    name: '扩建地块 5',
    desc: '小岛多出一块可以耕种的土地。',
    available: true,
    owned: false,
    reason: null,
    ...overrides,
  })
  const available = T.plotBoardCopy(board(), 4, zh)
  assert.equal(available.hint, '点击查看')
  assert.equal(available.label, '扩建地块 5')
  assert.match(available.aria, /第 5 块地/)
  assert.match(available.aria, /扩建地块 5/)
  assert.match(available.aria, /80 金币/)
  assert.match(available.aria, /点击查看/)
  const enAvailable = T.plotBoardCopy(board({ name: 'Plot 5 Expansion' }), 4, en)
  assert.equal(enAvailable.hint, 'View cost')
  assert.equal(enAvailable.label, 'Plot 5')
  assert.match(enAvailable.aria, /Plot 5, expansion notice board: Plot 5 Expansion, costs 80 coins\. View cost/)
  const enPoor = T.plotBoardCopy(board({ name: 'Plot 5 Expansion', available: false, reason: 'insufficient-gold', missingGold: 35 }), 4, en)
  assert.equal(enPoor.hint, 'Need 35 more')
  assert.match(enPoor.aria, /Plot 5 Expansion, costs 80 coins\. Need 35 more/)
  const enPrereq = T.plotBoardCopy(board({ name: 'Plot 6 Expansion', id: 'plot-6', plotCount: 6, available: false, reason: 'prerequisite' }), 5, en)
  assert.equal(enPrereq.hint, 'Locked for now')
  const enFocusBoard = T.plotBoardCopy(board({ name: 'Plot 5 Expansion' }), 4, en)
  assert.equal(enFocusBoard.hint, 'View cost')
  const poor = T.plotBoardCopy(board({ available: false, reason: 'insufficient-gold', missingGold: 35, costGold: 80 }), 4, zh)
  assert.equal(poor.hint, '还差 35 金币')
  assert.match(poor.aria, /还差 35 金币/)
  const prereq = T.plotBoardCopy(board({ id: 'plot-6', plotCount: 6, available: false, reason: 'prerequisite' }), 5, zh)
  assert.equal(prereq.hint, '等待前置')
  const discoveries = T.plotBoardCopy(board({ available: false, reason: 'insufficient-discoveries', missingDiscoveries: 2 }), 4, zh)
  assert.equal(discoveries.hint, '还需要 2 个发现')
  assert.equal(T.plotBoardCopy(board({ owned: true }), 4, zh).hint, '已解锁')
  const fallback = T.plotBoardCopy(null, 4, zh)
  assert.equal(fallback.hint, '扩建后可用')
  assert.equal(fallback.aria, '第 5 块地，未开垦')
  assert.equal(fallback.title, '扩建后可用')
  assert.equal(fallback.label, '扩建后可用')

  const ready = T.plotUnlockAvailability(board(), 'idle')
  assert.equal(ready.confirmable, true)
  assert.equal(ready.statusKey, null)
  assert.equal(T.plotUnlockAvailability(board(), 'break').confirmable, true)
  const focused = T.plotUnlockAvailability(board(), 'focus')
  assert.equal(focused.confirmable, false)
  assert.equal(focused.statusKey, 'upgradeFocusNote')
  const blockedGold = T.plotUnlockAvailability(board({ available: false, reason: 'insufficient-gold', missingGold: 35 }), 'idle')
  assert.equal(blockedGold.confirmable, false)
  assert.equal(blockedGold.statusKey, 'upgradeNeedGold')
  assert.equal(blockedGold.statusParams.n, 35)
  const blockedPrereq = T.plotUnlockAvailability(board({ available: false, reason: 'prerequisite' }), 'idle')
  assert.equal(blockedPrereq.confirmable, false)
  assert.equal(blockedPrereq.statusKey, 'upgradePrereq')
  const blockedPrereqNamed = T.plotUnlockAvailability(board({ available: false, reason: 'prerequisite' }), 'idle', '扩建地块 6')
  assert.equal(blockedPrereqNamed.confirmable, false)
  assert.equal(blockedPrereqNamed.statusKey, 'plotUnlockPrereq')
  assert.equal(blockedPrereqNamed.statusParams.name, '扩建地块 6')
  assert.equal(translateWith(T.zh)(blockedPrereqNamed.statusKey, blockedPrereqNamed.statusParams), '先完成「扩建地块 6」')
  const blockedPrereqNamedEn = T.plotUnlockAvailability(board({ available: false, reason: 'prerequisite' }), 'idle', 'Plot 6 Expansion')
  assert.equal(translateWith(T.en)(blockedPrereqNamedEn.statusKey, blockedPrereqNamedEn.statusParams), 'Unlock Plot 6 Expansion first')
  const blockedDiscoveries = T.plotUnlockAvailability(board({ available: false, reason: 'insufficient-discoveries', missingDiscoveries: 2 }), 'idle')
  assert.equal(blockedDiscoveries.confirmable, false)
  assert.equal(blockedDiscoveries.statusKey, 'upgradeNeedDiscoveries')
  assert.equal(blockedDiscoveries.statusParams.n, 2)
  const owned = T.plotUnlockAvailability(board({ available: false, owned: true, reason: 'owned' }), 'idle')
  assert.equal(owned.confirmable, false)
  assert.equal(owned.statusKey, 'upgradeOwned')
  const missing = T.plotUnlockAvailability(null, 'idle')
  assert.equal(missing.confirmable, false)
  assert.equal(missing.statusKey, 'plotLocked')
})

test('capsuleDockSide：贴边阈值、紧凑默认舍入与非法值', () => {
  const wide = { width: 1280, height: 800 }
  const wideDefault = T.defaultCapsuleCenter(wide)
  assert.equal(T.capsuleDockSide(wideDefault, wide), null)
  const compact = { width: 1024, height: 768 }
  const compactDefault = T.defaultCapsuleCenter(compact)
  assert.equal(T.capsuleDockSide(compactDefault, compact), null)
  // Persisted positions are rounded to 5 decimal places; a compact default can
  // come back at a 11.996px gap. A vertical drag from there must still not dock.
  const roundedX = Math.round((compactDefault.x / compact.width) * 100000) / 100000
  const restoredDefault = { x: roundedX * compact.width, y: compactDefault.y }
  assert.ok(compact.width - restoredDefault.x - T.capsuleLayout(compact).width / 2 < 12)
  assert.equal(T.capsuleDockSide(restoredDefault, compact), null)
  assert.equal(T.capsuleDockSide({ x: compactDefault.x, y: 200 }, compact), null)
  const width = T.capsuleLayout(compact).width
  assert.equal(T.capsuleDockSide({ x: 8 + width / 2, y: 300 }, compact), 'left')
  assert.equal(T.capsuleDockSide({ x: compact.width - 8 - width / 2, y: 300 }, compact), 'right')
  // Strictly less than 10px: exactly 10px must stay free, just inside docks.
  assert.equal(T.capsuleDockSide({ x: 10 + width / 2, y: 300 }, compact), null)
  assert.equal(T.capsuleDockSide({ x: 10 + width / 2 - 0.01, y: 300 }, compact), 'left')
  assert.equal(T.capsuleDockSide({ x: compact.width - 10 - width / 2, y: 300 }, compact), null)
  assert.equal(T.capsuleDockSide({ x: compact.width - 10 - width / 2 + 0.01, y: 300 }, compact), 'right')
  assert.equal(T.capsuleDockSide({ x: compact.width / 2, y: 300 }, compact), null)
  const tiny = { width: 300, height: 500 }
  assert.equal(T.capsuleDockSide({ x: tiny.width / 2, y: 250 }, tiny), 'right')
  assert.equal(T.capsuleDockSide(null, compact), null)
  assert.equal(T.capsuleDockSide({ x: 100, y: 100 }, { width: 0, height: 0 }), null)
  assert.equal(T.validCapsuleDock('left'), 'left')
  assert.equal(T.validCapsuleDock('right'), 'right')
  for (const value of [null, undefined, '', 'LEFT', 'center', 0, ['left'], { side: 'left' }]) {
    assert.equal(T.validCapsuleDock(value), null)
  }
})

test('reportBubbleCopy / journalCompletionKey：气泡兜底与三地区完成页', () => {
  const zh = translateWith(T.zh)
  const completed = T.reportBubbleCopy({ events: [{ type: 'focus', status: 'completed' }] }, zh)
  assert.equal(completed.title, '专注完成')
  assert.equal(completed.body, '小岛把这一轮的东西收好了，点这里看看。')
  assert.equal(T.reportBubbleCopy({ events: [{ type: 'focus', status: 'early' }] }, zh).title, '小岛有新消息')
  assert.equal(T.reportBubbleCopy({ events: [{ type: 'harvest' }] }, zh).title, '小岛有新消息')
  assert.equal(T.reportBubbleCopy({}, zh).title, '小岛有新消息')
  const en = T.reportBubbleCopy({ events: [{ type: 'focus', status: 'completed' }] }, translateWith(T.en))
  assert.equal(en.title, 'Focus complete')
  assert.equal(
    T.journalCompletionKey('near-forest'),
    'journalCompleteNearForest',
  )
  assert.equal(T.journalCompletionKey('windbell-valley'), 'journalCompleteWindbellValley')
  assert.equal(T.journalCompletionKey('firefly-marsh'), 'journalCompleteFireflyMarsh')
  assert.equal(T.journalCompletionKey('unknown'), null)
  for (const key of ['journalCompleteNearForest', 'journalCompleteWindbellValley', 'journalCompleteFireflyMarsh']) {
    assert.equal(typeof T.zh[key], 'string')
    assert.equal(typeof T.en[key], 'string')
    assert.doesNotMatch(T.zh[key], /[0-9%]|完成率|收集率/)
    assert.doesNotMatch(T.en[key], /[0-9%]|completion rate/i)
  }
  // The Host appends events to the same pendingReport id and updates its
  // createdAt: both changes must produce a fresh local notice identity.
  const baseReport = { id: 'report-1', createdAt: 100, events: [{ type: 'focus', status: 'early' }] }
  const baseKey = T.reportNoticeKey(baseReport)
  assert.equal(baseKey, 'report-1:100:1')
  assert.equal(T.reportNoticeKey({ ...baseReport, createdAt: 200 }), 'report-1:200:1')
  assert.equal(
    T.reportNoticeKey({ ...baseReport, events: [...baseReport.events, { type: 'focus', status: 'completed' }] }),
    'report-1:100:2',
  )
  assert.notEqual(T.reportNoticeKey({ ...baseReport, createdAt: 200 }), baseKey)
  assert.notEqual(T.reportNoticeKey({ ...baseReport, events: [...baseReport.events, { type: 'harvest' }] }), baseKey)
  assert.equal(T.reportBubbleCopy({ ...baseReport, events: [...baseReport.events, { type: 'focus', status: 'completed' }] }, zh).title, '专注完成')
  assert.equal(T.reportNoticeKey(null), '')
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

test('growthUpgradeList：2A 列表只显示种子与路线，不含地块和装饰', () => {
  const source = [
    { id: 'plot-5', kind: 'plot' },
    { id: 'plot-8', kind: 'plot' },
    { id: 'star', kind: 'crop' },
    { id: 'radish', kind: 'crop' },
    { id: 'berry', kind: 'crop' },
    { id: 'glowgrass', kind: 'crop' },
    { id: 'windbell-valley', kind: 'destination' },
    { id: 'firefly-marsh', kind: 'destination' },
    { id: 'deco-lantern', kind: 'decoration' },
    { id: 'deco-mailbox', kind: 'decoration' },
  ]
  assert.equal(T.growthUpgradeList(source).map(item => item.id).join(','), 'star,radish,berry,glowgrass,windbell-valley,firefly-marsh')
  assert.equal(T.growthUpgradeList(null).length, 0)
  assert.equal(T.growthUpgradeList([null, { id: 'plot-16', kind: 'plot' }]).length, 0)
})

test('validateImportText：接受 1/2/3 版存档 envelope，拒绝其它 schemaVersion 与格式', () => {
  const envelope = version => ({
    format: 'focus-world-save',
    formatVersion: 1,
    appVersion: '0.2.2',
    exportedAt: new Date(2026, 11, 17, 12, 0, 0).toISOString(),
    state: { schemaVersion: version },
  })
  for (const version of [1, 2, 3]) {
    const result = T.validateImportText(JSON.stringify(envelope(version)))
    assert.equal(result.ok, true, `v${version} 应接受`)
    assert.equal(result.envelope.state.schemaVersion, version)
  }
  for (const version of [0, 4, '3', null, undefined]) {
    const result = T.validateImportText(JSON.stringify(envelope(version)))
    assert.equal(result.ok, false, `v${String(version)} 应拒绝`)
    assert.equal(result.key, 'importInvalidFormat')
  }
  const wrongFormat = T.validateImportText(JSON.stringify({ ...envelope(3), formatVersion: 2 }))
  assert.equal(wrongFormat.ok, false)
  assert.equal(wrongFormat.key, 'importInvalidFormat')
})

test('upgradeRequirementCopy：稀有发现门槛与前置同时存在时额外露出，已发现则不重复', () => {
  const content = { discoveryById: { 'windbell-valley-07': { title: '夜光种子' } } }
  const gated = {
    id: 'glowgrass',
    kind: 'crop',
    costGold: 260,
    requiresDiscoveryId: 'windbell-valley-07',
    owned: false,
    reason: 'prerequisite',
  }
  const fresh = T.upgradeRequirementCopy(gated, { world: { discoveries: {} } }, translateWith(T.zh), content)
  assert.equal(fresh.meta, '先完成前面的解锁')
  assert.equal(fresh.extraMeta, '需要稀有发现「夜光种子」')
  assert.equal(fresh.lockedText, '等待前置')
  const freshEn = T.upgradeRequirementCopy(gated, { world: { discoveries: {} } }, translateWith(T.en), {
    discoveryById: { 'windbell-valley-07': { title: 'Luminous Seeds' } },
  })
  assert.equal(freshEn.meta, 'Unlock the previous item first')
  assert.equal(freshEn.extraMeta, 'Requires the rare discovery “Luminous Seeds”')
  assert.equal(freshEn.lockedText, 'Locked for now')

  const foundState = { world: { discoveries: { 'windbell-valley-07': { foundAt: 1 } } } }
  const found = T.upgradeRequirementCopy(gated, foundState, translateWith(T.zh), content)
  assert.equal(found.meta, '先完成前面的解锁')
  assert.equal(found.extraMeta, null)

  const gate = T.upgradeRequirementCopy({ ...gated, reason: 'discovery-required' }, { world: { discoveries: {} } }, translateWith(T.zh), content)
  assert.equal(gate.meta, '需要稀有发现「夜光种子」')
  assert.equal(gate.extraMeta, null)
  assert.equal(gate.lockedText, '还没遇见「夜光种子」')

  const available = T.upgradeRequirementCopy({ ...gated, reason: undefined }, foundState, translateWith(T.zh), content)
  assert.equal(available.meta, '已遇见稀有发现「夜光种子」')
  assert.equal(available.extraMeta, null)

  const poor = T.upgradeRequirementCopy(
    { id: 'star', kind: 'crop', costGold: 120, owned: false, reason: 'insufficient-gold', missingGold: 90 },
    { world: { discoveries: {} } },
    translateWith(T.zh),
    content,
  )
  assert.equal(poor.meta, '还差 90 金币')
  assert.equal(poor.extraMeta, null)
  assert.equal(poor.lockedText, '金币还不够')
  const missingTitle = T.upgradeRequirementCopy(gated, { world: { discoveries: {} } }, translateWith(T.en), { discoveryById: {} })
  assert.equal(missingTitle.extraMeta, 'Requires the rare discovery “windbell-valley-07”')
  assert.equal(T.upgradeRequirementCopy(null, foundState, translateWith(T.zh), content).extraMeta, null)
})

test('版本与模块标识：client.js VERSION 与包版本一致，模块 id 与包名一致', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(source.includes(`id: '${pkg.name}'`), `client 模块 id 应匹配包名 ${pkg.name}`)
  assert.ok(source.includes(`const VERSION = '${pkg.version}'`), `client VERSION 应匹配包版本 ${pkg.version}`)
})
