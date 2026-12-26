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
import { DISCOVERIES } from '../lib/discoveries.js'
import { COMPANIONS, DESTINATIONS, DESTINATION_ORDER, UPGRADES } from '../lib/rules.js'
import { EN_CONTENT } from '../lib/content-en.js'
import { MAIL_KEEPSAKE, MAIL_LETTERS } from '../lib/letters.js'

function loadClientTesting({ record = false, react = null } = {}) {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let definition
  const noop = () => {}
  const createElement = (type, props, ...children) => ({ type, props: props || {}, children: children.flat() })
  const React = react || new Proxy({ Fragment: 'Fragment' }, {
    get: (target, prop) => {
      if (prop in target) return target[prop]
      if (record && prop === 'createElement') return createElement
      return noop
    },
  })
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
// Recording variant: React.createElement returns a plain element tree so the
// component contracts (art nodes, region page structure) can be asserted without
// a DOM. Only pure render functions without hooks are called on this handle.
const TR = loadClientTesting({ record: true })

function placeholders(value) {
  return [...String(value).matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(match => match[1]).sort().join(',')
}

function translateWith(dict) {
  return (key, params) => String(dict[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => (
    params && Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  ))
}

const REGION_3A_KEYS = [
  'regionPageEyebrow',
  'regionUnlockWickholmCapeTitle',
  'regionUnlockWickholmCape',
  'regionKeeperNotMet',
  'regionKeeperMet',
  'regionOpen',
  'regionOpenAria',
  'regionPageClose',
  'regionSceneAlt',
  'journalCompleteWickholmCape',
  'journalCompleteWickholmCapeSign',
  'journalCompleteWickholmCapeEyebrow',
]

const MAIL_UI_KEYS = [
  'tabMail',
  'mailTitle',
  'mailEyebrow',
  'mailReplyPrompt',
  'mailReplyHint',
  'mailReplyGroupAria',
  'mailSendReply',
  'mailSendBusy',
  'mailReplyFailed',
  'mailWaitingTitle',
  'mailWaitingBody',
  'mailTabNewLetterAria',
  'mailTabNewKeepsakeAria',
  'mailFromAxi',
  'mailFromIslander',
  'mailYourReplyLabel',
  'mailFinishedNote',
  'mailArchiveLabel',
  'mailReplied',
  'mailBackMail',
  'mailBackArchive',
]

const MAIL_ERROR_KEYS = {
  'mail-locked': 'errMailLocked',
  'mail-complete': 'errMailComplete',
  'mail-waiting': 'errMailWaiting',
  'mail-not-current': 'errMailNotCurrent',
  'invalid-mail-reply': 'errMailInvalidReply',
}

// Recording createElement keeps null/conditional children; real React drops
// them, so component-tree assertions look at the truthy children only.
function childNodes(node) {
  return (node && Array.isArray(node.children) ? node.children : []).filter(Boolean)
}

test('client 字典：中英键一一对应、无中文泄漏、占位符一致', () => {
  const zhKeys = Object.keys(T.zh).sort()
  const enKeys = Object.keys(T.en).sort()
  assert.deepEqual(enKeys, zhKeys)
  assert.equal(zhKeys.length, 404)
  for (const key of ['whaleAlt', 'fieldsHintPaused', ...REGION_3A_KEYS, ...MAIL_UI_KEYS, ...Object.values(MAIL_ERROR_KEYS)]) {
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

  // 3A：潮灯岬 / Wickholm Cape 区域页、守灯人、手记完成页与按钮文案。
  assert.equal(T.zh.regionPageEyebrow, '手记里的新地方')
  assert.equal(T.en.regionPageEyebrow, 'A new place in the journal')
  assert.equal(T.zh.regionUnlockWickholmCapeTitle, '雾外有灯')
  assert.equal(T.en.regionUnlockWickholmCapeTitle, 'A Light Beyond the Mist')
  assert.equal(T.zh.regionUnlockWickholmCape, '云舟把那粒从泥里捡回的星片带在身边，让它挨着灯笼。入夜后，萤火湿地照旧亮成一条河，可更远的水面上，又浮起一点小小的光——不是应和萤火，是隔着雾，朝这边应了一声。云舟循着那点光飞过芦苇，飞过潮声，一直飞到雾的尽头。')
  assert.equal(T.en.regionUnlockWickholmCape, 'Yunzhou kept the star from the mud close by the lantern. After dark, Firefly Marsh glowed as it always did, but farther out on the water another small light rose — not answering the fireflies. It was answering Yunzhou, across the mist. Yunzhou followed it over the reeds and the sound of the tide, all the way to the edge of the mist.')
  assert.equal(T.zh.regionKeeperNotMet, '守灯人 · 未遇见')
  assert.equal(T.en.regionKeeperNotMet, 'Lamp Keeper · Not met yet')
  assert.equal(T.zh.regionKeeperMet, '阿汐 · 守灯人 · 已遇见')
  assert.equal(T.en.regionKeeperMet, 'Axi, Lamp Keeper · Met')
  assert.equal(T.zh.regionOpen, '翻开这一页')
  assert.equal(T.en.regionOpen, 'Open this page')
  assert.equal(T.zh.regionOpenAria, '翻开{destination}这一页')
  assert.equal(T.en.regionOpenAria, 'Open the {destination} page')
  assert.equal(placeholders(T.zh.regionOpenAria), 'destination')
  assert.equal(placeholders(T.en.regionOpenAria), 'destination')
  assert.equal(T.zh.regionPageClose, '合上这一页')
  assert.equal(T.en.regionPageClose, 'Close this page')
  assert.equal(T.zh.regionSceneAlt, '海雾里的岬角：一座亮着灯的灯塔、守灯人的小屋，石阶通向水边。')
  assert.equal(T.en.regionSceneAlt, "A cape in the sea mist: a lit lighthouse, the keeper's cottage, and stone steps down to the water.")
  assert.equal(T.zh.journalCompleteWickholmCape, '潮灯岬的灯里，养着一小片不肯熄的黄昏。潮水写过的台阶、朝着海的邮筒、窗台上的第二只杯子、没有地址的信——我都收在这几页里了。守灯的人叫阿汐；隔着雾，我们互相答了三次，我又多答了一下，门就开了。往后雾还会再起，潮水还会漫上石阶；只要那盏灯亮着，我就知道，雾那边有人留着窗。')
  assert.equal(T.en.journalCompleteWickholmCape, 'The lamp at Wickholm Cape keeps a small piece of dusk that will not go out. The steps the tide writes, the postbox facing the sea, the second cup on the sill, the letter with no address — I have kept every one of them on these pages. The keeper’s name is Axi. Through the mist, we answered each other three times; I added one more, and the door opened. Mist will come again, and the tide will climb the steps. But as long as that lamp is lit, I will know there is someone on the far side of the mist who leaves the window open.')
  assert.equal(T.zh.journalCompleteWickholmCapeSign, '——云舟')
  assert.equal(T.en.journalCompleteWickholmCapeSign, '— Yunzhou')
  assert.equal(T.zh.journalCompleteWickholmCapeEyebrow, '潮灯岬留页')
  assert.equal(T.en.journalCompleteWickholmCapeEyebrow, 'A page kept from Wickholm Cape')
  // 3A 命名与边界：只用 Wickholm Cape / Axi, Lamp Keeper；不出现旧名 Tidelight；叙事/完成文案无数字进度。
  for (const key of REGION_3A_KEYS) {
    assert.doesNotMatch(T.zh[key], /Tidelight/i, `中文新文案不应出现 Tidelight：${key}`)
    assert.doesNotMatch(T.en[key], /Tidelight/i, `英文新文案不应出现 Tidelight：${key}`)
  }
  assert.match(T.en.journalCompleteWickholmCape, /Wickholm Cape/)
  assert.match(T.en.journalCompleteWickholmCapeEyebrow, /Wickholm Cape/)
  for (const key of ['regionUnlockWickholmCape', 'journalCompleteWickholmCape', 'journalCompleteWickholmCapeSign', 'journalCompleteWickholmCapeEyebrow']) {
    assert.doesNotMatch(T.zh[key], /[0-9%]/, `新叙事/完成文案不应含数字：${key}`)
    assert.doesNotMatch(T.en[key], /[0-9%]/, `新叙事/完成文案不应含数字：${key}`)
  }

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

test('2B/3A 鲸鱼姿态与场景资产：WHALE_ASSETS（含 hail）、whalePoseForSession、whaleSceneAsset', () => {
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
    hail: 'whale-hail.svg',
  })
  assert.equal(Object.isFrozen(T.WHALE_ASSETS), true, 'WHALE_ASSETS 应冻结')
  assert.equal(Object.keys(T.WHALE_ASSETS).length, 5)
  assert.equal(new Set(Object.values(T.WHALE_ASSETS)).size, 5, '五个鲸鱼资产文件名应互不相同')
  for (const [role, name] of Object.entries(T.WHALE_ASSETS)) {
    assert.equal(ASSET_NAME.test(name), true, `资产名应为 Host 允许的形状（${role}）：${name}`)
    assert.match(name, /^whale-[a-z]+\.svg$/, `鲸鱼资产应为 whale-*.svg：${name}`)
  }
  assert.equal(T.WHALE_ASSETS.icon, 'whale-icon.svg')
  assert.equal(T.WHALE_ASSETS.hail, 'whale-hail.svg')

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
  // 3A 区域页专用的候灯姿态不回灌进由会话推导的主场景姿态。
  assert.equal(cases.every(([, , asset]) => asset !== T.WHALE_ASSETS.hail), true)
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

test('reportBubbleCopy / journalCompletionKey：气泡兜底与四地区完成页', () => {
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
  assert.equal(T.journalCompletionKey('wickholm-cape'), 'journalCompleteWickholmCape')
  assert.equal(T.journalCompletionKey('unknown'), null)
  for (const key of ['journalCompleteNearForest', 'journalCompleteWindbellValley', 'journalCompleteFireflyMarsh', 'journalCompleteWickholmCape']) {
    assert.equal(typeof T.zh[key], 'string')
    assert.equal(typeof T.en[key], 'string')
    assert.doesNotMatch(T.zh[key], /[0-9%]|完成率|收集率/)
    assert.doesNotMatch(T.en[key], /[0-9%]|completion rate/i)
  }
  // 3A：旧三区共用眉题、无签名；潮灯岬用专属眉题与右对齐签名。
  for (const id of ['near-forest', 'windbell-valley', 'firefly-marsh']) {
    assert.equal(T.journalCompletionEyebrowKey(id), 'journalCompleteEyebrow')
    assert.equal(T.journalCompletionSignKey(id), null)
  }
  assert.equal(T.journalCompletionEyebrowKey('wickholm-cape'), 'journalCompleteWickholmCapeEyebrow')
  assert.equal(T.journalCompletionSignKey('wickholm-cape'), 'journalCompleteWickholmCapeSign')
  assert.equal(T.journalCompletionEyebrowKey('unknown'), 'journalCompleteEyebrow')
  assert.equal(T.journalCompletionSignKey('unknown'), null)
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

test('3A 区域辅助：art 资产名校验、区域页可用性、守灯人状态行', () => {
  assert.equal(T.validArtName('region-wickholm-cape.svg'), 'region-wickholm-cape.svg')
  assert.equal(T.validArtName('discovery-wickholm-01.svg'), 'discovery-wickholm-01.svg')
  for (const bad of ['', ' ', 'region.svg ', 'Region.svg', 'region_wickholm.svg', 'a/b.svg', '../x.svg', 'x.png', 'x.svg?q=1', null, undefined, 0, {}, ['x.svg']]) {
    assert.equal(T.validArtName(bad), null, `非法 art 名应被拒绝：${JSON.stringify(bad)}`)
  }
  assert.equal(T.regionPageAvailable({ id: 'wickholm-cape', art: 'region-wickholm-cape.svg' }), true)
  assert.equal(T.regionPageAvailable({ id: 'near-forest' }), false)
  assert.equal(T.regionPageAvailable({ id: 'x', art: '../x.svg' }), false)
  assert.equal(T.regionPageAvailable({ art: '' }), false)
  assert.equal(T.regionPageAvailable(null), false)
  assert.equal(T.regionPageAvailable(undefined), false)

  // 购买触发：只对目的地的路线且目的地有合法 art 时返回目标；旧路线/非路线购买不弹页。
  const content = {
    destinations: {
      'wickholm-cape': { id: 'wickholm-cape', art: 'region-wickholm-cape.svg' },
      'firefly-marsh': { id: 'firefly-marsh' },
      'near-forest': { id: 'near-forest' },
    },
  }
  assert.equal(T.regionUpgradeTarget({ kind: 'destination', destinationId: 'wickholm-cape' }, content), 'wickholm-cape')
  assert.equal(T.regionUpgradeTarget({ kind: 'destination', destinationId: 'firefly-marsh' }, content), null)
  assert.equal(T.regionUpgradeTarget({ kind: 'destination', destinationId: 'near-forest' }, content), null)
  assert.equal(T.regionUpgradeTarget({ kind: 'destination', destinationId: 'missing' }, content), null)
  assert.equal(T.regionUpgradeTarget({ kind: 'plot', destinationId: 'wickholm-cape' }, content), null)
  assert.equal(T.regionUpgradeTarget({ kind: 'decoration', destinationId: 'wickholm-cape' }, content), null)
  assert.equal(T.regionUpgradeTarget({ kind: 'destination' }, content), null)
  assert.equal(T.regionUpgradeTarget(null, content), null)
  assert.equal(T.regionUpgradeTarget({ kind: 'destination', destinationId: 'wickholm-cape' }, null), null)
  assert.equal(T.regionUpgradeTarget({ kind: 'destination', destinationId: 'wickholm-cape' }, { destinations: { 'wickholm-cape': { art: '../x.svg' } } }), null)

  // 区域页模态槽位：面板打开、目标已解锁且有 art，且高优先级模态未占用时可见。
  const visibleContent = { destinations: { 'wickholm-cape': { art: 'region-wickholm-cape.svg' }, 'near-forest': {} } }
  const unlockedState = { world: { unlockedDestinations: ['near-forest', 'wickholm-cape'] } }
  const visibleBase = {
    regionTarget: 'wickholm-cape',
    content: visibleContent,
    state: unlockedState,
    panelOpen: true,
    onboardingVisible: false,
    reportVisible: false,
    startOpen: false,
    plotUnlockVisible: false,
  }
  assert.equal(T.regionPageVisible(visibleBase), true)
  // 未加载/未解锁（例如重置后）或旧区域（无 art）不渲染区域页。
  assert.equal(T.regionPageVisible({ ...visibleBase, regionTarget: null }), false)
  assert.equal(T.regionPageVisible({ ...visibleBase, regionTarget: 'near-forest' }), false)
  assert.equal(T.regionPageVisible({ ...visibleBase, regionTarget: 'missing' }), false)
  assert.equal(T.regionPageVisible({ ...visibleBase, state: { world: { unlockedDestinations: ['near-forest'] } } }), false)
  assert.equal(T.regionPageVisible({ ...visibleBase, state: { world: {} } }), false)
  assert.equal(T.regionPageVisible({ ...visibleBase, state: null }), false)
  // 模态优先级：onboarding → report → start → plot unlock 都排在区域页之前。
  assert.equal(T.regionPageVisible({ ...visibleBase, panelOpen: false }), false)
  assert.equal(T.regionPageVisible({ ...visibleBase, onboardingVisible: true }), false)
  assert.equal(T.regionPageVisible({ ...visibleBase, reportVisible: true }), false)
  assert.equal(T.regionPageVisible({ ...visibleBase, startOpen: true }), false)
  assert.equal(T.regionPageVisible({ ...visibleBase, plotUnlockVisible: true }), false)
  // 高优先级模态关闭后，仍指向已解锁区域的 target 重新可见。
  assert.equal(T.regionPageVisible({ ...visibleBase, reportVisible: true, onboardingVisible: true }), false)
  assert.equal(T.regionPageVisible(visibleBase), true)

  assert.equal(T.regionKeeperKey({ world: { discoveries: {} } }), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey({ world: { discoveries: { 'wickholm-cape-08': { count: 1 } } } }), 'regionKeeperMet')
  assert.equal(T.regionKeeperKey({ world: { discoveries: { 'wickholm-cape-07': { count: 1 } } } }), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey({ world: { discoveries: { 'firefly-marsh-08': { count: 1 } } } }), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey({ world: {} }), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey({}), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey(null), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey(undefined), 'regionKeeperNotMet')
  // 未遇见时只显示「守灯人」，不提前泄露阿汐/Axi 的名字。
  assert.equal(T.zh.regionKeeperNotMet, '守灯人 · 未遇见')
  assert.doesNotMatch(T.zh.regionKeeperNotMet, /阿汐/)
  assert.doesNotMatch(T.en.regionKeeperNotMet, /Axi/)
  assert.equal(T.zh.regionKeeperMet, '阿汐 · 守灯人 · 已遇见')
  assert.equal(T.en.regionKeeperMet, 'Axi, Lamp Keeper · Met')
})

test('3A 内容本地化：companions 合并、目的地 art 透传、发现 art/companionId 合并', () => {
  const content = {
    crops: {},
    destinations: DESTINATIONS,
    destinationOrder: DESTINATION_ORDER,
    companions: COMPANIONS,
    upgrades: UPGRADES,
    discoveries: DISCOVERIES,
    en: EN_CONTENT,
  }
  const en = T.localizedContent({ content }, 'en')
  const zh = T.localizedContent({ content }, 'zh')
  assert.equal(en.destinations['wickholm-cape'].name, 'Wickholm Cape')
  assert.equal(en.destinations['wickholm-cape'].art, 'region-wickholm-cape.svg')
  assert.equal(zh.destinations['wickholm-cape'].name, '潮灯岬')
  assert.equal(zh.destinations['wickholm-cape'].art, 'region-wickholm-cape.svg')
  assert.equal(en.companions.axi.id, 'axi')
  assert.equal(en.companions.axi.name, 'Axi')
  assert.equal(zh.companions.axi.name, '阿汐')
  assert.equal(en.discoveries.length, 32)
  const enKeeper = en.discoveryById['wickholm-cape-08']
  assert.equal(enKeeper.title, 'The Keeper of the Lamp')
  assert.equal(enKeeper.art, 'discovery-wickholm-08.svg')
  assert.equal(enKeeper.companionId, 'axi')
  assert.match(enKeeper.text, /I’m Axi\. I keep this light\./)
  const zhKeeper = zh.discoveryById['wickholm-cape-08']
  assert.equal(zhKeeper.title, '守灯的人')
  assert.equal(zhKeeper.art, 'discovery-wickholm-08.svg')
  assert.equal(zhKeeper.companionId, 'axi')
  // 3C-02+3C-04+3C-05：近郊林径 8 + 风铃谷 8 + 萤火湿地 8 = 旧 24 全部有了 art。
  // 英文缺少 companions 时回退中文名字；art 不受界面语言影响。
  assert.equal(en.discoveryById['near-forest-01'].art, 'discovery-near-forest-01.svg')
  assert.equal(en.discoveryById['windbell-valley-01'].art, 'discovery-windbell-valley-01.svg')
  assert.equal(en.discoveryById['firefly-marsh-01'].art, 'discovery-firefly-marsh-01.svg')
  for (let index = 1; index <= 8; index += 1) {
    const windbellId = `windbell-valley-0${index}`
    const windbellArt = `discovery-windbell-valley-0${index}.svg`
    assert.equal(en.discoveryById[windbellId].art, windbellArt, `EN 风铃谷 art 应透传：${windbellId}`)
    assert.equal(zh.discoveryById[windbellId].art, windbellArt, `ZH 风铃谷 art 应透传：${windbellId}`)
    const fireflyId = `firefly-marsh-0${index}`
    const fireflyArt = `discovery-firefly-marsh-0${index}.svg`
    assert.equal(en.discoveryById[fireflyId].art, fireflyArt, `EN 萤火湿地 art 应透传：${fireflyId}`)
    assert.equal(zh.discoveryById[fireflyId].art, fireflyArt, `ZH 萤火湿地 art 应透传：${fireflyId}`)
  }
  const enNoCompanions = T.localizedContent({ content: { ...content, en: { ...EN_CONTENT, companions: undefined } } }, 'en')
  assert.equal(enNoCompanions.companions.axi.name, '阿汐')
  assert.equal(enNoCompanions.destinations['wickholm-cape'].art, 'region-wickholm-cape.svg')
  assert.deepEqual(Object.keys(T.localizedContent({ content: { ...content, companions: undefined } }, 'en').companions), [])

  // 报告/历史保存的发现条目本身没有 art/companionId，按 id 从内容定义补全。
  const savedReportItem = { id: 'wickholm-cape-08', title: '旧标题', text: '旧正文', rarity: 'rare', isNew: true, duplicate: false, convertedGold: 0 }
  const merged = T.localizedDiscovery(en, savedReportItem)
  assert.equal(merged.title, 'The Keeper of the Lamp')
  assert.equal(merged.art, 'discovery-wickholm-08.svg')
  assert.equal(merged.companionId, 'axi')
  assert.equal(merged.isNew, true)
  assert.equal(merged.convertedGold, 0)
  const oldSaved = T.localizedDiscovery(en, { id: 'near-forest-01', title: 'x', text: 'y', rarity: 'common', isNew: true })
  assert.equal(oldSaved.art, 'discovery-near-forest-01.svg')
  assert.equal(oldSaved.companionId, null)
  assert.equal(oldSaved.title, EN_CONTENT.discoveries['near-forest-01'].title)
  assert.equal(oldSaved.rarity, 'common')
  const windbellSaved = T.localizedDiscovery(en, { id: 'windbell-valley-01', title: 'x', text: 'y', rarity: 'common', isNew: true })
  assert.equal(windbellSaved.art, 'discovery-windbell-valley-01.svg')
  assert.equal(windbellSaved.companionId, null)
  assert.equal(windbellSaved.title, EN_CONTENT.discoveries['windbell-valley-01'].title)
  const fireflySaved = T.localizedDiscovery(en, { id: 'firefly-marsh-01', title: 'x', text: 'y', rarity: 'common', isNew: true })
  assert.equal(fireflySaved.art, 'discovery-firefly-marsh-01.svg')
  assert.equal(fireflySaved.companionId, null)
  assert.equal(fireflySaved.title, EN_CONTENT.discoveries['firefly-marsh-01'].title)
  const inlineArt = T.localizedDiscovery({ discoveryById: {} }, { id: 'custom', title: 'T', text: 'X', art: 'discovery-wickholm-03.svg' })
  assert.equal(inlineArt.art, 'discovery-wickholm-03.svg')
  const badArt = T.localizedDiscovery({ discoveryById: { bad: { title: 'T', text: 'X', art: '../bad.svg', companionId: 'axi' } } }, { id: 'bad', title: 'T', text: 'X' })
  assert.equal(badArt.art, null)
  assert.equal(badArt.companionId, 'axi')
  assert.equal(T.localizedDiscovery(en, null), null)
})

test('3A 数据（客户端消费）：3C-05 后旧 24 全部有 art（近郊/风铃谷/萤火各 8）且新 8 条 art 名合法', () => {
  assert.equal(DISCOVERIES.length, 32)
  const oldOnes = DISCOVERIES.filter(item => !String(item.id).startsWith('wickholm-cape-'))
  assert.equal(oldOnes.length, 24)
  const nearForestOnes = oldOnes.filter(item => item.destinationId === 'near-forest')
  const windbellOnes = oldOnes.filter(item => item.destinationId === 'windbell-valley')
  const fireflyOnes = oldOnes.filter(item => item.destinationId === 'firefly-marsh')
  assert.deepEqual(nearForestOnes.map(item => item.id), Array.from({ length: 8 }, (_, index) => `near-forest-0${index + 1}`))
  for (const item of nearForestOnes) {
    assert.equal(item.art, `discovery-near-forest-${item.id.slice(-2)}.svg`, `近郊林径 art 应匹配编号：${item.id}`)
    assert.equal(T.validArtName(item.art), item.art)
    assert.equal('companionId' in item, false, `近郊林径不应有 companionId：${item.id}`)
  }
  assert.deepEqual(windbellOnes.map(item => item.id), Array.from({ length: 8 }, (_, index) => `windbell-valley-0${index + 1}`))
  for (const item of windbellOnes) {
    assert.equal(item.art, `discovery-windbell-valley-${item.id.slice(-2)}.svg`, `风铃谷 art 应匹配编号：${item.id}`)
    assert.equal(T.validArtName(item.art), item.art)
    assert.equal('companionId' in item, false, `风铃谷不应有 companionId：${item.id}`)
  }
  assert.deepEqual(fireflyOnes.map(item => item.id), Array.from({ length: 8 }, (_, index) => `firefly-marsh-0${index + 1}`))
  for (const item of fireflyOnes) {
    assert.equal(item.art, `discovery-firefly-marsh-${item.id.slice(-2)}.svg`, `萤火湿地 art 应匹配编号：${item.id}`)
    assert.equal(T.validArtName(item.art), item.art)
    assert.equal('companionId' in item, false, `萤火湿地不应有 companionId：${item.id}`)
  }
  for (const item of oldOnes) {
    assert.equal(typeof item.art, 'string', `旧 24 全部应有 art：${item.id}`)
    assert.equal(T.validArtName(item.art), item.art)
    assert.equal('companionId' in item, false, `旧发现不应有 companionId：${item.id}`)
  }
  assert.equal(oldOnes.filter(item => item.art).length, 24, '旧 24 应全部有 art')
  const newOnes = DISCOVERIES.filter(item => String(item.id).startsWith('wickholm-cape-'))
  assert.deepEqual(newOnes.map(item => item.id), Array.from({ length: 8 }, (_, index) => `wickholm-cape-0${index + 1}`))
  for (const item of newOnes) {
    const number = item.id.slice(-2)
    assert.equal(item.destinationId, 'wickholm-cape')
    assert.equal(item.art, `discovery-wickholm-${number}.svg`)
    assert.equal(T.validArtName(item.art), item.art)
  }
  assert.deepEqual(newOnes.filter(item => item.rarity === 'rare').map(item => item.id), ['wickholm-cape-06', 'wickholm-cape-08'])
  assert.deepEqual(newOnes.filter(item => item.companionId === 'axi').map(item => item.id), ['wickholm-cape-08'])
  assert.equal(COMPANIONS.axi.id, 'axi')
  assert.equal(COMPANIONS.axi.name, '阿汐')
  // 目的地：只有潮灯岬带场景 art；旧三区保持无 art（所以手记没有「翻开这一页」按钮）。
  assert.equal(DESTINATIONS['wickholm-cape'].art, 'region-wickholm-cape.svg')
  assert.equal(T.regionPageAvailable(DESTINATIONS['wickholm-cape']), true)
  for (const id of ['near-forest', 'windbell-valley', 'firefly-marsh']) {
    assert.equal('art' in DESTINATIONS[id], false, `旧目的地不应有 art：${id}`)
    assert.equal(T.regionPageAvailable(DESTINATIONS[id]), false)
  }
  assert.equal(DESTINATION_ORDER[DESTINATION_ORDER.length - 1], 'wickholm-cape')
  // 路线升级：新路线指向有 art 的区域；旧路线指向无 art 的旧区（购买后不弹区域页）。
  const route = UPGRADES.find(upgrade => upgrade.id === 'wickholm-cape')
  assert.ok(route)
  assert.equal(route.kind, 'destination')
  assert.equal(route.destinationId, 'wickholm-cape')
  assert.equal(T.regionPageAvailable(DESTINATIONS[route.destinationId]), true)
  // 真实内容接线：购买触发只对带合法 art 的新路线返回目标；两条旧路线购买不触发区域页。
  assert.equal(T.regionUpgradeTarget(route, { destinations: DESTINATIONS }), 'wickholm-cape')
  for (const id of ['windbell-valley', 'firefly-marsh']) {
    const oldRoute = UPGRADES.find(upgrade => upgrade.id === id)
    assert.equal(oldRoute.kind, 'destination')
    assert.equal(T.regionPageAvailable(DESTINATIONS[oldRoute.destinationId]), false)
    assert.equal(T.regionUpgradeTarget(oldRoute, { destinations: DESTINATIONS }), null, `旧路线购买不触发区域页：${id}`)
  }
})

test('3A DiscoveryCard：有 art 时先渲染全宽插画；无 art 行/非法 art 保持无插画 DOM', () => {
  const zh = translateWith(T.zh)
  const oldCard = TR.components.DiscoveryCard({ discovery: { id: 'legacy-common', title: '无图的发现', text: '一段旧文本。', rarity: 'common' }, t: zh })
  assert.equal(oldCard.type, 'div')
  assert.equal(oldCard.props.className, 'fw-discovery')
  const oldKids = childNodes(oldCard)
  assert.equal(oldKids.length, 2)
  assert.deepEqual(oldKids.map(child => child.props.className), ['fw-discovery-head', 'fw-discovery-text'])
  assert.equal(oldKids.some(child => child.props['data-fw'] === 'discovery-art'), false)
  assert.equal(oldKids[0].children[0].props.className, 'fw-discovery-title')
  assert.equal(oldKids[0].children[0].children[0].props.name, 'spark.svg')

  const newCard = TR.components.DiscoveryCard({
    discovery: { id: 'wickholm-cape-08', title: '守灯的人', text: '天快亮时……', rarity: 'rare', art: 'discovery-wickholm-08.svg' },
    t: zh,
  })
  assert.equal(newCard.props.className, 'fw-discovery is-rare')
  const newKids = childNodes(newCard)
  assert.equal(newKids.length, 3)
  const art = newKids[0]
  assert.equal(typeof art.type, 'function')
  assert.equal(art.props.name, 'discovery-wickholm-08.svg')
  assert.equal(art.props.alt, '')
  assert.equal(art.props.className, 'fw-discovery-art')
  assert.equal(art.props['data-fw'], 'discovery-art')
  assert.equal(newKids[1].props.className, 'fw-discovery-head')
  assert.equal(newKids[2].props.className, 'fw-discovery-text')
  // 非法 art 名不会送到 Art；卡片退回旧的无插画路径。
  const badCard = TR.components.DiscoveryCard({ discovery: { title: 'x', text: 'y', rarity: 'common', art: '../evil.svg' }, t: zh })
  assert.equal(childNodes(badCard).length, 2)
  assert.equal(childNodes(badCard).some(child => child.props['data-fw'] === 'discovery-art'), false)
  // Report 变体带 is-report 类，供报告限制插画最大高度。
  const reportCard = TR.components.DiscoveryCard({
    discovery: { id: 'wickholm-cape-01', title: '雾里的灯', text: '…', rarity: 'common', art: 'discovery-wickholm-01.svg' },
    variant: 'report',
    t: zh,
  })
  assert.equal(reportCard.props.className, 'fw-discovery is-report')
  assert.equal(childNodes(reportCard)[0].props.className, 'fw-discovery-art')
  // 3C-02 的真实近郊林径卡通过同一个 DiscoveryCard art 槽加载。
  const nearForestCard = TR.components.DiscoveryCard({ discovery: DISCOVERIES.find(item => item.id === 'near-forest-07'), t: zh })
  assert.equal(childNodes(nearForestCard)[0].props.name, 'discovery-near-forest-07.svg')
  assert.equal(nearForestCard.props.className, 'fw-discovery is-rare')
  // 3C-04 的真实风铃谷卡也走同一个 art 槽（普通与稀有）。
  const windbellCard = TR.components.DiscoveryCard({ discovery: DISCOVERIES.find(item => item.id === 'windbell-valley-07'), t: zh })
  assert.equal(childNodes(windbellCard)[0].props.name, 'discovery-windbell-valley-07.svg')
  assert.equal(windbellCard.props.className, 'fw-discovery is-rare')
  const windbellCommon = TR.components.DiscoveryCard({ discovery: DISCOVERIES.find(item => item.id === 'windbell-valley-01'), t: zh })
  assert.equal(childNodes(windbellCommon)[0].props.name, 'discovery-windbell-valley-01.svg')
  assert.equal(windbellCommon.props.className, 'fw-discovery')
  // 3C-05：萤火湿地普通/稀有卡也通过同一个 art 槽。
  const fireflyRare = TR.components.DiscoveryCard({ discovery: DISCOVERIES.find(item => item.id === 'firefly-marsh-08'), t: zh })
  assert.equal(childNodes(fireflyRare)[0].props.name, 'discovery-firefly-marsh-08.svg')
  assert.equal(fireflyRare.props.className, 'fw-discovery is-rare')
  const fireflyCommon = TR.components.DiscoveryCard({ discovery: DISCOVERIES.find(item => item.id === 'firefly-marsh-01'), t: zh })
  assert.equal(childNodes(fireflyCommon)[0].props.name, 'discovery-firefly-marsh-01.svg')
  assert.equal(fireflyCommon.props.className, 'fw-discovery')
})

test('3A RegionPageModal：场景/鲸鱼叠放、解锁叙事、守灯人行、完成纪念与发现列表', () => {
  const zh = translateWith(T.zh)
  const content = {
    destinations: {
      'wickholm-cape': { id: 'wickholm-cape', name: '潮灯岬', art: 'region-wickholm-cape.svg' },
      'near-forest': { id: 'near-forest', name: '近郊林径' },
    },
    discoveries: Array.from({ length: 8 }, (_, index) => ({
      id: `wickholm-cape-0${index + 1}`,
      destinationId: 'wickholm-cape',
      title: `发现 ${index + 1}`,
      text: `正文 ${index + 1}`,
      rarity: index === 5 || index === 7 ? 'rare' : 'common',
      art: `discovery-wickholm-0${index + 1}.svg`,
    })),
  }
  const noop = () => {}
  const baseState = { world: { discoveries: { 'wickholm-cape-01': {}, 'wickholm-cape-08': {} } } }
  const tree = TR.components.RegionPageModal({ destinationId: 'wickholm-cape', content, state: baseState, t: zh, onClose: noop })
  assert.equal(tree.type, TR.components.Modal)
  assert.equal(tree.props.dataFw, 'region-page')
  assert.equal(tree.props.title, '潮灯岬')
  assert.equal(tree.props.eyebrow, '手记里的新地方')
  assert.equal(tree.props.labelledBy, 'fw-region-title')
  assert.equal(tree.props.width, 460)
  assert.equal(tree.props.onClose, noop)
  const kids = childNodes(tree)
  assert.equal(kids.length, 4, '未完成时：场景、解锁、守灯人、发现列表')
  const [stage, unlock, keeper, list] = kids
  assert.equal(stage.props.className, 'fw-region-stage')
  const stageKids = childNodes(stage)
  assert.equal(stageKids.length, 2)
  assert.equal(stageKids[0].props.name, 'region-wickholm-cape.svg')
  assert.equal(stageKids[0].props.alt, zh('regionSceneAlt'))
  assert.equal(stageKids[0].props.className, 'fw-region-scene')
  assert.equal(stageKids[0].props['data-fw'], 'region-scene')
  assert.equal(stageKids[1].props.name, 'whale-hail.svg')
  assert.equal(stageKids[1].props.alt, zh('whaleAlt'))
  assert.equal(stageKids[1].props.className, 'fw-region-whale')
  assert.equal(stageKids[1].props['data-fw'], 'region-whale')
  assert.equal(stageKids[1].props['data-whale-pose'], 'hail')
  assert.equal(unlock.children[0].type, 'h3')
  assert.equal(unlock.children[0].children[0], '雾外有灯')
  assert.equal(unlock.children[1].props.className, 'fw-region-narrative')
  assert.equal(unlock.children[1].children[0], zh('regionUnlockWickholmCape'))
  assert.equal(keeper.props.className, 'fw-region-keeper')
  assert.equal(keeper.children[0], '阿汐 · 守灯人 · 已遇见')
  assert.equal(list.props.className, 'fw-region-list')
  assert.equal(childNodes(list).length, 2)
  assert.equal(childNodes(list)[0].type, TR.components.DiscoveryCard)
  assert.equal(childNodes(list)[0].props.discovery.id, 'wickholm-cape-01')
  assert.equal(childNodes(list)[1].props.discovery.id, 'wickholm-cape-08')
  assert.equal(childNodes(list)[1].props.discovery.art, 'discovery-wickholm-08.svg')
  // 页脚：data-autofocus 在底部关闭按钮，文案为「合上这一页」。
  assert.equal(typeof tree.props.footer.type, 'function')
  assert.equal(tree.props.footer.type.name, 'Button')
  assert.equal(tree.props.footer.props['data-autofocus'], 'true')
  assert.equal(tree.props.footer.props['data-fw'], 'region-close')
  assert.equal(tree.props.footer.children[0], '合上这一页')

  // 未遇见 + 空状态：守灯人行显示「守灯人 · 未遇见」；不显示未发现占位或计数。
  const emptyTree = TR.components.RegionPageModal({ destinationId: 'wickholm-cape', content, state: { world: { discoveries: {} } }, t: zh, onClose: noop })
  const emptyKids = childNodes(emptyTree)
  assert.equal(emptyKids.length, 4)
  assert.equal(emptyKids[2].children[0], '守灯人 · 未遇见')
  assert.equal(emptyKids[3].props['data-fw'], 'region-empty')
  assert.equal(emptyKids[3].children[1].children[0], zh('journalEmptyUnlocked'))

  // 8 条全部发现：追加完成纪念段落（专属眉题 + 正文 + 右对齐签名），列表 8 张带 art 卡。
  const allFound = {}
  for (const item of content.discoveries) allFound[item.id] = {}
  const doneTree = TR.components.RegionPageModal({ destinationId: 'wickholm-cape', content, state: { world: { discoveries: allFound } }, t: zh, onClose: noop })
  const doneKids = childNodes(doneTree)
  assert.equal(doneKids.length, 5, '完成时额外出现 region-complete 纪念段落')
  assert.equal(doneKids[2].children[0], '阿汐 · 守灯人 · 已遇见')
  const complete = doneKids.find(child => child.props['data-fw'] === 'region-complete')
  assert.ok(complete)
  assert.match(complete.props.className, /fw-journal-keepsake/)
  assert.equal(complete.children[0].children[0], zh('journalCompleteWickholmCapeEyebrow'))
  assert.equal(complete.children[1].children[0], zh('journalCompleteWickholmCape'))
  assert.equal(complete.children[2].props.className, 'fw-journal-keepsake-sign')
  assert.equal(complete.children[2].children[0], zh('journalCompleteWickholmCapeSign'))
  const doneList = doneKids[4]
  assert.equal(doneList.props.className, 'fw-region-list')
  assert.equal(childNodes(doneList).length, 8)
  assert.equal(childNodes(doneList).every(child => child.type === TR.components.DiscoveryCard), true)
  assert.equal(childNodes(doneList)[0].props.discovery.art, 'discovery-wickholm-01.svg')

  // 旧区域没有 art（不渲染区域页）；缺失/非法 art 也不渲染。
  assert.equal(TR.components.RegionPageModal({ destinationId: 'near-forest', content, state: baseState, t: zh, onClose: noop }), null)
  assert.equal(TR.components.RegionPageModal({ destinationId: 'missing', content, state: baseState, t: zh, onClose: noop }), null)
  const noArtContent = { ...content, destinations: { 'wickholm-cape': { id: 'wickholm-cape', name: '潮灯岬', art: '../x.svg' } } }
  assert.equal(TR.components.RegionPageModal({ destinationId: 'wickholm-cape', content: noArtContent, state: baseState, t: zh, onClose: noop }), null)
})

test('3A ReportEventView：新发现卡片带插画，重复发现行保持紧凑且无插画', () => {
  const zh = translateWith(T.zh)
  const content = {
    destinations: { 'wickholm-cape': { name: '潮灯岬' } },
    discoveryById: {
      'wickholm-cape-06': { title: '灯里的黄昏', text: '灯室里没有火。', rarity: 'rare', art: 'discovery-wickholm-06.svg' },
      'wickholm-cape-01': { title: '雾里的灯', text: '雾从水面薄上去。', rarity: 'common', art: 'discovery-wickholm-01.svg' },
    },
  }
  const event = {
    type: 'focus',
    status: 'completed',
    destinationId: 'wickholm-cape',
    focusedMs: 25 * 60 * 1000,
    discoveries: [
      { id: 'wickholm-cape-06', title: '灯里的黄昏', text: '灯室里没有火。', rarity: 'rare', isNew: true, duplicate: false, convertedGold: 0 },
      { id: 'wickholm-cape-01', title: '雾里的灯', text: '雾从水面薄上去。', rarity: 'common', isNew: false, duplicate: true, convertedGold: 2 },
    ],
  }
  const tree = TR.components.ReportEventView({ event, content, destinationName: '潮灯岬', t: zh })
  const finds = childNodes(tree).find(child => child.props && child.props.className === 'fw-report-finds')
  assert.ok(finds, '报告应渲染发现列表')
  const rows = childNodes(finds)
  assert.equal(rows.length, 2)
  assert.equal(rows[0].type, TR.components.DiscoveryCard)
  assert.equal(rows[0].props.variant, 'report')
  assert.equal(rows[0].props.discovery.id, 'wickholm-cape-06')
  assert.equal(rows[0].props.discovery.art, 'discovery-wickholm-06.svg')
  assert.equal(rows[1].type, 'div')
  assert.equal(rows[1].props.className, 'fw-report-dupe')
  assert.equal(rows[1].children.some(child => child.props && child.props['data-fw'] === 'discovery-art'), false)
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

test('validateImportText：接受 1–5 版存档 envelope，拒绝其它 schemaVersion 与格式', () => {
  const envelope = version => ({
    format: 'focus-world-save',
    formatVersion: 1,
    appVersion: '0.2.2',
    exportedAt: new Date(2026, 11, 17, 12, 0, 0).toISOString(),
    state: { schemaVersion: version },
  })
  for (const version of [1, 2, 3, 4, 5]) {
    const result = T.validateImportText(JSON.stringify(envelope(version)))
    assert.equal(result.ok, true, `v${version} 应接受`)
    assert.equal(result.envelope.state.schemaVersion, version)
  }
  for (const version of [0, 6, 7, '4', '5', null, undefined]) {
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

  // 3A 新路线：前置/指定发现挡住时也必须补全真实的发现数量缺口（' · ' 连接隐藏项）。
  const routeContent = { discoveryById: { 'firefly-marsh-08': { title: '沉在泥里的星' } } }
  const routeEnContent = { discoveryById: { 'firefly-marsh-08': { title: 'A Star in the Mud' } } }
  const route = {
    id: 'wickholm-cape',
    kind: 'destination',
    costGold: 320,
    discoveriesRequired: 20,
    requiresDiscoveryId: 'firefly-marsh-08',
    destinationId: 'wickholm-cape',
    owned: false,
  }
  const emptyState = { world: { discoveries: {} } }
  const rareFoundState = { world: { discoveries: { 'firefly-marsh-08': { count: 1 } } } }
  const hiddenBoth = T.upgradeRequirementCopy({ ...route, reason: 'prerequisite', missingDiscoveries: 7 }, emptyState, translateWith(T.zh), routeContent)
  assert.equal(hiddenBoth.meta, '先完成前面的解锁')
  assert.equal(hiddenBoth.extraMeta, '需要稀有发现「沉在泥里的星」 · 还需要 7 个发现')
  assert.equal(hiddenBoth.lockedText, '等待前置')
  const hiddenBothEn = T.upgradeRequirementCopy({ ...route, reason: 'prerequisite', missingDiscoveries: 7 }, emptyState, translateWith(T.en), routeEnContent)
  assert.equal(hiddenBothEn.meta, 'Unlock the previous item first')
  assert.equal(hiddenBothEn.extraMeta, 'Requires the rare discovery “A Star in the Mud” · Discoveries still needed: 7')
  assert.equal(hiddenBothEn.lockedText, 'Locked for now')
  const countOnly = T.upgradeRequirementCopy({ ...route, reason: 'prerequisite', missingDiscoveries: 7 }, rareFoundState, translateWith(T.zh), routeContent)
  assert.equal(countOnly.meta, '先完成前面的解锁')
  assert.equal(countOnly.extraMeta, '还需要 7 个发现')
  const rareOnly = T.upgradeRequirementCopy({ ...route, reason: 'prerequisite', missingDiscoveries: 0 }, emptyState, translateWith(T.zh), routeContent)
  assert.equal(rareOnly.meta, '先完成前面的解锁')
  assert.equal(rareOnly.extraMeta, '需要稀有发现「沉在泥里的星」')
  const noExtras = T.upgradeRequirementCopy({ ...route, reason: 'prerequisite', missingDiscoveries: 0 }, rareFoundState, translateWith(T.zh), routeContent)
  assert.equal(noExtras.extraMeta, null)
  const missingRareCount = T.upgradeRequirementCopy({ ...route, reason: 'discovery-required', missingDiscoveries: 7 }, emptyState, translateWith(T.zh), routeContent)
  assert.equal(missingRareCount.meta, '需要稀有发现「沉在泥里的星」')
  assert.equal(missingRareCount.extraMeta, '还需要 7 个发现')
  assert.equal(missingRareCount.lockedText, '还没遇见「沉在泥里的星」')
  const missingRareNoCount = T.upgradeRequirementCopy({ ...route, reason: 'discovery-required', missingDiscoveries: 0 }, emptyState, translateWith(T.zh), routeContent)
  assert.equal(missingRareNoCount.meta, '需要稀有发现「沉在泥里的星」')
  assert.equal(missingRareNoCount.extraMeta, null)
  const shortCount = T.upgradeRequirementCopy({ ...route, reason: 'insufficient-discoveries', missingDiscoveries: 3, missingGold: 320 }, rareFoundState, translateWith(T.zh), routeContent)
  assert.equal(shortCount.meta, '还需要 3 个发现')
  assert.equal(shortCount.extraMeta, null)
  assert.equal(shortCount.lockedText, '发现还不够')
  const poorRoute = T.upgradeRequirementCopy({ ...route, reason: 'insufficient-gold', missingDiscoveries: 0, missingGold: 120 }, rareFoundState, translateWith(T.zh), routeContent)
  assert.equal(poorRoute.meta, '还差 120 金币')
  assert.equal(poorRoute.extraMeta, null)
  const readyRoute = T.upgradeRequirementCopy({ ...route, reason: undefined, missingDiscoveries: 0 }, rareFoundState, translateWith(T.zh), routeContent)
  assert.equal(readyRoute.meta, '已遇见稀有发现「沉在泥里的星」')
  assert.equal(readyRoute.extraMeta, null)

  // 真实 UPGRADES / EN_CONTENT 接线：潮灯岬路线缺前置/稀有发现时，真实数量缺口与英文发现名同时露出。
  const realRoute = UPGRADES.find(upgrade => upgrade.id === 'wickholm-cape')
  assert.equal(realRoute.discoveriesRequired, 20)
  assert.equal(realRoute.requiresDiscoveryId, 'firefly-marsh-08')
  const realContent = {
    discoveryById: { 'firefly-marsh-08': { title: EN_CONTENT.discoveries['firefly-marsh-08'].title } },
  }
  const realBoth = T.upgradeRequirementCopy(
    { ...realRoute, owned: false, reason: 'prerequisite', missingDiscoveries: 13 },
    { world: { discoveries: {} } },
    translateWith(T.en),
    realContent,
  )
  assert.equal(realBoth.meta, 'Unlock the previous item first')
  assert.equal(
    realBoth.extraMeta,
    'Requires the rare discovery “A Star in the Mud” · Discoveries still needed: 13',
  )
  assert.equal(realBoth.lockedText, 'Locked for now')
})

// ---------------------------------------------------------------------------
// Stage 3B — mail / post office client
// ---------------------------------------------------------------------------

const MAIL_SNAPSHOT = {
  content: {
    mail: { letters: MAIL_LETTERS, keepsake: MAIL_KEEPSAKE },
    en: { mail: EN_CONTENT.mail },
  },
}

function localizedMailContent(lang) {
  return T.localizedContent(MAIL_SNAPSHOT, lang).mail
}

function mailViewState(overrides = {}) {
  return {
    unlocked: true,
    deliveredLetterIds: [],
    currentLetterId: null,
    waiting: false,
    friends: false,
    nextReplyAt: null,
    ...overrides,
  }
}

// MailPanelView is pure. Its small subcomponents are function nodes in the
// recording tree; expand only those (never Button/Art, whose props are useful
// as-is) so structural assertions see the real DOM shape.
const MAIL_SUBVIEW_COMPONENTS = new Set([
  TR.components.MailHead,
  TR.components.MailLights,
  TR.components.MailLetterSheet,
  TR.components.MailSlip,
  TR.components.MailReplyForm,
  TR.components.MailEnvelopeGlyph,
])

function walkMail(node, visit, components = MAIL_SUBVIEW_COMPONENTS) {
  if (node == null || node === false) return
  if (Array.isArray(node)) {
    node.forEach(child => walkMail(child, visit, components))
    return
  }
  if (typeof node !== 'object') return
  visit(node)
  if (components.has(node.type)) {
    walkMail(node.type(node.props), visit, components)
    return
  }
  if (Array.isArray(node.children)) walkMail(node.children, visit, components)
}

function findMail(root, predicate, components = MAIL_SUBVIEW_COMPONENTS) {
  const hits = []
  walkMail(root, node => { if (predicate(node)) hits.push(node) }, components)
  return hits
}

function textMail(root, components = MAIL_SUBVIEW_COMPONENTS) {
  const parts = []
  const walk = node => {
    if (node == null || node === false || node === true) return
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (typeof node === 'string' || typeof node === 'number') {
      parts.push(String(node))
      return
    }
    if (typeof node !== 'object') return
    if (components.has(node.type)) {
      walk(node.type(node.props))
      return
    }
    if (Array.isArray(node.children)) walk(node.children)
  }
  walk(root)
  return parts.join(' ')
}

// Minimal hooks runtime for the stateful MailPanel (no DOM): only the hooks
// MailPanel uses are implemented. Effects run after each pass; a state change
// starts another pass until the tree settles. `reset()` gives each test a
// fresh component instance.
function createHookRuntime() {
  const hooks = []
  const runtime = {
    cursor: 0,
    dirty: false,
    effects: [],
    reset() {
      hooks.length = 0
      runtime.cursor = 0
      runtime.dirty = false
      runtime.effects = []
    },
  }
  runtime.React = {
    Fragment: 'Fragment',
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    useState(initial) {
      const index = runtime.cursor
      runtime.cursor += 1
      if (!(index in hooks)) hooks[index] = { value: typeof initial === 'function' ? initial() : initial }
      const cell = hooks[index]
      const setValue = next => {
        const value = typeof next === 'function' ? next(cell.value) : next
        if (!Object.is(value, cell.value)) {
          cell.value = value
          runtime.dirty = true
        }
      }
      return [cell.value, setValue]
    },
    useRef(initial) {
      const index = runtime.cursor
      runtime.cursor += 1
      if (!(index in hooks)) hooks[index] = { current: initial }
      return hooks[index]
    },
    useEffect(effect, deps) {
      const index = runtime.cursor
      runtime.cursor += 1
      const previous = hooks[index]
      const nextDeps = deps === undefined ? undefined : [...deps]
      const changed = !previous
        || nextDeps === undefined
        || !previous.deps
        || nextDeps.length !== previous.deps.length
        || nextDeps.some((value, i) => !Object.is(value, previous.deps[i]))
      if (changed) {
        hooks[index] = { deps: nextDeps }
        runtime.effects.push(effect)
      }
    },
    useCallback: fn => fn,
    useMemo: fn => fn(),
  }
  runtime.render = (Component, props) => {
    for (let pass = 0; pass < 50; pass += 1) {
      runtime.cursor = 0
      runtime.dirty = false
      runtime.effects = []
      const tree = Component(props)
      const effects = runtime.effects
      runtime.effects = []
      for (const effect of effects) effect()
      if (!runtime.dirty) return tree
    }
    throw new Error('hooks runtime did not settle')
  }
  return runtime
}

const HOOK_RUNTIME = createHookRuntime()
const TH = loadClientTesting({ react: HOOK_RUNTIME.React })
const TH_MAIL_COMPONENTS = new Set([
  TH.components.MailHead,
  TH.components.MailLights,
  TH.components.MailLetterSheet,
  TH.components.MailSlip,
  TH.components.MailReplyForm,
  TH.components.MailEnvelopeGlyph,
])

// Render the real stateful MailPanel through the hooks runtime and expand its
// pure MailPanelView result (the recording tree nodes are plain objects).
function renderStatefulMailPanel(props) {
  const tree = HOOK_RUNTIME.render(TH.components.MailPanel, props)
  assert.equal(tree.type, TH.components.MailPanelView)
  return tree.type(tree.props)
}

function renderMailPanel(overrides = {}) {
  const lang = overrides.lang || 'zh'
  return TR.components.MailPanelView({
    t: translateWith(lang === 'zh' ? T.zh : T.en),
    lang,
    mail: localizedMailContent(lang),
    mailView: mailViewState(),
    replies: [],
    ...overrides,
  })
}

test('3B 邮局字典：21 个界面键 + 5 个错误码映射；无倒计时/奖励/心形/等级/进度字样', () => {
  assert.equal(MAIL_UI_KEYS.length, 21)
  for (const key of MAIL_UI_KEYS) {
    assert.equal(typeof T.zh[key], 'string', `应有中文键：${key}`)
    assert.equal(typeof T.en[key], 'string', `应有英文键：${key}`)
    assert.notEqual(T.zh[key].trim(), '')
    assert.notEqual(T.en[key].trim(), '')
  }
  assert.equal(Object.keys(MAIL_ERROR_KEYS).length, 5)
  for (const [code, key] of Object.entries(MAIL_ERROR_KEYS)) {
    assert.equal(T.errorKeys[code], key, `错误码 ${code} 应映射到 ${key}`)
    assert.equal(typeof T.zh[key], 'string')
    assert.equal(typeof T.en[key], 'string')
  }
  const zhT = translateWith(T.zh)
  const enT = translateWith(T.en)
  assert.equal(T.toastText({ code: 'mail-waiting' }, zhT), T.zh.errMailWaiting)
  assert.equal(T.toastText({ code: 'invalid-mail-reply' }, enT), T.en.errMailInvalidReply)
  assert.equal(T.toastText({ code: 'mail-not-current' }, enT), T.en.errMailNotCurrent)
  const banned = /[\d０-９]|小时|hour|minute|second|倒计时|countdown|\bETA\b|奖励|reward|心形|heart|等级|level|进度|progress|streak|签到/i
  for (const key of [...MAIL_UI_KEYS, ...Object.values(MAIL_ERROR_KEYS)]) {
    for (const value of [T.zh[key], T.en[key]]) {
      assert.equal(banned.test(value), false, `${key} 不应含时长/计数/奖励类字样：${value}`)
    }
    assert.equal(/她/.test(T.zh[key]), false, `${key} 不应以「她」称阿汐`)
    assert.equal(/\b(she|her|hers)\b/i.test(T.en[key]), false, `${key} 不应以第三人称女性代词称阿汐`)
  }
  // Locked/pre-met screen copy is not part of the client (the tab is hidden).
  for (const key of ['mailLockedTitle', 'mailLockedBody', 'mailEmptyTitle', 'mailEmptyCopy', 'mailEmptyNote', 'mailNewLetter', 'mailReplySent', 'mailIntro']) {
    assert.equal(key in T.zh, false, `不应新增未使用的键：${key}`)
  }
  // Wording follows the 3B content proposal §3 (copy deck).
  assert.equal(T.zh.tabMail, '邮局')
  assert.equal(T.en.tabMail, 'Mail')
  assert.equal(T.zh.mailTitle, '邮局')
  assert.equal(T.en.mailTitle, 'Post Office')
  assert.equal(T.zh.mailEyebrow, '潮灯岬来信')
  assert.equal(T.en.mailEyebrow, 'Letters from Wickholm Cape')
  assert.equal(T.zh.mailReplyPrompt, '写回信')
  assert.equal(T.en.mailReplyPrompt, 'Write back')
  assert.equal(T.zh.mailReplyGroupAria, '选一封回信')
  assert.equal(T.en.mailReplyGroupAria, 'Choose a reply')
  assert.equal(T.zh.mailSendReply, '交给云舟')
  assert.equal(T.en.mailSendReply, 'Send it with Yunzhou')
  assert.equal(T.zh.mailSendBusy, '正在交给云舟…')
  assert.equal(T.en.mailSendBusy, 'Sending it with Yunzhou…')
  assert.equal(T.zh.mailWaitingTitle, '回信还在路上')
  assert.equal(T.en.mailWaitingTitle, 'An answer is on its way')
  assert.equal(T.zh.mailTabNewLetterAria, '邮局，有新信')
  assert.equal(T.en.mailTabNewLetterAria, 'Mail, new letter')
  assert.equal(T.zh.mailTabNewKeepsakeAria, '邮局，有新到的留页')
  assert.equal(T.en.mailTabNewKeepsakeAria, 'Mail, a new keepsake')
  assert.equal(T.zh.mailFromAxi, '阿汐 · 寄给岛上的你')
  assert.equal(T.en.mailFromAxi, 'From Axi · To you on the island')
  assert.equal(T.zh.mailFromIslander, '岛上的你 · 寄给阿汐')
  assert.equal(T.en.mailFromIslander, 'From you on the island · To Axi')
  assert.equal(T.zh.mailYourReplyLabel, '你的回信')
  assert.equal(T.en.mailYourReplyLabel, 'Your reply')
  assert.equal(T.zh.mailFinishedNote, '信就到这里了。想来的时候，再来读。')
  assert.equal(T.en.mailFinishedNote, 'The letters end here. Come back and read them whenever you like.')
  assert.equal(T.zh.mailArchiveLabel, '往来信件')
  assert.equal(T.en.mailArchiveLabel, 'Correspondence')
  assert.equal(T.zh.mailReplied, '已回信')
  assert.equal(T.en.mailReplied, 'Replied')
  assert.equal(T.zh.mailBackMail, '邮局')
  assert.equal(T.en.mailBackMail, 'Mail')
  assert.equal(T.zh.mailBackArchive, '往来信件')
  assert.equal(T.en.mailBackArchive, 'Correspondence')
})

test('3B 邮局本地化：EN 按 id 合并、缺字段回退中文、opener/回信/留页完整、段落数一致', () => {
  const zh = T.localizedContent(MAIL_SNAPSHOT, 'zh')
  const en = T.localizedContent(MAIL_SNAPSHOT, 'en')
  assert.equal(zh.mail.letters.length, 4)
  assert.equal(zh.mail.letters.map(letter => letter.id).join(','), 'axi-1,axi-2,axi-3,axi-4')
  assert.equal(zh.mail.letters.map(letter => letter.order).join(','), '1,2,3,4')
  assert.equal(zh.mail.keepsake.id, 'axi-keepsake')
  assert.equal(zh.mail.letters[0].title, MAIL_LETTERS[0].title)
  assert.equal(zh.mail.letters[0].opener, MAIL_LETTERS[0].opener)
  assert.equal(zh.mail.letters[0].replies[1].text, MAIL_LETTERS[0].replies[1].text)
  assert.equal(zh.mail.letters[2].openerVariants['axi-2-b'], MAIL_LETTERS[2].openerVariants['axi-2-b'])
  assert.equal(zh.mail.keepsake.body[1], MAIL_KEEPSAKE.body[1])
  assert.equal(zh.mail.letterById['axi-4'].title, MAIL_LETTERS[3].title)
  assert.equal(zh.mail.replyById['axi-3-b'].letterId, 'axi-3')

  for (let index = 0; index < 4; index += 1) {
    const letter = en.mail.letters[index]
    const enLetter = EN_CONTENT.mail.letters[letter.id]
    assert.equal(letter.title, enLetter.title)
    assert.equal(letter.salutation, enLetter.salutation)
    assert.equal(letter.signOff, enLetter.signOff)
    assert.equal(letter.body.length, MAIL_LETTERS[index].body.length, `EN 段落数应与中文一致：${letter.id}`)
    assert.equal(letter.body.join('\n'), enLetter.body.join('\n'))
    for (const text of [letter.title, letter.salutation, letter.signOff, ...letter.body]) {
      assert.equal(/[\u4e00-\u9fff]/.test(text), false, `英文信不应含中文：${letter.id}`)
    }
    if (index === 0) {
      assert.equal(letter.opener, enLetter.opener)
      assert.equal(letter.openerVariants, undefined)
    } else {
      assert.equal(letter.opener, undefined)
      const previousBase = 'axi-' + index
      assert.deepEqual(Object.keys(letter.openerVariants).sort(), [previousBase + '-a', previousBase + '-b'])
      assert.equal(letter.openerVariants[previousBase + '-a'], enLetter.openerVariants[previousBase + '-a'])
      assert.equal(letter.openerVariants[previousBase + '-b'], enLetter.openerVariants[previousBase + '-b'])
    }
    assert.equal(letter.replies.length, 2)
    for (const reply of letter.replies) {
      assert.equal(reply.text, enLetter.replies[reply.id])
      assert.equal(/[\u4e00-\u9fff]/.test(reply.text), false, `英文回信不应含中文：${reply.id}`)
    }
  }
  assert.equal(en.mail.keepsake.eyebrow, EN_CONTENT.mail.keepsake.eyebrow)
  assert.equal(en.mail.keepsake.title, EN_CONTENT.mail.keepsake.title)
  assert.equal(en.mail.keepsake.signature, EN_CONTENT.mail.keepsake.signature)
  assert.equal(en.mail.keepsake.openerVariants['axi-4-a'], EN_CONTENT.mail.keepsake.openerVariants['axi-4-a'])
  assert.equal(en.mail.keepsake.openerVariants['axi-4-b'], EN_CONTENT.mail.keepsake.openerVariants['axi-4-b'])
  assert.equal(en.mail.keepsake.body.length, zh.mail.keepsake.body.length)
  assert.equal(en.mail.keepsake.body.join('\n'), EN_CONTENT.mail.keepsake.body.join('\n'))
  for (const text of [en.mail.keepsake.eyebrow, en.mail.keepsake.title, en.mail.keepsake.signature, ...en.mail.keepsake.body]) {
    assert.equal(/[\u4e00-\u9fff]/.test(text), false, '英文留页不应含中文')
  }
  assert.equal(en.mail.letterById['axi-3'].title, EN_CONTENT.mail.letters['axi-3'].title)
  assert.equal(en.mail.replyById['axi-3-b'].text, EN_CONTENT.mail.letters['axi-3'].replies['axi-3-b'])
  assert.equal(T.localizedContent(MAIL_SNAPSHOT, 'zh').mail.letters[0].title, '有地址的信')

  // Partial EN: every missing field falls back to the Chinese source (per field).
  const partial = JSON.parse(JSON.stringify(MAIL_SNAPSHOT))
  const enMail = partial.content.en.mail
  delete enMail.letters['axi-2'].title
  delete enMail.letters['axi-2'].openerVariants['axi-1-a']
  delete enMail.letters['axi-2'].replies['axi-2-b']
  delete enMail.letters['axi-3'].body
  delete enMail.keepsake.title
  delete enMail.keepsake.openerVariants['axi-4-b']
  const merged = T.localizedContent(partial, 'en').mail
  assert.equal(merged.letters[1].title, MAIL_LETTERS[1].title)
  assert.equal(merged.letters[1].openerVariants['axi-1-a'], MAIL_LETTERS[1].openerVariants['axi-1-a'])
  assert.equal(merged.letters[1].openerVariants['axi-1-b'], EN_CONTENT.mail.letters['axi-2'].openerVariants['axi-1-b'])
  assert.equal(merged.letters[1].replies[0].text, EN_CONTENT.mail.letters['axi-2'].replies['axi-2-a'])
  assert.equal(merged.letters[1].replies[1].text, MAIL_LETTERS[1].replies[1].text)
  assert.equal(merged.letters[2].body.join('\n'), MAIL_LETTERS[2].body.join('\n'))
  assert.equal(merged.keepsake.title, MAIL_KEEPSAKE.title)
  assert.equal(merged.keepsake.openerVariants['axi-4-b'], MAIL_KEEPSAKE.openerVariants['axi-4-b'])
  assert.equal(merged.keepsake.openerVariants['axi-4-a'], EN_CONTENT.mail.keepsake.openerVariants['axi-4-a'])

  // EN body missing one paragraph → only that paragraph falls back, count holds.
  const partialBody = JSON.parse(JSON.stringify(MAIL_SNAPSHOT))
  partialBody.content.en.mail.letters['axi-1'].body.splice(2, 1)
  const patchedBody = T.localizedContent(partialBody, 'en').mail.letters[0].body
  assert.equal(patchedBody.length, MAIL_LETTERS[0].body.length)
  assert.equal(patchedBody[2], MAIL_LETTERS[0].body[2])

  // Missing EN entirely → Chinese; missing content.mail → null (null-safe merge).
  const noEn = T.localizedContent({ content: { mail: { letters: MAIL_LETTERS, keepsake: MAIL_KEEPSAKE } } }, 'en')
  assert.equal(noEn.mail.letters[0].title, MAIL_LETTERS[0].title)
  assert.equal(noEn.mail.keepsake.title, MAIL_KEEPSAKE.title)
  assert.equal(T.localizedContent({ content: {} }, 'en').mail, null)
  assert.equal(T.localizedContent({ content: { crops: {} } }, 'zh').mail, null)
  assert.equal(T.localizedMail(null, null), null)
  // Never mutates the Chinese source.
  assert.equal(MAIL_LETTERS[0].title, '有地址的信')
  assert.equal(MAIL_LETTERS[1].openerVariants['axi-1-a'], '你问那些写着“海收”的信去了哪里。没去哪儿，都还在邮筒里。潮水不收信，只收写在台阶上的日子。受潮的，我偶尔拿出来晾一晾，再放回去。')
  assert.equal(Array.isArray(MAIL_LETTERS[0].body), true)
})

test('3B 邮局 opener：按上一封完整 reply id 选择，缺失键返回 null（不借用另一变体）', () => {
  const zh = localizedMailContent('zh')
  const en = localizedMailContent('en')
  assert.equal(T.mailOpener(zh.letters[0], null), MAIL_LETTERS[0].opener)
  assert.equal(T.mailOpener(zh.letters[0], 'axi-1-a'), MAIL_LETTERS[0].opener)
  assert.equal(T.mailOpener(zh.letters[1], 'axi-1-a'), MAIL_LETTERS[1].openerVariants['axi-1-a'])
  assert.equal(T.mailOpener(zh.letters[1], 'axi-1-b'), MAIL_LETTERS[1].openerVariants['axi-1-b'])
  assert.notEqual(T.mailOpener(zh.letters[1], 'axi-1-a'), T.mailOpener(zh.letters[1], 'axi-1-b'))
  assert.equal(T.mailOpener(zh.letters[1], 'a'), null)
  assert.equal(T.mailOpener(zh.letters[1], 'axi-2-a'), null)
  assert.equal(T.mailOpener(zh.letters[1], null), null)
  assert.equal(T.mailOpener(zh.letters[1], ''), null)
  assert.equal(T.mailOpener(zh.letters[2], 'axi-2-b'), MAIL_LETTERS[2].openerVariants['axi-2-b'])
  assert.equal(T.mailOpener(zh.letters[3], 'axi-3-a'), MAIL_LETTERS[3].openerVariants['axi-3-a'])
  assert.equal(T.mailOpener(zh.keepsake, 'axi-4-a'), MAIL_KEEPSAKE.openerVariants['axi-4-a'])
  assert.equal(T.mailOpener(zh.keepsake, 'axi-4-b'), MAIL_KEEPSAKE.openerVariants['axi-4-b'])
  assert.equal(T.mailOpener(zh.keepsake, 'axi-4-c'), null)
  assert.equal(T.mailOpener(zh.keepsake, null), null)
  assert.equal(T.mailOpener(null, 'axi-1-a'), null)
  assert.equal(T.mailOpener(en.letters[2], 'axi-2-a'), EN_CONTENT.mail.letters['axi-3'].openerVariants['axi-2-a'])
  assert.equal(T.mailOpener(en.keepsake, 'axi-4-b'), EN_CONTENT.mail.keepsake.openerVariants['axi-4-b'])
  const sparse = { id: 'x', openerVariants: { 'prev-a': 'A' } }
  assert.equal(T.mailOpener(sparse, 'prev-b'), null)
  assert.equal(T.mailOpener(sparse, 'prev-a'), 'A')
})

test('3B 邮局视图：当前信/等待/留页 + archive 集合（等待排除最近一封，留页含全部 4 封）', () => {
  const mail = localizedMailContent('zh')
  const locked = T.mailViewItems(mail, mailViewState({ unlocked: false }), [])
  assert.equal(locked.unlocked, false)
  assert.equal(locked.kind, null)
  assert.equal(locked.archive.length, 0)
  // Unlocked without mail content → nothing (no throw).
  assert.equal(T.mailViewItems(null, mailViewState({ currentLetterId: 'axi-1' }), []).kind, null)

  const first = T.mailViewItems(mail, mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] }), [])
  assert.equal(first.kind, 'letter')
  assert.equal(first.itemKey, 'axi-1')
  assert.equal(first.letter.id, 'axi-1')
  assert.equal(first.opener, MAIL_LETTERS[0].opener)
  assert.equal(first.replies.length, 2)
  assert.equal(first.replies[0].id, 'axi-1-a')
  assert.equal(first.replies[1].id, 'axi-1-b')
  assert.equal(first.archive.length, 0)

  const rep1b = [{ replyId: 'axi-1-b', sentAt: 10 }]
  const second = T.mailViewItems(mail, mailViewState({ currentLetterId: 'axi-2', deliveredLetterIds: ['axi-1', 'axi-2'] }), rep1b)
  assert.equal(second.kind, 'letter')
  assert.equal(second.letter.id, 'axi-2')
  assert.equal(second.opener, MAIL_LETTERS[1].openerVariants['axi-1-b'])
  assert.equal(second.archive.length, 1)
  assert.equal(second.archive[0].letter.id, 'axi-1')
  assert.equal(second.archive[0].replyId, 'axi-1-b')
  assert.equal(second.archive[0].replyText, MAIL_LETTERS[0].replies[1].text)

  const rep1a = [{ replyId: 'axi-1-a', sentAt: 10 }]
  const secondA = T.mailViewItems(mail, mailViewState({ currentLetterId: 'axi-2' }), rep1a)
  assert.equal(secondA.opener, MAIL_LETTERS[1].openerVariants['axi-1-a'])
  assert.notEqual(secondA.opener, second.opener)

  const waiting1 = T.mailViewItems(mail, mailViewState({ waiting: true, deliveredLetterIds: ['axi-1'] }), rep1a)
  assert.equal(waiting1.kind, 'waiting')
  assert.equal(waiting1.itemKey, null)
  assert.equal(waiting1.letter.id, 'axi-1')
  assert.equal(waiting1.replyId, 'axi-1-a')
  assert.equal(waiting1.replyText, MAIL_LETTERS[0].replies[0].text)
  assert.equal(waiting1.opener, MAIL_LETTERS[0].opener)
  assert.equal(waiting1.replies.length, 0)
  assert.equal(waiting1.archive.length, 0)

  const rep2 = [{ replyId: 'axi-1-b', sentAt: 10 }, { replyId: 'axi-2-a', sentAt: 20 }]
  const waiting2 = T.mailViewItems(mail, mailViewState({ waiting: true, deliveredLetterIds: ['axi-1', 'axi-2'] }), rep2)
  assert.equal(waiting2.kind, 'waiting')
  assert.equal(waiting2.letter.id, 'axi-2')
  assert.equal(waiting2.opener, MAIL_LETTERS[1].openerVariants['axi-1-b'])
  assert.equal(waiting2.replyId, 'axi-2-a')
  assert.equal(waiting2.archive.length, 1)
  assert.equal(waiting2.archive[0].letter.id, 'axi-1')

  const rep4 = [
    { replyId: 'axi-1-a', sentAt: 1 },
    { replyId: 'axi-2-b', sentAt: 2 },
    { replyId: 'axi-3-a', sentAt: 3 },
    { replyId: 'axi-4-b', sentAt: 4 },
  ]
  const done = T.mailViewItems(mail, mailViewState({
    friends: true,
    deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3', 'axi-4'],
    nextReplyAt: 5,
  }), rep4)
  assert.equal(done.kind, 'keepsake')
  assert.equal(done.itemKey, 'axi-keepsake')
  assert.equal(done.letter, null)
  assert.equal(done.replyId, 'axi-4-b')
  assert.equal(done.replyText, MAIL_LETTERS[3].replies[1].text)
  assert.equal(done.opener, MAIL_KEEPSAKE.openerVariants['axi-4-b'])
  assert.equal(done.archive.length, 4)
  assert.equal(done.archive.map(entry => entry.letter.id).join(','), 'axi-1,axi-2,axi-3,axi-4')
  assert.equal(done.archive[2].opener, MAIL_LETTERS[2].openerVariants['axi-2-b'])
  assert.equal(done.archive[3].opener, MAIL_LETTERS[3].openerVariants['axi-3-a'])
  assert.equal(done.archive[3].replyId, 'axi-4-b')
  assert.equal(done.archive[0].replyId, 'axi-1-a')
  // Archive never includes an unanswered/future letter.
  const noFuture = T.mailViewItems(mail, mailViewState({ currentLetterId: 'axi-2' }), rep1a)
  assert.equal(noFuture.archive.some(entry => entry.letter.id === 'axi-2'), false)
  assert.equal(noFuture.archive.map(entry => entry.letter.id).join(','), 'axi-1')
})

test('3B 邮局页签：解锁前 4 个 / 解锁后 5 个（mail 居中），回退 island，键盘使用当前顺序', () => {
  assert.equal(T.visibleTabOrder(false).join(','), 'island,journal,stats,settings')
  assert.equal(T.visibleTabOrder(true).join(','), 'island,journal,mail,stats,settings')
  assert.equal(T.effectiveTabFor('mail', false), 'island')
  assert.equal(T.effectiveTabFor('mail', true), 'mail')
  assert.equal(T.effectiveTabFor('journal', false), 'journal')
  assert.equal(T.effectiveTabFor('journal', true), 'journal')
  assert.equal(T.effectiveTabFor('stats', false), 'stats')
  assert.equal(T.effectiveTabFor('nope', true), 'island')
  assert.equal(T.effectiveTabFor(null, true), 'island')

  const before = T.visibleTabOrder(false)
  const after = T.visibleTabOrder(true)
  assert.equal(T.nextTabId(before, 'journal', 'ArrowRight'), 'stats')
  assert.equal(T.nextTabId(before, 'settings', 'ArrowRight'), 'island')
  assert.equal(T.nextTabId(before, 'island', 'ArrowLeft'), 'settings')
  assert.equal(T.nextTabId(before, 'stats', 'ArrowLeft'), 'journal')
  assert.equal(T.nextTabId(before, 'stats', 'Home'), 'island')
  assert.equal(T.nextTabId(before, 'island', 'End'), 'settings')
  assert.equal(T.nextTabId(before, 'stats', 'Tab'), null)
  assert.equal(T.nextTabId(after, 'journal', 'ArrowRight'), 'mail')
  assert.equal(T.nextTabId(after, 'mail', 'ArrowRight'), 'stats')
  assert.equal(T.nextTabId(after, 'mail', 'ArrowLeft'), 'journal')
  assert.equal(T.nextTabId(after, 'settings', 'ArrowRight'), 'island')
  assert.equal(T.nextTabId(after, 'island', 'ArrowLeft'), 'settings')
  assert.equal(T.nextTabId(after, 'stats', 'Home'), 'island')
  assert.equal(T.nextTabId(after, 'island', 'End'), 'settings')
  assert.equal(T.nextTabId(after, 'mail', 'Home'), 'island')
  assert.equal(T.nextTabId(after, 'mail', 'End'), 'settings')
  assert.equal(T.nextTabId([], 'island', 'ArrowRight'), null)

  // aria state: tab only exists when unlocked; selected gets the roving tab stop + controls id.
  const lockedTabs = T.tabAriaState('mail', false, { show: false, ariaKey: 'tabMail' })
  assert.equal(lockedTabs.map(item => item.id).join(','), 'island,journal,stats,settings')
  assert.equal(lockedTabs.some(item => item.id === 'mail'), false)
  assert.equal(lockedTabs.find(item => item.id === 'island').active, true)
  assert.equal(lockedTabs.find(item => item.id === 'island').tabIndex, 0)
  assert.equal(lockedTabs.find(item => item.id === 'island').controls, 'fw-tabpanel-island')
  assert.equal(lockedTabs.find(item => item.id === 'journal').tabIndex, -1)
  assert.equal(lockedTabs.find(item => item.id === 'journal').controls, null)

  const mailTabs = T.tabAriaState('mail', true, { show: false, ariaKey: 'tabMail' })
  assert.equal(mailTabs.map(item => item.id).join(','), 'island,journal,mail,stats,settings')
  const mailItem = mailTabs.find(item => item.id === 'mail')
  assert.equal(mailItem.active, true)
  assert.equal(mailItem.tabIndex, 0)
  assert.equal(mailItem.controls, 'fw-tabpanel-mail')
  assert.equal(mailItem.dot, false)
  assert.equal(mailItem.ariaKey, null)

  const dotted = T.tabAriaState('island', true, { show: true, ariaKey: 'mailTabNewLetterAria' })
  const dotMail = dotted.find(item => item.id === 'mail')
  assert.equal(dotMail.active, false)
  assert.equal(dotMail.tabIndex, -1)
  assert.equal(dotMail.dot, true)
  assert.equal(dotMail.ariaKey, 'mailTabNewLetterAria')
  assert.equal(dotted.find(item => item.id === 'stats').ariaKey, null)
})

test('3B 邮局会话内新信点：仅在未展示当前信/留页且不在 Mail 页签时显示；打开 Mail 即记为已展示', () => {
  const locked = mailViewState({ unlocked: false })
  assert.equal(T.mailCurrentItemKey(locked), null)
  assert.equal(T.mailTabIndicator(locked, 'island', null).show, false)

  const letter1 = mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] })
  assert.equal(T.mailCurrentItemKey(letter1), 'axi-1')
  const unseen = T.mailTabIndicator(letter1, 'island', null)
  assert.equal(unseen.show, true)
  assert.equal(unseen.kind, 'letter')
  assert.equal(unseen.itemKey, 'axi-1')
  assert.equal(unseen.ariaKey, 'mailTabNewLetterAria')
  assert.equal(T.mailTabIndicator(letter1, 'island', 'axi-1').show, false)
  assert.equal(T.mailTabIndicator(letter1, 'journal', 'axi-1').show, false)
  assert.equal(T.mailTabIndicator(letter1, 'mail', null).show, false)
  assert.equal(T.mailTabIndicator(letter1, 'stats', 'axi-1').ariaKey, 'tabMail')
  assert.equal(T.mailTabIndicator(letter1, 'stats', 'other').show, true)

  const waiting = mailViewState({ waiting: true, deliveredLetterIds: ['axi-1'] })
  assert.equal(T.mailCurrentItemKey(waiting), null)
  assert.equal(T.mailTabIndicator(waiting, 'island', null).show, false)
  assert.equal(T.mailTabIndicator(waiting, 'island', 'axi-1').show, false)

  const letter2 = mailViewState({ currentLetterId: 'axi-2', deliveredLetterIds: ['axi-1', 'axi-2'] })
  assert.equal(T.mailTabIndicator(letter2, 'island', 'axi-1').show, true)
  assert.equal(T.mailTabIndicator(letter2, 'island', 'axi-2').show, false)
  assert.equal(T.mailSeenKeyAfter('axi-1', 'mail', letter2), 'axi-2')
  assert.equal(T.mailSeenKeyAfter('axi-1', 'island', letter2), 'axi-1')
  assert.equal(T.mailSeenKeyAfter(null, 'mail', waiting), null)
  assert.equal(T.mailSeenKeyAfter('axi-1', 'mail', locked), 'axi-1')

  const friends = mailViewState({ friends: true, deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3', 'axi-4'], nextReplyAt: 5 })
  assert.equal(T.mailCurrentItemKey(friends), 'axi-keepsake')
  const keepDot = T.mailTabIndicator(friends, 'island', 'axi-4')
  assert.equal(keepDot.show, true)
  assert.equal(keepDot.kind, 'keepsake')
  assert.equal(keepDot.ariaKey, 'mailTabNewKeepsakeAria')
  assert.equal(T.mailTabIndicator(friends, 'island', 'axi-keepsake').show, false)
  assert.equal(T.mailTabIndicator(friends, 'mail', 'axi-4').show, false)
  assert.equal(T.mailSeenKeyAfter('axi-4', 'mail', friends), 'axi-keepsake')
  // Keepsake + friends windows are mutually coherent: an old current id must not beat friends.
  const staleCurrent = mailViewState({ friends: true, currentLetterId: 'axi-4', deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3', 'axi-4'] })
  assert.equal(T.mailCurrentItemKey(staleCurrent), 'axi-keepsake')
})

test('3B MailPanel 结构：未解锁返回 null；当前信纸/题目/邮戳/两枚原生单选/显式发送（无默认选择）', () => {
  const zh = translateWith(T.zh)
  const mail = localizedMailContent('zh')
  const preMet = TR.components.MailPanelView({
    t: zh,
    lang: 'zh',
    mail,
    mailView: mailViewState({ unlocked: false, deliveredLetterIds: [], currentLetterId: null }),
    replies: [],
  })
  assert.equal(preMet, null)
  // Unlocked but content missing → no panel (never renders partial mail DOM).
  assert.equal(TR.components.MailPanelView({
    t: zh,
    lang: 'zh',
    mail: null,
    mailView: mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] }),
    replies: [],
  }), null)

  const tree = renderMailPanel({ mailView: mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] }) })
  assert.equal(tree.props.className, 'fw-mail')
  assert.equal(tree.props['data-fw'], 'mail')
  assert.equal(tree.props['data-mail-view'], 'current')
  const text = textMail(tree)
  assert.ok(text.includes(zh('mailTitle')))
  assert.ok(text.includes(zh('mailEyebrow')))
  assert.ok(text.includes(zh('mailFromAxi')))
  assert.ok(text.includes(mail.letters[0].title))
  assert.ok(text.includes(mail.letters[0].salutation))
  assert.ok(text.includes(mail.letters[0].opener))
  for (const paragraph of mail.letters[0].body) assert.ok(text.includes(paragraph))
  assert.ok(text.includes(mail.letters[0].signOff))
  assert.ok(text.includes(zh('mailReplyPrompt')))
  assert.ok(text.includes(zh('mailReplyHint')))

  const h2 = findMail(tree, node => node.type === 'h2')
  assert.equal(h2.length, 1)
  assert.equal(h2[0].props.className, 'fw-mail-title')
  assert.equal(h2[0].children[0], zh('mailTitle'))
  assert.equal(h2[0].props.tabIndex, -1)
  const h3 = findMail(tree, node => node.type === 'h3' && node.props.id === 'fw-mail-letter-title')
  assert.equal(h3.length, 1)
  assert.equal(h3[0].type, 'h3')
  assert.equal(h3[0].children[0], mail.letters[0].title)
  assert.equal(h3[0].props.tabIndex, undefined)
  const sheet = findMail(tree, node => node.props && node.props['data-fw'] === 'mail-letter')
  assert.equal(sheet.length, 1)
  assert.equal(sheet[0].type, 'article')
  assert.equal(sheet[0].props['aria-labelledby'], 'fw-mail-letter-title')
  assert.equal(sheet[0].props['data-letter-id'], 'axi-1')
  // Long letters render in full: no fold gate.
  assert.equal(findMail(tree, node => node.props && String(node.props.className || '').includes('fold')).length, 0)
  assert.equal(text.includes(zh('mailReplyPrompt')), true)

  const postmark = findMail(tree, node => node.props && node.props.name === 'mail-postmark.svg')
  assert.equal(postmark.length, 1)
  assert.equal(postmark[0].props.alt, '')
  assert.equal(postmark[0].props['aria-hidden'], 'true')
  const lights = findMail(tree, node => node.props && node.props.className === 'fw-mail-lights')
  assert.equal(lights.length, 1)
  assert.equal(lights[0].props['aria-hidden'], 'true')
  assert.equal(lights[0].children.filter(child => child && child.type === 'i').length, 4)
  assert.equal(lights[0].children.filter(child => child && child.type === 'i')[3].props.className, 'is-extra')
  for (const img of findMail(tree, node => typeof node.type === 'function' && node.type.name === 'Art')) {
    assert.equal(img.props.alt, '', '所有装饰图形 alt 为空')
  }

  const radios = findMail(tree, node => node.type === 'input' && node.props.type === 'radio')
  assert.equal(radios.length, 2)
  assert.equal(radios[0].props.name, radios[1].props.name)
  assert.equal(radios[0].props.name, 'fw-mail-reply-axi-1')
  assert.equal(radios[0].props.checked, false)
  assert.equal(radios[1].props.checked, false)
  assert.equal(radios[0].props.disabled, false)
  assert.equal(radios[0].props.value, 'axi-1-a')
  assert.equal(radios[1].props.value, 'axi-1-b')
  // Not display:none (real radios, visually clipped by CSS).
  assert.equal(radios.every(radio => !radio.props.style || radio.props.style.display !== 'none'), true)
  const optionLabels = findMail(tree, node => node.type === 'label' && node.props['data-fw'] === 'mail-option')
  assert.equal(optionLabels.length, 2)
  assert.ok(textMail(optionLabels[0]).includes(mail.letters[0].replies[0].text))
  assert.ok(textMail(optionLabels[1]).includes(mail.letters[0].replies[1].text))
  const legend = findMail(tree, node => node.type === 'legend')
  assert.equal(legend.length, 1)
  assert.equal(textMail(legend[0]).trim(), zh('mailReplyGroupAria'))
  assert.equal(legend[0].props.className, 'fw-sr-only')
  const fieldset = findMail(tree, node => node.type === 'fieldset')
  assert.equal(fieldset.length, 1)
  assert.equal(fieldset[0].props.disabled, false)
  const send = findMail(tree, node => node.props && node.props['data-fw'] === 'mail-send')
  assert.equal(send.length, 1)
  assert.equal(send[0].type.name, 'Button')
  assert.equal(send[0].props.disabled, true)
  assert.equal(textMail(send[0]).trim(), zh('mailSendReply'))
  assert.equal(findMail(tree, node => node.props && node.props['data-fw'] === 'mail-archive-open').length, 0)

  // Select a reply → that radio is checked and the send button becomes enabled.
  const chosen = renderMailPanel({
    mailView: mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] }),
    selectedReplyId: 'axi-1-b',
  })
  const chosenRadios = findMail(chosen, node => node.type === 'input' && node.props.type === 'radio')
  assert.equal(chosenRadios.map(radio => radio.props.checked).join(','), 'false,true')
  const chosenSend = findMail(chosen, node => node.props && node.props['data-fw'] === 'mail-send')[0]
  assert.equal(chosenSend.props.disabled, false)
  const selectedLabels = findMail(chosen, node => node.type === 'label' && node.props['data-fw'] === 'mail-option')
  assert.ok(String(selectedLabels[1].props.className).includes('is-selected'))
})

test('3B MailPanel 结构：发送中禁用并换 busy 文案；失败保留选择、聚焦 inline alert', () => {
  const zh = translateWith(T.zh)
  const one = mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] })
  const sendingTree = renderMailPanel({ mailView: one, selectedReplyId: 'axi-1-a', sending: true })
  const send = findMail(sendingTree, node => node.props && node.props['data-fw'] === 'mail-send')[0]
  assert.equal(send.props.disabled, true)
  assert.equal(textMail(send).trim(), zh('mailSendBusy'))
  assert.equal(send.props['aria-busy'], 'true')
  const fieldset = findMail(sendingTree, node => node.type === 'fieldset')[0]
  assert.equal(fieldset.props.disabled, true)
  assert.equal(fieldset.props['aria-busy'], 'true')
  const radios = findMail(sendingTree, node => node.type === 'input' && node.props.type === 'radio')
  assert.equal(radios.length, 2)
  assert.equal(radios.every(radio => radio.props.disabled === true), true)
  assert.equal(radios[0].props.checked, true)
  assert.equal(radios[1].props.checked, false)

  // Global busy (some other panel action) disables too, keeping the normal label.
  const busyTree = renderMailPanel({ mailView: one, selectedReplyId: 'axi-1-a', busy: true })
  const busySend = findMail(busyTree, node => node.props && node.props['data-fw'] === 'mail-send')[0]
  assert.equal(busySend.props.disabled, true)
  assert.equal(textMail(busySend).trim(), zh('mailSendReply'))

  const errorTree = renderMailPanel({ mailView: one, selectedReplyId: 'axi-1-a', error: true })
  const alerts = findMail(errorTree, node => node.props && node.props.role === 'alert')
  assert.equal(alerts.length, 1)
  assert.equal(alerts[0].props['data-fw'], 'mail-error')
  assert.equal(alerts[0].props.tabIndex, -1)
  assert.equal(textMail(alerts[0]).trim(), zh('mailReplyFailed'))
  const errorRadios = findMail(errorTree, node => node.type === 'input' && node.props.type === 'radio')
  assert.equal(errorRadios.map(radio => radio.props.checked).join(','), 'true,false')
  assert.equal(errorRadios.every(radio => radio.props.disabled === false), true)
  const errorSend = findMail(errorTree, node => node.props && node.props['data-fw'] === 'mail-send')[0]
  assert.equal(errorSend.props.disabled, false)
})

test('3B MailPanel 结构：等待态只读（信纸+回信条+role=status 等待卡），无表单/倒计时/spinner', () => {
  const zh = translateWith(T.zh)
  const mail = localizedMailContent('zh')
  const replies = [{ replyId: 'axi-1-a', sentAt: 10 }]
  const waitingView = mailViewState({ deliveredLetterIds: ['axi-1'], waiting: true })
  const tree = renderMailPanel({ mailView: waitingView, replies })
  const text = textMail(tree)
  assert.ok(text.includes(mail.letters[0].title))
  assert.ok(text.includes(zh('mailFromIslander')))
  assert.ok(text.includes(zh('mailYourReplyLabel')))
  assert.ok(text.includes(mail.letters[0].replies[0].text))
  assert.ok(text.includes(zh('mailWaitingTitle')))
  assert.ok(text.includes(zh('mailWaitingBody')))
  const statuses = findMail(tree, node => node.props && node.props.role === 'status')
  assert.equal(statuses.length, 1)
  assert.equal(statuses[0].props['data-fw'], 'mail-waiting')
  assert.equal(findMail(tree, node => node.type === 'input' && node.props.type === 'radio').length, 0)
  assert.equal(findMail(tree, node => node.type === 'fieldset').length, 0)
  assert.equal(findMail(tree, node => node.props && (node.props['data-fw'] === 'mail-send' || node.props['data-fw'] === 'mail-reply')).length, 0)
  assert.equal(findMail(tree, node => node.props && node.props['data-fw'] === 'mail-archive-open').length, 0)
  assert.equal(findMail(tree, node => node.type === 'svg' && node.props.className === 'fw-mail-env').length, 1)
  assert.equal(findMail(tree, node => node.props && node.props.className === 'fw-mail-waiting-dot').length, 1)
  assert.equal(findMail(tree, node => node.props && node.props['data-fw'] === 'mail-waiting-title')[0].props.tabIndex, -1)
  assert.equal(/\d/.test(text), false, '等待/信纸文本不应出现数字时长或计数')
  assert.doesNotMatch(text, /倒计时|countdown|小时|hour|minute|seconds?|reward|奖励|心形|heart|等级|level|进度|progress|spinner/i)
  assert.equal(findMail(tree, node => node.props && node.props.role === 'progressbar').length, 0)
  // After the 2nd reply's wait: archive shows only letter 1 (latest waiting letter excluded).
  const replies2 = [{ replyId: 'axi-1-b', sentAt: 1 }, { replyId: 'axi-2-a', sentAt: 2 }]
  const v2 = mailViewState({ waiting: true, deliveredLetterIds: ['axi-1', 'axi-2'] })
  const waiting2 = renderMailPanel({ mailView: v2, replies: replies2 })
  assert.equal(findMail(waiting2, node => node.props && node.props['data-fw'] === 'mail-archive-open').length, 1)
  assert.ok(textMail(waiting2).includes(mail.letters[1].title))
  const archive2 = renderMailPanel({ mailView: v2, replies: replies2, view: 'archive' })
  const rows2 = findMail(archive2, node => node.props && node.props['data-fw'] === 'mail-archive-row')
  assert.equal(rows2.length, 1)
  assert.equal(rows2[0].props['data-letter-id'], 'axi-1')
  assert.equal(textMail(archive2).includes(mail.letters[1].title), false)
})

test('3B MailPanel 结构：留页（封蜡/引文/opener 变体/署名/收束语）无回复；archive 列出全部四封', () => {
  const zh = translateWith(T.zh)
  const mail = localizedMailContent('zh')
  const replies = [
    { replyId: 'axi-1-a', sentAt: 1 },
    { replyId: 'axi-2-a', sentAt: 2 },
    { replyId: 'axi-3-b', sentAt: 3 },
    { replyId: 'axi-4-b', sentAt: 4 },
  ]
  const friendsView = mailViewState({
    deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3', 'axi-4'],
    friends: true,
  })
  const tree = renderMailPanel({ mailView: friendsView, replies })
  const text = textMail(tree)
  assert.ok(text.includes(mail.keepsake.eyebrow))
  assert.ok(text.includes(mail.keepsake.title))
  assert.ok(text.includes(zh('mailYourReplyLabel')))
  assert.ok(text.includes(mail.letters[3].replies[1].text))
  assert.ok(text.includes(mail.keepsake.openerVariants['axi-4-b']))
  assert.equal(text.includes(mail.keepsake.openerVariants['axi-4-a']), false)
  for (const paragraph of mail.keepsake.body) assert.ok(text.includes(paragraph))
  assert.ok(text.includes(mail.keepsake.signature))
  assert.ok(text.includes(zh('mailFinishedNote')))
  const keep = findMail(tree, node => node.props && node.props['data-fw'] === 'mail-keepsake')
  assert.equal(keep.length, 1)
  assert.equal(keep[0].type, 'article')
  assert.equal(keep[0].props.className, 'fw-mail-keep')
  assert.equal(keep[0].props['aria-labelledby'], 'fw-mail-keep-title')
  const keepTitle = findMail(tree, node => node.type === 'h3' && node.props.id === 'fw-mail-keep-title')
  assert.equal(keepTitle.length, 1)
  assert.equal(keepTitle[0].children[0], mail.keepsake.title)
  const seal = findMail(tree, node => node.props && node.props.name === 'mail-seal.svg')
  assert.equal(seal.length, 1)
  assert.equal(seal[0].props.alt, '')
  assert.equal(seal[0].props['aria-hidden'], 'true')
  assert.equal(seal[0].props.width, 50)
  assert.equal(seal[0].props.height, 50)
  assert.equal(findMail(tree, node => node.type === 'input' && node.props.type === 'radio').length, 0)
  assert.equal(findMail(tree, node => node.type === 'fieldset').length, 0)
  assert.equal(findMail(tree, node => node.props && (node.props['data-fw'] === 'mail-send' || node.props['data-fw'] === 'mail-reply')).length, 0)
  assert.equal(findMail(tree, node => node.props && node.props['data-fw'] === 'mail-archive-open').length, 1)
  assert.equal(findMail(tree, node => node.props && node.props.role === 'status').length, 0)

  const archiveTree = renderMailPanel({ mailView: friendsView, replies, view: 'archive' })
  const rows = findMail(archiveTree, node => node.props && node.props['data-fw'] === 'mail-archive-row')
  assert.equal(rows.length, 4)
  assert.equal(rows.map(row => row.props['data-letter-id']).join(','), 'axi-1,axi-2,axi-3,axi-4')
  assert.equal(rows.every(row => textMail(row).includes(zh('mailReplied'))), true)
  assert.equal(rows.every(row => textMail(row).includes(zh('mailArchiveLabel')) === false), true)
  for (let index = 0; index < 4; index += 1) {
    assert.ok(textMail(rows[index]).includes(mail.letters[index].title))
  }

  // English rendering: localized content + lang attributes on serif text.
  const enMail = localizedMailContent('en')
  const enTree = renderMailPanel({ lang: 'en', mailView: friendsView, replies })
  const enText = textMail(enTree)
  assert.ok(enText.includes(enMail.keepsake.title))
  assert.ok(enText.includes(enMail.letters[3].replies[1].text))
  assert.ok(enText.includes(T.en.mailFinishedNote))
  assert.ok(findMail(enTree, node => node.props && node.props.lang === 'en').length >= 2)
  assert.equal(/\d/.test(enText), false)
  assert.doesNotMatch(enText, /countdown|reward|heart|level|progress/i)
})

test('3B MailPanel 结构：archive 列表（题名+已回信）与 thread（信纸+回信条）无回复控件；非法子视图回退', () => {
  const zh = translateWith(T.zh)
  const mail = localizedMailContent('zh')
  const replies = [{ replyId: 'axi-1-b', sentAt: 1 }, { replyId: 'axi-2-a', sentAt: 2 }]
  const v3 = mailViewState({ currentLetterId: 'axi-3', deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3'] })
  const current = renderMailPanel({ mailView: v3, replies })
  assert.equal(findMail(current, node => node.props && node.props['data-fw'] === 'mail-archive-open').length, 1)
  assert.ok(textMail(current).includes(zh('mailArchiveLabel')))

  const headingRef = {}
  const archive = renderMailPanel({ mailView: v3, replies, view: 'archive', headingRef })
  assert.equal(archive.props['data-mail-view'], 'archive')
  const back = findMail(archive, node => node.props && node.props['data-fw'] === 'mail-back')
  assert.equal(back.length, 1)
  assert.ok(textMail(back[0]).includes(zh('mailBackMail')))
  const rows = findMail(archive, node => node.props && node.props['data-fw'] === 'mail-archive-row')
  assert.equal(rows.length, 2)
  assert.equal(rows[0].props['data-letter-id'], 'axi-1')
  assert.equal(rows[1].props['data-letter-id'], 'axi-2')
  assert.ok(textMail(rows[0]).includes(mail.letters[0].title))
  assert.ok(textMail(rows[0]).includes(zh('mailReplied')))
  assert.ok(textMail(rows[1]).includes(mail.letters[1].title))
  assert.equal(findMail(archive, node => node.type === 'input' && node.props.type === 'radio').length, 0)
  assert.equal(findMail(archive, node => node.props && (node.props['data-fw'] === 'mail-send' || node.props['data-fw'] === 'mail-letter')).length, 0)
  const archiveHeading = findMail(archive, node => node.props && node.props['data-fw'] === 'mail-archive-label')[0]
  assert.equal(archiveHeading.type, 'h3')
  assert.equal(archiveHeading.props.tabIndex, -1)
  assert.equal(archiveHeading.props.ref, headingRef)
  assert.equal(textMail(archiveHeading).trim(), zh('mailArchiveLabel'))

  const thread = renderMailPanel({ mailView: v3, replies, view: 'thread', threadId: 'axi-2', headingRef })
  assert.equal(thread.props['data-mail-view'], 'thread')
  const back2 = findMail(thread, node => node.props && node.props['data-fw'] === 'mail-back')
  assert.equal(back2.length, 1)
  assert.ok(textMail(back2[0]).includes(zh('mailBackArchive')))
  const threadText = textMail(thread)
  assert.ok(threadText.includes(mail.letters[1].title))
  assert.ok(threadText.includes(mail.letters[1].openerVariants['axi-1-b']))
  assert.ok(threadText.includes(mail.letters[1].replies[0].text))
  assert.ok(threadText.includes(zh('mailFromIslander')))
  assert.equal(threadText.includes(mail.letters[0].title), false)
  assert.equal(threadText.includes(mail.letters[2].title), false)
  assert.equal(findMail(thread, node => node.type === 'input' && node.props.type === 'radio').length, 0)
  assert.equal(findMail(thread, node => node.type === 'fieldset').length, 0)
  assert.equal(findMail(thread, node => node.props && node.props['data-fw'] === 'mail-send').length, 0)
  assert.equal(findMail(thread, node => node.props && node.props['data-fw'] === 'mail-letter').length, 1)
  const threadTitle = findMail(thread, node => node.type === 'h3' && node.props.id === 'fw-mail-letter-title')
  assert.equal(threadTitle.length, 1)
  assert.equal(threadTitle[0].props.tabIndex, -1)
  assert.equal(threadTitle[0].props.ref, headingRef)

  // Invalid transient subviews fall back to a real view (never blank).
  const badThread = renderMailPanel({ mailView: v3, replies, view: 'thread', threadId: 'missing' })
  assert.equal(badThread.props['data-mail-view'], 'archive')
  const emptyArchive = renderMailPanel({
    mailView: mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] }),
    replies: [],
    view: 'archive',
  })
  assert.equal(emptyArchive.props['data-mail-view'], 'current')
  const badThreadEmpty = renderMailPanel({
    mailView: mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] }),
    replies: [],
    view: 'thread',
    threadId: 'axi-1',
  })
  assert.equal(badThreadEmpty.props['data-mail-view'], 'current')
})

test('3B 邮局样式与资产：320 五页签收紧、奶油纸不反转、等待点动效受减少动态约束、两枚新 SVG 合法', () => {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.match(
    source,
    /@media \(max-width: 360px\) \{\s*\.fw-tabs \{ gap: 2px; padding: 3px; \}\s*\.fw-tab \{ min-width: 0; font-size: 11px; gap: 3px; letter-spacing: -\.01em; \}/,
  )
  const tabBlock = source.match(/\.fw-tab \{\n([\s\S]*?)\n\}/)[1]
  assert.match(tabBlock, /min-width: 0;/)
  assert.match(tabBlock, /height: 30px;/)
  assert.match(source, /\.fw-mail-sheet \{[^}]*background: #fff8e8;/)
  assert.match(source, /\.fw-mail-keep::before \{[^}]*border: 1\.5px solid #e3b65a;/)
  assert.match(source, /@media \(prefers-reduced-motion: no-preference\) \{\s*\.fw-mail-waiting-dot \{ animation: fw-mail-glow/)
  assert.match(source, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.fw-root \*[\s\S]*?animation: none !important;/)
  assert.equal(source.includes('.fw-mail-fold'), false)
  assert.equal(source.includes('.fw-mail-empty'), false)
  assert.equal('mailLockedTitle' in T.zh, false)

  const names = JSON.parse(JSON.stringify(T.mailAssets))
  assert.equal(names.join(','), 'mail-postmark.svg,mail-seal.svg')
  for (const name of names) {
    assert.match(name, /^[a-z0-9-]+\.svg$/)
    const svg = readFileSync(new URL(`../assets/${name}`, import.meta.url), 'utf8')
    assert.ok(svg.length > 500 && svg.length <= 2500, `${name} 应在体积预算内`)
    assert.ok(svg.includes('<svg'))
    assert.equal(/\b(script|foreignObject|onload|href=)/.test(svg), false)
  }
  // Mail keeps its frozen two mail-* stationery files; 3C-06 adds a separate portrait/band list.
  const friendsView = mailViewState({ friends: true, deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3', 'axi-4'] })
  const mailTree = renderMailPanel({
    mailView: friendsView,
    replies: [
      { replyId: 'axi-1-a' },
      { replyId: 'axi-2-a' },
      { replyId: 'axi-3-a' },
      { replyId: 'axi-4-a' },
    ],
  })
  const artNames = findMail(mailTree, node => typeof node.type === 'function' && node.type.name === 'Art').map(node => node.props.name)
  assert.ok(artNames.length > 0)
  assert.equal(artNames.every(name => names.includes(name) || T.mailArtAssets.includes(name)), true)
  assert.equal(artNames.join(','), 'mail-seal.svg,letter-keepsake-band.svg,portrait-axi.svg')
  const letterArt = findMail(
    renderMailPanel({ mailView: mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] }) }),
    node => typeof node.type === 'function' && node.type.name === 'Art',
  ).map(node => node.props.name)
  assert.equal(letterArt.join(','), 'mail-postmark.svg,portrait-axi.svg')
})

test('3C-06 Axi 小像与留页饰带：MAIL_ART 映射、四个发件人槽、留页饰带/小像、封蜡保持、无额外装饰', () => {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  const letterIds = MAIL_LETTERS.map(letter => letter.id)
  assert.deepEqual(JSON.parse(JSON.stringify(T.mailArtAssets)), ['portrait-axi.svg', 'letter-keepsake-band.svg'])
  assert.deepEqual(JSON.parse(JSON.stringify(T.mailAssets)), ['mail-postmark.svg', 'mail-seal.svg'])
  assert.equal(Object.isFrozen(T.mailArt), true)
  assert.equal(Object.isFrozen(T.mailArtAssets), true)
  assert.deepEqual(Object.keys(T.mailArt).sort(), [...letterIds, 'axi-keepsake'].sort())
  for (const id of letterIds) {
    assert.deepEqual({ ...T.mailArt[id] }, { portrait: 'portrait-axi.svg' })
    assert.equal(Object.isFrozen(T.mailArt[id]), true)
  }
  assert.deepEqual({ ...T.mailArt['axi-keepsake'] }, { portrait: 'portrait-axi.svg', band: 'letter-keepsake-band.svg' })
  assert.equal(Object.isFrozen(T.mailArt['axi-keepsake']), true)
  assert.equal(JSON.stringify(T.mailArt).includes('mail-'), false, '新美术映射不应使用 mail-* 前缀')
  assert.equal(JSON.stringify(T.mailArt).includes('stamp-cup'), false, 'G0 排除可选杯印')

  // 四封完整信纸的发件人槽各有一枚 32px 小像；现有邮戳与发件人文案保留。
  for (const [index, id] of letterIds.entries()) {
    const tree = renderMailPanel({
      mailView: mailViewState({ currentLetterId: id, deliveredLetterIds: letterIds.slice(0, index + 1) }),
    })
    assert.equal(findMail(tree, node => node.props && node.props['data-fw'] === 'mail-letter').length, 1, `${id} 应显示一张完整信纸`)
    const portraits = findMail(tree, node => node.props && node.props.name === 'portrait-axi.svg')
    assert.equal(portraits.length, 1, `${id} 应有且仅有一枚发件人小像`)
    assert.equal(portraits[0].props.alt, '')
    assert.equal(portraits[0].props['aria-hidden'], 'true')
    assert.equal(portraits[0].props.width, 32)
    assert.equal(portraits[0].props.height, 32)
    assert.equal(portraits[0].props['data-fw'], 'mail-portrait-sender')
    assert.equal(portraits[0].props.className, 'fw-mail-portrait fw-mail-sender-portrait')
    assert.equal(findMail(tree, node => node.props && node.props.className === 'fw-mail-sender').length, 1)
    assert.equal(findMail(tree, node => node.props && node.props.name === 'mail-postmark.svg').length, 1)
    assert.equal(findMail(tree, node => node.props && node.props['data-fw'] === 'mail-from').length, 1)
    assert.ok(textMail(tree).includes(translateWith(T.zh)('mailFromAxi')))
  }

  const replies = MAIL_LETTERS.map((letter, index) => ({ replyId: letter.replies[0].id, sentAt: index + 1 }))
  const allView = mailViewState({ deliveredLetterIds: letterIds, friends: true })

  // thread 仍是完整信纸：显示发件人小像，但没有回复表单。
  const thread = renderMailPanel({ mailView: allView, replies, view: 'thread', threadId: 'axi-2' })
  assert.equal(findMail(thread, node => node.props && node.props.name === 'portrait-axi.svg').length, 1)
  assert.equal(findMail(thread, node => node.type === 'input' && node.props.type === 'radio').length, 0)
  // archive 行只保留邮戳，不出现小像。
  const archive = renderMailPanel({ mailView: allView, replies, view: 'archive' })
  assert.equal(findMail(archive, node => node.props && node.props['data-fw'] === 'mail-archive-row').length, 4)
  assert.equal(findMail(archive, node => node.props && node.props.name === 'portrait-axi.svg').length, 0)
  assert.equal(findMail(archive, node => node.props && node.props.name === 'mail-postmark.svg').length, 4)

  // 留页：封蜡保持，顶部恰一条饰带 + 一枚 56px 小像，顺序是 seal → band → portrait → eyebrow/title。
  const keepTree = renderMailPanel({ mailView: allView, replies })
  const keep = findMail(keepTree, node => node.props && node.props['data-fw'] === 'mail-keepsake')
  assert.equal(keep.length, 1)
  const keepArt = findMail(keepTree, node => typeof node.type === 'function' && node.type.name === 'Art').map(node => node.props.name)
  assert.deepEqual(keepArt, ['mail-seal.svg', 'letter-keepsake-band.svg', 'portrait-axi.svg'])
  const seal = findMail(keepTree, node => node.props && node.props.name === 'mail-seal.svg')
  assert.equal(seal.length, 1)
  assert.equal(seal[0].props.width, 50)
  assert.equal(seal[0].props.height, 50)
  assert.equal(seal[0].props['aria-hidden'], 'true')
  const band = findMail(keepTree, node => node.props && node.props['data-fw'] === 'mail-keep-band')
  assert.equal(band.length, 1)
  assert.equal(band[0].props.name, 'letter-keepsake-band.svg')
  assert.equal(band[0].props.width, 320)
  assert.equal(band[0].props.height, 48)
  assert.equal(band[0].props.alt, '')
  assert.equal(band[0].props['aria-hidden'], 'true')
  assert.equal(band[0].props.className, 'fw-mail-keep-band')
  const keepPortrait = findMail(keepTree, node => node.props && node.props['data-fw'] === 'mail-portrait-keepsake')
  assert.equal(keepPortrait.length, 1)
  assert.equal(keepPortrait[0].props.name, 'portrait-axi.svg')
  assert.equal(keepPortrait[0].props.width, 56)
  assert.equal(keepPortrait[0].props.height, 56)
  assert.equal(keepPortrait[0].props.alt, '')
  assert.equal(keepPortrait[0].props['aria-hidden'], 'true')
  assert.equal(keepPortrait[0].props.className, 'fw-mail-portrait fw-mail-keep-portrait')
  assert.equal(findMail(keepTree, node => node.type === 'input' && node.props.type === 'radio').length, 0)
  assert.equal(findMail(keepTree, node => node.props && node.props['data-fw'] === 'mail-keep-quote').length, 1)

  // CSS 布局合同：发件人行居中 32px、留页饰带可收缩至 min(100%,320px)、小像 56px；奶油纸不反转、无新增动画。
  assert.match(source, /\.fw-mail-sender \{ display: flex; align-items: center; gap: 7px; min-width: 0; \}/)
  assert.match(source, /\.fw-mail-portrait \{ display: block; flex: none; object-fit: contain; \}/)
  assert.match(source, /\.fw-mail-sender-portrait \{ width: 32px; height: 32px; \}/)
  assert.match(source, /\.fw-mail-keep-band \{ display: block; width: min\(100%, 320px\); height: auto; margin: 0 auto 4px; \}/)
  assert.match(source, /\.fw-mail-keep-portrait \{ width: 56px; height: 56px; margin: 0 auto 2px; \}/)
  assert.match(source, /\.fw-mail-sheet \{[^}]*background: #fff8e8;/)
  assert.match(source, /\.fw-mail-keep \{[^}]*background: #fff8e8;/)
  assert.equal(source.includes('.fw-mail-portrait { animation'), false)
  assert.equal(source.includes('.fw-mail-keep-band { animation'), false)
})

test('版本与模块标识：client.js VERSION 与包版本一致，模块 id 与包名一致', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(source.includes(`id: '${pkg.name}'`), `client 模块 id 应匹配包名 ${pkg.name}`)
  assert.ok(source.includes(`const VERSION = '${pkg.version}'`), `client VERSION 应匹配包版本 ${pkg.version}`)
})

test('3B MailPanel 交互（有状态、无 DOM）：先选后发只寄所选；发送中防双提交；失败保留选择；换信清空选择', async () => {
  HOOK_RUNTIME.reset()
  const mail = localizedMailContent('zh')
  const t = translateWith(T.zh)
  const calls = []
  const baseProps = {
    mail,
    t,
    lang: 'zh',
    busy: false,
    mailView: mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] }),
    replies: [],
    act: async (type, payload) => {
      calls.push({ type, ...payload })
      return { ok: true }
    },
  }
  const isRadio = node => node.type === 'input' && node.props.type === 'radio'
  const isSend = node => node.props && node.props['data-fw'] === 'mail-send'
  let view = renderStatefulMailPanel(baseProps)
  assert.equal(findMail(view, isSend, TH_MAIL_COMPONENTS)[0].props.disabled, true, '未选不可发送')
  let radios = findMail(view, isRadio, TH_MAIL_COMPONENTS)
  assert.deepEqual(radios.map(radio => radio.props.checked), [false, false], '不默认选中')

  // 明确选择第二封回信（真实 onChange 回调 → MailPanel 的 selectReply）。
  radios[1].props.onChange()
  view = renderStatefulMailPanel(baseProps)
  radios = findMail(view, isRadio, TH_MAIL_COMPONENTS)
  assert.deepEqual(radios.map(radio => radio.props.checked), [false, true])
  const send = findMail(view, isSend, TH_MAIL_COMPONENTS)[0]
  assert.equal(send.props.disabled, false)
  await send.props.onClick()
  assert.deepEqual(calls, [{ type: 'replyMail', letterId: 'axi-1', replyId: 'axi-1-b' }], '只寄出所选的那封')
  view = renderStatefulMailPanel(baseProps)
  assert.equal(findMail(view, isRadio, TH_MAIL_COMPONENTS).every(radio => radio.props.checked === false), true)
  assert.equal(findMail(view, isSend, TH_MAIL_COMPONENTS)[0].props.disabled, true)

  // 下一份 derived 快照是等待 → 有状态面板渲染等待卡（无表单）。
  baseProps.mailView = mailViewState({ waiting: true, deliveredLetterIds: ['axi-1'] })
  baseProps.replies = [{ replyId: 'axi-1-b', sentAt: 10 }]
  view = renderStatefulMailPanel(baseProps)
  assert.ok(textMail(view, TH_MAIL_COMPONENTS).includes(T.zh.mailWaitingTitle))
  assert.equal(findMail(view, isSend, TH_MAIL_COMPONENTS).length, 0)
  assert.equal(findMail(view, isRadio, TH_MAIL_COMPONENTS).length, 0)

  // 回到可回信的一封（item key 改变会清掉旧选择）→ 发送失败时保留已选并显示 inline alert。
  baseProps.mailView = mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] })
  baseProps.replies = []
  baseProps.act = async (type, payload) => {
    calls.push({ type, ...payload })
    return { ok: false }
  }
  view = renderStatefulMailPanel(baseProps)
  assert.deepEqual(findMail(view, isRadio, TH_MAIL_COMPONENTS).map(radio => radio.props.checked), [false, false])
  radios = findMail(view, isRadio, TH_MAIL_COMPONENTS)
  radios[0].props.onChange()
  view = renderStatefulMailPanel(baseProps)
  await findMail(view, isSend, TH_MAIL_COMPONENTS)[0].props.onClick()
  view = renderStatefulMailPanel(baseProps)
  assert.deepEqual(findMail(view, isRadio, TH_MAIL_COMPONENTS).map(radio => radio.props.checked), [true, false])
  const alert = findMail(view, node => node.props && node.props.role === 'alert', TH_MAIL_COMPONENTS)
  assert.equal(alert.length, 1)
  assert.equal(textMail(alert[0], TH_MAIL_COMPONENTS).trim(), T.zh.mailReplyFailed)
  assert.equal(findMail(view, isSend, TH_MAIL_COMPONENTS)[0].props.disabled, false)

  // 发送中第二次点击不会再次调用 act（防双提交）。
  let release
  let inFlight = 0
  baseProps.act = (type, payload) => {
    inFlight += 1
    calls.push({ type, ...payload })
    return new Promise(resolve => { release = resolve })
  }
  view = renderStatefulMailPanel(baseProps)
  const callsBefore = calls.length
  const inFlightSend = findMail(view, isSend, TH_MAIL_COMPONENTS)[0]
  assert.equal(inFlightSend.props.disabled, false)
  const p1 = inFlightSend.props.onClick()
  const p2 = inFlightSend.props.onClick()
  assert.equal(inFlight, 1, '发送中第二次点击不应调用 act')
  assert.equal(calls.length, callsBefore + 1)
  assert.deepEqual(calls[calls.length - 1], { type: 'replyMail', letterId: 'axi-1', replyId: 'axi-1-a' })
  release({ ok: true })
  await Promise.all([p1, p2])
  view = renderStatefulMailPanel(baseProps)
  assert.equal(findMail(view, isRadio, TH_MAIL_COMPONENTS).every(radio => radio.props.checked === false), true)

  // 在旧信上选中一项后，derived item 变成下一封：旧选择必须清空，不能误寄给新信。
  radios = findMail(view, isRadio, TH_MAIL_COMPONENTS)
  radios[0].props.onChange()
  view = renderStatefulMailPanel(baseProps)
  assert.deepEqual(findMail(view, isRadio, TH_MAIL_COMPONENTS).map(radio => radio.props.checked), [true, false])
  baseProps.act = async () => ({ ok: true })
  baseProps.mailView = mailViewState({ currentLetterId: 'axi-2', deliveredLetterIds: ['axi-1', 'axi-2'] })
  baseProps.replies = [{ replyId: 'axi-1-a', sentAt: 10 }]
  view = renderStatefulMailPanel(baseProps)
  assert.equal(textMail(view, TH_MAIL_COMPONENTS).includes(mail.letters[1].title), true)
  assert.deepEqual(findMail(view, isRadio, TH_MAIL_COMPONENTS).map(radio => radio.props.checked), [false, false])
  assert.equal(findMail(view, isSend, TH_MAIL_COMPONENTS)[0].props.disabled, true)
})

test('3B MailPanel 交互：current→archive→thread→archive→current；回信被移除时子视图安全回退', () => {
  HOOK_RUNTIME.reset()
  const mail = localizedMailContent('zh')
  const t = translateWith(T.zh)
  const props = {
    mail,
    t,
    lang: 'zh',
    busy: false,
    act: async () => ({ ok: true }),
    mailView: mailViewState({ currentLetterId: 'axi-3', deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3'] }),
    replies: [{ replyId: 'axi-1-b', sentAt: 1 }, { replyId: 'axi-2-a', sentAt: 2 }],
  }
  const isArchiveRow = node => node.props && node.props['data-fw'] === 'mail-archive-row'
  const isBack = node => node.props && node.props['data-fw'] === 'mail-back'
  let view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'current')
  assert.ok(textMail(view, TH_MAIL_COMPONENTS).includes(mail.letters[2].title))

  let open = findMail(view, node => node.props && node.props['data-fw'] === 'mail-archive-open', TH_MAIL_COMPONENTS)
  assert.equal(open.length, 1)
  open[0].props.onClick()
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'archive')
  let rows = findMail(view, isArchiveRow, TH_MAIL_COMPONENTS)
  assert.deepEqual(rows.map(row => row.props['data-letter-id']), ['axi-1', 'axi-2'])

  rows[1].props.onClick()
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'thread')
  let text = textMail(view, TH_MAIL_COMPONENTS)
  assert.ok(text.includes(mail.letters[1].title))
  assert.ok(text.includes(mail.letters[1].replies[0].text))
  assert.ok(text.includes(T.zh.mailFromIslander))
  let back = findMail(view, isBack, TH_MAIL_COMPONENTS)
  assert.equal(back.length, 1)
  assert.ok(textMail(back[0], TH_MAIL_COMPONENTS).includes(T.zh.mailBackArchive))
  back[0].props.onClick()
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'archive')
  assert.deepEqual(findMail(view, isArchiveRow, TH_MAIL_COMPONENTS).map(row => row.props['data-letter-id']), ['axi-1', 'axi-2'])

  back = findMail(view, isBack, TH_MAIL_COMPONENTS)
  assert.ok(textMail(back[0], TH_MAIL_COMPONENTS).includes(T.zh.mailBackMail))
  back[0].props.onClick()
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'current')
  assert.ok(textMail(view, TH_MAIL_COMPONENTS).includes(mail.letters[2].title))

  // 打开 thread 后其回信从 state 消失（导入/重置）：先回 archive，再空 archive 回 current。
  open = findMail(view, node => node.props && node.props['data-fw'] === 'mail-archive-open', TH_MAIL_COMPONENTS)
  open[0].props.onClick()
  view = renderStatefulMailPanel(props)
  findMail(view, isArchiveRow, TH_MAIL_COMPONENTS)[1].props.onClick()
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'thread')
  props.replies = [{ replyId: 'axi-1-b', sentAt: 1 }]
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'archive')
  assert.deepEqual(findMail(view, isArchiveRow, TH_MAIL_COMPONENTS).map(row => row.props['data-letter-id']), ['axi-1'])
  props.replies = []
  props.mailView = mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] })
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'current')
  assert.equal(findMail(view, node => node.props && node.props['data-fw'] === 'mail-archive-open', TH_MAIL_COMPONENTS).length, 0)
})

test('3B MailPanel 回归：在 archive/thread 读旧信时到点的新信或留页会回到 current 并显示', () => {
  const mail = localizedMailContent('zh')
  const t = translateWith(T.zh)
  const twoReplies = [{ replyId: 'axi-1-a', sentAt: 1 }, { replyId: 'axi-2-b', sentAt: 2 }]
  const fourReplies = [
    { replyId: 'axi-1-a', sentAt: 1 },
    { replyId: 'axi-2-b', sentAt: 2 },
    { replyId: 'axi-3-a', sentAt: 3 },
    { replyId: 'axi-4-b', sentAt: 4 },
  ]
  const isArchiveOpen = node => node.props && node.props['data-fw'] === 'mail-archive-open'
  const isArchiveRow = node => node.props && node.props['data-fw'] === 'mail-archive-row'
  const isBack = node => node.props && node.props['data-fw'] === 'mail-back'
  const isLetter = node => node.props && node.props['data-fw'] === 'mail-letter'
  const makeProps = (mailView, replies) => ({
    mail,
    t,
    lang: 'zh',
    busy: false,
    act: async () => ({ ok: true }),
    mailView,
    replies,
  })

  // 1) 2 封已回、等待第 3 封：用户停在 archive 时到点。
  HOOK_RUNTIME.reset()
  let props = makeProps(mailViewState({ waiting: true, deliveredLetterIds: ['axi-1', 'axi-2'] }), twoReplies)
  let view = renderStatefulMailPanel(props)
  findMail(view, isArchiveOpen, TH_MAIL_COMPONENTS)[0].props.onClick()
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'archive')
  assert.deepEqual(findMail(view, isArchiveRow, TH_MAIL_COMPONENTS).map(row => row.props['data-letter-id']), ['axi-1'])
  props.mailView = mailViewState({ currentLetterId: 'axi-3', deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3'], nextReplyAt: 100 })
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'current', 'archive 中到点应回 current')
  assert.equal(findMail(view, isLetter, TH_MAIL_COMPONENTS)[0].props['data-letter-id'], 'axi-3')
  assert.ok(textMail(view, TH_MAIL_COMPONENTS).includes(mail.letters[2].title))
  assert.equal(findMail(view, isBack, TH_MAIL_COMPONENTS).length, 0)

  // 2) 同一等待，用户停在 thread 读第 1 封时到点。
  HOOK_RUNTIME.reset()
  props = makeProps(mailViewState({ waiting: true, deliveredLetterIds: ['axi-1', 'axi-2'] }), twoReplies)
  view = renderStatefulMailPanel(props)
  findMail(view, isArchiveOpen, TH_MAIL_COMPONENTS)[0].props.onClick()
  view = renderStatefulMailPanel(props)
  findMail(view, isArchiveRow, TH_MAIL_COMPONENTS)[0].props.onClick()
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'thread')
  props.mailView = mailViewState({ currentLetterId: 'axi-3', deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3'], nextReplyAt: 100 })
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'current', 'thread 中到点应回 current')
  assert.equal(findMail(view, isLetter, TH_MAIL_COMPONENTS)[0].props['data-letter-id'], 'axi-3')
  assert.equal(findMail(view, isBack, TH_MAIL_COMPONENTS).length, 0)

  // 3) 4 封已回、等待留页：用户在 thread 读旧信时留页到达。
  HOOK_RUNTIME.reset()
  props = makeProps(
    mailViewState({ waiting: true, deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3', 'axi-4'] }),
    fourReplies,
  )
  view = renderStatefulMailPanel(props)
  findMail(view, isArchiveOpen, TH_MAIL_COMPONENTS)[0].props.onClick()
  view = renderStatefulMailPanel(props)
  const rows = findMail(view, isArchiveRow, TH_MAIL_COMPONENTS)
  assert.deepEqual(rows.map(row => row.props['data-letter-id']), ['axi-1', 'axi-2', 'axi-3'])
  rows[1].props.onClick()
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'thread')
  props.mailView = mailViewState({
    friends: true,
    deliveredLetterIds: ['axi-1', 'axi-2', 'axi-3', 'axi-4'],
    nextReplyAt: 100,
  })
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'current', 'thread 中留页到达应回 current')
  assert.equal(findMail(view, node => node.props && node.props['data-fw'] === 'mail-keepsake', TH_MAIL_COMPONENTS).length, 1)
  assert.ok(textMail(view, TH_MAIL_COMPONENTS).includes(mail.keepsake.title))
  assert.equal(findMail(view, isBack, TH_MAIL_COMPONENTS).length, 0)
})

test('3B MailReplyForm 回归：旧信遗留的 selectedReplyId 不能让当前信发送可用或提交', () => {
  const t = translateWith(T.zh)
  const mail = localizedMailContent('zh')
  const current2 = mailViewState({ currentLetterId: 'axi-2', deliveredLetterIds: ['axi-1', 'axi-2'] })
  const replies = [{ replyId: 'axi-1-b', sentAt: 1 }]
  const isRadio = node => node.type === 'input' && node.props.type === 'radio'
  const isSend = node => node.props && node.props['data-fw'] === 'mail-send'

  // Pure view: an old-letter/forged/empty selection never checks a current
  // radio and never enables send; only the current letter's reply ids do.
  for (const stale of ['axi-1-a', 'axi-1-b', 'axi-2-z', 'axi-2', '']) {
    const tree = renderMailPanel({ mailView: current2, replies, selectedReplyId: stale })
    const radios = findMail(tree, isRadio)
    assert.equal(radios.every(radio => radio.props.checked === false), true, `旧信选择 ${stale} 不应选中当前信选项`)
    assert.equal(
      findMail(tree, node => node.props && String(node.props.className || '').includes('is-selected')).length,
      0,
      `旧信选择 ${stale} 不应标成 is-selected`,
    )
    assert.equal(findMail(tree, isSend)[0].props.disabled, true, `旧信选择 ${stale} 不应启用发送`)
  }
  for (const [index, replyId] of ['axi-2-a', 'axi-2-b'].entries()) {
    const tree = renderMailPanel({ mailView: current2, replies, selectedReplyId: replyId })
    assert.deepEqual(
      findMail(tree, isRadio).map(radio => radio.props.checked),
      [index === 0, index === 1],
      '当前信的有效回信仍可选中',
    )
    assert.equal(findMail(tree, isSend)[0].props.disabled, false, '当前信的有效回信仍可发送')
  }

  // Stateful: a late change callback carrying the previous letter's reply id
  // can still land in MailPanel's selectedReplyId state. The current letter's
  // send must stay disabled (canSend membership check) until a current option is chosen.
  HOOK_RUNTIME.reset()
  const calls = []
  const props = {
    mail,
    t,
    lang: 'zh',
    busy: false,
    mailView: mailViewState({ currentLetterId: 'axi-1', deliveredLetterIds: ['axi-1'] }),
    replies: [],
    act: async (type, payload) => {
      calls.push({ type, ...payload })
      return { ok: true }
    },
  }
  let view = renderStatefulMailPanel(props)
  let radios = findMail(view, isRadio, TH_MAIL_COMPONENTS)
  const staleSelectOldB = radios[1].props.onChange
  props.mailView = mailViewState({ currentLetterId: 'axi-2', deliveredLetterIds: ['axi-1', 'axi-2'] })
  props.replies = [{ replyId: 'axi-1-b', sentAt: 1 }]
  view = renderStatefulMailPanel(props)
  assert.equal(view.props['data-mail-view'], 'current')
  staleSelectOldB()
  view = renderStatefulMailPanel(props)
  radios = findMail(view, isRadio, TH_MAIL_COMPONENTS)
  assert.deepEqual(radios.map(radio => radio.props.value), ['axi-2-a', 'axi-2-b'])
  assert.deepEqual(radios.map(radio => radio.props.checked), [false, false], '旧信的 id 不应选中新信任何选项')
  const staleSend = findMail(view, isSend, TH_MAIL_COMPONENTS)[0]
  assert.equal(staleSend.props.disabled, true, '旧信遗留选择不能启用当前信的发送')
  assert.equal(
    findMail(view, node => node.props && String(node.props.className || '').includes('is-selected'), TH_MAIL_COMPONENTS).length,
    0,
  )
  assert.equal(calls.length, 0, '未启用发送时不应调用 act')
  // 选中当前信的有效回信后，发送恢复正常（不是把组件永久锁死）。
  radios[0].props.onChange()
  view = renderStatefulMailPanel(props)
  assert.equal(findMail(view, isSend, TH_MAIL_COMPONENTS)[0].props.disabled, false)
})

function recordedNodes(node, out = []) {
  if (!node || typeof node !== 'object') return out
  out.push(node)
  for (const child of node.children || []) recordedNodes(child, out)
  return out
}

test('3C-01 deriveSeasonWeather：四季边界、同日确定性与天气域（雨/雪不越季）', () => {
  const seasonOfMonth = month => T.deriveSeasonWeather(new Date(2026, month, 15, 12, 0, 0)).season
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(seasonOfMonth),
    ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'],
  )
  const boundaries = [
    [new Date(2026, 1, 28, 23, 59, 59), 'winter'],
    [new Date(2026, 2, 1, 0, 0, 0), 'spring'],
    [new Date(2026, 4, 31, 23, 59, 59), 'spring'],
    [new Date(2026, 5, 1, 0, 0, 0), 'summer'],
    [new Date(2026, 7, 31, 23, 59, 59), 'summer'],
    [new Date(2026, 8, 1, 0, 0, 0), 'autumn'],
    [new Date(2026, 10, 30, 23, 59, 59), 'autumn'],
    [new Date(2026, 11, 1, 0, 0, 0), 'winter'],
  ]
  for (const [date, expected] of boundaries) {
    const first = T.deriveSeasonWeather(date)
    const second = T.deriveSeasonWeather(new Date(date.getTime()))
    assert.equal(first.season, expected, '季界应正确')
    assert.deepEqual(first, second, '同日同分应确定性一致')
    assert.match(first.dayKey, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(['clear', 'rain', 'snow'].includes(first.weather))
    if (first.weather === 'snow') assert.equal(first.season, 'winter', '雪只能出现在冬季')
    if (first.weather === 'rain') assert.notEqual(first.season, 'winter', '冬季降水应为 snow')
  }
  const seen = new Set()
  for (let day = 0; day < 366; day += 1) {
    const info = T.deriveSeasonWeather(new Date(2026, 0, 1 + day, 12, 0, 0))
    assert.ok(['clear', 'rain', 'snow'].includes(info.weather))
    seen.add(info.weather)
  }
  assert.deepEqual([...seen].sort(), ['clear', 'rain', 'snow'])
})

test('3C-03 sceneLayerPlan：4 季 × 4 时段 × 3 天气 × enabled × lantern 的 layered/plain 精确合同', () => {
  assert.deepEqual({ ...T.sceneBaseAssets }, {
    spring: 'island-base-spring.svg',
    summer: 'island-base-summer.svg',
    autumn: 'island-base-autumn.svg',
    winter: 'island-base-winter.svg',
  })
  assert.deepEqual({ ...T.sceneFeatureAssets }, {
    spring: 'island-feature-spring.svg',
    summer: 'island-feature-summer.svg',
    autumn: 'island-feature-autumn.svg',
    winter: 'island-feature-winter.svg',
  })
  assert.deepEqual({ ...T.sceneWeatherAssets }, { rain: 'island-weather-rain.svg', snow: 'island-weather-snow.svg' })
  assert.deepEqual({ ...T.sceneLightAssets }, {
    morning: 'island-light-morning.svg',
    afternoon: 'island-light-afternoon.svg',
    dusk: 'island-light-dusk.svg',
    night: 'island-light-night.svg',
  })
  assert.deepEqual({ ...T.sceneGlowAssets }, { lights: 'island-glow-lights.svg', lantern: 'island-glow-lantern.svg' })
  const seasons = ['spring', 'summer', 'autumn', 'winter']
  const weathers = ['clear', 'rain', 'snow']
  const times = ['morning', 'afternoon', 'dusk', 'night']
  for (const season of seasons) {
    for (const weather of weathers) {
      for (const time of times) {
        for (const enabled of [false, true]) {
          for (const lanternOwned of [false, true]) {
            const plan = T.sceneLayerPlan({ season, weather, time, enabled, lanternOwned })
            const active = enabled === true
            const dark = time === 'dusk' || time === 'night'
            assert.equal(plan.mode, active ? 'layered' : 'plain')
            assert.equal(plan.season, season)
            assert.equal(plan.weather, weather)
            assert.equal(plan.time, time)
            assert.equal(plan.base, active ? T.sceneBaseAssets[season] : 'island.svg')
            assert.equal(plan.feature, active ? T.sceneFeatureAssets[season] : null)
            assert.equal(plan.light, active ? T.sceneLightAssets[time] : null)
            assert.equal(plan.weatherOverlay, active && weather !== 'clear' ? T.sceneWeatherAssets[weather] : null)
            assert.equal(plan.glowLights, active && dark ? T.sceneGlowAssets.lights : null)
            assert.equal(plan.glowLantern, active && dark && lanternOwned ? T.sceneGlowAssets.lantern : null)
            assert.equal(plan.seasonTint, false, 'layered/plain 都不挂旧 season-tint')
            assert.equal(plan.timeTint, false, 'layered/plain 都不挂旧 time-tint')
            assert.equal(plan.fallback, active ? 'legacy' : null)
            const mounted = [plan.base, plan.feature, plan.light, plan.weatherOverlay, plan.glowLights, plan.glowLantern].filter(Boolean)
            if (active) {
              assert.ok(mounted.length >= 3 && mounted.length <= 6, `最多 6 个活动层、最少 3 个：${mounted.length}`)
              assert.equal(mounted.includes('island.svg'), false, 'layered 不得混入 legacy island.svg')
              assert.equal(new Set(mounted).size, mounted.length, '同一层不得重复挂载')
              if (weather === 'clear' && !dark) assert.equal(mounted.length, 3, '晴天白天只有 base+feature+light')
              if (weather === 'clear' && dark && lanternOwned) assert.equal(mounted.length, 5, '夜间晴天拥灯 = base+feature+light+2 glow')
              if (weather !== 'clear' && dark && lanternOwned) assert.equal(mounted.length, 6, '夜间雨雪拥灯 = 6 个活动层上限')
              if (weather !== 'clear' && !dark) assert.equal(mounted.length, 4, '白天雨雪 = base+feature+light+weather')
            } else {
              assert.deepEqual(mounted, ['island.svg'], 'sceneEffects=false 只留原版 island.svg')
            }
          }
        }
      }
    }
  }
  assert.equal(T.sceneLayerPlan().mode, 'plain', 'enabled 缺省为 plain（只有严格 true 才启用 layered）')
  for (const enabled of [1, 'true', null, {}, false]) {
    const plan = T.sceneLayerPlan({ time: 'night', season: 'winter', weather: 'snow', enabled })
    assert.equal(plan.mode, 'plain', `enabled 非严格 true 应为 plain：${String(enabled)}`)
    assert.equal(plan.base, 'island.svg')
    assert.equal(plan.weatherOverlay, null)
  }
  for (const lanternOwned of [1, 'true', null, {}, false]) {
    assert.equal(
      T.sceneLayerPlan({ time: 'night', enabled: true, lanternOwned }).glowLantern,
      null,
      `lanternOwned 非严格 true 不应亮灯笼：${String(lanternOwned)}`,
    )
  }
  const unknown = T.sceneLayerPlan({ season: 'bogus', weather: 'bogus', time: 'bogus', enabled: true, lanternOwned: false })
  assert.equal(unknown.mode, 'layered')
  assert.equal(unknown.season, 'spring')
  assert.equal(unknown.weather, 'clear')
  assert.equal(unknown.time, 'afternoon')
  assert.equal(unknown.base, 'island-base-spring.svg')
  assert.equal(unknown.feature, 'island-feature-spring.svg')
  assert.equal(unknown.light, 'island-light-afternoon.svg')
  assert.equal(unknown.weatherOverlay, null)
  assert.equal(unknown.glowLights, null)
  assert.equal(unknown.glowLantern, null)
  assert.equal(unknown.seasonTint, false)
  assert.equal(unknown.timeTint, false)
  assert.equal(unknown.fallback, 'legacy')
})

test('3C-03 seasonEffectsHint：C2+C3 终稿逐字（不再说季节色调/seasonal tint/plain scene）', () => {
  assert.equal(
    T.zh.seasonEffectsHint,
    '根据本机日期与时间，为小岛换上四季景色、晨/午/昏/夜的光线与少量天气和季节细节；纯装饰，不影响任何数值。关闭后回到原来的小岛。',
  )
  assert.equal(
    T.en.seasonEffectsHint,
    'Dresses the island in seasonal scenery, morning/afternoon/dusk/night light, and a little weather and seasonal detail — all from your local date and time. Decorative only — it never changes any numbers. Turn it off for the original island.',
  )
  assert.doesNotMatch(T.zh.seasonEffectsHint, /季节色调|天气粒子|关闭后场景保持原样/)
  assert.doesNotMatch(T.en.seasonEffectsHint, /seasonal tint|weather particles|plain scene/i)
})

test('3C-03 粒子可读性守卫：少量小精灵、31% 以下、overflow hidden，禁止回退到整幅大 tile', () => {
  const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.match(src, /\.fw-particles \{\s*position: absolute;\s*inset: 31% 0 0 0;[\s\S]*?overflow: hidden;/)
  assert.match(src, /\.fw-particle \{[\s\S]*?background-image: var\(--fw-particle-sprite\);[\s\S]*?background-size: contain;/)
  assert.match(src, /\.fw-art-stack \.fw-particles \{ z-index: 5; \}/)
  assert.match(src, /spring: \{ count: 8, min: 11, max: 15, duration: 18, seed: 3 \}/)
  assert.match(src, /summer: \{ count: 7, min: 8, max: 11, duration: 22, seed: 5 \}/)
  assert.match(src, /autumn: \{ count: 8, min: 11, max: 15, duration: 15, seed: 7 \}/)
  assert.match(src, /winter: \{ count: 9, min: 10, max: 14, duration: 26, seed: 11 \}/)
  assert.match(src, /particleDots\(9, 8, 12, 13\)/, '雨粒子也应是少量小精灵')
  assert.match(src, /inset: 31% 0 0 0/)
  assert.match(src, /@keyframes fw-particle-fall/)
  assert.doesNotMatch(src, /fw-tile-|--fw-tile/, '旧的整幅 background-position tile 不得回归')
})

test('3C-03 SeasonLayer：layered 栈/顺序、base+feature+light+条件 glow/weather、无 tints；雨藏飞季粒子、冬雪只一套雪粒子', () => {
  const t = translateWith(T.zh)
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    for (const weather of ['clear', 'rain', 'snow']) {
      for (const time of ['morning', 'afternoon', 'dusk', 'night']) {
        for (const lanternOwned of [false, true]) {
          HOOK_RUNTIME.reset()
          const plan = T.sceneLayerPlan({ season, weather, time, enabled: true, lanternOwned })
          const tree = HOOK_RUNTIME.render(TH.components.SeasonLayer, {
            plan,
            seasonInfo: { season, weather },
            timeOfDay: time,
            t,
          })
          assert.equal(tree.type, 'div')
          assert.equal(tree.props.className, 'fw-art-stack')
          assert.equal(tree.props['data-fw'], 'art-stack')
          assert.equal(tree.props['aria-hidden'], 'true')
          const nodes = recordedNodes(tree)
          const names = nodes.map(node => node.props && node.props.name).filter(Boolean)
          const dark = time === 'dusk' || time === 'night'
          const expectedNames = [
            T.sceneBaseAssets[season],
            T.sceneFeatureAssets[season],
            T.sceneLightAssets[time],
            ...(dark ? [T.sceneGlowAssets.lights] : []),
            ...(dark && lanternOwned ? [T.sceneGlowAssets.lantern] : []),
            ...(weather !== 'clear' ? [T.sceneWeatherAssets[weather]] : []),
          ]
          assert.deepEqual(names, expectedNames, '栈内顺序：base → feature → light → glows → weather')
          assert.ok(names.length >= 3 && names.length <= 6, '最多 6 张活动图片、最少 3 张')
          assert.equal(nodes.some(node => node.props && (node.props['data-fw'] === 'time-tint' || node.props['data-fw'] === 'season-tint')), false, 'layered 不得挂旧 tints')
          const artNodes = nodes.filter(node => node.props && typeof node.props.name === 'string')
          for (const artNode of artNodes) assert.equal(artNode.props.alt, '', '场景层图片必须 alt=""')
          const baseNode = nodes.find(node => node.props && node.props['data-fw'] === 'art-base')
          assert.ok(baseNode && baseNode.props.name === T.sceneBaseAssets[season])
          assert.equal(baseNode.props.className, 'fw-scene-img fw-art-base')
          assert.equal(typeof baseNode.props.onError, 'function', 'base 失败必须能触发原子回退')
          const featureNode = nodes.find(node => node.props && node.props['data-fw'] === 'art-feature')
          assert.ok(featureNode && featureNode.props.name === T.sceneFeatureAssets[season])
          assert.match(featureNode.props.className, /\bfw-art-layer\b.*\bfw-art-feature\b/)
          assert.equal(featureNode.props.onError, undefined, 'feature 失败只由 Art 默认隐藏该层，不得触发原子回退')
          const lightNode = nodes.find(node => node.props && node.props['data-fw'] === 'art-light')
          assert.ok(lightNode && lightNode.props.name === T.sceneLightAssets[time])
          assert.match(lightNode.props.className, new RegExp(`\\bfw-art-light\\b.*\\bis-${time}\\b`))
          assert.equal(lightNode.props['data-time'], time)
          assert.equal(typeof lightNode.props.onError, 'function', 'light 失败必须能触发原子回退')
          const glowNodes = nodes.filter(node => node.props && String(node.props.className || '').includes('fw-art-glow'))
          assert.equal(glowNodes.length, dark ? (lanternOwned ? 2 : 1) : 0)
          for (const glow of glowNodes) assert.equal(glow.props.onError, undefined, 'glow 失败只丢该层，不得触发原子回退')
          const weatherNode = nodes.find(node => node.props && node.props['data-fw'] === 'art-weather')
          if (weather === 'clear') {
            assert.equal(weatherNode, undefined, '晴天不得挂静态天气层')
          } else {
            assert.ok(weatherNode && weatherNode.props.name === T.sceneWeatherAssets[weather])
            assert.match(weatherNode.props.className, new RegExp(`\\bfw-art-weather\\b.*\\bis-${weather}\\b`))
            assert.equal(weatherNode.props['data-weather'], weather)
            assert.equal(weatherNode.props.onError, undefined, 'weather 失败只丢该层，不得触发原子回退')
          }
          const particles = tree.children.find(child => child && child.type && child.type.name === 'SceneParticles')
          assert.ok(particles, 'layered 栈保留既有粒子包装')
          const particleNodes = recordedNodes(particles.type(particles.props))
          const particleFws = particleNodes.map(node => node.props && node.props['data-fw']).filter(Boolean).sort()
          const expectedParticles = weather === 'rain'
            ? ['weather-overlay']
            : (season === 'winter' && weather === 'clear' ? [] : ['season-overlay'])
          assert.deepEqual(particleFws, expectedParticles, '雨天只留雨粒子；冬雪只有一套雪粒子；冬晴无飞雪粒子')
          if (expectedParticles.includes('weather-overlay')) {
            const weatherParticle = particleNodes.find(node => node.props && node.props['data-fw'] === 'weather-overlay')
            assert.match(String(weatherParticle.props.style['--fw-particle-sprite']), /weather-rain\.svg/, '雨天粒子必须用既有 weather-rain.svg sprite')
            assert.equal(weatherParticle.children.length, 9, '雨天只保留 9 个小雨滴，不再铺满整幅大 tile')
            assert.ok(weatherParticle.children.every(child => child.props.className === 'fw-particle' && child.type === 'span'))
          }
          if (expectedParticles.includes('season-overlay')) {
            const seasonParticle = particleNodes.find(node => node.props && node.props['data-fw'] === 'season-overlay')
            const seasonSprite = {
              spring: 'season-petal.svg', summer: 'season-firefly.svg', autumn: 'season-leaf.svg', winter: 'season-snow.svg',
            }[season]
            assert.match(String(seasonParticle.props.style['--fw-particle-sprite']), new RegExp(seasonSprite.replace('.', '\\.')), '季节粒子必须用对应的单粒子 sprite')
            if (season === 'winter') assert.match(String(seasonParticle.props.style['--fw-particle-sprite']), /season-snow\.svg/, '冬雪只有 season-snow.svg 这一套雪粒子')
            const expectedCount = { spring: 8, summer: 7, autumn: 8, winter: 9 }[season]
            assert.equal(seasonParticle.children.length, expectedCount, '季节粒子应为少量手摆位小精灵，避免整幅大 tile 盖住底图')
            assert.ok(seasonParticle.children.every(child => child.props.className === 'fw-particle' && child.type === 'span'))
          }
        }
      }
    }
  }
  HOOK_RUNTIME.reset()
  assert.equal(HOOK_RUNTIME.render(TH.components.SeasonLayer, { plan: T.sceneLayerPlan({ enabled: false }), t }), null)
  HOOK_RUNTIME.reset()
})

test('3C-03 SeasonLayer：base/light 失败原子回退 legacy（无新层、双旧色调、粒子保留）；换 plan key 重试 layered', () => {
  const t = translateWith(T.zh)
  const winterProps = {
    plan: T.sceneLayerPlan({ season: 'winter', weather: 'snow', time: 'night', enabled: true, lanternOwned: true }),
    seasonInfo: { season: 'winter', weather: 'snow' },
    timeOfDay: 'night',
    t,
  }
  HOOK_RUNTIME.reset()
  const live = HOOK_RUNTIME.render(TH.components.SeasonLayer, winterProps)
  assert.deepEqual(
    recordedNodes(live).map(node => node.props && node.props.name).filter(Boolean),
    ['island-base-winter.svg', 'island-feature-winter.svg', 'island-light-night.svg', 'island-glow-lights.svg', 'island-glow-lantern.svg', 'island-weather-snow.svg'],
    '冬夜雪 + 拥灯应有 6 张活动图片',
  )
  const lightNode = recordedNodes(live).find(node => node.props && node.props['data-fw'] === 'art-light')
  lightNode.props.onError()
  const fallback = HOOK_RUNTIME.render(TH.components.SeasonLayer, winterProps)
  const fallbackNodes = recordedNodes(fallback)
  assert.equal(fallbackNodes.some(node => node.props && node.props['data-fw'] === 'art-stack'), false)
  for (const fw of ['art-base', 'art-feature', 'art-light', 'art-weather', 'art-glow-lights', 'art-glow-lantern']) {
    assert.equal(fallbackNodes.some(node => node.props && node.props['data-fw'] === fw), false, `legacy fallback 不应挂新层：${fw}`)
  }
  assert.equal(fallbackNodes.some(node => node.props && node.props.name === 'island.svg'), true)
  const seasonTint = fallbackNodes.find(node => node.props && node.props['data-fw'] === 'season-tint')
  assert.ok(seasonTint)
  assert.match(seasonTint.props.className, /\bis-winter\b/)
  assert.match(seasonTint.props.className, /\bis-snow\b/)
  const timeTint = fallbackNodes.find(node => node.props && node.props['data-fw'] === 'time-tint')
  assert.ok(timeTint)
  assert.match(timeTint.props.className, /\bis-night\b/)
  const fallbackParticles = fallback.children.find(child => child && child.type && child.type.name === 'SceneParticles')
  assert.ok(fallbackParticles)
  assert.deepEqual(
    recordedNodes(fallbackParticles.type(fallbackParticles.props)).map(node => node.props && node.props['data-fw']).filter(Boolean),
    ['season-overlay'],
    'legacy 冬夜雪保留一套雪粒子',
  )
  // 同 key 再 render 仍是 legacy（无重试循环）。
  const fallbackAgain = HOOK_RUNTIME.render(TH.components.SeasonLayer, winterProps)
  assert.equal(recordedNodes(fallbackAgain).some(node => node.props && node.props['data-fw'] === 'art-stack'), false)

  // 换 plan key（春晨晴）重新尝试 layered，不挂旧色 tint。
  const springPlan = T.sceneLayerPlan({ season: 'spring', weather: 'clear', time: 'morning', enabled: true, lanternOwned: true })
  const retry = HOOK_RUNTIME.render(TH.components.SeasonLayer, {
    ...winterProps,
    plan: springPlan,
    seasonInfo: { season: 'spring', weather: 'clear' },
    timeOfDay: 'morning',
  })
  assert.equal(retry.type, 'div')
  assert.equal(retry.props.className, 'fw-art-stack')
  assert.deepEqual(
    recordedNodes(retry).map(node => node.props && node.props.name).filter(Boolean),
    ['island-base-spring.svg', 'island-feature-spring.svg', 'island-light-morning.svg'],
    '春晨晴即使拥灯也不得挂 glow',
  )

  // base 失败同样原子回退；同 key 保持 legacy；再换 key 重试。
  HOOK_RUNTIME.reset()
  const springLive = HOOK_RUNTIME.render(TH.components.SeasonLayer, {
    ...winterProps,
    plan: springPlan,
    seasonInfo: { season: 'spring', weather: 'clear' },
    timeOfDay: 'morning',
  })
  const baseNode = recordedNodes(springLive).find(node => node.props && node.props['data-fw'] === 'art-base')
  assert.ok(baseNode && typeof baseNode.props.onError === 'function')
  baseNode.props.onError()
  const springFallback = HOOK_RUNTIME.render(TH.components.SeasonLayer, {
    ...winterProps,
    plan: springPlan,
    seasonInfo: { season: 'spring', weather: 'clear' },
    timeOfDay: 'morning',
  })
  const springFallbackNodes = recordedNodes(springFallback)
  assert.equal(springFallbackNodes.some(node => node.props && node.props['data-fw'] === 'art-stack'), false)
  assert.equal(springFallbackNodes.some(node => node.props && node.props.name === 'island.svg'), true)
  const springSeasonTint = springFallbackNodes.find(node => node.props && node.props['data-fw'] === 'season-tint')
  const springTimeTint = springFallbackNodes.find(node => node.props && node.props['data-fw'] === 'time-tint')
  assert.match(springSeasonTint.props.className, /\bis-spring\b/)
  assert.match(springTimeTint.props.className, /\bis-morning\b/)
  assert.equal(springFallbackNodes.some(node => node.props && node.props['data-fw'] === 'art-feature'), false)
  const springParticles = springFallback.children.find(child => child && child.type && child.type.name === 'SceneParticles')
  assert.deepEqual(
    recordedNodes(springParticles.type(springParticles.props)).map(node => node.props && node.props['data-fw']).filter(Boolean),
    ['season-overlay'],
  )
  const afternoonPlan = T.sceneLayerPlan({ season: 'summer', weather: 'rain', time: 'afternoon', enabled: true, lanternOwned: false })
  const summerRetry = HOOK_RUNTIME.render(TH.components.SeasonLayer, {
    ...winterProps,
    plan: afternoonPlan,
    seasonInfo: { season: 'summer', weather: 'rain' },
    timeOfDay: 'afternoon',
  })
  assert.equal(summerRetry.type, 'div')
  assert.equal(summerRetry.props.className, 'fw-art-stack')
  assert.deepEqual(
    recordedNodes(summerRetry).map(node => node.props && node.props.name).filter(Boolean),
    ['island-base-summer.svg', 'island-feature-summer.svg', 'island-light-afternoon.svg', 'island-weather-rain.svg'],
  )

  // legacy fallback 遇雨：旧色 tint 保留，但飞行季节粒子仍须隐藏，只留雨粒子。
  HOOK_RUNTIME.reset()
  const rainFallbackProps = {
    plan: T.sceneLayerPlan({ season: 'autumn', weather: 'rain', time: 'afternoon', enabled: true, lanternOwned: false }),
    seasonInfo: { season: 'autumn', weather: 'rain' },
    timeOfDay: 'afternoon',
    t,
  }
  const rainLive = HOOK_RUNTIME.render(TH.components.SeasonLayer, rainFallbackProps)
  const rainLightNode = recordedNodes(rainLive).find(node => node.props && node.props['data-fw'] === 'art-light')
  rainLightNode.props.onError()
  const rainFallback = HOOK_RUNTIME.render(TH.components.SeasonLayer, rainFallbackProps)
  const rainFallbackNodes = recordedNodes(rainFallback)
  assert.equal(rainFallbackNodes.some(node => node.props && node.props['data-fw'] === 'art-stack'), false)
  assert.equal(rainFallbackNodes.some(node => node.props && node.props.name === 'island.svg'), true)
  assert.match(rainFallbackNodes.find(node => node.props && node.props['data-fw'] === 'season-tint').props.className, /\bis-rain\b/)
  const rainFallbackParticles = rainFallback.children.find(child => child && child.type && child.type.name === 'SceneParticles')
  const rainFallbackParticleNodes = recordedNodes(rainFallbackParticles.type(rainFallbackParticles.props))
  assert.deepEqual(
    rainFallbackParticleNodes.map(node => node.props && node.props['data-fw']).filter(Boolean),
    ['weather-overlay'],
    'legacy 雨天也只留雨粒子，不能再飘花瓣',
  )
  HOOK_RUNTIME.reset()
})
