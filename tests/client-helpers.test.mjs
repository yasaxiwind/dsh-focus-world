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
import { existsSync, readFileSync } from 'node:fs'
import vm from 'node:vm'
import { DISCOVERIES } from '../lib/discoveries.js'
import {
  COMPANIONS,
  CROPS,
  CROP_ORDER,
  DEFAULT_SETTINGS,
  DESTINATIONS,
  DESTINATION_ORDER,
  MUSIC_TRACKS,
  UPGRADES,
  UPGRADE_ORDER,
} from '../lib/rules.js'
import { EN_CONTENT } from '../lib/content-en.js'
import { MAIL_KEEPSAKE, MAIL_LETTERS } from '../lib/letters.js'
import { createInitialState, endFocusEarly, getClientSnapshot, settle, startFocus } from '../lib/engine.js'

function loadClientTesting({ record = false, react = null, audio = null } = {}) {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let definition
  const noop = () => {}
  const createElement = (type, props, ...children) => ({ type, props: props || {}, children: children.flat() })
  const React = react || new Proxy({ Fragment: 'Fragment' }, {
    get: (target, prop) => {
      if (prop in target) return target[prop]
      if (record && prop === 'createElement') return createElement
      // Pure direct-call render checks may now meet a single local error-state
      // hook (RegionPageModal's arrival whale). Return the initial value; the
      // stateful path is exercised separately through HOOK_RUNTIME below.
      if (record && prop === 'useState') return initial => [typeof initial === 'function' ? initial() : initial, noop]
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
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    Audio: audio || function Audio() {},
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

const EMBER_REGION_KEYS = [
  'regionUnlockEmberSpringTitle',
  'regionUnlockEmberSpring',
  'regionSceneAltEmberSpring',
  'whaleAltEmber',
  'journalCompleteEmberSpringEyebrow',
  'journalCompleteEmberSpring',
  'journalCompleteEmberSpringSign',
]

const SALTMIRROR_REGION_KEYS = [
  'journalCompleteSaltmirrorFlatsEyebrow',
  'journalCompleteSaltmirrorFlats',
  'journalCompleteSaltmirrorFlatsSign',
  'regionUnlockSaltmirrorFlatsTitle',
  'regionUnlockSaltmirrorFlats',
  'regionSceneAltSaltmirrorFlats',
  'whaleAltSaltmirror',
]

const HIGHMOOR_REGION_KEYS = [
  'journalCompleteHighmoorEyebrow',
  'journalCompleteHighmoor',
  'journalCompleteHighmoorSign',
  'regionUnlockHighmoorTitle',
  'regionUnlockHighmoor',
  'regionSceneAltHighmoor',
  'whaleAltHighmoor',
]

const NEW_REGION_KEYS = [...SALTMIRROR_REGION_KEYS, ...HIGHMOOR_REGION_KEYS]

const MUSIC_UI_KEYS = [
  'musicTitle',
  'musicHint',
  'musicTracksAria',
  'musicOff',
  'musicSaltmirror',
  'musicHighmoor',
  'musicGroupAmbient',
  'musicBetweenPages',
  'musicEveningLamp',
  'musicGroupLight',
  'musicVolumeLabel',
  'musicPlay',
  'musicStop',
  'musicPlayAria',
  'musicStopAria',
  'musicPlaying',
  'musicStopped',
  'musicOffState',
  'musicStarting',
  'errMusicPlay',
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
  assert.equal(zhKeys.length, 485)
  for (const key of ['whaleAlt', 'whaleAltRain', 'whaleAltSnow', 'whaleAltHush', 'fieldsHintPaused', ...REGION_3A_KEYS, ...EMBER_REGION_KEYS, ...NEW_REGION_KEYS, ...MUSIC_UI_KEYS, ...MAIL_UI_KEYS, ...Object.values(MAIL_ERROR_KEYS)]) {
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
  assert.equal(T.zh.reportSummaryNew, '新发现 {count} 条')
  assert.equal(T.en.reportSummaryNew, 'New discoveries: {count}')
  assert.equal(T.zh.reportSummaryCoins, '带回 {gold} 金币')
  assert.equal(T.en.reportSummaryCoins, 'Brought back {gold} coins')
  assert.equal(T.zh.reportSummaryNone, '这次没有新的发现或收成')
  assert.equal(T.en.reportSummaryNone, 'No new discoveries or harvest this time')
  assert.equal(T.zh.reportJournalTotal, '手记累计已记下 {found} 条')
  assert.equal(T.en.reportJournalTotal, 'Journal total: {found}')
  assert.doesNotMatch(T.zh.chipFound, /\{total\}/)
  assert.equal(T.zh.reportSummaryGrow, undefined)
  assert.equal(T.zh.reportSummaryFound, undefined)
  assert.equal(T.zh.reportAcceptRest, '收下，继续休息')
  assert.equal(T.en.reportAcceptRest, 'Keep it and keep resting')
  assert.equal(T.zh.upgradeWaitingPrereq, '前置未满足')
  assert.equal(T.en.upgradeWaitingPrereq, 'Prerequisite missing')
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

test('2B/3A/3C-08 鲸鱼姿态与场景资产：WHALE_ASSETS（含 hail 与季节姿态）、whalePoseForSession、whaleSceneAsset', () => {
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
    rain: 'whale-rain.svg',
    snow: 'whale-snow.svg',
    hush: 'whale-hush.svg',
  })
  assert.equal(Object.isFrozen(T.WHALE_ASSETS), true, 'WHALE_ASSETS 应冻结')
  assert.equal(Object.keys(T.WHALE_ASSETS).length, 8)
  assert.equal(new Set(Object.values(T.WHALE_ASSETS)).size, 8, '八个鲸鱼资产文件名应互不相同')
  for (const [role, name] of Object.entries(T.WHALE_ASSETS)) {
    assert.equal(ASSET_NAME.test(name), true, `资产名应为 Host 允许的形状（${role}）：${name}`)
    assert.match(name, /^whale-[a-z]+\.svg$/, `鲸鱼资产应为 whale-*.svg：${name}`)
  }
  assert.equal(T.WHALE_ASSETS.icon, 'whale-icon.svg')
  assert.equal(T.WHALE_ASSETS.hail, 'whale-hail.svg')
  assert.equal(T.WHALE_ASSETS.rain, 'whale-rain.svg')
  assert.equal(T.WHALE_ASSETS.snow, 'whale-snow.svg')
  assert.equal(T.WHALE_ASSETS.hush, 'whale-hush.svg')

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
  assert.equal(enPrereq.hint, 'Prerequisite missing')
  const enFocusBoard = T.plotBoardCopy(board({ name: 'Plot 5 Expansion' }), 4, en)
  assert.equal(enFocusBoard.hint, 'View cost')
  const poor = T.plotBoardCopy(board({ available: false, reason: 'insufficient-gold', missingGold: 35, costGold: 80 }), 4, zh)
  assert.equal(poor.hint, '还差 35 金币')
  assert.match(poor.aria, /还差 35 金币/)
  const prereq = T.plotBoardCopy(board({ id: 'plot-6', plotCount: 6, available: false, reason: 'prerequisite' }), 5, zh)
  assert.equal(prereq.hint, '前置未满足')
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

test('reportBubbleCopy / journalCompletionKey：气泡兜底与五地区完成页', () => {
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
  assert.equal(T.journalCompletionKey('ember-spring'), 'journalCompleteEmberSpring')
  assert.equal(T.journalCompletionKey('unknown'), null)
  for (const key of ['journalCompleteNearForest', 'journalCompleteWindbellValley', 'journalCompleteFireflyMarsh', 'journalCompleteWickholmCape', 'journalCompleteEmberSpring']) {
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
  // 3C-12：暖泉坳也是专属眉题 + 右对齐签名；旧三区仍是共享眉题、无签名。
  assert.equal(T.journalCompletionEyebrowKey('ember-spring'), 'journalCompleteEmberSpringEyebrow')
  assert.equal(T.journalCompletionSignKey('ember-spring'), 'journalCompleteEmberSpringSign')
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
  assert.equal(T.regionPageAvailable({ id: 'ember-spring', art: 'region-ember-spring.svg' }), true)
  assert.equal(T.regionPageAvailable(DESTINATIONS['wickholm-cape']), true)
  assert.equal(T.regionPageAvailable(DESTINATIONS['ember-spring']), true)
  assert.equal(T.regionPageAvailable({ id: 'wickholm-cape' }), false, '缺 art 不渲染区域页')
  assert.equal(T.regionPageAvailable({ id: 'ember-spring' }), false)
  assert.equal(T.regionPageAvailable({ id: 'unknown', art: 'region-unknown.svg' }), false, '合法 art 但无 REGION_KEYS 条目 → fail closed')
  assert.equal(T.regionPageAvailable({ art: 'region-wickholm-cape.svg' }), false, '没有 id/REGION_KEYS 条目 → fail closed')
  for (const id of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
    assert.equal(T.regionPageAvailable({ id, art: 'region-x.svg' }), false, `原型属性名不得被当作 REGION_KEYS 条目：${id}`)
    assert.equal(T.regionKeeperKey({ world: { discoveries: {} } }, id), null)
    assert.equal(T.regionArrivalWhale(id), null)
    assert.equal(T.journalCompletionKey(id), null)
    assert.equal(T.journalCompletionSignKey(id), null)
  }
  assert.equal(T.regionPageAvailable({ id: 'near-forest' }), false)
  assert.equal(T.regionPageAvailable({ id: 'x', art: '../x.svg' }), false)
  assert.equal(T.regionPageAvailable({ art: '' }), false)
  assert.equal(T.regionPageAvailable(null), false)
  assert.equal(T.regionPageAvailable(undefined), false)

  // 购买触发：只对目的地的路线且目的地有合法 art 时返回目标；旧路线/非路线购买不弹页。
  const content = {
    destinations: {
      'wickholm-cape': { id: 'wickholm-cape', art: 'region-wickholm-cape.svg' },
      'ember-spring': { id: 'ember-spring', art: 'region-ember-spring.svg' },
      'firefly-marsh': { id: 'firefly-marsh' },
      'near-forest': { id: 'near-forest' },
    },
  }
  assert.equal(T.regionUpgradeTarget({ kind: 'destination', destinationId: 'wickholm-cape' }, content), 'wickholm-cape')
  assert.equal(T.regionUpgradeTarget({ kind: 'destination', destinationId: 'ember-spring' }, content), 'ember-spring')
  assert.equal(T.regionUpgradeTarget({ kind: 'destination', destinationId: 'ember-spring' }, { destinations: { 'ember-spring': { art: 'region-ember-spring.svg' } } }), null)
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
  const visibleContent = {
    destinations: {
      'wickholm-cape': { id: 'wickholm-cape', art: 'region-wickholm-cape.svg' },
      'ember-spring': { id: 'ember-spring', art: 'region-ember-spring.svg' },
      'near-forest': { id: 'near-forest' },
    },
  }
  const unlockedState = { world: { unlockedDestinations: ['near-forest', 'wickholm-cape', 'ember-spring'] } }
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
  // 3C-12：暖泉坳同样在已解锁 + 面板打开时可见；未解锁或只有 art 的未知 id 不可见。
  const emberVisibleBase = { ...visibleBase, regionTarget: 'ember-spring' }
  assert.equal(T.regionPageVisible(emberVisibleBase), true)
  assert.equal(T.regionPageVisible({ ...emberVisibleBase, state: { world: { unlockedDestinations: ['wickholm-cape'] } } }), false)
  assert.equal(T.regionPageVisible({ ...emberVisibleBase, state: { world: { unlockedDestinations: ['ember-spring'] } } }), true)
  assert.equal(T.regionPageVisible({
    ...visibleBase,
    regionTarget: 'unknown',
    content: { destinations: { unknown: { id: 'unknown', art: 'region-unknown.svg' } } },
    state: { world: { unlockedDestinations: ['unknown'] } },
  }), false, '只有 art 的未知 id 不得打开区域页（fail closed）')

  assert.equal(T.regionKeeperKey({ world: { discoveries: {} } }, 'wickholm-cape'), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey({ world: { discoveries: { 'wickholm-cape-08': { count: 1 } } } }, 'wickholm-cape'), 'regionKeeperMet')
  assert.equal(T.regionKeeperKey({ world: { discoveries: { 'wickholm-cape-07': { count: 1 } } } }, 'wickholm-cape'), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey({ world: { discoveries: { 'firefly-marsh-08': { count: 1 } } } }, 'wickholm-cape'), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey({ world: {} }, 'wickholm-cape'), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey({}, 'wickholm-cape'), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey(null, 'wickholm-cape'), 'regionKeeperNotMet')
  assert.equal(T.regionKeeperKey(undefined, 'wickholm-cape'), 'regionKeeperNotMet')
  // 暖泉坳没有守灯人：即使已见 wickholm-cape-08，也返回 null（不渲染守灯人行/无替代行）。
  assert.equal(T.regionKeeperKey({ world: { discoveries: { 'wickholm-cape-08': { count: 1 } } } }, 'ember-spring'), null)
  assert.equal(T.regionKeeperKey({ world: { discoveries: {} } }, 'ember-spring'), null)
  assert.equal(T.regionKeeperKey(null, 'ember-spring'), null)
  // 未知目的地 / 未给 destinationId 也 fail closed 为 null。
  assert.equal(T.regionKeeperKey({ world: { discoveries: { 'wickholm-cape-08': { count: 1 } } } }, 'unknown'), null)
  assert.equal(T.regionKeeperKey({ world: { discoveries: { 'wickholm-cape-08': { count: 1 } } } }), null)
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
  assert.equal(en.discoveries.length, 64)
  assert.equal(en.destinations['ember-spring'].name, 'Ember Spring')
  assert.equal(en.destinations['ember-spring'].art, 'region-ember-spring.svg')
  assert.equal(zh.destinations['ember-spring'].name, '暖泉坳')
  assert.equal(en.discoveryById['ember-spring-01'].title, 'The Steam Arrives First')
  assert.equal(en.discoveryById['ember-spring-01'].art, 'discovery-ember-01.svg')
  assert.equal(en.discoveryById['ember-spring-07'].title, 'The Warm-Place Flower')
  assert.equal(zh.discoveryById['ember-spring-07'].title, '暖处的花')
  assert.equal(en.discoveryById['ember-spring-08'].art, 'discovery-ember-08.svg')
  assert.equal(en.discoveryById['ember-spring-08'].companionId, undefined)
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

test('3A 数据（客户端消费）：旧 24（显式 id）+ Wickholm 8 + Ember Spring 8 + Saltmirror 12 + Highmoor 12 全部有合法 art', () => {
  assert.equal(DISCOVERIES.length, 64)
  const OLD_24_IDS = [
    'near-forest-01', 'near-forest-02', 'near-forest-03', 'near-forest-04',
    'near-forest-05', 'near-forest-06', 'near-forest-07', 'near-forest-08',
    'windbell-valley-01', 'windbell-valley-02', 'windbell-valley-03', 'windbell-valley-04',
    'windbell-valley-05', 'windbell-valley-06', 'windbell-valley-07', 'windbell-valley-08',
    'firefly-marsh-01', 'firefly-marsh-02', 'firefly-marsh-03', 'firefly-marsh-04',
    'firefly-marsh-05', 'firefly-marsh-06', 'firefly-marsh-07', 'firefly-marsh-08',
  ]
  const OLD_24_SET = new Set(OLD_24_IDS)
  const oldOnes = DISCOVERIES.filter(item => OLD_24_SET.has(item.id))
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

  // 3C-12 Ember Spring：8 条新发现追加在 Wickholm 之后，art 用短名 discovery-ember-0N.svg，无 companionId。
  const emberOnes = DISCOVERIES.filter(item => item.destinationId === 'ember-spring')
  assert.deepEqual(emberOnes.map(item => item.id), Array.from({ length: 8 }, (_, index) => `ember-spring-0${index + 1}`))
  assert.deepEqual(DISCOVERIES.slice(32, 40), emberOnes)
  for (const item of emberOnes) {
    const number = item.id.slice(-2)
    assert.equal(item.art, `discovery-ember-${number}.svg`)
    assert.equal(T.validArtName(item.art), item.art)
    assert.equal('companionId' in item, false, `Ember Spring 不应有 companionId：${item.id}`)
    assert.equal(item.rarity, Number(number) >= 7 ? 'rare' : 'common')
  }
  // 目的地：潮灯岬 + 暖泉坳带场景 art；旧三区保持无 art（所以手记没有「翻开这一页」按钮）。
  assert.equal(DESTINATIONS['wickholm-cape'].art, 'region-wickholm-cape.svg')
  assert.equal(T.regionPageAvailable(DESTINATIONS['wickholm-cape']), true)
  for (const id of ['near-forest', 'windbell-valley', 'firefly-marsh']) {
    assert.equal('art' in DESTINATIONS[id], false, `旧目的地不应有 art：${id}`)
    assert.equal(T.regionPageAvailable(DESTINATIONS[id]), false)
  }
  assert.equal(DESTINATIONS['ember-spring'].art, 'region-ember-spring.svg')
  assert.equal(DESTINATIONS['ember-spring'].rareChance, 0.56)
  assert.equal(T.regionPageAvailable(DESTINATIONS['ember-spring']), true)
  assert.deepEqual([...DESTINATION_ORDER], ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring', 'saltmirror-flats', 'highmoor'])
  assert.equal(DESTINATION_ORDER[DESTINATION_ORDER.length - 1], 'highmoor')
  // 路线升级：新路线指向有 art 的区域；旧路线指向无 art 的旧区（购买后不弹区域页）。
  const route = UPGRADES.find(upgrade => upgrade.id === 'wickholm-cape')
  assert.ok(route)
  assert.equal(route.kind, 'destination')
  assert.equal(route.destinationId, 'wickholm-cape')
  assert.equal(T.regionPageAvailable(DESTINATIONS[route.destinationId]), true)
  // 真实内容接线：购买触发只对带合法 art 的新路线返回目标；两条旧路线购买不触发区域页。
  assert.equal(T.regionUpgradeTarget(route, { destinations: DESTINATIONS }), 'wickholm-cape')
  const emberRoute = UPGRADES.find(upgrade => upgrade.id === 'ember-spring')
  assert.ok(emberRoute)
  assert.equal(emberRoute.kind, 'destination')
  assert.equal(emberRoute.destinationId, 'ember-spring')
  assert.equal(emberRoute.costGold, 440)
  assert.equal(emberRoute.discoveriesRequired, 28)
  assert.deepEqual([...emberRoute.requires], ['wickholm-cape'])
  assert.equal(Object.hasOwn(emberRoute, 'requiresDiscoveryId'), false)
  assert.equal(T.regionPageAvailable(DESTINATIONS[emberRoute.destinationId]), true)
  assert.equal(T.regionUpgradeTarget(emberRoute, { destinations: DESTINATIONS }), 'ember-spring')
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

test('growthUpgradeList：2A 列表只显示种子与路线，不含地块和装饰；3D-05 起真实列表 11 行', () => {
  const source = [
    { id: 'plot-5', kind: 'plot' },
    { id: 'plot-8', kind: 'plot' },
    { id: 'star', kind: 'crop' },
    { id: 'radish', kind: 'crop' },
    { id: 'berry', kind: 'crop' },
    { id: 'glowgrass', kind: 'crop' },
    { id: 'rainbud', kind: 'crop' },
    { id: 'windbell-valley', kind: 'destination' },
    { id: 'firefly-marsh', kind: 'destination' },
    { id: 'ember-spring', kind: 'destination' },
    { id: 'saltmirror-flats', kind: 'destination' },
    { id: 'highmoor', kind: 'destination' },
    { id: 'deco-lantern', kind: 'decoration' },
    { id: 'deco-mailbox', kind: 'decoration' },
  ]
  assert.equal(T.growthUpgradeList(source).map(item => item.id).join(','), 'star,rainbud,radish,berry,glowgrass,windbell-valley,firefly-marsh,ember-spring,saltmirror-flats,highmoor')
  assert.equal(T.growthUpgradeList(null).length, 0)
  assert.equal(T.growthUpgradeList([null, { id: 'plot-16', kind: 'plot' }]).length, 0)

  // 真实 Host 快照：27 项升级 = 12 地块 + 5 种子 + 6 路线 + 4 装饰；慢慢长大 11 行（5 种子 + 6 路线）。
  const snapshot = getClientSnapshot(createInitialState(1800000000000), 1800000000000)
  assert.equal(snapshot.derived.upgrades.length, 27)
  assert.deepEqual(snapshot.derived.upgrades.map(item => item.id), [...UPGRADE_ORDER])
  const growth = T.growthUpgradeList(snapshot.derived.upgrades)
  assert.equal(growth.length, 11)
  assert.deepEqual(
    growth.map(item => item.id),
    ['star', 'rainbud', 'radish', 'berry', 'glowgrass', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring', 'saltmirror-flats', 'highmoor'],
  )
  assert.equal(growth.filter(item => item.kind === 'crop').length, 5)
  assert.equal(growth.filter(item => item.kind === 'destination').length, 6)
  assert.equal(T.growthUpgradeList(snapshot.derived.upgrades).some(item => item.id === 'plot-5' || item.id === 'deco-lantern'), false)
})

test('validateImportText：接受 1–8 版存档 envelope，拒绝其它 schemaVersion 与格式', () => {
  const envelope = version => ({
    format: 'focus-world-save',
    formatVersion: 1,
    appVersion: '0.2.2',
    exportedAt: new Date(2026, 11, 17, 12, 0, 0).toISOString(),
    state: { schemaVersion: version },
  })
  for (const version of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const result = T.validateImportText(JSON.stringify(envelope(version)))
    assert.equal(result.ok, true, `v${version} 应接受`)
    assert.equal(result.envelope.state.schemaVersion, version)
  }
  for (const version of [0, 9, 10, -1, 1.5, '4', '5', '6', '7', '8', null, undefined, true]) {
    const result = T.validateImportText(JSON.stringify(envelope(version)))
    assert.equal(result.ok, false, `v${String(version)} 应拒绝`)
    assert.equal(result.key, 'importInvalidFormat')
  }
  const wrongFormat = T.validateImportText(JSON.stringify({ ...envelope(3), formatVersion: 2 }))
  assert.equal(wrongFormat.ok, false)
  assert.equal(wrongFormat.key, 'importInvalidFormat')
})

test('upgradeRequirementCopy：稀有发现门槛与前置同时存在时额外露出，已发现则不重复', () => {
  const content = {
    discoveryById: { 'windbell-valley-07': { title: '夜光种子' } },
    upgrades: { star: { name: '星蓝花种子' } },
  }
  const gated = {
    id: 'glowgrass',
    kind: 'crop',
    costGold: 260,
    requires: ['star'],
    requiresDiscoveryId: 'windbell-valley-07',
    owned: false,
    reason: 'prerequisite',
  }
  const fresh = T.upgradeRequirementCopy(gated, { world: { discoveries: {} } }, translateWith(T.zh), content)
  assert.equal(fresh.meta, '先解锁「星蓝花种子」')
  assert.equal(fresh.extraMeta, '需要稀有发现「夜光种子」')
  assert.equal(fresh.lockedText, '前置未满足')
  const freshEn = T.upgradeRequirementCopy(gated, { world: { discoveries: {} } }, translateWith(T.en), {
    discoveryById: { 'windbell-valley-07': { title: 'Luminous Seeds' } },
    upgrades: { star: { name: 'Star-Blue Seeds' } },
  })
  assert.equal(freshEn.meta, 'Unlock “Star-Blue Seeds” first')
  assert.equal(freshEn.extraMeta, 'Requires the rare discovery “Luminous Seeds”')
  assert.equal(freshEn.lockedText, 'Prerequisite missing')

  const foundState = { world: { discoveries: { 'windbell-valley-07': { foundAt: 1 } } } }
  const found = T.upgradeRequirementCopy(gated, foundState, translateWith(T.zh), content)
  assert.equal(found.meta, '先解锁「星蓝花种子」')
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
  const missingTitle = T.upgradeRequirementCopy(gated, { world: { discoveries: {} } }, translateWith(T.en), {
    discoveryById: {},
    upgrades: { star: { name: 'Star-Blue Seeds' } },
  })
  assert.equal(missingTitle.extraMeta, 'Requires the rare discovery “windbell-valley-07”')
  assert.equal(T.upgradeRequirementCopy(null, foundState, translateWith(T.zh), content).extraMeta, null)

  // 3A 新路线：前置/指定发现挡住时也必须补全真实的发现数量缺口（' · ' 连接隐藏项）。
  const routeContent = {
    discoveryById: { 'firefly-marsh-08': { title: '沉在泥里的星' } },
    upgrades: { 'firefly-marsh': { name: '萤火湿地路线' } },
  }
  const routeEnContent = {
    discoveryById: { 'firefly-marsh-08': { title: 'A Star in the Mud' } },
    upgrades: { 'firefly-marsh': { name: 'Firefly Marsh Route' } },
  }
  const route = {
    id: 'wickholm-cape',
    kind: 'destination',
    costGold: 320,
    discoveriesRequired: 20,
    requires: ['firefly-marsh'],
    requiresDiscoveryId: 'firefly-marsh-08',
    destinationId: 'wickholm-cape',
    owned: false,
  }
  const emptyState = { world: { discoveries: {} } }
  const rareFoundState = { world: { discoveries: { 'firefly-marsh-08': { count: 1 } } } }
  const hiddenBoth = T.upgradeRequirementCopy({ ...route, reason: 'prerequisite', missingDiscoveries: 7 }, emptyState, translateWith(T.zh), routeContent)
  assert.equal(hiddenBoth.meta, '先解锁「萤火湿地路线」')
  assert.equal(hiddenBoth.extraMeta, '需要稀有发现「沉在泥里的星」 · 还需要 7 个发现')
  assert.equal(hiddenBoth.lockedText, '前置未满足')
  const hiddenBothEn = T.upgradeRequirementCopy({ ...route, reason: 'prerequisite', missingDiscoveries: 7 }, emptyState, translateWith(T.en), routeEnContent)
  assert.equal(hiddenBothEn.meta, 'Unlock “Firefly Marsh Route” first')
  assert.equal(hiddenBothEn.extraMeta, 'Requires the rare discovery “A Star in the Mud” · Discoveries still needed: 7')
  assert.equal(hiddenBothEn.lockedText, 'Prerequisite missing')
  const countOnly = T.upgradeRequirementCopy({ ...route, reason: 'prerequisite', missingDiscoveries: 7 }, rareFoundState, translateWith(T.zh), routeContent)
  assert.equal(countOnly.meta, '先解锁「萤火湿地路线」')
  assert.equal(countOnly.extraMeta, '还需要 7 个发现')
  const rareOnly = T.upgradeRequirementCopy({ ...route, reason: 'prerequisite', missingDiscoveries: 0 }, emptyState, translateWith(T.zh), routeContent)
  assert.equal(rareOnly.meta, '先解锁「萤火湿地路线」')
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
    upgrades: { 'firefly-marsh': { name: EN_CONTENT.upgrades['firefly-marsh'].name } },
  }
  const realBoth = T.upgradeRequirementCopy(
    { ...realRoute, owned: false, reason: 'prerequisite', missingDiscoveries: 13 },
    { world: { discoveries: {} } },
    translateWith(T.en),
    realContent,
  )
  assert.equal(realBoth.meta, 'Unlock “Firefly Marsh Route” first')
  assert.equal(
    realBoth.extraMeta,
    'Requires the rare discovery “A Star in the Mud” · Discoveries still needed: 13',
  )
  assert.equal(realBoth.lockedText, 'Prerequisite missing')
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
      // Treat reset as an unmount so effect cleanups (Panel volume timers,
      // pagehide listeners) run before the next test mounts a fresh tree.
      for (const cell of hooks) {
        if (cell && typeof cell.cleanup === 'function') cell.cleanup()
      }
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
        hooks[index] = { deps: nextDeps, cleanup: previous && previous.cleanup }
        runtime.effects.push({ index, effect })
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
      for (const item of effects) {
        const cell = hooks[item.index]
        if (typeof cell.cleanup === 'function') cell.cleanup()
        cell.cleanup = null
        const cleanup = item.effect()
        if (hooks[item.index] === cell) cell.cleanup = cleanup
      }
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

test('3C-07 田地季节 decal：纯 helper、装饰节点与 enabled/locked 门控', () => {
  assert.equal(typeof T.plotSeasonDecal, 'function')
  assert.equal(typeof T.plotSeasonAssets, 'object')
  assert.deepEqual({ ...T.plotSeasonAssets }, {
    spring: 'plot-season-spring.svg',
    summer: 'plot-season-summer.svg',
    autumn: 'plot-season-autumn.svg',
    winter: 'plot-season-winter.svg',
  })
  assert.equal(Object.isFrozen(T.plotSeasonAssets), true, 'plotSeasonAssets 应冻结')
  for (const season of Object.keys(T.plotSeasonAssets)) {
    assert.equal(T.plotSeasonDecal(season, true), T.plotSeasonAssets[season])
    assert.equal(T.plotSeasonDecal(season, false), null, 'seasonEffects 关闭时不得有 decal')
    assert.equal(T.plotSeasonDecal(season, undefined), null)
    assert.equal(T.plotSeasonDecal(season, 'true'), null, 'enabled 必须严格为 true')
  }
  for (const [season, enabled] of [['rain', true], ['winter', 1], [null, true], [undefined, true], [{}, true], ['spring', null]]) {
    assert.equal(T.plotSeasonDecal(season, enabled), null, `未知/关闭输入应无 decal：${String(season)}/${String(enabled)}`)
  }

  const P = TR.components.PlotSeasonDecal
  assert.equal(typeof P, 'function')
  assert.equal(P({ season: 'winter', enabled: true, locked: true }), null, '锁定告示牌不得挂 season decal')
  assert.equal(P({ season: 'winter', enabled: false, locked: false }), null)
  assert.equal(P({ season: 'rain', enabled: true, locked: false }), null, '4 个合法 season 之外不应渲染')
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    const node = P({ season, enabled: true, locked: false })
    assert.ok(node && node.props, `${season} 应有装饰节点`)
    assert.equal(node.props.name, T.plotSeasonAssets[season])
    assert.equal(node.props.alt, '', 'decal 是装饰图，alt 必须为空')
    assert.equal(node.props['aria-hidden'], 'true')
    assert.equal(node.props.className, 'fw-plot-season')
    assert.equal(node.props['data-fw'], 'plot-season')
    assert.equal(node.props['data-season'], season)
  }
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  const rule = source.split(/\r?\n/).find(line => line.startsWith('.fw-plot-season '))
  assert.ok(rule, '应有 .fw-plot-season 样式')
  assert.match(rule, /position: absolute/)
  assert.match(rule, /inset: 0/)
  assert.match(rule, /width: 100%/)
  assert.match(rule, /height: 100%/)
  assert.match(rule, /object-fit: cover/)
  assert.match(rule, /pointer-events: none/)
  assert.match(rule, /z-index: -2/, 'decal 应在土面之上（同 -2 层靠后绘制）、作物（-1）之下')
  assert.doesNotMatch(rule, /animation|transition/, 'decal 应纯静态，无新增动画')
  assert.match(source, /\.fw-plot-bg\s*\{[^}]*z-index:\s*-2\s*;/, '.fw-plot-bg 仍在 decal 下方的同层')
  assert.match(source, /\.fw-plot-art\s*\{[^}]*z-index:\s*-1\s*;/, '.fw-plot-art 的 z-index 应为 -1（decal 之上）')
  assert.match(source, /\.fw-plot-info\s*\{[^}]*position:\s*absolute/, '.fw-plot-info 仍位于正常覆盖层')
})

test('3C-08 云舟季节 idle 姿态：优先级/enabled/枚举、scenePose 保旧、alt key 与词典', () => {
  for (const fn of ['whaleIdlePose', 'whaleScenePose', 'whaleAltKey']) assert.equal(typeof T[fn], 'function', `应导出 ${fn}`)
  const seasons = ['spring', 'summer', 'autumn', 'winter', 'missing', null, undefined]
  const weathers = ['clear', 'rain', 'snow', 'fog', null]
  const times = ['morning', 'afternoon', 'dusk', 'night', 'unknown', null]
  for (const season of seasons) {
    for (const weather of weathers) {
      for (const time of times) {
        for (const enabled of [true, false, undefined]) {
          const expected = enabled !== true
            ? 'idle'
            : weather === 'rain'
              ? 'rain'
              : season === 'winter' && weather === 'snow'
                ? 'snow'
                : weather === 'clear' && time === 'night'
                  ? 'hush'
                  : 'idle'
          const got = T.whaleIdlePose({ season, weather, time, enabled })
          assert.equal(got, expected, `idle 选择：${String(season)}/${String(weather)}/${String(time)}/${String(enabled)}`)
          assert.equal(['idle', 'rain', 'snow', 'hush'].includes(got), true, 'whaleIdlePose 只能返回四值')
        }
      }
    }
  }
  assert.equal(T.whaleIdlePose(), 'idle')
  assert.equal(T.whaleIdlePose(null), 'idle')
  assert.equal(T.whaleIdlePose({ season: 'winter', weather: 'snow', time: 'night', enabled: true }), 'snow', '冬雪夜优先于晴夜守灯')
  assert.equal(T.whaleIdlePose({ season: 'spring', weather: 'rain', time: 'night', enabled: true }), 'rain', '雨优先于所有其他条件')
  assert.equal(T.whaleIdlePose({ season: 'summer', weather: 'snow', time: 'night', enabled: true }), 'idle', '非冬季雪不触发 snow')
  assert.equal(T.whaleIdlePose({ season: 'winter', weather: 'clear', time: 'night', enabled: true }), 'hush')
  assert.equal(T.whaleIdlePose({ season: 'winter', weather: 'clear', time: 'dusk', enabled: true }), 'idle', '守夜只在 night，不在 dusk')

  const rainCtx = { season: 'summer', weather: 'rain', time: 'morning', enabled: true }
  const snowCtx = { season: 'winter', weather: 'snow', time: 'afternoon', enabled: true }
  const hushCtx = { season: 'autumn', weather: 'clear', time: 'night', enabled: true }
  const offCtx = { season: 'winter', weather: 'snow', time: 'night', enabled: false }
  for (const context of [rainCtx, snowCtx, hushCtx, offCtx]) {
    assert.equal(T.whaleScenePose({ kind: 'focus' }, context), 'away', '专注绝不能被季节姿态覆盖')
    assert.equal(T.whaleScenePose({ kind: 'focus', pausedAt: 1, flow: true }, context), 'away')
    assert.equal(T.whaleScenePose({ kind: 'break' }, context), 'back', '休息绝不能被季节姿态覆盖')
  }
  assert.equal(T.whaleScenePose(null, rainCtx), 'rain')
  assert.equal(T.whaleScenePose({ kind: 'idle' }, snowCtx), 'snow')
  assert.equal(T.whaleScenePose(null, hushCtx), 'hush')
  assert.equal(T.whaleScenePose(null, offCtx), 'idle')
  const allowedPoses = new Set()
  for (const context of [rainCtx, snowCtx, hushCtx, offCtx, { season: 'winter', weather: 'rain', time: 'night', enabled: true }, null]) {
    for (const session of [null, { kind: 'focus' }, { kind: 'focus', pausedAt: 1, flow: true }, { kind: 'break' }, { kind: 'unknown' }]) {
      allowedPoses.add(T.whaleScenePose(session, context))
    }
  }
  assert.deepEqual([...allowedPoses].sort(), ['away', 'back', 'hush', 'idle', 'rain', 'snow'], '会话 helper 只能返回旧三态或三枚新待机姿态')
  assert.equal(allowedPoses.has('hail'), false, 'hail 只属 3A 区域页，会话 helper 永不可达')
  assert.equal(allowedPoses.has('icon'), false)
  assert.equal(T.whaleSceneAsset({ kind: 'focus' }), 'whale-away.svg', '旧 whaleSceneAsset 合同保持')
  assert.equal(T.whaleSceneAsset(null), 'whale-idle.svg')
  assert.equal(T.whaleSceneAsset({ kind: 'break' }), 'whale-back.svg')

  const altExpect = { idle: 'whaleAlt', away: 'whaleAlt', back: 'whaleAlt', icon: 'whaleAlt', hail: 'whaleAlt', rain: 'whaleAltRain', snow: 'whaleAltSnow', hush: 'whaleAltHush' }
  for (const [pose, key] of Object.entries(altExpect)) assert.equal(T.whaleAltKey(pose), key, `alt key：${pose}`)
  assert.equal(T.whaleAltKey('unknown'), 'whaleAlt')
  assert.equal(T.zh.whaleAltRain, '云舟举着一片大叶子，替星灯挡雨')
  assert.equal(T.en.whaleAltRain, 'Yunzhou holding a broad leaf over the star lantern in the rain')
  assert.equal(T.zh.whaleAltSnow, '云舟戴着一顶雪帽，肩上落着薄雪')
  assert.equal(T.en.whaleAltSnow, 'Yunzhou wearing a snow cap, with a light dusting of snow on its shoulders')
  assert.equal(T.zh.whaleAltHush, '云舟在晴夜里安静守灯，翅膀收拢，眼睛半闭')
  assert.equal(T.en.whaleAltHush, 'Yunzhou quietly keeping the lantern on a clear night, wings folded and eyes half closed')
  assert.equal(T.zh.whaleAlt, '云舟，一只带着星光灯笼的小鲸鱼', '旧 whaleAlt 不得改文案')
  assert.equal(T.en.whaleAlt, 'Yunzhou, a little whale carrying a star lantern')
})

// ---- 3C-07 / 3C-08 Panel SSR harness (engine-backed fixture, no DOM) ----
const PANEL_SSR_NOW = 1_800_000_000_000

let LAST_PANEL_SSR_PROPS = null

function renderPanelSsr({ season = 'winter', weather = 'snow', timeOfDay = 'afternoon', seasonEffects = true, session = null, plotCount = 14, coins = 600, state: providedState = null, act = () => {}, onOpenRegion = () => {}, lang = 'zh', busy = false, extraProps = {} } = {}) {
  const state = providedState || createInitialState(PANEL_SSR_NOW)
  state.onboardingDone = true
  state.world.coins = coins
  state.world.plotCount = plotCount
  state.settings.seasonEffects = seasonEffects
  if (session === 'focus') startFocus(state, PANEL_SSR_NOW, { minutes: 25, destinationId: 'near-forest' })
  if (session === 'paused') {
    startFocus(state, PANEL_SSR_NOW, { minutes: 25, destinationId: 'near-forest' })
    state.session.pausedAt = PANEL_SSR_NOW + 1000
    state.session.remainingMs = 1400000
  }
  if (session === 'flow') {
    startFocus(state, PANEL_SSR_NOW, { mode: 'flow', destinationId: 'near-forest' })
  }
  if (session === 'break') {
    state.session = { id: 'qa-break', kind: 'break', flow: false, startedAt: PANEL_SSR_NOW, plannedMs: 300000, endsAt: PANEL_SSR_NOW + 300000, pausedAt: null, remainingMs: 300000, elapsedMs: 0, label: '' }
  }
  const snapshot = getClientSnapshot(state, PANEL_SSR_NOW)
  const t = translateWith(lang === 'zh' ? T.zh : T.en)
  const content = T.localizedContent(snapshot, lang)
  const props = {
    snapshot,
    now: PANEL_SSR_NOW,
    busy,
    act,
    onClose: () => {},
    onOpenStart: () => {},
    requestNotifyPermission: () => {},
    showError: () => {},
    t,
    content,
    lang,
    ambient: { playing: null, pending: null, play: () => {}, stop: () => {}, setVolume: () => {} },
    music: { playing: null, pending: null, play: () => {}, stop: () => {}, setVolume: () => {} },
    seasonInfo: { season, weather, dayKey: '2026-01-03' },
    timeOfDay,
    seasonEffects,
    viewport: { width: 430, height: 900 },
    capsuleCorner: 'br',
    onCapsulePreset: () => {},
    onResetCapsule: () => {},
    onImport: () => {},
    onExport: () => {},
    onOpenPlotUnlock: () => {},
    onOpenRegion,
    useSessions: undefined,
    ...extraProps,
  }
  LAST_PANEL_SSR_PROPS = props
  HOOK_RUNTIME.reset()
  return HOOK_RUNTIME.render(TH.components.Panel, props)
}

function walkSsr(node, visit, expand = null) {
  if (node == null || node === false) return
  if (Array.isArray(node)) { node.forEach(child => walkSsr(child, visit, expand)); return }
  if (typeof node !== 'object') return
  visit(node)
  if (expand && expand.has(node.type)) { walkSsr(node.type(node.props), visit, expand); return }
  if (Array.isArray(node.children)) walkSsr(node.children, visit, expand)
}

function ssrFind(root, predicate, expand = null) {
  const hits = []
  walkSsr(root, node => { if (node.props && predicate(node)) hits.push(node) }, expand)
  return hits
}

function expandedPlotKids(plot) {
  const out = []
  const visit = child => {
    if (!child) return
    if (Array.isArray(child)) { child.forEach(visit); return }
    if (typeof child !== 'object') return
    if (child.type === 'Fragment') { (child.children || []).forEach(visit); return }
    if (child.type === TH.components.PlotSeasonDecal) { visit(child.type(child.props)); return }
    out.push(child)
  }
  childNodes(plot).forEach(visit)
  return out
}

test('3C-07 Panel SSR：16 格、soil→decal→crop→info 顺序、四季映射、锁定 board 无 decal、关闭无 attr', () => {
  const expanded = new Set([TH.components.PlotSeasonDecal])
  const tree = renderPanelSsr({ season: 'winter', weather: 'snow', timeOfDay: 'afternoon', seasonEffects: true, plotCount: 14 })
  const grids = ssrFind(tree, node => node.props.className === 'fw-plots')
  assert.equal(grids.length, 1, '主面板应恰有一个 fw-plots')
  const grid = grids[0]
  assert.equal(grid.props['data-season'], 'winter')
  const plots = childNodes(grid)
  assert.equal(plots.length, 16, '4×4 应有 16 个 fw-plot')
  assert.equal(plots.every(plot => plot.props['data-fw'] === 'plot'), true)
  assert.equal(plots.length, ssrFind(tree, node => node.props['data-fw'] === 'plot').length)

  const counts = { unlocked: 0, planted: 0, empty: 0, board: 0 }
  for (const plot of plots) {
    const index = Number(plot.props['data-plot-index'])
    const locked = plot.props['data-locked'] === 'true'
    const isPlanted = /\bis-planted\b/.test(plot.props.className)
    const isEmpty = /\bis-empty\b/.test(plot.props.className)
    const kids = expandedPlotKids(plot)
    const decals = kids.filter(child => child.props && child.props['data-fw'] === 'plot-season')
    const bgIdx = kids.findIndex(child => child.props && child.props.className === 'fw-plot-bg')
    const decIdx = kids.findIndex(child => child.props && child.props['data-fw'] === 'plot-season')
    const cropIdx = kids.findIndex(child => child.props && child.props.className === 'fw-plot-art')
    const infoIdx = kids.findIndex(child => child.props && child.props.className === 'fw-plot-info')

    if (locked) {
      counts.board += 1
      assert.equal(/\bis-locked\b/.test(plot.props.className), true, `plot ${index} 应为锁定`)
      assert.equal(/\bis-board\b/.test(plot.props.className), true, `plot ${index} 应为锁定告示牌`)
      assert.equal(decals.length, 0, `锁定告示牌 ${index} 不应有 decal`)
      assert.equal(ssrFind(plot, node => node.props['data-fw'] === 'plot-board').length, 1, `board ${index} 应保留原告示牌 DOM`)
      assert.equal(ssrFind(plot, node => node.props['data-fw'] === 'plot-season', expanded).length, 0)
    } else {
      counts.unlocked += 1
      if (isPlanted) counts.planted += 1
      if (isEmpty) counts.empty += 1
      assert.ok(isPlanted || isEmpty, `unlocked plot ${index} 应为已种或空地`)
      assert.equal(decals.length, 1, `unlocked plot ${index} 应恰有一枚 decal`)
      const decal = decals[0]
      assert.equal(decal.props.name, 'plot-season-winter.svg')
      assert.equal(decal.props.alt, '')
      assert.equal(decal.props['aria-hidden'], 'true')
      assert.equal(decal.props.className, 'fw-plot-season')
      assert.equal(decal.props['data-fw'], 'plot-season')
      assert.equal(decal.props['data-season'], 'winter')
      assert.ok(bgIdx >= 0 && decIdx >= 0 && infoIdx >= 0, `plot ${index} 缺少 bg/decal/info`)
      assert.ok(bgIdx < decIdx && decIdx < infoIdx, `plot ${index} 顺序应为 bg → decal → info`)
      if (isPlanted) {
        assert.ok(cropIdx > decIdx && cropIdx < infoIdx, `已种 plot ${index} 应为 bg → decal → crop → info`)
      } else {
        assert.equal(cropIdx, -1, `空地 plot ${index} 不应有 crop Art`)
      }
    }
  }
  assert.deepEqual(counts, { unlocked: 14, planted: 2, empty: 12, board: 2 })
  assert.equal(counts.unlocked, ssrFind(tree, node => node.props['data-fw'] === 'plot-season', expanded).length, '14 个解锁格各一枚 decal（不含 board）')

  // 四张季节 decal 通过真实 Panel 的当季渲染逐一映射，顺序也随四季保持。
  for (const [season, weather, time] of [
    ['spring', 'clear', 'morning'],
    ['summer', 'clear', 'afternoon'],
    ['autumn', 'clear', 'afternoon'],
    ['winter', 'snow', 'afternoon'],
  ]) {
    const sTree = renderPanelSsr({ season, weather, timeOfDay: time, seasonEffects: true, plotCount: 14 })
    const sGrid = ssrFind(sTree, node => node.props.className === 'fw-plots')[0]
    assert.equal(sGrid.props['data-season'], season)
    const p0 = ssrFind(sTree, node => node.props['data-fw'] === 'plot' && node.props['data-plot-index'] === 0)[0]
    const kids = expandedPlotKids(p0)
    const decal = kids.find(child => child.props && child.props['data-fw'] === 'plot-season')
    assert.ok(decal, `${season} 的 plot 0 应有 decal`)
    assert.equal(decal.props.name, T.plotSeasonAssets[season], `${season} 应使用对应 decal`)
    assert.equal(decal.props['data-season'], season)
    assert.equal(kids.findIndex(child => child.props && child.props.className === 'fw-plot-bg') < kids.indexOf(decal), true)
  }

  // seasonEffects 关闭：网格无 data-season，任何层级（含展开后的 decal Art）均无 decal。
  const offTree = renderPanelSsr({ season: 'winter', weather: 'snow', timeOfDay: 'afternoon', seasonEffects: false, plotCount: 14 })
  const offGrid = ssrFind(offTree, node => node.props.className === 'fw-plots')[0]
  assert.equal(offGrid.props['data-season'], undefined)
  assert.equal(childNodes(offGrid).length, 16)
  assert.equal(ssrFind(offTree, node => node.props['data-fw'] === 'plot-season', expanded).length, 0)
  assert.equal(ssrFind(offTree, node => 'data-season' in node.props && node.props['data-season'] !== undefined).length, 0)
  const offPlots = childNodes(offGrid)
  assert.equal(offPlots.some(plot => /\bis-planted\b/.test(plot.props.className)), true, '关闭时已种格仍存在')
  assert.equal(offPlots.some(plot => /\bis-empty\b/.test(plot.props.className)), true, '关闭时空地格仍存在')
  assert.equal(ssrFind(offTree, node => node.props['data-fw'] === 'plot-board').length, 2, '关闭时锁定 board 仍存在')

  // CSS / 层级 / 纯静态合同。
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  const rule = source.split(/\r?\n/).find(line => line.startsWith('.fw-plot-season '))
  assert.ok(rule, '应有 .fw-plot-season 样式')
  for (const part of ['position: absolute', 'inset: 0', 'width: 100%', 'height: 100%', 'object-fit: cover', 'pointer-events: none', 'z-index: -2']) {
    assert.ok(rule.includes(part), `decal 样式应含 ${part}`)
  }
  assert.doesNotMatch(rule, /animation|transition/, 'decal 应纯静态，无新增动画')
  assert.match(source, /\.fw-plot-bg\s*\{[^}]*z-index:\s*-2\s*;/, '.fw-plot-bg 仍在 decal 下方的同层')
  assert.match(source, /\.fw-plot-art\s*\{[^}]*z-index:\s*-1\s*;/, '.fw-plot-art 的 z-index 应为 -1（decal 之上）')
  assert.match(source, /\.fw-plot-info\s*\{[^}]*position:\s*absolute/, '.fw-plot-info 仍位于正常覆盖层')
})

test('3C-08 Panel SSR：雨/冬雪/晴夜/晴日/禁用/专注·暂停·Flowtime/休息 的资产、alt、class 与 data-whale-pose', () => {
  const main = [
    [{ season: 'spring', weather: 'rain', timeOfDay: 'afternoon' }, 'rain', 'whale-rain.svg', 'whaleAltRain'],
    [{ season: 'winter', weather: 'snow', timeOfDay: 'afternoon' }, 'snow', 'whale-snow.svg', 'whaleAltSnow'],
    [{ season: 'spring', weather: 'clear', timeOfDay: 'night' }, 'hush', 'whale-hush.svg', 'whaleAltHush'],
    [{ season: 'winter', weather: 'clear', timeOfDay: 'night' }, 'hush', 'whale-hush.svg', 'whaleAltHush'],
    [{ season: 'spring', weather: 'clear', timeOfDay: 'morning' }, 'idle', 'whale-idle.svg', 'whaleAlt'],
    [{ season: 'summer', weather: 'snow', timeOfDay: 'night' }, 'idle', 'whale-idle.svg', 'whaleAlt'],
    [{ season: 'winter', weather: 'clear', timeOfDay: 'dusk' }, 'idle', 'whale-idle.svg', 'whaleAlt'],
  ]
  for (const [context, pose, asset, altKey] of main) {
    const tree = renderPanelSsr({ ...context, seasonEffects: true, plotCount: 14 })
    const whales = ssrFind(tree, node => node.props['data-fw'] === 'whale')
    assert.equal(whales.length, 1, '主面板应恰有一枚主场景鲸鱼')
    const whale = whales[0]
    assert.equal(whale.props.name, asset, `${pose} 的资产`)
    assert.equal(whale.props.alt, T.zh[altKey], `${pose} 的 alt 应为 ${altKey}`)
    assert.equal(whale.props.className, `fw-whale is-${pose}`, `${pose} 的 class`)
    assert.equal(whale.props['data-fw'], 'whale')
    assert.equal(whale.props['data-whale-pose'], pose)
    if (altKey !== 'whaleAlt') {
      assert.equal(ssrFind(tree, node => node.props.alt === T.zh[altKey]).length, 1, '新 alt 只出现在主场景鲸鱼')
      assert.equal(ssrFind(tree, node => node.props.alt === T.zh[altKey])[0], whale)
    }
  }

  // 专注（固定 / 暂停 / Flowtime）与休息：任何天气/时段下都保留旧态，新 alt 不出现。
  for (const session of ['focus', 'paused', 'flow']) {
    for (const [context, , , altKey] of [main[0], main[1], main[2]]) {
      const tree = renderPanelSsr({ ...context, session, seasonEffects: true, plotCount: 14 })
      const whale = ssrFind(tree, node => node.props['data-fw'] === 'whale')[0]
      assert.equal(whale.props.name, 'whale-away.svg', `${session} 应使用 away 资产`)
      assert.equal(whale.props.className, 'fw-whale is-away')
      assert.equal(whale.props['data-whale-pose'], 'away')
      assert.equal(whale.props.alt, T.zh.whaleAlt, `${session} 应保留旧 whaleAlt`)
      assert.equal(ssrFind(tree, node => node.props.alt === T.zh[altKey]).length, 0)
    }
  }
  const breakTree = renderPanelSsr({ ...main[0][0], session: 'break', seasonEffects: true, plotCount: 14 })
  const breakWhale = ssrFind(breakTree, node => node.props['data-fw'] === 'whale')[0]
  assert.equal(breakWhale.props.name, 'whale-back.svg')
  assert.equal(breakWhale.props.className, 'fw-whale is-back')
  assert.equal(breakWhale.props['data-whale-pose'], 'back')
  assert.equal(breakWhale.props.alt, T.zh.whaleAlt)

  // seasonEffects=false：雨/雪/晴夜都回到 idle + 旧 alt；无新 alt 节点。
  for (const [context, , , altKey] of [main[0], main[1], main[2]]) {
    const tree = renderPanelSsr({ ...context, seasonEffects: false, plotCount: 14 })
    const whale = ssrFind(tree, node => node.props['data-fw'] === 'whale')[0]
    assert.equal(whale.props.name, 'whale-idle.svg')
    assert.equal(whale.props.className, 'fw-whale is-idle')
    assert.equal(whale.props['data-whale-pose'], 'idle')
    assert.equal(whale.props.alt, T.zh.whaleAlt)
    assert.equal(ssrFind(tree, node => node.props.alt === T.zh[altKey]).length, 0)
  }

  // 新姿态只属主场景：welcome 仍 idle + alt=""，capsule 仍 icon；区域页旧测试仍证明 hail + whaleAlt。
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(source.includes("h(Art, { name: WHALE_ASSETS.idle, alt: '', className: 'fw-hero-whale', 'data-fw': 'welcome-whale' })"), '欢迎主角仍为 idle、alt=""')
  assert.ok(source.includes("h(Art, { name: WHALE_ASSETS.icon, alt: '' })"), '胶囊/把手仍用 icon、alt=""')
  assert.equal((source.match(/@keyframes fw-whale-/g) || []).length, 3, '不应新增 whale keyframes')
  assert.ok(/\.fw-whale\.is-away\s*\{[^}]*animation:\s*fw-whale-drift/.test(source), '保留既有 away drift 规则')
  assert.ok(/\.fw-whale\s*\{[^}]*animation:\s*fw-whale-bob/.test(source), '旧 bob 仍作用于所有姿态')
  assert.doesNotMatch(source, /\.fw-whale\.is-(?:rain|snow|hush)\s*\{/, '不得为新姿态新增独立动画/样式规则')
})

test('3C-09 cropStage / cropArt：雨前笋 15 分钟的 seed→young→ripe 阈值与全部作物资产名', () => {
  assert.equal(CROPS.rainbud.growMs, 15 * 60 * 1000)
  // 0.34 * 15min = 5.1min（306000ms）
  assert.equal(T.cropStage('rainbud', 0, CROPS.rainbud), 'seed')
  assert.equal(T.cropStage('rainbud', 5 * 60 * 1000, CROPS.rainbud), 'seed')
  assert.equal(T.cropStage('rainbud', 305999, CROPS.rainbud), 'seed')
  assert.equal(T.cropStage('rainbud', 306000, CROPS.rainbud), 'young')
  assert.equal(T.cropStage('rainbud', 6 * 60 * 1000, CROPS.rainbud), 'young')
  assert.equal(T.cropStage('rainbud', 899999, CROPS.rainbud), 'young')
  assert.equal(T.cropStage('rainbud', 15 * 60 * 1000, CROPS.rainbud), 'ripe')
  assert.equal(T.cropStage('rainbud', 30 * 60 * 1000, CROPS.rainbud), 'ripe')
  assert.equal(T.cropStage('rainbud', -1000, CROPS.rainbud), 'seed')
  for (const id of CROP_ORDER) {
    for (const stage of ['seed', 'young', 'ripe']) {
      assert.equal(T.cropArt(id, stage), `crop-${id}-${stage}.svg`)
    }
  }
  assert.equal(T.cropArt('rainbud', 'seed'), 'crop-rainbud-seed.svg')
  assert.equal(T.cropArt('rainbud', 'young'), 'crop-rainbud-young.svg')
  assert.equal(T.cropArt('rainbud', 'ripe'), 'crop-rainbud-ripe.svg')
})

test('3C-09 localizedContent：雨前笋与雨前笋种子按真实快照本地化；ZH 保留中文，EN 取映射，缺失回退', () => {
  const snapshot = getClientSnapshot(createInitialState(1800000000000), 1800000000000)
  assert.deepEqual([...snapshot.content.cropOrder], [...CROP_ORDER])
  assert.deepEqual([...snapshot.content.cropOrder], ['sprout', 'rainbud', 'radish', 'gold', 'berry', 'star', 'glowgrass'])
  assert.deepEqual([...snapshot.content.upgradeOrder], [...UPGRADE_ORDER])
  assert.equal(snapshot.content.crops.rainbud.name, '雨前笋')
  assert.equal(Object.hasOwn(snapshot.content.crops.rainbud, 'rarity'), false)
  assert.equal(snapshot.content.upgrades.find(item => item.id === 'rainbud').cropId, 'rainbud')

  const en = T.localizedContent(snapshot, 'en')
  assert.equal(en.crops.rainbud.name, 'Rainbud Shoot')
  assert.equal(
    en.crops.rainbud.blurb,
    'A crisp shoot that pokes up before the rain. 15 growth minutes to a clean, green crunch.',
  )
  assert.equal(en.upgrades.rainbud.name, 'Rainbud Shoot Seeds')
  assert.equal(
    en.upgrades.rainbud.desc,
    'Unlocks Rainbud Shoot seeds: 15 growth minutes to harvest, a fit for 15-minute focus. Longer focus sessions still harvest it only once.',
  )
  for (const id of CROP_ORDER) {
    assert.ok(en.crops[id].name.length > 0, `${id} 应有中/英名`)
  }
  for (const id of ['star', 'radish', 'berry', 'glowgrass', 'rainbud']) {
    assert.ok(en.upgrades[id].desc.length > 0, `${id} 种子升级应有说明`)
  }

  const zh = T.localizedContent(snapshot, 'zh')
  assert.equal(zh.crops.rainbud.name, '雨前笋')
  assert.equal(
    zh.crops.rainbud.blurb,
    '雨还没落，笋尖先探出来；15 生长分钟就能收一茬，咬下去一口脆生生的春。',
  )
  assert.equal(zh.upgrades.rainbud.name, '雨前笋种子')
  assert.equal(
    zh.upgrades.rainbud.desc,
    '解锁雨前笋种子：15 生长分钟成熟，适合 15 分钟专注；更长的专注里每轮只收一茬。',
  )

  // 英文缺失时回退中文，不产生空值
  const partial = T.localizedContent({
    content: {
      ...snapshot.content,
      en: {
        ...EN_CONTENT,
        crops: { ...EN_CONTENT.crops, rainbud: undefined },
        upgrades: { ...EN_CONTENT.upgrades, rainbud: undefined },
      },
    },
  }, 'en')
  assert.equal(partial.crops.rainbud.name, '雨前笋')
  assert.equal(partial.crops.rainbud.blurb, zh.crops.rainbud.blurb)
  assert.equal(partial.upgrades.rainbud.name, '雨前笋种子')
  assert.equal(partial.upgrades.rainbud.desc, zh.upgrades.rainbud.desc)
})

test('3C-09 formatSeedCrops：真实内容下按作物列表顺序显示雨前笋 15 分钟（中/英）', () => {
  const snapshot = getClientSnapshot(createInitialState(1800000000000), 1800000000000)
  const plantings = [
    { plotIndex: 2, cropId: 'rainbud', seedCost: 10 },
    { plotIndex: 3, cropId: 'sprout', seedCost: 5 },
    { plotIndex: 4, cropId: 'rainbud', seedCost: 10 },
  ]
  const zh = T.localizedContent(snapshot, 'zh')
  const en = T.localizedContent(snapshot, 'en')
  assert.equal(
    T.formatSeedCrops(plantings, zh, translateWith(T.zh), 'zh'),
    '晨芽 ×1（10 生长分钟）、雨前笋 ×2（15 生长分钟）',
  )
  assert.equal(
    T.formatSeedCrops(plantings, en, translateWith(T.en), 'en'),
    'Morning Sprout ×1 (10 growth min), Rainbud Shoot ×2 (15 growth min)',
  )
})

test('3C-12 Panel SSR：慢慢长大 11 行（5 种子 + 6 路线，含 Saltmirror Flats / Highmoor）；未购买时雨前笋种子行可见且带 15 分钟适配警告', () => {
  const tree = renderPanelSsr({})
  const growthBlocks = ssrFind(tree, node => node.props && node.props['data-fw'] === 'growth-upgrades')
  assert.equal(growthBlocks.length, 1, '主面板应恰有一个成长解锁列表')
  const rows = childNodes(growthBlocks[0])
  assert.equal(rows.length, 11, '慢慢长大应为 11 行：5 种子 + 6 路线')
  assert.deepEqual(rows.map(row => row.props['data-fw']), [
    'upgrade-row-star', 'upgrade-row-rainbud', 'upgrade-row-radish', 'upgrade-row-berry', 'upgrade-row-glowgrass',
    'upgrade-row-windbell-valley', 'upgrade-row-firefly-marsh', 'upgrade-row-wickholm-cape', 'upgrade-row-ember-spring',
    'upgrade-row-saltmirror-flats', 'upgrade-row-highmoor',
  ])
  const rainRow = rows.find(row => row.props['data-fw'] === 'upgrade-row-rainbud')
  const serialized = JSON.stringify(rainRow)
  assert.ok(serialized.includes('雨前笋种子'))
  assert.ok(serialized.includes('解锁雨前笋种子：15 生长分钟成熟，适合 15 分钟专注；更长的专注里每轮只收一茬。'), '升级说明应在购买前可见')
  assert.equal(serialized.includes('upgrade-rainbud'), false, '默认未拥有且缺 star 时不渲染购买按钮（data-fw）')
  assert.equal(serialized.includes('fw-picker-rare'), false, '雨前笋不是稀有作物，不应有稀有标签')
  const expectedHint = translateWith(T.zh)('upgradesOwned', { owned: 0, total: 11 })
  assert.ok(JSON.stringify(tree).includes(expectedHint), `成长区计数应显示 ${expectedHint}`)
})


// ---------------------------------------------------------------------------
// 3C-12 Phase B：Ember Spring 词典、REGION_KEYS、区域页、到达鲸鱼、选择器与手记分组
// ---------------------------------------------------------------------------

test('3C-12 Ember Spring 词典：7 个新键中英精确定稿、无禁用词/剧透；REGION_KEYS 与 REGION_ARRIVAL_WHALE 冻结', () => {
  const zhNew = {
    regionUnlockEmberSpringTitle: "霜停之处",
    regionUnlockEmberSpring: "云舟飞过许多地方，手记添了一页又一页，也认得了岛上那些细小的记号。这天清晨，它沿着背风的山脊飞，望见岩缝里升起一线白气，把四周的霜烘化了一小圈。别处的霜还硬着，只有那里是软的、暖的。云舟压低灯笼，跟着白气往里飞；山脊背后，石池一口接一口露出来——原来这山坳一直把一口暖气含在背风处，今天才呼给云舟看。",
    regionSceneAltEmberSpring: "背风山坳里的几口石池：白气缓缓升起，池沿结着薄霜，石缝里透着暖色，池边的平石上搁着一把旧木勺。",
    whaleAltEmber: "云舟朝暖融融的石池低下鼻尖，云翼松松收拢，灯笼垂得很低，光落在升起的白气上。",
    journalCompleteEmberSpringEyebrow: "暖泉坳留页",
    journalCompleteEmberSpring: "暖泉坳的石头里，藏着一小片不肯凉的地气。池沿的薄霜、石缝里的暖、平石上那把旧木勺、白气写了又散的字，我都收在这几页里了。这里没有谁守着，也没有门要敲；山坳只是暖着，谁飞累了，都可以在热石上歇一歇。往后风还会冷，霜还会落，只要想起这一小片暖，我就知道，自己也有个地方可以停一停。",
    journalCompleteEmberSpringSign: "——云舟",
  }
  const enNew = {
    regionUnlockEmberSpringTitle: "Where the Frost Stops",
    regionUnlockEmberSpring: "Yunzhou had flown many places, filled page after page of the journal, and learned the island’s small signs. One morning, flying along the leeward ridge, it saw a thin thread of white rise from a seam in the rock and soften the frost in a small ring around it. Everywhere else the frost still held firm; here alone it had gone soft and warm. Yunzhou lowered the lantern and followed the thread inward; behind the ridge, stone pools came into view one after another — the hollow had held a mouthful of warmth on its sheltered side all along, and only now breathed it out for Yunzhou to see.",
    regionSceneAltEmberSpring: "A few stone pools in a sheltered hollow: pale steam rises from the water, thin frost rings the rims, warmth shows in the seams of the rock, and an old wooden ladle rests on a flat stone.",
    whaleAltEmber: "Yunzhou lowering its nose toward the warm stone pool, cloud wings loosely folded, lantern hanging low so its light rests on the rising steam.",
    journalCompleteEmberSpringEyebrow: "A page kept from Ember Spring",
    journalCompleteEmberSpring: "In the rocks of Ember Spring there is a small warmth that will not cool. The thin frost on the rims, the heat in the seams, the old wooden ladle on the flat stone, the words the steam wrote and let go — I have kept them all on these pages. No one watches over this place, and there is no door to knock on; the hollow is simply warm, and whoever has flown far may rest a while on the hot stone. The wind will turn cold again and the frost will fall; but when I remember this small warmth, I know I too have a place where I can stop for a while.",
    journalCompleteEmberSpringSign: "— Yunzhou",
  }
  for (const [key, value] of Object.entries(zhNew)) assert.equal(T.zh[key], value, `zh 新键未定稿：${key}`)
  for (const [key, value] of Object.entries(enNew)) assert.equal(T.en[key], value, `en 新键未定稿：${key}`)
  assert.equal(Object.keys(T.zh).length, 485)
  assert.equal(Object.keys(T.en).length, 485)
  for (const key of EMBER_REGION_KEYS) {
    assert.equal(T.zh[key] === T.en[key], false, `Ember 新键应有不同中英文：${key}`)
  }
  // 锁定旧 Wickholm 区域键（3A 定稿，不得被 3C-12 改写）。
  assert.equal(T.zh.regionUnlockWickholmCapeTitle, '雾外有灯')
  assert.equal(T.en.regionUnlockWickholmCapeTitle, 'A Light Beyond the Mist')
  assert.equal(T.zh.regionSceneAlt, '海雾里的岬角：一座亮着灯的灯塔、守灯人的小屋，石阶通向水边。')
  assert.equal(T.en.regionSceneAlt, "A cape in the sea mist: a lit lighthouse, the keeper's cottage, and stone steps down to the water.")
  assert.equal(T.zh.whaleAlt, '云舟，一只带着星光灯笼的小鲸鱼')
  assert.equal(T.en.whaleAlt, 'Yunzhou, a little whale carrying a star lantern')
  assert.equal(T.zh.regionKeeperMet, '阿汐 · 守灯人 · 已遇见')
  assert.equal(T.zh.regionKeeperNotMet, '守灯人 · 未遇见')
  assert.equal(T.zh.journalCompleteWickholmCapeEyebrow, '潮灯岬留页')
  assert.equal(T.en.journalCompleteWickholmCapeEyebrow, 'A page kept from Wickholm Cape')
  assert.equal(T.zh.journalCompleteWickholmCapeSign, '——云舟')
  assert.equal(T.en.journalCompleteWickholmCapeSign, '— Yunzhou')

  // Ember 新文案不含旧区域/人物/信件/季节等禁用词与剧透（pre-08 安全）；也不写数字。
  const zhBanned = ['旅者', '旅行者', '阿汐', '信', '邮', '灯塔', '守灯', '风铃', '风车', '萤火', '沼泽', '蕨', '橡果', '蘑菇', '苔', '路标', '月亮', '温泉', '客栈', '旅馆', '猴子', '毛巾', '水桶', '春', '秋', '冬', '夏']
  for (const [key, value] of Object.entries(zhNew)) {
    for (const word of zhBanned) assert.equal(value.includes(word), false, `Ember 中文新键不应含禁用词：${key}/${word}`)
    assert.doesNotMatch(value, /[0-9０-９]/, `Ember 中文新键不应有数字：${key}`)
    assert.doesNotMatch(value, /[！!]/, `Ember 中文新键不应有感叹号：${key}`)
  }
  const enBanned = [/traveler/i, /traveller/i, /Axi\b/, /\bletters?\b/i, /\bmail\b/i, /postbox/i, /postcard/i, /envelope/i, /\bstamp/i, /\bpen\b/i, /\bink\b/i, /lighthouse/i, /keeper/i, /\blamp\b/i, /wind ?chime/i, /windmill/i, /pinwheel/i, /firefl/i, /marsh/i, /fern/i, /acorn/i, /mushroom/i, /moss/i, /signpost/i, /\bmoon\b/i, /onsen/i, /\binn\b/i, /monkey/i, /towel/i, /bucket/i, /\bwinter\b/i, /\bautumn\b/i, /\bsummer\b/i]
  for (const [key, value] of Object.entries(enNew)) {
    for (const re of enBanned) assert.equal(re.test(value), false, `Ember 英文新键不应命中禁用词：${key}/${re}`)
    assert.doesNotMatch(value, /[0-9]/, `Ember 英文新键不应有数字：${key}`)
    assert.doesNotMatch(value, /[!]/, `Ember 英文新键不应有感叹号：${key}`)
  }
  for (const key of ['regionUnlockEmberSpringTitle', 'regionUnlockEmberSpring', 'regionSceneAltEmberSpring', 'whaleAltEmber', 'journalCompleteEmberSpringEyebrow', 'journalCompleteEmberSpring', 'journalCompleteEmberSpringSign']) {
    assert.equal(/Wickholm|Axi|阿汐|灯塔|守灯|信/.test(T.en[key] + T.zh[key]), false, `Ember 键不得含旧区域/阿汐/信件字样：${key}`)
  }
  // Destination blurb + route copy also carry no old-region/Axi/Mail wording before wickholm-cape-08.
  const emberRoute = UPGRADES.find(upgrade => upgrade.id === 'ember-spring')
  const extraZh = [DESTINATIONS['ember-spring'].name, DESTINATIONS['ember-spring'].blurb, emberRoute.name, emberRoute.desc]
  const extraEn = [
    EN_CONTENT.destinations['ember-spring'].name, EN_CONTENT.destinations['ember-spring'].blurb,
    EN_CONTENT.upgrades['ember-spring'].name, EN_CONTENT.upgrades['ember-spring'].desc,
  ]
  for (const text of extraZh) {
    for (const word of zhBanned) assert.equal(text.includes(word), false, `Ember 目的地/路线文案不应含禁用词：${word}`)
  }
  for (const text of extraEn) {
    for (const re of enBanned) assert.equal(re.test(text), false, `Ember 目的地/路线文案不应命中禁用词：${re}`)
  }
  assert.equal(/Wickholm|Axi|阿汐|灯塔|守灯|信/.test(extraZh.join('|') + extraEn.join('|')), false)

  // REGION_KEYS: all four art-bearing destinations; Ember/Saltmirror/Highmoor have no keeper.
  assert.deepEqual(Object.keys(T.REGION_KEYS).sort(), ['ember-spring', 'highmoor', 'saltmirror-flats', 'wickholm-cape'])
  assert.equal(Object.isFrozen(T.REGION_KEYS), true)
  assert.equal(Object.isFrozen(T.REGION_KEYS['wickholm-cape']), true)
  assert.equal(Object.isFrozen(T.REGION_KEYS['ember-spring']), true)
  assert.equal(Object.isFrozen(T.REGION_KEYS['saltmirror-flats']), true)
  assert.equal(Object.isFrozen(T.REGION_KEYS.highmoor), true)
  assert.deepEqual({ ...T.REGION_KEYS['wickholm-cape'] }, {
    unlockTitle: 'regionUnlockWickholmCapeTitle',
    unlockNarrative: 'regionUnlockWickholmCape',
    sceneAlt: 'regionSceneAlt',
    keeperDiscoveryId: 'wickholm-cape-08',
    keeperMet: 'regionKeeperMet',
    keeperNotMet: 'regionKeeperNotMet',
    arrivalWhaleAlt: 'whaleAlt',
  })
  assert.deepEqual({ ...T.REGION_KEYS['ember-spring'] }, {
    unlockTitle: 'regionUnlockEmberSpringTitle',
    unlockNarrative: 'regionUnlockEmberSpring',
    sceneAlt: 'regionSceneAltEmberSpring',
    keeperDiscoveryId: null,
    arrivalWhaleAlt: 'whaleAltEmber',
  })
  assert.equal(Object.hasOwn(T.REGION_KEYS['ember-spring'], 'keeperMet'), false)
  assert.equal(Object.hasOwn(T.REGION_KEYS['ember-spring'], 'keeperNotMet'), false)
  assert.deepEqual({ ...T.REGION_KEYS['saltmirror-flats'] }, {
    unlockTitle: 'regionUnlockSaltmirrorFlatsTitle',
    unlockNarrative: 'regionUnlockSaltmirrorFlats',
    sceneAlt: 'regionSceneAltSaltmirrorFlats',
    keeperDiscoveryId: null,
    arrivalWhaleAlt: 'whaleAltSaltmirror',
  })
  assert.deepEqual({ ...T.REGION_KEYS.highmoor }, {
    unlockTitle: 'regionUnlockHighmoorTitle',
    unlockNarrative: 'regionUnlockHighmoor',
    sceneAlt: 'regionSceneAltHighmoor',
    keeperDiscoveryId: null,
    arrivalWhaleAlt: 'whaleAltHighmoor',
  })
  for (const id of ['saltmirror-flats', 'highmoor']) {
    assert.equal(Object.hasOwn(T.REGION_KEYS[id], 'keeperMet'), false)
    assert.equal(Object.hasOwn(T.REGION_KEYS[id], 'keeperNotMet'), false)
  }

  // Arrival whale map is separate from the 8-key WHALE_ASSETS pose table (no "ember" key).
  assert.deepEqual({ ...T.REGION_ARRIVAL_WHALE }, {
    'wickholm-cape': 'whale-hail.svg',
    'ember-spring': 'whale-ember.svg',
    'saltmirror-flats': 'whale-saltmirror.svg',
    'highmoor': 'whale-highmoor.svg',
  })
  assert.equal(Object.isFrozen(T.REGION_ARRIVAL_WHALE), true)
  assert.deepEqual(Object.keys(T.REGION_ARRIVAL_WHALE).sort(), Object.keys(T.REGION_KEYS).sort())
  assert.equal(Object.keys(T.WHALE_ASSETS).length, 8)
  assert.equal(Object.hasOwn(T.WHALE_ASSETS, 'ember'), false)
  assert.equal(T.WHALE_ASSETS.hail, 'whale-hail.svg')
  assert.equal(T.whaleSceneAsset(null), 'whale-idle.svg')
  assert.equal(T.whaleSceneAsset({ kind: 'focus' }), 'whale-away.svg')
  assert.equal(T.whaleAltKey('hail'), 'whaleAlt')
  assert.equal(T.whaleAltKey('unknown'), 'whaleAlt')
  assert.equal(T.regionArrivalWhale('wickholm-cape'), 'whale-hail.svg')
  assert.equal(T.regionArrivalWhale('ember-spring'), 'whale-ember.svg')
  assert.equal(T.regionArrivalWhale('saltmirror-flats'), 'whale-saltmirror.svg')
  assert.equal(T.regionArrivalWhale('highmoor'), 'whale-highmoor.svg')
  assert.equal(T.regionArrivalWhale('near-forest'), null)
  assert.equal(T.regionArrivalWhale('unknown'), null)
  assert.equal(T.regionArrivalWhale(undefined), null)
  assert.equal(T.regionArrivalWhale('ember-spring', {}), null, '到达鲸鱼映射缺失 → null（不渲染鲸鱼节点）')
  assert.equal(T.regionArrivalWhale('wickholm-cape', {}), null)
  assert.equal(T.regionArrivalWhale('saltmirror-flats', {}), null)
  assert.equal(T.regionArrivalWhale('highmoor', {}), null)
})

test('3C-12 Ember Spring 区域页（无 DOM SSR）：场景/全图 alt、鲸鱼 whale-ember/alt/pose=ember、解锁标题叙事、无守灯人行、8 卡与 8/8 留页签名', () => {
  const zh = translateWith(T.zh)
  const en = translateWith(T.en)
  const noop = () => {}
  const content = T.localizedContent({
    content: {
      crops: CROPS, cropOrder: CROP_ORDER,
      destinations: DESTINATIONS, destinationOrder: DESTINATION_ORDER,
      companions: COMPANIONS, upgrades: UPGRADES,
      discoveries: DISCOVERIES, en: EN_CONTENT,
    },
  }, 'zh')
  assert.equal(content.destinations['ember-spring'].name, '暖泉坳')
  const emberItems = content.discoveries.filter(item => item.destinationId === 'ember-spring')
  assert.equal(emberItems.length, 8)
  const partialState = { world: { discoveries: { 'ember-spring-01': { count: 1 } } } }
  const tree = TR.components.RegionPageModal({ destinationId: 'ember-spring', content, state: partialState, t: zh, onClose: noop })
  assert.ok(tree)
  assert.equal(tree.props.title, '暖泉坳')
  assert.equal(tree.props.eyebrow, '手记里的新地方')
  assert.equal(tree.props.labelledBy, 'fw-region-title')
  const kids = childNodes(tree)
  assert.equal(kids.length, 3, 'Ember 未完成且无守灯人：场景、解锁、发现列表')
  const [stage, unlock, list] = kids
  const stageKids = childNodes(stage)
  assert.equal(stageKids.length, 2)
  assert.equal(stageKids[0].props.name, 'region-ember-spring.svg')
  assert.equal(stageKids[0].props.alt, T.zh.regionSceneAltEmberSpring)
  assert.equal(stageKids[0].props.alt, '背风山坳里的几口石池：白气缓缓升起，池沿结着薄霜，石缝里透着暖色，池边的平石上搁着一把旧木勺。')
  assert.equal(stageKids[0].props['data-fw'], 'region-scene')
  assert.equal(stageKids[1].props.name, 'whale-ember.svg')
  assert.equal(stageKids[1].props.alt, T.zh.whaleAltEmber)
  assert.equal(stageKids[1].props.alt, '云舟朝暖融融的石池低下鼻尖，云翼松松收拢，灯笼垂得很低，光落在升起的白气上。')
  assert.equal(stageKids[1].props.className, 'fw-region-whale')
  assert.equal(stageKids[1].props['data-fw'], 'region-whale')
  assert.equal(stageKids[1].props['data-whale-pose'], 'ember')
  assert.equal(JSON.stringify(tree).includes('whale-hail'), false, 'Ember 区域页不得出现 whale-hail')
  // Unlock copy from REGION_KEYS (not Wickholm copy).
  assert.equal(unlock.children[0].type, 'h3')
  assert.equal(unlock.children[0].children[0], T.zh.regionUnlockEmberSpringTitle)
  assert.equal(unlock.children[0].children[0], '霜停之处')
  assert.equal(unlock.children[1].props.className, 'fw-region-narrative')
  assert.equal(unlock.children[1].children[0], T.zh.regionUnlockEmberSpring)
  assert.ok(unlock.children[1].children[0].includes('石池一口接一口露出来'))
  // No keeper row / no substitute status row.
  assert.equal(ssrFind(tree, node => node.props && node.props['data-fw'] === 'region-keeper').length, 0)
  assert.equal(JSON.stringify(tree).includes('region-keeper'), false)
  assert.equal(kids.some(node => node.props && node.props.className === 'fw-region-keeper'), false)
  const pageJson = JSON.stringify(tree)
  for (const word of ['阿汐', 'Axi', 'Wickholm', '守灯', '灯塔', 'whale-hail']) {
    assert.equal(pageJson.includes(word), false, `Ember 区域页不应含旧区域/人物词：${word}`)
  }

  // English copy is taken from the same REGION_KEYS / dictionary values.
  const enTree = TR.components.RegionPageModal({ destinationId: 'ember-spring', content, state: partialState, t: en, onClose: noop })
  const enKids = childNodes(enTree)
  assert.equal(enKids[1].children[0].children[0], T.en.regionUnlockEmberSpringTitle)
  assert.equal(enKids[1].children[1].children[0], T.en.regionUnlockEmberSpring)
  assert.equal(childNodes(enKids[0])[0].props.alt, T.en.regionSceneAltEmberSpring)
  assert.equal(childNodes(enKids[0])[1].props.alt, T.en.whaleAltEmber)
  assert.equal(childNodes(enKids[0])[1].props['data-whale-pose'], 'ember')

  // 0 found: empty state; 7 found: no completion; 8 found: completion with eyebrow/body/sign.
  const emptyTree = TR.components.RegionPageModal({ destinationId: 'ember-spring', content, state: { world: { discoveries: {} } }, t: zh, onClose: noop })
  const emptyKids = childNodes(emptyTree)
  assert.equal(emptyKids.length, 3)
  assert.equal(emptyKids[2].props['data-fw'], 'region-empty')
  assert.equal(emptyKids[2].children[1].children[0], T.zh.journalEmptyUnlocked)

  const seven = Object.fromEntries(emberItems.slice(0, 7).map(item => [item.id, { count: 1 }]))
  const sevenTree = TR.components.RegionPageModal({ destinationId: 'ember-spring', content, state: { world: { discoveries: seven } }, t: zh, onClose: noop })
  assert.equal(ssrFind(sevenTree, node => node.props && node.props['data-fw'] === 'region-complete').length, 0, '7/8 不应出现完成留页')
  const sevenList = childNodes(sevenTree)[2]
  assert.equal(childNodes(sevenList).length, 7)

  const allFound = Object.fromEntries(emberItems.map(item => [item.id, { count: 1 }]))
  const doneTree = TR.components.RegionPageModal({ destinationId: 'ember-spring', content, state: { world: { discoveries: allFound } }, t: zh, onClose: noop })
  const doneKids = childNodes(doneTree)
  assert.equal(doneKids.length, 4, 'Ember 完成时：场景、解锁、留页、8 张发现')
  assert.equal(ssrFind(doneTree, node => node.props && node.props['data-fw'] === 'region-keeper').length, 0)
  const complete = doneKids.find(child => child.props && child.props['data-fw'] === 'region-complete')
  assert.ok(complete)
  assert.equal(complete.children[0].children[0], T.zh.journalCompleteEmberSpringEyebrow)
  assert.equal(complete.children[0].children[0], '暖泉坳留页')
  assert.equal(complete.children[1].children[0], T.zh.journalCompleteEmberSpring)
  assert.equal(complete.children[2].props.className, 'fw-journal-keepsake-sign')
  assert.equal(complete.children[2].children[0], T.zh.journalCompleteEmberSpringSign)
  assert.equal(complete.children[2].children[0], '——云舟')
  const doneJson = JSON.stringify(doneTree)
  for (const word of ['阿汐', 'Axi', 'Wickholm', '守灯', '灯塔', 'whale-hail', 'region-keeper']) {
    assert.equal(doneJson.includes(word), false, `Ember 完成页不应含旧区域/人物词：${word}`)
  }
  const doneList = doneKids[3]
  assert.equal(doneList.props.className, 'fw-region-list')
  assert.equal(childNodes(doneList).length, 8)
  assert.equal(childNodes(doneList).every(child => child.type === TR.components.DiscoveryCard), true)
  assert.equal(childNodes(doneList)[0].props.discovery.art, 'discovery-ember-01.svg')
  assert.equal(childNodes(doneList)[7].props.discovery.art, 'discovery-ember-08.svg')
  assert.equal(JSON.stringify(doneList).includes('discovery-ember-08.svg'), true)

  // Fail closed: missing art, missing REGION_KEYS entry (art-only unknown) → no page; old 3 regions unchanged (null).
  const badArt = {
    ...content,
    destinations: { ...content.destinations, 'ember-spring': { ...content.destinations['ember-spring'], art: '../bad.svg' } },
  }
  assert.equal(TR.components.RegionPageModal({ destinationId: 'ember-spring', content: badArt, state: partialState, t: zh, onClose: noop }), null)
  const artOnly = {
    destinations: { unknown: { id: 'unknown', name: '未知', art: 'region-unknown.svg' } },
    discoveries: [],
  }
  assert.equal(TR.components.RegionPageModal({ destinationId: 'unknown', content: artOnly, state: { world: { discoveries: {} } }, t: zh, onClose: noop }), null, '缺 REGION_KEYS 条目的 art 目的地必须 fail closed')
  for (const id of ['near-forest', 'windbell-valley', 'firefly-marsh']) {
    assert.equal(TR.components.RegionPageModal({ destinationId: id, content, state: { world: { discoveries: {} } }, t: zh, onClose: noop }), null, `旧区不应有区域页：${id}`)
  }
})

test('3C-12 区域页到达鲸鱼错误态：本地 state 移除 overlay、不留破图、不外退 whale-hail；切换目的地重新按映射选择', () => {
  const zh = translateWith(T.zh)
  const noop = () => {}
  const content = T.localizedContent({
    content: {
      crops: CROPS, cropOrder: CROP_ORDER,
      destinations: DESTINATIONS, destinationOrder: DESTINATION_ORDER,
      companions: COMPANIONS, upgrades: UPGRADES,
      discoveries: DISCOVERIES, en: EN_CONTENT,
    },
  }, 'zh')
  const props = { destinationId: 'ember-spring', content, state: { world: { discoveries: {} } }, t: zh, onClose: noop }
  HOOK_RUNTIME.reset()
  let tree = HOOK_RUNTIME.render(TH.components.RegionPageModal, props)
  let whales = ssrFind(tree, node => node.props && node.props['data-fw'] === 'region-whale')
  assert.equal(whales.length, 1)
  assert.equal(whales[0].props.name, 'whale-ember.svg')
  const event = { currentTarget: { style: { visibility: '' } } }
  whales[0].props.onError(event)
  assert.equal(event.currentTarget.style.visibility, 'hidden', '图片错误先隐藏破图')
  tree = HOOK_RUNTIME.render(TH.components.RegionPageModal, props)
  assert.equal(ssrFind(tree, node => node.props && node.props['data-fw'] === 'region-whale').length, 0, '错误后 overlay 节点应被移除')
  assert.equal(ssrFind(tree, node => node.props && node.props['data-fw'] === 'region-scene').length, 1, '场景仍在')
  assert.equal(JSON.stringify(tree).includes('whale-hail'), false, '绝不回退 whale-hail')
  assert.equal(JSON.stringify(tree).includes('whale-ember.svg'), false)
  // 同一有状态组件切到 Wickholm（新的 destinationId）时，旧错误不泄漏，仍按映射显示 hail。
  const wickholm = { ...props, destinationId: 'wickholm-cape' }
  tree = HOOK_RUNTIME.render(TH.components.RegionPageModal, wickholm)
  whales = ssrFind(tree, node => node.props && node.props['data-fw'] === 'region-whale')
  assert.equal(whales.length, 1)
  assert.equal(whales[0].props.name, 'whale-hail.svg')
  assert.equal(whales[0].props.alt, T.zh.whaleAlt)
  assert.equal(whales[0].props['data-whale-pose'], 'hail')
})

test('3C-12 StartSheet 目的地选择器：7 个目的地按 DESTINATION_ORDER、Ember/Saltmirror/Highmoor 默认锁定、解锁后可选中并传给 onStart', () => {
  const t = translateWith(T.zh)
  const state = createInitialState(PANEL_SSR_NOW)
  state.onboardingDone = true
  let snapshot = getClientSnapshot(state, PANEL_SSR_NOW)
  let content = T.localizedContent(snapshot, 'zh')
  const started = []
  const props = { snapshot, busy: false, onStart: payload => started.push(payload), onClose: () => {}, t, content, lang: 'zh', useSessions: undefined }
  HOOK_RUNTIME.reset()
  let tree = HOOK_RUNTIME.render(TH.components.StartSheet, props)
  const destFw = node => node.props && typeof node.props['data-fw'] === 'string' && node.props['data-fw'].startsWith('destination-') ? node.props['data-fw'] : null
  let buttons = ssrFind(tree, node => Boolean(destFw(node)))
  assert.deepEqual(buttons.map(destFw), DESTINATION_ORDER.map(id => `destination-${id}`))
  assert.deepEqual(buttons.map(button => button.props['data-fw'].replace('destination-', '')), ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring', 'saltmirror-flats', 'highmoor'])
  const emberLocked = buttons.find(button => button.props['data-fw'] === 'destination-ember-spring')
  assert.equal(emberLocked.props.disabled, true, '初始只解锁 near-forest，Ember 应锁定')
  assert.equal(emberLocked.props['aria-pressed'], 'false')
  assert.ok(JSON.stringify(emberLocked).includes('暖泉坳'))
  assert.ok(JSON.stringify(emberLocked).includes('destLocked') || JSON.stringify(emberLocked).includes('未'))
  for (const [id, label] of [['saltmirror-flats', '盐镜原'], ['highmoor', '云上坪']]) {
    const locked = buttons.find(button => button.props['data-fw'] === `destination-${id}`)
    assert.ok(locked, `应有 ${id} 目的地按钮`)
    assert.equal(locked.props.disabled, true, `初始只解锁 near-forest，${label} 应锁定`)
    assert.equal(locked.props['aria-pressed'], 'false')
    assert.ok(JSON.stringify(locked).includes(label))
  }

  // 解锁 Ember 后：按钮可用，点击选中，提交把 ember-spring 作为目的地传出。
  state.world.unlockedDestinations.push('ember-spring')
  snapshot = getClientSnapshot(state, PANEL_SSR_NOW)
  content = T.localizedContent(snapshot, 'zh')
  props.snapshot = snapshot
  props.content = content
  HOOK_RUNTIME.reset()
  tree = HOOK_RUNTIME.render(TH.components.StartSheet, props)
  buttons = ssrFind(tree, node => Boolean(destFw(node)))
  const emberUnlocked = buttons.find(button => button.props['data-fw'] === 'destination-ember-spring')
  assert.equal(emberUnlocked.props.disabled, false)
  assert.equal(emberUnlocked.props['aria-pressed'], 'false')
  emberUnlocked.props.onClick()
  tree = HOOK_RUNTIME.render(TH.components.StartSheet, props)
  const emberSelected = ssrFind(tree, node => Boolean(destFw(node))).find(button => button.props['data-fw'] === 'destination-ember-spring')
  assert.equal(emberSelected.props['aria-pressed'], 'true')
  // StartSheet 的提交按钮在 Modal 的 footer 属性树里（不是 children）。
  const submit = ssrFind(tree.props.footer, node => node.props && node.props['data-fw'] === 'start-submit')[0]
  assert.ok(submit)
  submit.props.onClick()
  assert.equal(started.length, 1)
  assert.equal(started[0].destinationId, 'ember-spring')
  assert.equal(started[0].mode, 'fixed')
})

test('3C-12 Panel 手记分组：7 个分组按 DESTINATION_ORDER（Saltmirror/Highmoor 末尾）、四区有「翻开这一页」、Ember 8/8 留页在组内', () => {
  const state = createInitialState(PANEL_SSR_NOW)
  state.onboardingDone = true
  state.world.coins = 600
  state.world.unlockedDestinations = [...DESTINATION_ORDER]
  const emberItems = DISCOVERIES.filter(item => item.destinationId === 'ember-spring')
  assert.equal(emberItems.length, 8)
  for (const item of emberItems) state.world.discoveries[item.id] = { firstFoundAt: PANEL_SSR_NOW, lastFoundAt: PANEL_SSR_NOW, count: 1 }
  let tree = renderPanelSsr({ state })
  const journalTab = ssrFind(tree, node => node.props && node.props['data-fw'] === 'tab-journal')[0]
  assert.ok(journalTab, '应有手记页签')
  journalTab.props.onClick()
  const journalTree = HOOK_RUNTIME.render(TH.components.Panel, LAST_PANEL_SSR_PROPS)
  assert.equal(ssrFind(journalTree, node => node.props && node.props['data-fw'] === 'tabpanel-journal').length, 1)
  const groups = ssrFind(journalTree, node => node.props && node.props['data-fw'] === 'journal-group')
  assert.equal(groups.length, 7, '手记应有 7 个区域分组（旧五区 + 盐镜原 + 云上坪）')
  const titles = groups.map(group => ssrFind(group, node => node.props && node.props.className === 'fw-journal-title')[0].children[0])
  assert.deepEqual(titles, ['近郊林径', '风铃谷', '萤火湿地', '潮灯岬', '暖泉坳', '盐镜原', '云上坪'])
  // 只有带场景 art 且已解锁的 Wickholm / Ember / Saltmirror / Highmoor 显示「翻开这一页」。
  const openButtons = ssrFind(journalTree, node => node.props && node.props['data-fw'] === 'open-region')
  assert.deepEqual(openButtons.map(button => button.props['aria-label']), ['翻开潮灯岬这一页', '翻开暖泉坳这一页', '翻开盐镜原这一页', '翻开云上坪这一页'])
  assert.deepEqual(openButtons.map(button => button.children[0]), ['翻开这一页', '翻开这一页', '翻开这一页', '翻开这一页'])
  // Ember 8/8 完成留页（眉题/正文/签名）在最后一组内，旧三区仍无留页。
  const emberGroup = groups[4]
  const complete = ssrFind(emberGroup, node => node.props && node.props['data-fw'] === 'journal-complete' && node.props['data-destination'] === 'ember-spring')
  assert.equal(complete.length, 1)
  const completeText = JSON.stringify(complete[0])
  assert.ok(completeText.includes(T.zh.journalCompleteEmberSpringEyebrow))
  assert.ok(completeText.includes(T.zh.journalCompleteEmberSpring))
  assert.ok(completeText.includes(T.zh.journalCompleteEmberSpringSign))
  assert.equal(complete[0].children[2].props.className, 'fw-journal-keepsake-sign')
  for (const idx of [0, 1, 2, 3]) {
    assert.equal(ssrFind(groups[idx], node => node.props && node.props['data-fw'] === 'journal-complete').length, 0, `旧区不应有完成留页：${titles[idx]}`)
  }
  // 旧四区分组仍在：前四组各自有 8 条发现的数据（分组仍以数据顺序列出）。
  for (let idx = 0; idx < 4; idx += 1) {
    const destinationId = DESTINATION_ORDER[idx]
    assert.equal(DISCOVERIES.filter(item => item.destinationId === destinationId).length, 8)
  }
  // 新区已解锁但尚未发现任何内容：显示空态，不出现「翻开这一页」之外的完成留页。
  for (const idx of [5, 6]) {
    assert.equal(ssrFind(groups[idx], node => node.props && node.props['data-fw'] === 'journal-empty').length, 1, `新区解锁空态应可见：${titles[idx]}`)
    assert.equal(ssrFind(groups[idx], node => node.props && node.props['data-fw'] === 'journal-complete').length, 0)
  }
})


test('3C-12 Ember 路线购买一次打开：28 独特发现 + 前置齐 + 金币足才可买；成功买下后 onOpenRegion(ember-spring) 一次，失败不打开', async () => {
  const state = createInitialState(PANEL_SSR_NOW)
  state.onboardingDone = true
  state.world.unlockedDestinations = ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape']
  state.world.purchasedUpgrades = ['windbell-valley', 'firefly-marsh', 'wickholm-cape']
  for (const item of DISCOVERIES.slice(0, 28)) state.world.discoveries[item.id] = { firstFoundAt: PANEL_SSR_NOW, lastFoundAt: PANEL_SSR_NOW, count: 1 }
  const calls = []
  const opened = []
  const act = async (type, payload) => { calls.push({ type, ...payload }); return { ok: true } }
  const tree = renderPanelSsr({ state, act, onOpenRegion: id => opened.push(id) })
  const row = ssrFind(tree, node => node.props && node.props['data-fw'] === 'upgrade-row-ember-spring')
  assert.equal(row.length, 1)
  assert.ok(JSON.stringify(row[0]).includes('暖泉坳路线'))
  assert.ok(JSON.stringify(row[0]).includes('440'), '路线行应显示 440 金币价格')
  const button = ssrFind(tree, node => node.props && node.props['data-fw'] === 'upgrade-ember-spring')[0]
  assert.ok(button, '28 发现 + 前置齐 + 金币足时应显示 Ember 路线购买按钮')
  assert.equal(button.props.disabled, false)
  await button.props.onClick()
  assert.deepEqual(calls, [{ type: 'buyUpgrade', upgradeId: 'ember-spring' }])
  assert.deepEqual(opened, ['ember-spring'], '成功买下 Ember 路线后只打开区域页一次')

  // 失败购买不打开区域页。
  const failedCalls = []
  const failedOpened = []
  const failedTree = renderPanelSsr({
    state,
    act: async (type, payload) => { failedCalls.push({ type, ...payload }); return { ok: false } },
    onOpenRegion: id => failedOpened.push(id),
  })
  const failedButton = ssrFind(failedTree, node => node.props && node.props['data-fw'] === 'upgrade-ember-spring')[0]
  await failedButton.props.onClick()
  assert.equal(failedCalls.length, 1)
  assert.deepEqual(failedOpened, [], '购买失败不得打开区域页')

  // 只有 27 条（缺 1）时不显示购买按钮（锁定文案保留真实缺口 1），也没有可点的购买/打开路径。
  const short = createInitialState(PANEL_SSR_NOW)
  short.world.unlockedDestinations = ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape']
  short.world.purchasedUpgrades = ['windbell-valley', 'firefly-marsh', 'wickholm-cape']
  for (const item of DISCOVERIES.slice(0, 27)) short.world.discoveries[item.id] = { firstFoundAt: PANEL_SSR_NOW, lastFoundAt: PANEL_SSR_NOW, count: 1 }
  const shortTree = renderPanelSsr({ state: short, act, onOpenRegion: id => opened.push(id) })
  assert.equal(ssrFind(shortTree, node => node.props && node.props['data-fw'] === 'upgrade-ember-spring').length, 0)
  const shortRow = ssrFind(shortTree, node => node.props && node.props['data-fw'] === 'upgrade-row-ember-spring')[0]
  assert.ok(shortRow)
  assert.ok(JSON.stringify(shortRow).includes('1'), '锁定时应如实显示还缺 1 个发现')
})

// ---------------------------------------------------------------------------
// 2026-12-28 accepted review follow-up (N1-A / N2-A / N7-A / U1 / U2-A / U3-A / U4-A / U5-A)
// ---------------------------------------------------------------------------

test('U1 报告聚合：只计本轮事件，累计与首次稀有收割分开判断', () => {
  const events = [
    {
      type: 'focus',
      sessionId: 'focus-1',
      discoveries: [{ id: 'near-forest-01', isNew: true }, { id: 'near-forest-02', isNew: false }],
      harvestGold: 34,
      duplicateGold: 2,
      harvest: [{ cropId: 'rainbud', count: 1, gold: 34 }],
    },
    {
      type: 'harvest',
      harvestGold: 12,
      duplicateGold: 0,
      harvest: [{ cropId: 'sprout', count: 1, gold: 12 }],
    },
  ]
  assert.deepEqual(JSON.parse(JSON.stringify(T.reportRoundSummary(events))), {
    newDiscoveries: 1,
    harvestGold: 46,
    duplicateGold: 2,
    coins: 48,
  })
  assert.deepEqual(JSON.parse(JSON.stringify(T.reportRoundSummary([]))), { newDiscoveries: 0, harvestGold: 0, duplicateGold: 0, coins: 0 })
  assert.deepEqual(
    JSON.parse(JSON.stringify(T.reportRoundSummary([{ discoveries: [{ isNew: false }], harvestGold: 0, duplicateGold: 0 }]))),
    { newDiscoveries: 0, harvestGold: 0, duplicateGold: 0, coins: 0 },
  )

  const content = { crops: { sprout: { rarity: 'common' }, glowgrass: { rarity: 'rare' } } }
  const firstEvents = [{ type: 'focus', sessionId: 's1', harvest: [{ cropId: 'glowgrass' }] }]
  // The current focus is in history already; only older rare harvests suppress the one-time hint.
  assert.equal(T.reportIsFirstRareHarvest({ state: { history: [{ id: 's1', harvest: [] }] } }, firstEvents, content), true)
  assert.equal(T.reportIsFirstRareHarvest({
    state: { history: [{ id: 's1', harvest: [] }, { id: 's0', harvest: [{ cropId: 'glowgrass' }] }] },
  }, firstEvents, content), false)
  assert.equal(T.reportIsFirstRareHarvest({ state: { history: [] } }, [
    { type: 'harvest', harvest: [{ cropId: 'glowgrass' }] },
  ], content), true)
  assert.equal(T.reportIsFirstRareHarvest({ state: { history: [] } }, [
    { type: 'focus', sessionId: 's1', harvest: [{ cropId: 'sprout' }] },
  ], content), false)
})

test('U1 ReportModal：零回报不再夸成长；主按钮收下，自动休息时明确继续休息', () => {
  const now = PANEL_SSR_NOW
  const t = translateWith(T.zh)

  const zero = createInitialState(now)
  zero.onboardingDone = true
  startFocus(zero, now, { minutes: 25, destinationId: 'near-forest' })
  endFocusEarly(zero, now + 3000)
  let snapshot = getClientSnapshot(zero, now + 3000)
  let content = T.localizedContent(snapshot, 'zh')
  HOOK_RUNTIME.reset()
  let tree = HOOK_RUNTIME.render(TH.components.ReportModal, {
    snapshot, now: now + 3000, busy: false, onAccept: () => {}, onContinue: () => {}, t, content,
  })
  let footer = tree.props.footer
  const zeroAccept = ssrFind(footer, node => node.props && node.props['data-fw'] === 'report-accept')[0]
  const zeroContinue = ssrFind(footer, node => node.props && node.props['data-fw'] === 'report-continue')[0]
  const zeroJson = JSON.stringify(tree)
  assert.ok(zeroAccept)
  assert.ok(zeroContinue)
  assert.equal(zeroAccept.props.variant, 'primary')
  assert.equal(zeroContinue.props.variant, 'secondary')
  assert.equal(childNodes(footer).filter(node => node.props && node.props['data-fw']).map(node => node.props['data-fw']).join(','), 'report-continue,report-accept')
  assert.ok(zeroJson.includes(T.zh.reportSummaryNone))
  assert.ok(zeroJson.includes(t('reportJournalTotal', { found: 0 })))
  assert.equal(zeroJson.includes(T.zh.reportSummaryGrow), false)
  assert.equal(zeroJson.includes('小岛又长大了一点'), false)

  const complete = createInitialState(now)
  complete.onboardingDone = true
  startFocus(complete, now, { minutes: 25, destinationId: 'near-forest' })
  settle(complete, now + 25 * 60000)
  snapshot = getClientSnapshot(complete, now + 25 * 60000)
  content = T.localizedContent(snapshot, 'zh')
  HOOK_RUNTIME.reset()
  tree = HOOK_RUNTIME.render(TH.components.ReportModal, {
    snapshot, now: now + 25 * 60000, busy: false, onAccept: () => {}, onContinue: () => {}, t, content,
  })
  footer = tree.props.footer
  const restAccept = ssrFind(footer, node => node.props && node.props['data-fw'] === 'report-accept')[0]
  const restContinue = ssrFind(footer, node => node.props && node.props['data-fw'] === 'report-continue')[0]
  const completeJson = JSON.stringify(tree)
  assert.equal(restAccept.props.variant, 'primary')
  assert.equal(restContinue.props.variant, 'secondary')
  assert.ok(JSON.stringify(restAccept).includes(T.zh.reportAcceptRest))
  assert.ok(JSON.stringify(restContinue).includes(T.zh.reportContinueBreak))
  assert.match(completeJson, /新发现 [12] 条/)
  assert.ok(completeJson.includes(t('reportSummaryCoins', { gold: 48 })))
  assert.ok(completeJson.includes(t('reportJournalTotal', { found: snapshot.derived.uniqueDiscoveries })))
  assert.equal(completeJson.includes(T.zh.reportSummaryNone), false)
})

test('N1-A 购买后种子预览文案与触发条件', () => {
  const t = translateWith(T.zh)
  assert.deepEqual(
    JSON.parse(JSON.stringify(T.seedPreviewCopy({ enabled: true, count: 2, costGold: 10, skippedCount: 2, coinsAfter: 4 }, t))),
    ['自动补种将用 10 金币种下 2 块地', '另有 2 块地会暂时空着'],
  )
  assert.deepEqual(
    JSON.parse(JSON.stringify(T.seedPreviewCopy({ enabled: true, count: 2, costGold: 10, skippedCount: 0, coinsAfter: 20 }, t))),
    ['自动补种将用 10 金币种下 2 块地'],
  )
  assert.deepEqual(
    JSON.parse(JSON.stringify(T.seedPreviewCopy({ enabled: false, count: 0, costGold: 0, skippedCount: 0, coinsAfter: 20 }, t))),
    [T.zh.upgradeSeedAfterOff],
  )
  assert.deepEqual(
    JSON.parse(JSON.stringify(T.seedPreviewCopy({ enabled: true, count: 0, costGold: 0, skippedCount: 0, coinsAfter: 20 }, t))),
    [T.zh.upgradeSeedAfterNone],
  )
  assert.equal(T.needsSeedPurchaseConfirm({ enabled: true, count: 0, costGold: 0, skippedCount: 4 }), true)
  assert.equal(T.needsSeedPurchaseConfirm({ enabled: true, count: 4, costGold: 20, skippedCount: 0 }), false)
  assert.equal(T.needsSeedPurchaseConfirm({ enabled: false, count: 0, costGold: 0, skippedCount: 4 }), false)
})

test('N1-A Panel：会留下种金缺口时先确认；无缺口仍直接购买；grounded seed preview blocks no state', async () => {
  const state = createInitialState(PANEL_SSR_NOW)
  state.world.unlockedCrops = ['sprout', 'gold']
  for (let index = 0; index < 4; index += 1) {
    state.world.plots[index] = { cropId: null, growthMs: 0, lastCropId: 'sprout' }
  }
  const calls = []
  const confirmations = []
  const purchased = []
  const tree = renderPanelSsr({
    state,
    coins: 120,
    plotCount: 4,
    act: async (type, payload) => { calls.push({ type, ...payload }); return { ok: true } },
    extraProps: {
      onOpenUpgradeConfirm: (upgradeId, trigger) => confirmations.push({ upgradeId, trigger }),
      onUpgradePurchased: upgrade => purchased.push(upgrade.id),
    },
  })
  const starButton = ssrFind(tree, node => node.props && node.props['data-fw'] === 'upgrade-star')[0]
  assert.ok(starButton)
  const trigger = { fake: 'star-button' }
  await starButton.props.onClick({ currentTarget: trigger })
  assert.equal(calls.length, 0, '有种子缺口时点击购买按钮不应直接调用 buyUpgrade')
  assert.equal(confirmations.length, 1)
  assert.equal(confirmations[0].upgradeId, 'star')
  assert.equal(confirmations[0].trigger, trigger)
  assert.equal(purchased.length, 0)

  const safeState = createInitialState(PANEL_SSR_NOW)
  safeState.world.unlockedCrops = ['sprout', 'gold']
  for (let index = 0; index < 4; index += 1) {
    safeState.world.plots[index] = { cropId: null, growthMs: 0, lastCropId: 'sprout' }
  }
  const safeCalls = []
  const safePurchased = []
  const safeTree = renderPanelSsr({
    state: safeState,
    coins: 500,
    plotCount: 4,
    act: async (type, payload) => { safeCalls.push({ type, ...payload }); return { ok: true } },
    extraProps: { onUpgradePurchased: upgrade => safePurchased.push(upgrade.id) },
  })
  const safeButton = ssrFind(safeTree, node => node.props && node.props['data-fw'] === 'upgrade-star')[0]
  await safeButton.props.onClick({ currentTarget: {} })
  assert.deepEqual(safeCalls, [{ type: 'buyUpgrade', upgradeId: 'star' }])
  assert.deepEqual(safePurchased, ['star'])
})

test('N2-A Panel：解锁提示、稀有续种提示、种到空地按钮与一键改种只复用 plant 动作', async () => {
  const state = createInitialState(PANEL_SSR_NOW)
  state.world.unlockedCrops = ['sprout', 'gold', 'star', 'glowgrass']
  state.world.purchasedUpgrades = ['star', 'glowgrass']
  for (let index = 0; index < 4; index += 1) {
    state.world.plots[index] = { cropId: null, growthMs: 0, lastCropId: null }
  }
  const calls = []
  let dismissed = 0
  const tree = renderPanelSsr({
    state,
    coins: 100,
    plotCount: 4,
    act: async (type, payload) => { calls.push({ type, ...payload }); return { ok: true } },
    extraProps: {
      cropUnlockNotice: { upgradeId: 'star', cropId: 'star' },
      onDismissCropUnlock: () => { dismissed += 1 },
    },
  })
  const notice = ssrFind(tree, node => node.props && node.props['data-fw'] === 'crop-unlock-notice')
  assert.equal(notice.length, 1)
  assert.ok(JSON.stringify(notice[0]).includes('「星蓝花」已解锁'))
  const plantButton = ssrFind(tree, node => node.props && node.props['data-fw'] === 'plant-crop-star')[0]
  assert.ok(plantButton, '已解锁作物行应有「去种下」入口')
  assert.equal(plantButton.props.disabled, false)
  assert.ok(JSON.stringify(tree).includes(T.zh.plantToEmptyMeta.replace('{count}', '4').replace('{cost}', '96')))
  await plantButton.props.onClick()
  assert.deepEqual(calls, [
    { type: 'plant', plotIndex: 0, cropId: 'star' },
    { type: 'plant', plotIndex: 1, cropId: 'star' },
    { type: 'plant', plotIndex: 2, cropId: 'star' },
    { type: 'plant', plotIndex: 3, cropId: 'star' },
  ])
  assert.equal(dismissed, 1)
  assert.equal(calls.some(item => item.type === 'buyUpgrade'), false)

  const rareTree = renderPanelSsr({
    state: {
      ...structuredClone(state),
      world: { ...structuredClone(state.world), unlockedCrops: [...state.world.unlockedCrops], purchasedUpgrades: ['glowgrass'] },
    },
    coins: 1000,
    plotCount: 4,
    extraProps: { cropUnlockNotice: { upgradeId: 'glowgrass', cropId: 'glowgrass' } },
  })
  const rareNotice = ssrFind(rareTree, node => node.props && node.props['data-fw'] === 'crop-unlock-notice')[0]
  assert.ok(rareNotice)
  assert.ok(JSON.stringify(rareNotice).includes(T.zh.cropUnlockNoticeRare))
})

test('U5-A 成长卡：具体前置名、解锁回报与适配标签；雨前笋排在星蓝花之后', () => {
  const t = translateWith(T.zh)
  const snapshot = getClientSnapshot(createInitialState(PANEL_SSR_NOW), PANEL_SSR_NOW)
  const zhContent = T.localizedContent(snapshot, 'zh')
  const enContent = T.localizedContent(snapshot, 'en')
  const rainbudBenefit = T.upgradeBenefitCopy({ kind: 'crop', cropId: 'rainbud' }, t, zhContent)
  assert.ok(rainbudBenefit.includes('解锁后：雨前笋'))
  assert.ok(rainbudBenefit.includes('15 生长分钟'))
  assert.ok(rainbudBenefit.includes('种子 10 → 收成 34 金币'))
  assert.ok(rainbudBenefit.includes(T.zh.cropRoleRainbud))
  const glowBenefit = T.upgradeBenefitCopy({ kind: 'crop', cropId: 'glowgrass' }, t, zhContent)
  assert.ok(glowBenefit.includes('35 分钟低于山莓'))
  assert.ok(glowBenefit.includes('默认不自动续种'))
  const enBenefit = T.upgradeBenefitCopy({ kind: 'crop', cropId: 'rainbud' }, translateWith(T.en), enContent)
  assert.ok(enBenefit.includes('best fit for 15-minute focus'))
  assert.ok(enBenefit.includes('seed 10 → harvest 34 coins'))
  assert.equal(T.upgradeBenefitCopy({ kind: 'destination', id: 'ember-spring' }, t, zhContent), '')

  const multiContent = {
    upgrades: { radish: { name: '白露萝种子' }, berry: { name: '山莓种子' } },
    discoveryById: { 'windbell-valley-07': { title: '夜光种子' } },
  }
  const glowUpgrade = {
    id: 'glowgrass', kind: 'crop', costGold: 260,
    requires: ['radish', 'berry'],
    requiresDiscoveryId: 'windbell-valley-07',
    owned: false, reason: 'prerequisite',
  }
  const prereq = T.upgradeRequirementCopy(glowUpgrade, { world: { discoveries: {} } }, t, multiContent)
  assert.equal(prereq.meta, '先解锁「白露萝种子、山莓种子」')
  assert.equal(prereq.extraMeta, '需要稀有发现「夜光种子」')
  assert.equal(prereq.lockedText, '前置未满足')

  const tree = renderPanelSsr({})
  const rainRow = ssrFind(tree, node => node.props && node.props['data-fw'] === 'upgrade-row-rainbud')[0]
  assert.ok(rainRow)
  const serialized = JSON.stringify(rainRow)
  assert.ok(serialized.includes('upgrade-benefit-rainbud'))
  assert.ok(serialized.includes('先解锁「星蓝花种子」'))
  assert.ok(serialized.includes('解锁后：雨前笋'))
  assert.equal(serialized.includes('先完成前面的解锁'), false)
})

test('N7-A 开始帮助与田地提示：准确说明 1x/0.25x、跨轮、结算与不自动补种', () => {
  const t = translateWith(T.zh)
  const state = createInitialState(PANEL_SSR_NOW)
  state.onboardingDone = true
  const snapshot = getClientSnapshot(state, PANEL_SSR_NOW)
  const content = T.localizedContent(snapshot, 'zh')
  HOOK_RUNTIME.reset()
  const startTree = HOOK_RUNTIME.render(TH.components.StartSheet, {
    snapshot, busy: false, onStart: () => {}, onClose: () => {}, t, content, lang: 'zh', useSessions: undefined,
  })
  const help = ssrFind(startTree, node => node.props && node.props['data-fw'] === 'growth-help')[0]
  assert.ok(help, '开始面板应有可展开的生长帮助')
  const helpJson = JSON.stringify(help)
  assert.ok(helpJson.includes(T.zh.growthHelpTitle))
  assert.ok(helpJson.includes('1/4 速度'))
  assert.ok(helpJson.includes('8 小时'))
  assert.ok(helpJson.includes('不会自动补种'))
  assert.ok(helpJson.includes('Flowtime 没有终点'))
  assert.equal(helpJson.includes('累计专注分钟'), false, '休息/闲置也计入，不能简化成累计专注分钟')

  const panelTree = renderPanelSsr({})
  const fieldHint = ssrFind(panelTree, node => node.props && node.props['data-fw'] === 'fields-growth-hint')[0]
  assert.ok(fieldHint)
  const fieldJson = JSON.stringify(fieldHint)
  assert.ok(fieldJson.includes('1/4 速度'))
  assert.ok(fieldJson.includes('未成熟进度保留'))
})

test('U2-A 通知权限：状态辅助纯函数；开始专注路径不再请求权限', () => {
  assert.equal(T.notificationPermissionState(null), 'unsupported')
  assert.equal(T.notificationPermissionState({ permission: 'default' }), 'default')
  assert.equal(T.notificationPermissionState({ permission: 'granted' }), 'granted')
  assert.equal(T.notificationPermissionState({ permission: 'denied' }), 'denied')
  assert.equal(T.notificationPermissionState({ permission: 'weird' }), 'unsupported')
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.equal(source.includes('notifyIfNeeded'), false)
  assert.equal((source.match(/Notification\.requestPermission\(\)/g) || []).length, 1, '只保留设置里显式的权限请求入口')
  const quickStart = source.slice(source.indexOf('const quickStart ='), source.indexOf('const openPanel ='))
  const handleStart = source.slice(source.indexOf('const handleStart ='), source.indexOf('const acceptReport ='))
  assert.equal(quickStart.includes('requestNotifyPermission'), false)
  assert.equal(quickStart.includes('Notification.'), false)
  assert.equal(handleStart.includes('requestNotifyPermission'), false)
  assert.equal(handleStart.includes('Notification.'), false)
  assert.match(T.zh.notifyHint, /只有在这里点/)
  assert.match(T.en.notifyHint, /only when you choose/)
  assert.equal(T.zh.errNotifyAutoOff, undefined)
})

test('U3-A/U4-A CSS 合同：对比度、X 级联、焦点环、两行作物名和稳定面板高度', () => {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(source.includes('body[data-ds-dark-theme] .fw-root'))
  assert.ok(source.includes('--fw-ink-success: #166534'))
  assert.ok(source.includes('--fw-ink-success: #d1fae5'))
  assert.ok(source.includes('.fw-icon-btn.fw-panel-close { color: #3e372c;'))
  assert.equal(source.includes('.fw-plot.is-board:focus-visible { outline-color: #fff; }'), false)
  assert.match(source, /\.fw-plot\.is-board:focus-visible \{ outline-color: var\(--dsw-alias-brand-primary/)
  assert.match(source, /\.fw-plot-name \{[^}]*white-space: normal;[^}]*text-overflow: clip;/)
  assert.match(source, /\.fw-panel \{[^}]*height: calc\(100dvh - 36px\);/s)
  assert.match(source, /@media \(max-width: 360px\)[\s\S]*?\.fw-season-chip \{ left: auto; right: 56px;/)
  assert.match(source, /@media \(max-width: 360px\)[\s\S]*?\.fw-helper-role \{ bottom: 42px;/)
})

// ---------------------------------------------------------------------------
// 3D-05 UI + music integration (locked copy, 12-card regions, journal/growth,
// music settings + playback hooks; no browser/DOM)
// ---------------------------------------------------------------------------

const SALTMIRROR_COPY_ZH = {
  journalCompleteSaltmirrorFlatsEyebrow: '盐镜原留页',
  journalCompleteSaltmirrorFlats: '盐镜原的白天很亮，亮得把天放到了脚下。我记得盐壳上细小的盐花，记得正午那一道跟着翼尖走的淡影，也记得旧木耙在盐垄上留下的整齐纹路；风来时，盐粒滚成白浪，雨停后，一洼一洼的水把天收拢又散开。走到镜的边，我才看见水上只有自己的那盏灯，碎在涟漪里，又慢慢拢回来。这片原上没有人等我，也没有谁跟着我；天在上面，也在下面，我只管慢慢飞过去，把这一片白留在页间。',
  journalCompleteSaltmirrorFlatsSign: '——云舟',
  regionUnlockSaltmirrorFlatsTitle: '盐上有天',
  regionUnlockSaltmirrorFlats: '雨停不久，云舟飞过一道低矮的盐脊，前方的地面忽然亮了起来。起初它以为是贴着地平线的薄云，飞近些才看清，那是一大片盐壳，壳上积着浅浅一层水，把整片天安安稳稳地接住了。盐壳之间有一线亮光，顺着地势一直铺向远处。云舟放低灯笼，让自己飞得慢一点，贴着这道亮光往里飞；水里的天光跟着它往前移，白盐在身下一点点展开，像另一片刚被雨洗过的天空。',
  regionSceneAltSaltmirrorFlats: '雨后的盐镜原：浅水铺在白色盐壳上，把天光与云影收在脚下，左前方搁着一把旧木耙，近处结着细小的盐花。',
  whaleAltSaltmirror: '云舟低低掠过盐镜原，一侧云翼轻轻压低，灯笼垂向水面，灯光落在涟漪里，碎成几瓣。',
}

const SALTMIRROR_COPY_EN = {
  journalCompleteSaltmirrorFlatsEyebrow: 'A page kept from Saltmirror Flats',
  journalCompleteSaltmirrorFlats: 'At Saltmirror Flats the day is so bright that the sky is laid underfoot. I remember the tiny salt flowers on the crust, the pale shadow that kept pace with my wing tip at noon, and the neat lines the old wooden rake left along the salt rows; when the wind came, the grains rolled into white waves, and when the rain stopped, the shallow pools gathered the sky and let it go again. Only at the mirror’s edge did I see that the water held nothing but my own lantern, broken across the ripples and slowly closing back together. On this flat no one waits for me, and no one follows me; the sky is above, and the sky is below, and I have only to fly on slowly and keep this whiteness between these pages.',
  journalCompleteSaltmirrorFlatsSign: '— Yunzhou',
  regionUnlockSaltmirrorFlatsTitle: 'The Sky on the Salt',
  regionUnlockSaltmirrorFlats: 'Not long after the rain, Yunzhou flew over a low salt ridge, and the ground ahead suddenly brightened. At first it took the white for thin cloud lying along the horizon; closer, it saw a wide salt crust with a shallow film of water resting on it, holding the whole sky steady. A thin line of light ran along the salt, following the land’s contours into the distance. Yunzhou lowered its lantern, slowed its flight, and followed that line inward; the daylight in the water moved forward with it, and the white salt spread out below like another sky fresh from the rain.',
  regionSceneAltSaltmirrorFlats: 'Saltmirror Flats after rain: shallow water over a white salt crust holds the daylight and clouds beneath, an old wooden rake lies at the front left, and tiny salt flowers have formed nearby.',
  whaleAltSaltmirror: 'Yunzhou skims low over Saltmirror Flats, one cloud wing dipped, lantern lowered toward the water, its light breaking into petals across the ripples.',
}

const HIGHMOOR_COPY_ZH = {
  journalCompleteHighmoorEyebrow: '云上坪留页',
  journalCompleteHighmoor: '云上坪的风从更高处来，也更干净。穿过一层层云阶时，翼尖的水珠被吹干了；雨落在身下，云瀑在崖沿缓缓垂落。我记得石台上短暂的停歇，记得小湖里只盛着一小片天，记得一颗星先亮起来，也记得云缝底下那片深蓝里，小岛只亮着一点灯。从这么高的地方看，来处小了，却没有变远。等我看够了，就顺着风回去；天色还早，云还在，起飞时，翅膀上的风会和来时一样清。',
  journalCompleteHighmoorSign: '——云舟',
  regionUnlockHighmoorTitle: '晴在云上',
  regionUnlockHighmoor: '云舟往高处飞的那天，低处的雨云正一层层堆起来，一直铺到天边，云底还垂着雨丝。它钻过最下面一层湿云，翼尖挂满水珠，鼻尖全是雨的气味；越往上，风越干，湿意慢慢退尽。四周的云一团叠着一团，像被风随手堆起的阶；等最后一片云从身下退开，前面露出一片从没到过的高坪：草色很深，崖沿的云正缓缓往下淌，连空气都透着蓝。',
  regionSceneAltHighmoor: '云层之上的高坪：草甸贴着崖沿，云瀑缓缓垂进云海，高处亮着一颗星，极远的蓝里只有一粒岛影和一点灯。',
  whaleAltHighmoor: '云舟停在崖沿，云翼松松收拢，身子微微偏向远方的家岛，星灯低低亮着，云从身下流过。',
}

const HIGHMOOR_COPY_EN = {
  journalCompleteHighmoorEyebrow: 'A page kept from Highmoor',
  journalCompleteHighmoor: 'The wind on Highmoor comes from higher up than elsewhere, and it is cleaner. When I passed through the steps of cloud, the water beads on my wing tips dried in the air; the rain fell below me, and the cloudfall slipped slowly over the cliff edge. I remember the short rest on the stone shelf, the small tarn that held only a patch of sky, the star that came out first, and, far down in the blue beneath a seam of cloud, the small island with its single light. Seen from so high, the place I came from looks smaller, but has not grown farther away. When I have looked my fill, I will follow the wind home. It is still early; the clouds are still here; and when I take off, the wind on my wings will be as clear as on the way up.',
  journalCompleteHighmoorSign: '— Yunzhou',
  regionUnlockHighmoorTitle: 'Clear Above the Clouds',
  regionUnlockHighmoor: 'The day Yunzhou flew upward, rain clouds were piling up around it, layer upon layer, all the way to the horizon, with rain still trailing from their bases. It slipped through the lowest layer of wet cloud, beads of water hanging from its wing tips and the smell of rain filling its nose; higher up, the wind grew drier, and the wetness faded away. The cloud banks around it lay heaped in tiers, like steps the wind had piled up in passing; when the last layer slipped away beneath it, a high moor it had never visited came into view ahead: deep green grass, cloud flowing slowly over the cliff edge, and the very air held a hint of blue.',
  regionSceneAltHighmoor: 'A high moor above the clouds: grass along the cliff edge, a cloudfall spilling slowly into the cloud sea, one star bright overhead, and, far off in the blue, a tiny island shadow with a single light.',
  whaleAltHighmoor: 'Yunzhou resting at the cliff edge, cloud wings loosely folded, body turned a little toward the distant home island, star lantern glowing low, clouds streaming beneath.',
}

const MUSIC_COPY_ZH = {
  musicTitle: '音乐',
  musicHint: '本地原创的离线循环；只有点“播放”才会出声，播放中切换曲目会直接换播，切到“关闭”会立即停止。可与环境音同时播放，音量各自独立。',
  musicTracksAria: '音乐曲目',
  musicOff: '关闭',
  musicSaltmirror: '盐镜原',
  musicHighmoor: '云上坪',
  musicGroupAmbient: '环境音乐',
  musicBetweenPages: '纸页之间',
  musicEveningLamp: '晚灯',
  musicGroupLight: '轻音乐',
  musicVolumeLabel: '音乐音量',
  musicPlay: '播放',
  musicStop: '停止',
  musicPlayAria: '播放所选音乐',
  musicStopAria: '停止音乐',
  musicPlaying: '正在播放：{track}',
  musicStopped: '已停止 · 已选：{track}',
  musicOffState: '音乐已关闭',
  musicStarting: '正在准备：{track}…',
  errMusicPlay: '音乐没有播放成功，已停止。可以稍后再试。',
}

const MUSIC_COPY_EN = {
  musicTitle: 'Music',
  musicHint: 'Original offline loops. Nothing plays until you press Play; switching tracks while playing changes right away, and choosing Off stops at once. Music and ambient sound can play together, each with its own volume.',
  musicTracksAria: 'Music tracks',
  musicOff: 'Off',
  musicSaltmirror: 'Saltmirror Flats',
  musicHighmoor: 'Highmoor',
  musicGroupAmbient: 'Ambient music',
  musicBetweenPages: 'Between Pages',
  musicEveningLamp: 'Evening Lamp',
  musicGroupLight: 'Light music',
  musicVolumeLabel: 'Music volume',
  musicPlay: 'Play',
  musicStop: 'Stop',
  musicPlayAria: 'Play the selected music track',
  musicStopAria: 'Stop music',
  musicPlaying: 'Now playing: {track}',
  musicStopped: 'Stopped · selected: {track}',
  musicOffState: 'Music is off',
  musicStarting: 'Starting: {track}…',
  errMusicPlay: 'The music track couldn’t play and has been stopped. Try again in a moment.',
}

function ssrText(node) {
  if (node == null || node === false || node === true) return ''
  if (Array.isArray(node)) return node.map(ssrText).join('')
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (typeof node !== 'object') return ''
  return ssrText(node.children)
}

function ssrOne(root, predicate, label) {
  const hits = ssrFind(root, predicate)
  assert.equal(hits.length, 1, `应恰有一个：${label}`)
  return hits[0]
}

function localizedFullContent(lang = 'zh') {
  return T.localizedContent({
    content: {
      crops: CROPS, cropOrder: CROP_ORDER,
      destinations: DESTINATIONS, destinationOrder: DESTINATION_ORDER,
      companions: COMPANIONS, upgrades: UPGRADES,
      discoveries: DISCOVERIES, en: EN_CONTENT,
    },
  }, lang)
}

function foundStateFor(ids) {
  return { world: { discoveries: Object.fromEntries(ids.map(id => [id, { count: 1 }])) } }
}

function openPanelTab(tree, tabFw) {
  const tab = ssrFind(tree, node => node.props && node.props['data-fw'] === tabFw)[0]
  assert.ok(tab, `应有页签：${tabFw}`)
  tab.props.onClick()
  return HOOK_RUNTIME.render(TH.components.Panel, LAST_PANEL_SSR_PROPS)
}

function renderPanelSettings(options = {}) {
  return openPanelTab(renderPanelSsr(options), 'tab-settings')
}

function makeLoopSpy({ playing = null, pending = null } = {}) {
  const calls = { play: [], stop: 0, setVolume: [] }
  return {
    playing,
    pending,
    calls,
    play(track) { calls.play.push(track) },
    stop() { calls.stop += 1 },
    setVolume(value) { calls.setVolume.push(value) },
  }
}

function recordAction(calls) {
  return async (type, payload = {}) => {
    calls.push(JSON.parse(JSON.stringify({ type, ...payload })))
    return { ok: true }
  }
}

function sourceBetween(source, startMarker, endMarker, label) {
  const from = source.indexOf(startMarker)
  assert.ok(from >= 0, `${label} 缺失起点：${startMarker}`)
  const to = source.indexOf(endMarker, from + startMarker.length)
  assert.ok(to > from, `${label} 缺失终点：${endMarker}`)
  return source.slice(from, to)
}

function panelMusicState({ track = 'off', volume = 0.25 } = {}) {
  const state = createInitialState(PANEL_SSR_NOW)
  state.onboardingDone = true
  state.settings.musicTrack = track
  state.settings.musicVolume = volume
  return state
}

function musicBlockOf(tree) {
  return ssrOne(tree, node => node.props && node.props['data-fw'] === 'music-block', '音乐块')
}

function musicChip(block, name) {
  return ssrOne(block, node => node.props && node.props['data-fw'] === name, name)
}

const NEW_REGION_CASES = [
  {
    id: 'saltmirror-flats',
    nameZh: '盐镜原',
    nameEn: 'Saltmirror Flats',
    sceneArt: 'region-saltmirror-flats.svg',
    whaleArt: 'whale-saltmirror.svg',
    whalePose: 'saltmirror',
    artPrefix: 'discovery-saltmirror-',
    zhCopy: SALTMIRROR_COPY_ZH,
    enCopy: SALTMIRROR_COPY_EN,
    unlockTitleZh: '盐上有天',
    unlockTitleEn: 'The Sky on the Salt',
    eyebrowZh: '盐镜原留页',
    eyebrowEn: 'A page kept from Saltmirror Flats',
    signZh: '——云舟',
    signEn: '— Yunzhou',
    bodyProbeZh: '盐镜原的白天很亮，亮得把天放到了脚下。',
    bodyProbeEn: 'At Saltmirror Flats the day is so bright that the sky is laid underfoot.',
    keys: {
      title: 'regionUnlockSaltmirrorFlatsTitle',
      narrative: 'regionUnlockSaltmirrorFlats',
      sceneAlt: 'regionSceneAltSaltmirrorFlats',
      whaleAlt: 'whaleAltSaltmirror',
      eyebrow: 'journalCompleteSaltmirrorFlatsEyebrow',
      body: 'journalCompleteSaltmirrorFlats',
      sign: 'journalCompleteSaltmirrorFlatsSign',
    },
  },
  {
    id: 'highmoor',
    nameZh: '云上坪',
    nameEn: 'Highmoor',
    sceneArt: 'region-highmoor.svg',
    whaleArt: 'whale-highmoor.svg',
    whalePose: 'highmoor',
    artPrefix: 'discovery-highmoor-',
    zhCopy: HIGHMOOR_COPY_ZH,
    enCopy: HIGHMOOR_COPY_EN,
    unlockTitleZh: '晴在云上',
    unlockTitleEn: 'Clear Above the Clouds',
    eyebrowZh: '云上坪留页',
    eyebrowEn: 'A page kept from Highmoor',
    signZh: '——云舟',
    signEn: '— Yunzhou',
    bodyProbeZh: '云上坪的风从更高处来，也更干净。',
    bodyProbeEn: 'The wind on Highmoor comes from higher up than elsewhere, and it is cleaner.',
    keys: {
      title: 'regionUnlockHighmoorTitle',
      narrative: 'regionUnlockHighmoor',
      sceneAlt: 'regionSceneAltHighmoor',
      whaleAlt: 'whaleAltHighmoor',
      eyebrow: 'journalCompleteHighmoorEyebrow',
      body: 'journalCompleteHighmoor',
      sign: 'journalCompleteHighmoorSign',
    },
  },
]

function assertNewRegionPage(caseDef) {
  const { id, nameZh, nameEn, sceneArt, whaleArt, whalePose, artPrefix, zhCopy, enCopy, keys } = caseDef
  const noop = () => {}
  const zhContent = localizedFullContent('zh')
  const enContent = localizedFullContent('en')
  const ids = Array.from({ length: 12 }, (_, index) => `${id}-${String(index + 1).padStart(2, '0')}`)
  const arts = ids.map((_, index) => `${artPrefix}${String(index + 1).padStart(2, '0')}.svg`)
  const zhItems = zhContent.discoveries.filter(item => item.destinationId === id)
  assert.equal(zhItems.length, 12)
  assert.deepEqual(zhItems.map(item => item.id), ids)
  const forbidden = /\bAxi\b|Wickholm|whale-hail|whale-ember|whale-idle|region-keeper|\bkeepers?\b|lighthouse|12\/12|阿汐|守灯|灯塔/i
  const langs = [
    { scope: 'zh', content: zhContent, t: translateWith(T.zh), name: nameZh, copy: zhCopy, eyebrow: caseDef.eyebrowZh, title: caseDef.unlockTitleZh, sign: caseDef.signZh, bodyProbe: caseDef.bodyProbeZh },
    { scope: 'en', content: enContent, t: translateWith(T.en), name: nameEn, copy: enCopy, eyebrow: caseDef.eyebrowEn, title: caseDef.unlockTitleEn, sign: caseDef.signEn, bodyProbe: caseDef.bodyProbeEn },
  ]
  for (const { scope, content, t, name, copy, eyebrow, title, sign, bodyProbe } of langs) {
    assert.equal(content.destinations[id].name, name, `${scope} 目的地名称`)
    assert.equal(content.destinations[id].art, sceneArt, `${scope} 目的地插画`)
    assert.equal(content.discoveries.filter(item => item.destinationId === id).length, 12, `${scope} 应保留 12 条发现`)
    const last = content.discoveryById[ids[11]]
    assert.equal(last.art, arts[11], `${scope} 发现插画应透传`)
    assert.equal(last.companionId, undefined, `${scope} 新发现不应带 companionId`)

    // 0 found: empty state instead of a list or completion.
    const emptyTree = TR.components.RegionPageModal({ destinationId: id, content, state: { world: { discoveries: {} } }, t, onClose: noop })
    assert.ok(emptyTree, `${scope}/${id} 应有区域页`)
    assert.equal(emptyTree.props.title, name)
    assert.equal(emptyTree.props.eyebrow, t('regionPageEyebrow'))
    assert.equal(emptyTree.props.eyebrow, scope === 'zh' ? '手记里的新地方' : 'A new place in the journal')
    assert.equal(emptyTree.props.labelledBy, 'fw-region-title')
    const emptyKids = childNodes(emptyTree)
    assert.equal(emptyKids.length, 3, `${scope}/${id} 0 张时：场景、解锁、空态`)
    const [stage, unlock, tail] = emptyKids
    assert.equal(stage.props.className, 'fw-region-stage')
    const stageKids = childNodes(stage)
    assert.equal(stageKids.length, 2, `${scope}/${id} 场景与到达鲸鱼应叠放`)
    const [scene, whale] = stageKids
    assert.equal(scene.props.name, sceneArt)
    assert.equal(scene.props.alt, copy[keys.sceneAlt], `${scope} 场景 alt 应使用本区定稿`)
    assert.equal(scene.props['data-fw'], 'region-scene')
    assert.equal(whale.props.name, whaleArt)
    assert.equal(whale.props.alt, copy[keys.whaleAlt], `${scope} 鲸鱼 alt 应使用本区定稿`)
    assert.equal(whale.props.className, 'fw-region-whale')
    assert.equal(whale.props['data-fw'], 'region-whale')
    assert.equal(whale.props['data-whale-pose'], whalePose)
    assert.equal(unlock.children[0].type, 'h3')
    assert.equal(unlock.children[0].children[0], copy[keys.title])
    assert.equal(unlock.children[0].children[0], title)
    assert.equal(unlock.children[1].props.className, 'fw-region-narrative')
    assert.equal(unlock.children[1].children[0], copy[keys.narrative])
    assert.equal(tail.props['data-fw'], 'region-empty')
    assert.ok(ssrText(tail).includes(t('journalEmptyUnlocked')))
    assert.equal(ssrFind(emptyTree, node => node.props && node.props['data-fw'] === 'region-keeper').length, 0)
    assert.equal(emptyKids.some(node => node.props && node.props.className === 'fw-region-keeper'), false)
    assert.equal(forbidden.test(JSON.stringify(emptyTree)), false, `${scope}/${id} 不得出现旧区/守灯/whale-hail 等字样`)

    // 11 found: no completion keepsake, 11 cards.
    const elevenTree = TR.components.RegionPageModal({ destinationId: id, content, state: foundStateFor(ids.slice(0, 11)), t, onClose: noop })
    const elevenKids = childNodes(elevenTree)
    assert.equal(elevenKids.length, 3, `${scope}/${id} 11 张时不应出现留页`)
    assert.equal(ssrFind(elevenTree, node => node.props && node.props['data-fw'] === 'region-complete').length, 0, `${scope}/${id} 11/12 不应完成`)
    assert.equal(ssrFind(elevenTree, node => node.props && node.props['data-fw'] === 'region-empty').length, 0)
    const elevenList = elevenKids[2]
    assert.equal(elevenList.props.className, 'fw-region-list')
    const elevenCards = childNodes(elevenList)
    assert.equal(elevenCards.length, 11)
    assert.equal(elevenCards.every(card => card.type === TR.components.DiscoveryCard), true)
    assert.equal(elevenCards[0].props.discovery.art, arts[0])
    assert.equal(elevenCards[10].props.discovery.art, arts[10])
    assert.equal(JSON.stringify(elevenTree).includes('12/12'), false)

    // 12 found: completion keepsake before the 12 cards, exact eyebrow/body/sign.
    const doneTree = TR.components.RegionPageModal({ destinationId: id, content, state: foundStateFor(ids), t, onClose: noop })
    const doneKids = childNodes(doneTree)
    assert.equal(doneKids.length, 4, `${scope}/${id} 12/12 时：场景、解锁、留页、12 张发现`)
    const completes = ssrFind(doneTree, node => node.props && node.props['data-fw'] === 'region-complete')
    assert.equal(completes.length, 1)
    const keepsake = completes[0]
    assert.equal(doneKids[2], keepsake, `${scope}/${id} 留页应位于发现列表之前`)
    assert.equal(keepsake.props.className, 'fw-journal-keepsake fw-region-keepsake')
    assert.equal(keepsake.children[0].children[0], copy[keys.eyebrow])
    assert.equal(keepsake.children[0].children[0], eyebrow)
    assert.equal(keepsake.children[1].children[0], copy[keys.body])
    assert.ok(keepsake.children[1].children[0].includes(bodyProbe))
    assert.equal(keepsake.children[2].props.className, 'fw-journal-keepsake-sign')
    assert.equal(keepsake.children[2].children[0], copy[keys.sign])
    assert.equal(keepsake.children[2].children[0], sign)
    const doneList = doneKids[3]
    assert.equal(doneList.props.className, 'fw-region-list')
    const cards = childNodes(doneList)
    assert.equal(cards.length, 12)
    assert.equal(cards.every(card => card.type === TR.components.DiscoveryCard), true)
    assert.deepEqual(cards.map(card => card.props.discovery.id), ids)
    assert.deepEqual(cards.map(card => card.props.discovery.art), arts)
    assert.equal(cards[0].props.discovery.art, arts[0])
    assert.equal(cards[11].props.discovery.art, arts[11])
    const doneJson = JSON.stringify(doneTree)
    assert.equal(doneJson.includes('12/12'), false, `${scope}/${id} 不应显示 12/12 计数`)
    assert.equal(/\bAxi\b/i.test(doneJson), false)
    assert.equal(/Wickholm/i.test(doneJson), false)
    assert.equal(/whale-hail|whale-ember|whale-idle|region-keeper/i.test(doneJson), false)
    assert.equal(/阿汐|守灯|灯塔/.test(doneJson), false)
    assert.equal(/lighthouse|\bkeepers?\b/i.test(doneJson), false)
  }

  // Fail closed: invalid/missing scene art, art-only unknown, and old three regions → no page.
  const zhT = translateWith(T.zh)
  const badScene = {
    ...zhContent,
    destinations: { ...zhContent.destinations, [id]: { ...zhContent.destinations[id], art: '../bad.svg' } },
  }
  assert.equal(TR.components.RegionPageModal({ destinationId: id, content: badScene, state: { world: { discoveries: {} } }, t: zhT, onClose: noop }), null, `${id} 非法场景 art 应 fail closed`)
  assert.equal(T.regionPageAvailable(badScene.destinations[id]), false)
  const missingScene = {
    ...zhContent,
    destinations: { ...zhContent.destinations, [id]: { ...zhContent.destinations[id], art: undefined } },
  }
  assert.equal(TR.components.RegionPageModal({ destinationId: id, content: missingScene, state: { world: { discoveries: {} } }, t: zhT, onClose: noop }), null, `${id} 缺失场景 art 应 fail closed`)
  const artOnly = {
    destinations: { unknown: { id: 'unknown', name: '未知', art: 'region-unknown.svg' } },
    discoveries: [],
  }
  assert.equal(TR.components.RegionPageModal({ destinationId: 'unknown', content: artOnly, state: { world: { discoveries: {} } }, t: zhT, onClose: noop }), null, '缺 REGION_KEYS 条目的 art 目的地必须 fail closed')
  for (const oldId of ['near-forest', 'windbell-valley', 'firefly-marsh']) {
    assert.equal(TR.components.RegionPageModal({ destinationId: oldId, content: zhContent, state: { world: { discoveries: {} } }, t: zhT, onClose: noop }), null, `旧区不应有区域页：${oldId}`)
  }
}

test('3D-05 词典：14 个新区域键与 20 个音乐键中英逐字定稿、无数字/感叹号/禁用词、占位符一致', () => {
  assert.equal(NEW_REGION_KEYS.length, 14, '新区界面键应为 14 个')
  assert.equal(MUSIC_UI_KEYS.length, 20, '音乐界面键应为 20 个')
  assert.equal(Object.keys(T.zh).length, 485)
  assert.equal(Object.keys(T.en).length, 485)
  const regionZh = { ...SALTMIRROR_COPY_ZH, ...HIGHMOOR_COPY_ZH }
  const regionEn = { ...SALTMIRROR_COPY_EN, ...HIGHMOOR_COPY_EN }
  assert.equal(Object.keys(regionZh).length, 14)
  assert.equal(Object.keys(regionEn).length, 14)
  assert.deepEqual(Object.keys(regionZh).sort(), [...NEW_REGION_KEYS].sort())
  assert.deepEqual(Object.keys(regionEn).sort(), [...NEW_REGION_KEYS].sort())
  for (const [key, value] of Object.entries(regionZh)) {
    assert.equal(T.zh[key], value, `zh 新区键未定稿：${key}`)
    assert.equal(typeof T.en[key], 'string', `en 缺新区键：${key}`)
  }
  for (const [key, value] of Object.entries(regionEn)) {
    assert.equal(T.en[key], value, `en 新区键未定稿：${key}`)
    assert.equal(typeof T.zh[key], 'string', `zh 缺新区键：${key}`)
  }

  // Old-region/character/keeper/mail motifs from the 3D-01 copy check, plus
  // the completion-count rule. Salt/rain/cloud/star/cloud-sea are legitimate
  // motifs in the two new regions and are deliberately NOT banned here.
  const zhBanned = [
    '旅者', '旅人', '旅行者', '阿汐', 'Axi', '信', '信封', '信纸', '信件', '书信', '邮局', '邮筒', '邮戳', '邮票', '明信片', '邮差', '笔友',
    '灯塔', '守灯', '守候', '看守', '风铃', '风车', '纸风车', '萤火', '萤火虫', '沼泽', '湿地', '芦苇', '蕨', '橡果', '橡树', '蘑菇', '苔', '路标',
    '月亮', '月', '雪', '霜', '冰', '春', '夏', '秋', '冬', '天堂', '神使', '升天', '告别', '诀别', '终章', '终点', '结局', '奖励', '解锁', '任务',
    '同伴', '伙伴', '第二只', '另一只', '第二盏', '另一盏', '12/12',
  ]
  const enBanned = [
    /\btravelers?\b/i, /\btravellers?\b/i, /\bAxi\b/i, /\bletters?\b/i, /\bmail\b/i, /postbox/i, /postcards?/i, /envelopes?/i, /\bstamps?\b/i, /\bpen(s)?\b/i, /\bink\b/i,
    /lighthouse/i, /keepers?/i, /\blamps?\b/i, /wind\s*chimes?/i, /windmills?/i, /pinwheels?/i, /firefl/i, /marsh/i, /reeds?/i, /ferns?/i, /acorns?/i,
    /mushrooms?/i, /moss/i, /signposts?/i, /\bmoon\b/i, /\bsnow\b/i, /\bfrost\b/i, /\bice\b/i, /\b(spring|summer|autumn|winter)\b/i,
    /heaven/i, /paradise/i, /\bangels?\b/i, /\bfarewell\b/i, /\bgoodbye\b/i, /companions?/i, /second whale/i, /another whale/i, /second lantern/i, /another lantern/i,
    /\bunlock(ed|s)?\b/i, /\bcomplet(e|ed|ion)?\b/i, /\breward(s)?\b/i, /\btask(s)?\b/i,
  ]
  for (const key of NEW_REGION_KEYS) {
    const zh = T.zh[key]
    const en = T.en[key]
    assert.equal(/[\u4e00-\u9fff]/.test(en), false, `EN 新区键不应含中文：${key}`)
    assert.doesNotMatch(zh, /[0-9０-９]/, `中文新区键不应有数字：${key}`)
    assert.doesNotMatch(zh, /[！!]/, `中文新区键不应有感叹号：${key}`)
    assert.doesNotMatch(en, /[0-9]/, `英文新区键不应有数字：${key}`)
    assert.doesNotMatch(en, /[!]/, `英文新区键不应有感叹号：${key}`)
    assert.equal(/12\/12/.test(zh + ' ' + en), false, `新区键不得写完成计数：${key}`)
    assert.equal(placeholders(zh), placeholders(en), `新区键占位符应一致：${key}`)
    for (const word of zhBanned) assert.equal(zh.includes(word), false, `新区中文键不应含禁用词：${key}/${word}`)
    for (const re of enBanned) assert.equal(re.test(en), false, `新区英文键不应命中禁用词：${key}/${re}`)
  }
  // Positive anchors: the two regions' allowed motifs are present and were not over-banned.
  assert.ok(T.zh.journalCompleteSaltmirrorFlats.includes('盐壳'))
  assert.ok(T.zh.journalCompleteSaltmirrorFlats.includes('雨停后'))
  assert.ok(T.zh.regionUnlockHighmoor.includes('云'))
  assert.ok(T.zh.journalCompleteHighmoor.includes('星'))
  assert.ok(T.zh.journalCompleteHighmoor.includes('岛'))
  assert.ok(T.en.regionUnlockSaltmirrorFlats.includes('rain'))
  assert.ok(T.en.regionUnlockHighmoor.includes('cloud'))
  assert.ok(T.en.journalCompleteHighmoor.includes('star'))
  assert.ok(T.en.journalCompleteHighmoor.includes('island'))

  // 20 lead-approved music keys, exact ZH/EN.
  assert.deepEqual(Object.keys(MUSIC_COPY_ZH).sort(), [...MUSIC_UI_KEYS].sort())
  assert.deepEqual(Object.keys(MUSIC_COPY_EN).sort(), [...MUSIC_UI_KEYS].sort())
  for (const [key, value] of Object.entries(MUSIC_COPY_ZH)) assert.equal(T.zh[key], value, `zh 音乐键未定稿：${key}`)
  for (const [key, value] of Object.entries(MUSIC_COPY_EN)) assert.equal(T.en[key], value, `en 音乐键未定稿：${key}`)
  for (const key of MUSIC_UI_KEYS) {
    const zh = T.zh[key]
    const en = T.en[key]
    assert.equal(/[\u4e00-\u9fff]/.test(en), false, `EN 音乐键不应含中文：${key}`)
    assert.doesNotMatch(zh, /[0-9０-９]/, `中文音乐键不应有数字：${key}`)
    assert.doesNotMatch(zh, /[！!]/, `中文音乐键不应有感叹号：${key}`)
    assert.doesNotMatch(en, /[0-9]/, `英文音乐键不应有数字：${key}`)
    assert.doesNotMatch(en, /[!]/, `英文音乐键不应有感叹号：${key}`)
    assert.equal(placeholders(zh), placeholders(en), `音乐键占位符应一致：${key}`)
    for (const term of ['阿汐', 'Axi', 'Wickholm', 'whale-hail', '12/12', '守灯', '灯塔']) {
      assert.equal((zh + ' ' + en).includes(term), false, `音乐键不应含旧区域/角色词：${key}/${term}`)
    }
  }
  for (const key of ['musicPlaying', 'musicStopped', 'musicStarting']) {
    assert.equal(placeholders(T.zh[key]), 'track', `中文状态文案应只含 {track}：${key}`)
    assert.equal(placeholders(T.en[key]), 'track', `英文状态文案应只含 {track}：${key}`)
  }
  assert.equal(T.zh.musicTitle, '音乐')
  assert.equal(T.en.musicTitle, 'Music')
  assert.equal(T.zh.musicTracksAria, '音乐曲目')
  assert.equal(T.en.musicTracksAria, 'Music tracks')
  assert.equal(T.zh.musicOff, '关闭')
  assert.equal(T.en.musicOff, 'Off')
  assert.equal(T.zh.musicSaltmirror, '盐镜原')
  assert.equal(T.en.musicSaltmirror, 'Saltmirror Flats')
  assert.equal(T.zh.musicHighmoor, '云上坪')
  assert.equal(T.en.musicHighmoor, 'Highmoor')
  assert.equal(T.zh.musicGroupAmbient, '环境音乐')
  assert.equal(T.en.musicGroupAmbient, 'Ambient music')
  assert.equal(T.zh.musicGroupLight, '轻音乐')
  assert.equal(T.en.musicGroupLight, 'Light music')
  assert.equal(T.zh.musicBetweenPages, '纸页之间')
  assert.equal(T.en.musicBetweenPages, 'Between Pages')
  assert.equal(T.zh.musicEveningLamp, '晚灯')
  assert.equal(T.en.musicEveningLamp, 'Evening Lamp')
  assert.equal(T.zh.musicVolumeLabel, '音乐音量')
  assert.equal(T.en.musicVolumeLabel, 'Music volume')
  assert.match(T.zh.musicHint, /本地原创/)
  assert.match(T.zh.musicHint, /只有点“播放”才会出声/)
  assert.match(T.zh.musicHint, /切到“关闭”会立即停止/)
  assert.match(T.zh.musicHint, /可与环境音同时播放/)
  assert.match(T.zh.musicHint, /音量各自独立/)
  assert.match(T.en.musicHint, /Original offline loops/)
  assert.match(T.en.musicHint, /Nothing plays until you press Play/)
  assert.match(T.en.musicHint, /Music and ambient sound can play together/)
  assert.match(T.en.musicHint, /its own volume/)
  assert.match(T.zh.errMusicPlay, /已停止/)
  assert.match(T.en.errMusicPlay, /has been stopped/)
})

test('3D-05 新区数据与本地化：Saltmirror/Highmoor 各 12 条发现、路线 36/48 门槛、EN 透传与新区域可用性', () => {
  assert.equal(DISCOVERIES.length, 64)
  const zh = localizedFullContent('zh')
  const en = localizedFullContent('en')
  const expectations = [
    {
      id: 'saltmirror-flats', journalSuffix: 'SaltmirrorFlats',
      destNameZh: '盐镜原', destNameEn: 'Saltmirror Flats',
      art: 'region-saltmirror-flats.svg', artPrefix: 'discovery-saltmirror-',
      routeNameZh: '盐镜原路线', routeNameEn: 'Saltmirror Flats Route', enNeed: '36 unique discoveries',
      routeGold: 600, discoveriesRequired: 36, requires: ['ember-spring'],
    },
    {
      id: 'highmoor', journalSuffix: 'Highmoor',
      destNameZh: '云上坪', destNameEn: 'Highmoor',
      art: 'region-highmoor.svg', artPrefix: 'discovery-highmoor-',
      routeNameZh: '云上坪路线', routeNameEn: 'Highmoor Route', enNeed: '48 unique discoveries',
      routeGold: 780, discoveriesRequired: 48, requires: ['saltmirror-flats'],
    },
  ]
  for (const exp of expectations) {
    const ids = Array.from({ length: 12 }, (_, index) => `${exp.id}-${String(index + 1).padStart(2, '0')}`)
    const items = DISCOVERIES.filter(item => item.destinationId === exp.id)
    assert.equal(items.length, 12)
    assert.deepEqual(items.map(item => item.id), ids)
    assert.deepEqual(items.slice(0, 9).map(item => item.rarity), Array(9).fill('common'), `${exp.id} 01–09 应为普通`)
    assert.deepEqual(items.slice(9).map(item => item.rarity), ['rare', 'rare', 'rare'], `${exp.id} 10–12 应为稀有`)
    items.forEach((item, index) => {
      const expectedArt = `${exp.artPrefix}${String(index + 1).padStart(2, '0')}.svg`
      assert.equal(item.art, expectedArt, `${item.id} art 应使用区域短名`)
      assert.equal(T.validArtName(item.art), item.art)
      assert.equal('companionId' in item, false, `${item.id} 不应有 companionId`)
    })
    assert.equal(DESTINATIONS[exp.id].name, exp.destNameZh)
    assert.equal(DESTINATIONS[exp.id].art, exp.art)
    assert.equal(T.regionPageAvailable(DESTINATIONS[exp.id]), true)
    assert.equal(T.regionKeeperKey({ world: { discoveries: Object.fromEntries(ids.map(id => [id, { count: 1 }])) } }, exp.id), null, `${exp.id} 无守灯人`)
    assert.equal(T.journalCompletionKey(exp.id), `journalComplete${exp.journalSuffix}`)
    assert.equal(T.journalCompletionEyebrowKey(exp.id), `journalComplete${exp.journalSuffix}Eyebrow`)
    assert.equal(T.journalCompletionSignKey(exp.id), `journalComplete${exp.journalSuffix}Sign`)

    const route = UPGRADES.find(upgrade => upgrade.id === exp.id)
    assert.ok(route)
    assert.equal(route.kind, 'destination')
    assert.equal(route.name, exp.routeNameZh)
    assert.equal(route.destinationId, exp.id)
    assert.equal(route.costGold, exp.routeGold)
    assert.equal(route.discoveriesRequired, exp.discoveriesRequired)
    assert.deepEqual([...route.requires], exp.requires)
    assert.equal(Object.hasOwn(route, 'requiresDiscoveryId'), false)
    assert.ok(route.desc.includes(String(exp.discoveriesRequired)), '路线说明应写明发现门槛')
    assert.equal(T.regionUpgradeTarget(route, { destinations: DESTINATIONS }), exp.id)

    assert.equal(zh.destinations[exp.id].name, exp.destNameZh)
    assert.equal(zh.destinations[exp.id].art, exp.art)
    assert.equal(en.destinations[exp.id].name, exp.destNameEn)
    assert.equal(en.destinations[exp.id].art, exp.art)
    assert.equal(en.upgrades[exp.id].name, exp.routeNameEn)
    assert.ok(en.upgrades[exp.id].desc.includes(exp.enNeed), `EN 路线应写明发现门槛：${exp.id}`)
    assert.equal(en.discoveries.filter(item => item.destinationId === exp.id).length, 12)
    ids.forEach((id, index) => {
      const item = en.discoveryById[id]
      assert.ok(item)
      assert.equal(item.art, `${exp.artPrefix}${String(index + 1).padStart(2, '0')}.svg`, `EN 发现插画应透传：${id}`)
      assert.equal(item.companionId, undefined, `EN 新发现不应有 companionId：${id}`)
      assert.equal(item.title, EN_CONTENT.discoveries[id].title)
      assert.equal(item.text, EN_CONTENT.discoveries[id].text)
    })
  }
  assert.deepEqual(DISCOVERIES.slice(40, 52).map(item => item.id), Array.from({ length: 12 }, (_, index) => `saltmirror-flats-${String(index + 1).padStart(2, '0')}`))
  assert.deepEqual(DISCOVERIES.slice(52).map(item => item.id), Array.from({ length: 12 }, (_, index) => `highmoor-${String(index + 1).padStart(2, '0')}`))
  for (const id of ['near-forest', 'windbell-valley', 'firefly-marsh']) {
    assert.equal(T.regionPageAvailable(DESTINATIONS[id]), false, `旧区仍无可打开区域页：${id}`)
  }
})

test('3D-05 Saltmirror Flats 区域页（SSR）：12 卡与 0/11/12 完成门、场景/到达鲸鱼/无守灯人、中英与 fail-closed', () => {
  assertNewRegionPage(NEW_REGION_CASES[0])
})

test('3D-05 Highmoor 区域页（SSR）：12 卡与 0/11/12 完成门、场景/到达鲸鱼/无守灯人、中英与 fail-closed', () => {
  assertNewRegionPage(NEW_REGION_CASES[1])
})

test('3D-05 到达鲸鱼错误态（Highmoor）：本地 state 移除 overlay、绝不回退 whale-hail、切换目的地重新映射', () => {
  const zh = translateWith(T.zh)
  const noop = () => {}
  const content = localizedFullContent('zh')
  const props = { destinationId: 'highmoor', content, state: { world: { discoveries: {} } }, t: zh, onClose: noop }
  HOOK_RUNTIME.reset()
  let tree = HOOK_RUNTIME.render(TH.components.RegionPageModal, props)
  let whales = ssrFind(tree, node => node.props && node.props['data-fw'] === 'region-whale')
  assert.equal(whales.length, 1)
  assert.equal(whales[0].props.name, 'whale-highmoor.svg')
  assert.equal(whales[0].props['data-whale-pose'], 'highmoor')
  assert.equal(whales[0].props.alt, HIGHMOOR_COPY_ZH.whaleAltHighmoor)
  const event = { currentTarget: { style: { visibility: '' } } }
  whales[0].props.onError(event)
  assert.equal(event.currentTarget.style.visibility, 'hidden', '图片错误先隐藏破图')
  tree = HOOK_RUNTIME.render(TH.components.RegionPageModal, props)
  assert.equal(ssrFind(tree, node => node.props && node.props['data-fw'] === 'region-whale').length, 0, '错误后 overlay 节点应被移除')
  assert.equal(ssrFind(tree, node => node.props && node.props['data-fw'] === 'region-scene').length, 1, '场景仍在')
  const afterErrorJson = JSON.stringify(tree)
  assert.equal(afterErrorJson.includes('whale-hail'), false, '绝不回退 whale-hail')
  assert.equal(afterErrorJson.includes('whale-highmoor.svg'), false)
  // 同一有状态组件切到 Saltmirror（新的 destinationId）时，旧错误不泄漏，按映射显示本区鲸鱼。
  tree = HOOK_RUNTIME.render(TH.components.RegionPageModal, { ...props, destinationId: 'saltmirror-flats' })
  whales = ssrFind(tree, node => node.props && node.props['data-fw'] === 'region-whale')
  assert.equal(whales.length, 1)
  assert.equal(whales[0].props.name, 'whale-saltmirror.svg')
  assert.equal(whales[0].props['data-whale-pose'], 'saltmirror')
  assert.equal(whales[0].props.alt, SALTMIRROR_COPY_ZH.whaleAltSaltmirror)
  assert.equal(JSON.stringify(tree).includes('whale-hail'), false, '切换目的地后仍不得出现 whale-hail')
})

test('3D-05 手记 7 组（初态锁定）：顺序/标题/锁定文案/仅近郊无锁；Highmoor 12/12 留页只在组内', () => {
  const t = translateWith(T.zh)
  const lockedState = createInitialState(PANEL_SSR_NOW)
  lockedState.onboardingDone = true
  let journalTree = openPanelTab(renderPanelSsr({ state: lockedState }), 'tab-journal')
  const lockedGroups = ssrFind(journalTree, node => node.props && node.props['data-fw'] === 'journal-group')
  assert.equal(lockedGroups.length, 7)
  const titles = lockedGroups.map(group => ssrOne(group, node => node.props && node.props.className === 'fw-journal-title', '手记组标题').children[0])
  assert.deepEqual(titles, ['近郊林径', '风铃谷', '萤火湿地', '潮灯岬', '暖泉坳', '盐镜原', '云上坪'])
  for (let index = 0; index < lockedGroups.length; index += 1) {
    const locks = ssrFind(lockedGroups[index], node => node.props && node.props.name === 'lock')
    assert.equal(locks.length, index === 0 ? 0 : 1, `锁定图标只应出现在未解锁组：${titles[index]}`)
    const groupText = ssrText(lockedGroups[index])
    if (index === 0) {
      assert.equal(groupText.includes(T.zh.journalLockedNote), false)
      assert.equal(ssrFind(lockedGroups[index], node => node.props && node.props['data-fw'] === 'journal-empty').length, 1)
      assert.ok(groupText.includes(T.zh.journalEmptyUnlocked))
    } else {
      assert.ok(groupText.includes(t('journalLockedTitle', { destination: titles[index] })), `未解锁组应显示锁定标题：${titles[index]}`)
      assert.ok(groupText.includes(T.zh.journalLockedNote))
      assert.equal(ssrFind(lockedGroups[index], node => node.props && node.props['data-fw'] === 'journal-empty').length, 0)
      assert.equal(ssrFind(lockedGroups[index], node => node.props && node.props['data-fw'] === 'journal-complete').length, 0)
    }
    assert.equal(ssrFind(lockedGroups[index], node => node.props && node.props['data-fw'] === 'open-region').length, 0, '初态无「翻开这一页」')
  }
  assert.equal(ssrFind(journalTree, node => node.props && node.props['data-fw'] === 'open-region').length, 0)
  assert.deepEqual(titles.slice(-2), ['盐镜原', '云上坪'])

  // All unlocked + Highmoor 12/12: only the last group carries a completion keepsake, with all 12 cards.
  const doneState = createInitialState(PANEL_SSR_NOW)
  doneState.onboardingDone = true
  doneState.world.unlockedDestinations = [...DESTINATION_ORDER]
  const highmoorItems = DISCOVERIES.filter(item => item.destinationId === 'highmoor')
  assert.equal(highmoorItems.length, 12)
  for (const item of highmoorItems) {
    doneState.world.discoveries[item.id] = { firstFoundAt: PANEL_SSR_NOW, lastFoundAt: PANEL_SSR_NOW, count: 1 }
  }
  journalTree = openPanelTab(renderPanelSsr({ state: doneState }), 'tab-journal')
  const doneGroups = ssrFind(journalTree, node => node.props && node.props['data-fw'] === 'journal-group')
  assert.equal(doneGroups.length, 7)
  const completes = ssrFind(journalTree, node => node.props && node.props['data-fw'] === 'journal-complete')
  assert.equal(completes.length, 1)
  assert.equal(completes[0].props['data-destination'], 'highmoor')
  const highComplete = ssrOne(doneGroups[6], node => node.props && node.props['data-fw'] === 'journal-complete', 'Highmoor 完成留页')
  const completeKids = childNodes(highComplete)
  assert.equal(completeKids.length, 3)
  assert.equal(completeKids[0].children[0], HIGHMOOR_COPY_ZH.journalCompleteHighmoorEyebrow)
  assert.equal(completeKids[1].children[0], HIGHMOOR_COPY_ZH.journalCompleteHighmoor)
  assert.equal(completeKids[2].props.className, 'fw-journal-keepsake-sign')
  assert.equal(completeKids[2].children[0], HIGHMOOR_COPY_ZH.journalCompleteHighmoorSign)
  assert.equal(ssrFind(doneGroups[6], node => node.type === TH.components.DiscoveryCard).length, 12)
  assert.equal(ssrFind(doneGroups[6], node => node.props && node.props['data-fw'] === 'open-region').length, 1, 'Highmoor 解锁后应有「翻开这一页」')
  for (const index of [0, 1, 2, 3, 4, 5]) {
    assert.equal(ssrFind(doneGroups[index], node => node.props && node.props['data-fw'] === 'journal-complete').length, 0, `旧区/Ember 组不应有完成留页：${titles[index]}`)
  }
  // 高坪留页在 12 张后仍能读到全部卡片（分组不折叠、不截断）。
  const highText = ssrText(doneGroups[6])
  assert.ok(highText.includes(HIGHMOOR_COPY_ZH.journalCompleteHighmoor))
})

test('3D-05 成长路线行：11 行末尾为 Saltmirror/Highmoor，名称、36/48 门槛与前置文案准确，不与种子/装饰混淆', () => {
  const tree = renderPanelSsr({})
  const block = ssrFind(tree, node => node.props && node.props['data-fw'] === 'growth-upgrades')[0]
  assert.ok(block)
  const rows = childNodes(block)
  assert.equal(rows.length, 11)
  assert.deepEqual(rows.slice(9).map(row => row.props['data-fw']), ['upgrade-row-saltmirror-flats', 'upgrade-row-highmoor'])
  const saltJson = JSON.stringify(rows[9])
  assert.ok(saltJson.includes('盐镜原路线'))
  assert.ok(saltJson.includes('收集 36 个独特发现后'))
  assert.ok(saltJson.includes('先解锁「暖泉坳路线」'))
  assert.ok(saltJson.includes('前置未满足'))
  assert.equal(saltJson.includes('种子'), false, 'Saltmirror 行不应被种子文案混入')
  assert.equal(saltJson.includes('deco-'), false)
  assert.equal(saltJson.includes('upgrade-saltmirror-flats'), false, '未满足前置时不渲染购买按钮')
  assert.equal(saltJson.includes('fw-picker-rare'), false)
  const highJson = JSON.stringify(rows[10])
  assert.ok(highJson.includes('云上坪路线'))
  assert.ok(highJson.includes('收集 48 个独特发现后'))
  assert.ok(highJson.includes('先解锁「盐镜原路线」'))
  assert.ok(highJson.includes('前置未满足'))
  assert.equal(highJson.includes('种子'), false, 'Highmoor 行不应被种子文案混入')
  assert.equal(highJson.includes('deco-'), false)
  assert.equal(highJson.includes('upgrade-highmoor'), false, '未满足前置时不渲染购买按钮')
  assert.equal(highJson.includes('fw-picker-rare'), false)
  // 前 9 行仍是 5 种子 + 4 条旧路线，末两行没有升级缩略图（装饰才带 thumb）。
  assert.deepEqual(rows.slice(0, 9).map(row => row.props['data-fw']), [
    'upgrade-row-star', 'upgrade-row-rainbud', 'upgrade-row-radish', 'upgrade-row-berry', 'upgrade-row-glowgrass',
    'upgrade-row-windbell-valley', 'upgrade-row-firefly-marsh', 'upgrade-row-wickholm-cape', 'upgrade-row-ember-spring',
  ])
  assert.equal(rows.slice(5).every(row => ssrFind(row, node => node.props && node.props.className === 'fw-upgrade-thumb').length === 0), true)
  assert.deepEqual(rows.slice(5).map(row => row.props['data-fw']).map(name => name.replace('upgrade-row-', '')), ['windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring', 'saltmirror-flats', 'highmoor'])
  // 数据本身与行一致：两条路线都是 destination，门槛 36/48，前置关系准确。
  const saltRoute = UPGRADES.find(upgrade => upgrade.id === 'saltmirror-flats')
  const highRoute = UPGRADES.find(upgrade => upgrade.id === 'highmoor')
  assert.equal(saltRoute.discoveriesRequired, 36)
  assert.deepEqual([...saltRoute.requires], ['ember-spring'])
  assert.equal(highRoute.discoveriesRequired, 48)
  assert.deepEqual([...highRoute.requires], ['saltmirror-flats'])
})

test('3D-05 新路线购买一次打开：Saltmirror 与 Highmoor 成功后 open 一次、失败不打开、缺 1 个不显示购买按钮', async () => {
  const seedFirst = (state, count) => {
    for (const item of DISCOVERIES.slice(0, count)) {
      state.world.discoveries[item.id] = { firstFoundAt: PANEL_SSR_NOW, lastFoundAt: PANEL_SSR_NOW, count: 1 }
    }
  }
  // Saltmirror: 36 unique + Ember route owned + 600 coins.
  const saltState = createInitialState(PANEL_SSR_NOW)
  saltState.onboardingDone = true
  saltState.world.unlockedDestinations = ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring']
  saltState.world.purchasedUpgrades = ['windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring']
  seedFirst(saltState, 36)
  const saltCalls = []
  const saltOpened = []
  const saltTree = renderPanelSsr({ state: saltState, act: recordAction(saltCalls), onOpenRegion: id => saltOpened.push(id) })
  const saltRow = ssrOne(saltTree, node => node.props && node.props['data-fw'] === 'upgrade-row-saltmirror-flats', 'Saltmirror 路线行')
  assert.ok(JSON.stringify(saltRow).includes('盐镜原路线'))
  assert.ok(JSON.stringify(saltRow).includes('600'))
  const saltButton = ssrFind(saltTree, node => node.props && node.props['data-fw'] === 'upgrade-saltmirror-flats')[0]
  assert.ok(saltButton, '36 发现 + Ember 路线 + 600 金币应可买 Saltmirror 路线')
  assert.equal(saltButton.props.disabled, false)
  await saltButton.props.onClick()
  assert.deepEqual(saltCalls, [{ type: 'buyUpgrade', upgradeId: 'saltmirror-flats' }])
  assert.deepEqual(saltOpened, ['saltmirror-flats'], '成功买下 Saltmirror 路线后只打开一次')

  // Purchase failure → no region open.
  const failCalls = []
  const failOpened = []
  const failTree = renderPanelSsr({
    state: saltState,
    act: async (type, payload) => { failCalls.push(JSON.parse(JSON.stringify({ type, ...payload }))); return { ok: false } },
    onOpenRegion: id => failOpened.push(id),
  })
  const failButton = ssrFind(failTree, node => node.props && node.props['data-fw'] === 'upgrade-saltmirror-flats')[0]
  assert.ok(failButton)
  await failButton.props.onClick()
  assert.equal(failCalls.length, 1)
  assert.deepEqual(failOpened, [], '购买失败不得打开区域页')

  // 35 discoveries: no purchase button, real gap of 1 remains visible.
  const shortState = createInitialState(PANEL_SSR_NOW)
  shortState.onboardingDone = true
  shortState.world.unlockedDestinations = ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring']
  shortState.world.purchasedUpgrades = ['windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring']
  seedFirst(shortState, 35)
  const shortCalls = []
  const shortOpened = []
  const shortTree = renderPanelSsr({ state: shortState, act: recordAction(shortCalls), onOpenRegion: id => shortOpened.push(id) })
  assert.equal(ssrFind(shortTree, node => node.props && node.props['data-fw'] === 'upgrade-saltmirror-flats').length, 0)
  const shortRow = ssrFind(shortTree, node => node.props && node.props['data-fw'] === 'upgrade-row-saltmirror-flats')[0]
  assert.ok(shortRow)
  assert.ok(JSON.stringify(shortRow).includes('1'), '缺 1 个发现时锁定文案应显示真实缺口')
  assert.deepEqual(shortCalls, [])
  assert.deepEqual(shortOpened, [])

  // Highmoor: 48 unique + Saltmirror route owned + 780 coins.
  const highState = createInitialState(PANEL_SSR_NOW)
  highState.onboardingDone = true
  highState.world.unlockedDestinations = ['near-forest', 'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring', 'saltmirror-flats']
  highState.world.purchasedUpgrades = ['windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring', 'saltmirror-flats']
  seedFirst(highState, 48)
  const highCalls = []
  const highOpened = []
  const highTree = renderPanelSsr({ state: highState, coins: 780, act: recordAction(highCalls), onOpenRegion: id => highOpened.push(id) })
  const highRow = ssrFind(highTree, node => node.props && node.props['data-fw'] === 'upgrade-row-highmoor')[0]
  assert.ok(highRow)
  assert.ok(JSON.stringify(highRow).includes('云上坪路线'))
  assert.ok(JSON.stringify(highRow).includes('780'))
  const highButton = ssrFind(highTree, node => node.props && node.props['data-fw'] === 'upgrade-highmoor')[0]
  assert.ok(highButton, '48 发现 + Saltmirror 路线 + 780 金币应可买 Highmoor 路线')
  assert.equal(highButton.props.disabled, false)
  await highButton.props.onClick()
  assert.deepEqual(highCalls, [{ type: 'buyUpgrade', upgradeId: 'highmoor' }])
  assert.deepEqual(highOpened, ['highmoor'], '成功买下 Highmoor 路线后只打开一次')

  // 47 discoveries: no Highmoor purchase button.
  const highShortState = createInitialState(PANEL_SSR_NOW)
  highShortState.onboardingDone = true
  highShortState.world.unlockedDestinations = [...highState.world.unlockedDestinations]
  highShortState.world.purchasedUpgrades = [...highState.world.purchasedUpgrades]
  seedFirst(highShortState, 47)
  const highShortTree = renderPanelSsr({ state: highShortState, coins: 780, act: recordAction([]) })
  assert.equal(ssrFind(highShortTree, node => node.props && node.props['data-fw'] === 'upgrade-highmoor').length, 0)
  assert.equal(ssrFind(highShortTree, node => node.props && node.props['data-fw'] === 'upgrade-row-highmoor').length, 1)
})

test('3D-05 音乐常量：曲目与 Host 一致、四份资源存在、两组覆盖四曲、默认音量与 resolver 边界', () => {
  assert.equal(T.musicTracks.length, 5)
  assert.deepEqual([...T.musicTracks], ['off', 'saltmirror', 'highmoor', 'between-pages', 'evening-lamp'])
  assert.deepEqual([...T.musicTracks], [...MUSIC_TRACKS], '客户端曲目表应与 Host rules.js 一致')
  assert.equal(T.musicTracks.includes('saltmirror-flats'), false, '音乐曲目 id 是 saltmirror，不是目的地 id saltmirror-flats')
  assert.equal(T.musicTracks.includes(DEFAULT_SETTINGS.musicTrack), true, 'Host 默认曲目应存在于客户端枚举')
  assert.equal(T.musicTracks[0], 'off')
  assert.equal(new Set(T.musicTracks).size, T.musicTracks.length)

  assert.deepEqual({ ...T.musicAssets }, {
    saltmirror: 'music-saltmirror.ogg',
    highmoor: 'music-highmoor.ogg',
    'between-pages': 'music-between-pages.ogg',
    'evening-lamp': 'music-evening-lamp.ogg',
  })
  assert.equal(Object.keys(T.musicAssets).length, 4)
  assert.equal(Object.hasOwn(T.musicAssets, 'off'), false, 'off 不应映射到音频文件')
  assert.deepEqual(Object.keys(T.musicAssets).sort(), [...T.musicTracks].filter(track => track !== 'off').sort())
  for (const [track, file] of Object.entries(T.musicAssets)) {
    assert.equal(typeof file, 'string', `资源名应为字符串：${track}`)
    assert.match(file, /^music-[a-z-]+\.ogg$/, `资源应为 music-*.ogg：${track}`)
    assert.equal(existsSync(new URL(`../assets/${file}`, import.meta.url)), true, `资源文件应存在：${file}`)
  }

  assert.deepEqual(JSON.parse(JSON.stringify(T.musicGroups)), [
    { id: 'ambient', labelKey: 'musicGroupAmbient', tracks: ['saltmirror', 'highmoor'] },
    { id: 'light', labelKey: 'musicGroupLight', tracks: ['between-pages', 'evening-lamp'] },
  ])
  const groupTracks = T.musicGroups.flatMap(group => [...group.tracks])
  assert.deepEqual([...groupTracks], [...T.musicTracks].filter(track => track !== 'off'), '两个分组应按序覆盖全部 4 个非 off 曲目')
  assert.equal(new Set(groupTracks).size, 4)
  assert.equal(T.musicGroups.length, 2)
  for (const group of T.musicGroups) {
    assert.equal(group.tracks.length, 2)
    assert.equal(typeof T.zh[group.labelKey], 'string', `分组标签应有中文：${group.labelKey}`)
    assert.equal(typeof T.en[group.labelKey], 'string', `分组标签应有英文：${group.labelKey}`)
    assert.notEqual(T.zh[group.labelKey].trim(), '')
    assert.notEqual(T.en[group.labelKey].trim(), '')
  }

  assert.deepEqual({ ...T.musicLabelKeys }, {
    off: 'musicOff',
    saltmirror: 'musicSaltmirror',
    highmoor: 'musicHighmoor',
    'between-pages': 'musicBetweenPages',
    'evening-lamp': 'musicEveningLamp',
  })
  assert.deepEqual(Object.keys(T.musicLabelKeys).sort(), [...T.musicTracks].sort())
  for (const track of T.musicTracks) {
    const labelKey = T.musicLabelKeys[track]
    assert.ok(labelKey, `每个曲目都需要标签键：${track}`)
    assert.equal(typeof T.zh[labelKey], 'string')
    assert.equal(typeof T.en[labelKey], 'string')
    if (track !== 'off') assert.equal(typeof T.musicAssets[track], 'string', `非 off 曲目需要资源：${track}`)
  }

  assert.equal(T.musicDefaultVolume, 0.25)
  assert.equal(DEFAULT_SETTINGS.musicVolume, 0.25)
  assert.equal(T.musicDefaultVolume, DEFAULT_SETTINGS.musicVolume, '客户端默认音量应与 Host 一致')
  assert.equal(typeof T.zh.errMusicPlay, 'string', '音乐失败文案应存在')
  for (const key of ['musicTitle', 'musicHint', 'musicTracksAria', 'musicOff', 'musicGroupAmbient', 'musicGroupLight', 'musicVolumeLabel', 'musicPlay', 'musicStop', 'musicPlayAria', 'musicStopAria', 'musicPlaying', 'musicStopped', 'musicOffState', 'musicStarting']) {
    assert.equal(typeof T.zh[key], 'string', `音乐界面键应存在：${key}`)
  }

  // resolveMusicTrack: only exact known ids pass, everything else falls back to off.
  for (const input of [undefined, null, {}, { musicTrack: 'bogus' }, { musicTrack: 'OFF' }, { musicTrack: ' saltmirror ' }, { musicTrack: 1 }, { musicTrack: true }]) {
    assert.equal(T.resolveMusicTrack(input), 'off', `无效曲目应回退 off：${JSON.stringify(input)}`)
  }
  for (const track of T.musicTracks) {
    assert.equal(T.resolveMusicTrack({ musicTrack: track }), track)
  }

  // resolveMusicVolume: 0 is valid; non-number/NaN/Infinity fall back to 0.25; finite numbers clamp.
  assert.equal(T.resolveMusicVolume(), 0.25)
  assert.equal(T.resolveMusicVolume(null), 0.25)
  assert.equal(T.resolveMusicVolume({}), 0.25)
  assert.equal(T.resolveMusicVolume({ musicVolume: 0 }), 0, '0 是合法音量，不得回退默认值')
  assert.equal(T.resolveMusicVolume({ musicVolume: 0.25 }), 0.25)
  assert.equal(T.resolveMusicVolume({ musicVolume: 0.4 }), 0.4)
  assert.equal(T.resolveMusicVolume({ musicVolume: 0.333 }), 0.333, 'resolver 不应在显示前四舍五入')
  assert.equal(T.resolveMusicVolume({ musicVolume: 1 }), 1)
  assert.equal(T.resolveMusicVolume({ musicVolume: 2 }), 1, '大于 1 应夹到 1')
  assert.equal(T.resolveMusicVolume({ musicVolume: 100 }), 1)
  assert.equal(T.resolveMusicVolume({ musicVolume: -1 }), 0, '小于 0 应夹到 0')
  for (const invalid of [NaN, Infinity, -Infinity, null, undefined, '0.4', '0', true, false, [], {}]) {
    assert.equal(T.resolveMusicVolume({ musicVolume: invalid }), 0.25, `非法音量应回退 0.25：${String(invalid)}`)
  }
})

// FakeAudio is the sandbox's Audio constructor for hook tests only. Each
// instance records element access; play() can resolve, reject, abort, or be
// held open so stale-token/release paths are deterministic.
class FakeAudio {
  constructor() {
    this.attributes = {}
    this.src = ''
    this.volume = 1
    this.loop = false
    this.preload = ''
    this.currentTime = 0
    this.paused = true
    this.pauseCalls = 0
    this.loadCalls = 0
    this.playCalls = 0
    this.onerror = null
    this.playMode = 'resolve'
    this.deferred = null
    FakeAudio.instances.push(this)
  }
  setAttribute(key, value) { this.attributes[key] = value }
  removeAttribute(key) {
    delete this.attributes[key]
    if (key === 'src') this.src = ''
  }
  pause() { this.paused = true; this.pauseCalls += 1 }
  load() { this.loadCalls += 1 }
  play() {
    this.playCalls += 1
    this.paused = false
    if (this.playMode === 'reject') {
      const error = new Error('play failed')
      error.name = 'NotAllowedError'
      return Promise.reject(error)
    }
    if (this.playMode === 'abort') {
      const error = new Error('aborted')
      error.name = 'AbortError'
      return Promise.reject(error)
    }
    if (this.playMode === 'deferred') {
      return new Promise((resolve, reject) => { this.deferred = { resolve, reject } })
    }
    return Promise.resolve()
  }
}
FakeAudio.instances = []
const THA = loadClientTesting({ react: HOOK_RUNTIME.React, audio: FakeAudio })
const audioTick = () => new Promise(resolve => setImmediate(resolve))

function makeAudioHookHarness({ externalElements = true } = {}) {
  const errors = []
  const showError = error => errors.push(error)
  const ambientElement = externalElements ? new FakeAudio() : null
  const musicElement = externalElements ? new FakeAudio() : null
  if (ambientElement) { ambientElement.loop = true; ambientElement.preload = 'none' }
  if (musicElement) { musicElement.loop = true; musicElement.preload = 'none' }
  const ambientRef = { current: ambientElement }
  const musicRef = { current: musicElement }
  let latest = null
  function Probe() {
    latest = {
      ambient: THA.hooks.useAmbientAudio(showError, ambientRef),
      music: THA.hooks.useMusicAudio(showError, musicRef),
    }
    return null
  }
  HOOK_RUNTIME.reset()
  const render = () => HOOK_RUNTIME.render(Probe, {})
  render()
  return {
    errors,
    ambientElement,
    musicElement,
    ambientRef,
    musicRef,
    render,
    get ambient() { return latest.ambient },
    get music() { return latest.music },
  }
}

test('3D-05 useMusicAudio（假 Audio）：未知/off no-op、播放→切换→停止、音量 0 仍保留、默认音量 0.25', async () => {
  const h = makeAudioHookHarness()
  assert.equal(h.music.playing, null)
  assert.equal(h.music.pending, null)
  for (const method of ['play', 'stop', 'release', 'setVolume']) assert.equal(typeof h.music[method], 'function')
  assert.equal(h.musicElement.loop, true)
  assert.equal(h.musicElement.preload, 'none')
  assert.equal(h.musicElement.playCalls, 0, '挂载/渲染不得自动播放')
  assert.equal(h.musicElement.src, '')

  for (const unknown of ['off', 'bogus', 'saltmirror-flats', undefined, null]) h.music.play(unknown)
  h.render()
  assert.equal(h.music.pending, null)
  assert.equal(h.music.playing, null)
  assert.equal(h.musicElement.playCalls, 0)
  assert.equal(h.musicElement.src, '')

  h.music.play('saltmirror')
  h.render()
  assert.equal(h.music.pending, 'saltmirror')
  assert.equal(h.music.playing, null)
  assert.equal(h.musicElement.src, '/api/focus-world/asset?name=music-saltmirror.ogg&v=0.3.2')
  assert.equal(h.musicElement.volume, 0.25, '首次播放应使用音乐默认音量 0.25')
  assert.equal(h.musicElement.paused, false)
  assert.equal(h.musicElement.playCalls, 1)
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'saltmirror')
  assert.equal(h.music.pending, null)

  // Switch while playing: new asset URL, then state settles on the new track.
  const pausesBefore = h.musicElement.pauseCalls
  h.music.play('highmoor')
  h.render()
  assert.equal(h.music.pending, 'highmoor')
  assert.equal(h.musicElement.src, '/api/focus-world/asset?name=music-highmoor.ogg&v=0.3.2')
  assert.ok(h.musicElement.pauseCalls > pausesBefore)
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'highmoor')
  assert.equal(h.music.pending, null)
  assert.equal(h.musicElement.volume, 0.25)

  // Stop clears state and element; unknown/off stays a no-op afterwards.
  const loadBefore = h.musicElement.loadCalls
  h.music.stop()
  h.render()
  assert.equal(h.music.playing, null)
  assert.equal(h.music.pending, null)
  assert.equal(h.musicElement.src, '')
  assert.equal(h.musicElement.attributes.src, undefined)
  assert.equal(h.musicElement.paused, true)
  assert.ok(h.musicElement.loadCalls > loadBefore)
  const callsAfterStop = h.musicElement.playCalls
  h.music.play('off')
  h.music.play('bogus')
  h.render()
  assert.equal(h.musicElement.playCalls, callsAfterStop)
  assert.equal(h.music.playing, null)

  // Volume applies to the current element and to future plays; 0 must survive stop/next play.
  h.music.setVolume(0.4)
  assert.equal(h.musicElement.volume, 0.4)
  h.music.play('between-pages')
  assert.equal(h.musicElement.volume, 0.4)
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'between-pages')
  h.music.setVolume(0)
  assert.equal(h.musicElement.volume, 0)
  h.music.stop()
  h.render()
  h.music.play('evening-lamp')
  assert.equal(h.musicElement.volume, 0, '音量 0 不得回退到默认值')
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'evening-lamp')
  assert.equal(h.musicElement.volume, 0)
  h.music.setVolume(2)
  assert.equal(h.musicElement.volume, 1)
  h.music.setVolume(-1)
  assert.equal(h.musicElement.volume, 0)
  h.music.setVolume(0.75)
  assert.equal(h.musicElement.volume, 0.75)
  HOOK_RUNTIME.reset()
})

test('3D-05 useMusicAudio（假 Audio）：播放拒绝/onerror → errMusicPlay，AbortError 只清 pending，过期 token 与 release 不再改状态', async () => {
  // 1) play() rejection → stop + errMusicPlay toast.
  let h = makeAudioHookHarness()
  h.musicElement.playMode = 'reject'
  h.music.play('saltmirror')
  h.render()
  assert.equal(h.music.pending, 'saltmirror')
  await audioTick()
  h.render()
  assert.deepEqual(JSON.parse(JSON.stringify(h.errors)), [{ key: 'errMusicPlay' }])
  assert.equal(h.music.playing, null)
  assert.equal(h.music.pending, null)
  assert.equal(h.musicElement.src, '')
  assert.equal(h.musicElement.paused, true)

  // 2) onerror while playing → fail and toast; the old handler then ignores stale calls.
  h = makeAudioHookHarness()
  h.music.play('highmoor')
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'highmoor')
  assert.equal(typeof h.musicElement.onerror, 'function')
  h.musicElement.onerror()
  h.render()
  assert.deepEqual(JSON.parse(JSON.stringify(h.errors)), [{ key: 'errMusicPlay' }])
  assert.equal(h.music.playing, null)
  assert.equal(h.music.pending, null)
  assert.equal(h.musicElement.src, '')
  const errorsAfterFail = h.errors.length
  h.musicElement.onerror()
  h.render()
  assert.equal(h.errors.length, errorsAfterFail, '失败后旧 token 的 onerror 不应重复报错')

  // 3) AbortError only clears pending and never toasts or stops the element.
  h = makeAudioHookHarness()
  h.musicElement.playMode = 'abort'
  h.music.play('saltmirror')
  h.render()
  assert.equal(h.music.pending, 'saltmirror')
  await audioTick()
  h.render()
  assert.equal(h.music.pending, null)
  assert.equal(h.music.playing, null)
  assert.deepEqual(JSON.parse(JSON.stringify(h.errors)), [])
  assert.equal(h.musicElement.paused, false, 'AbortError 不调用 fail/stop')

  // 4) stop while a play promise is pending: late resolve must not set playing.
  h = makeAudioHookHarness()
  h.musicElement.playMode = 'deferred'
  h.music.play('saltmirror')
  h.render()
  const pendingDeferred = h.musicElement.deferred
  assert.ok(pendingDeferred)
  h.music.stop()
  h.render()
  assert.equal(h.music.pending, null)
  assert.equal(h.music.playing, null)
  pendingDeferred.resolve()
  await audioTick()
  h.render()
  assert.equal(h.music.playing, null)
  assert.equal(h.music.pending, null)

  // 5) A slow play must not overwrite a newer play; a stale rejection must not toast.
  h = makeAudioHookHarness()
  h.musicElement.playMode = 'deferred'
  h.music.play('saltmirror')
  h.render()
  const slowResolve = h.musicElement.deferred
  h.musicElement.playMode = 'resolve'
  h.music.play('highmoor')
  h.render()
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'highmoor')
  assert.equal(h.music.pending, null)
  slowResolve.resolve()
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'highmoor')
  assert.equal(h.music.pending, null)
  h.musicElement.playMode = 'deferred'
  h.music.play('between-pages')
  h.render()
  const slowReject = h.musicElement.deferred
  h.musicElement.playMode = 'resolve'
  h.music.play('evening-lamp')
  h.render()
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'evening-lamp')
  slowReject.reject(Object.assign(new Error('late failure'), { name: 'NotAllowedError' }))
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'evening-lamp')
  assert.equal(h.music.pending, null)
  assert.deepEqual(JSON.parse(JSON.stringify(h.errors)), [], '过期拒绝不得触发 errMusicPlay')

  // 6) release tears down state/listeners/src; pending releases ignore late resolves.
  h = makeAudioHookHarness()
  h.music.play('saltmirror')
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'saltmirror')
  h.music.release()
  h.render()
  assert.equal(h.music.playing, null)
  assert.equal(h.music.pending, null)
  assert.equal(h.musicElement.onerror, null)
  assert.equal(h.musicElement.src, '')
  assert.equal(h.musicElement.paused, true)
  assert.ok(h.musicElement.loadCalls >= 1)
  h.musicElement.playMode = 'deferred'
  h.music.play('highmoor')
  h.render()
  const releaseDeferred = h.musicElement.deferred
  h.music.release()
  h.render()
  releaseDeferred.resolve()
  await audioTick()
  h.render()
  assert.equal(h.music.playing, null)
  assert.equal(h.music.pending, null)
  HOOK_RUNTIME.reset()
})

test('3D-05 音频双实例：环境音与音乐同时播放、彼此音量/停止/错误隔离；内部创建 audio 带独立标签与默认音量', async () => {
  const h = makeAudioHookHarness()
  h.ambient.play('rain')
  h.music.play('saltmirror')
  h.render()
  assert.equal(h.ambient.pending, 'rain')
  assert.equal(h.music.pending, 'saltmirror')
  await audioTick()
  h.render()
  assert.equal(h.ambient.playing, 'rain')
  assert.equal(h.music.playing, 'saltmirror')
  assert.equal(h.ambientElement.src, '/api/focus-world/asset?name=ambient-rain.wav&v=0.3.2')
  assert.equal(h.musicElement.src, '/api/focus-world/asset?name=music-saltmirror.ogg&v=0.3.2')
  assert.equal(h.ambientElement.paused, false)
  assert.equal(h.musicElement.paused, false)
  assert.equal(h.ambientElement.volume, 0.35)
  assert.equal(h.musicElement.volume, 0.25)
  h.music.setVolume(0.8)
  assert.equal(h.musicElement.volume, 0.8)
  assert.equal(h.ambientElement.volume, 0.35, '改音乐音量不影响环境音')
  h.ambient.setVolume(0.4)
  assert.equal(h.ambientElement.volume, 0.4)
  assert.equal(h.musicElement.volume, 0.8, '改环境音音量不影响音乐')
  h.music.stop()
  h.render()
  assert.equal(h.music.playing, null)
  assert.equal(h.ambient.playing, 'rain')
  assert.equal(h.musicElement.paused, true)
  assert.equal(h.ambientElement.paused, false, '停止音乐不得暂停环境音')
  h.music.play('highmoor')
  await audioTick()
  h.render()
  assert.equal(h.music.playing, 'highmoor')
  h.musicElement.onerror()
  h.render()
  assert.equal(h.music.playing, null)
  assert.equal(h.ambient.playing, 'rain', '音乐失败不得停止环境音')
  assert.equal(h.ambientElement.paused, false)
  assert.deepEqual(JSON.parse(JSON.stringify(h.errors)), [{ key: 'errMusicPlay' }])
  h.ambientElement.onerror()
  h.render()
  assert.equal(h.ambient.playing, null)
  assert.deepEqual(JSON.parse(JSON.stringify(h.errors)), [{ key: 'errMusicPlay' }, { key: 'errAmbientPlay' }])

  // Internal element creation: one element per hook, tagged separately and carrying its own default volume.
  const before = FakeAudio.instances.length
  const internal = makeAudioHookHarness({ externalElements: false })
  assert.equal(internal.ambientRef.current, null)
  assert.equal(internal.musicRef.current, null)
  internal.ambient.play('stream')
  internal.music.play('highmoor')
  internal.render()
  await audioTick()
  internal.render()
  assert.equal(internal.ambient.playing, 'stream')
  assert.equal(internal.music.playing, 'highmoor')
  const created = FakeAudio.instances.slice(before)
  assert.equal(created.length, 2, '两个 hook 各创建一个 audio 元素')
  const ambientEl = created.find(element => element.attributes['data-fw'] === 'ambient-audio')
  const musicEl = created.find(element => element.attributes['data-fw'] === 'music-audio')
  assert.ok(ambientEl)
  assert.ok(musicEl)
  assert.notEqual(ambientEl, musicEl)
  for (const element of [ambientEl, musicEl]) {
    assert.equal(element.loop, true)
    assert.equal(element.preload, 'auto')
  }
  assert.equal(ambientEl.src, '/api/focus-world/asset?name=ambient-stream.wav&v=0.3.2')
  assert.equal(musicEl.src, '/api/focus-world/asset?name=music-highmoor.ogg&v=0.3.2')
  assert.equal(ambientEl.volume, 0.35)
  assert.equal(musicEl.volume, 0.25)
  internal.music.stop()
  internal.render()
  assert.equal(musicEl.paused, true)
  assert.equal(ambientEl.paused, false)
  assert.equal(internal.ambient.playing, 'stream')
  HOOK_RUNTIME.reset()
})

test('3D-05 Panel 音乐块（SSR）：环境音之后、两组 5 曲目、默认关闭/无障碍、无自动播放、英文与环境音回归', () => {
  const music = makeLoopSpy()
  const ambient = makeLoopSpy()
  const acts = []
  const tree = renderPanelSettings({ act: recordAction(acts), extraProps: { music, ambient } })
  assert.equal(ssrFind(tree, node => node.props && node.props['data-fw'] === 'tabpanel-settings').length, 1)
  const blocks = ssrFind(tree, node => node.props && (node.props['data-fw'] === 'ambient-block' || node.props['data-fw'] === 'music-block'))
  assert.deepEqual(blocks.map(block => block.props['data-fw']), ['ambient-block', 'music-block'], '音乐块应紧跟在环境音块之后')
  const ambientBlock = blocks[0]
  const musicBlock = blocks[1]

  // Ambient regression smoke: the new block must not change the old one.
  const ambientChips = ssrFind(ambientBlock, node => node.props && /^ambient-track-/.test(String(node.props['data-fw'] || '')))
  assert.deepEqual(ambientChips.map(chip => chip.props['data-fw']), ['ambient-track-off', 'ambient-track-rain', 'ambient-track-breeze', 'ambient-track-stream'])
  assert.deepEqual(ambientChips.map(chip => chip.props['aria-pressed']), ['true', 'false', 'false', 'false'])
  const ambientVolume = ssrOne(ambientBlock, node => node.props && node.props['data-fw'] === 'ambient-volume', '环境音音量')
  assert.equal(ambientVolume.props.value, 0.35)
  assert.equal(ambientVolume.props['aria-valuetext'], '35%')
  assert.equal(ssrText(ssrOne(ambientBlock, node => node.props && node.props['data-fw'] === 'ambient-status', '环境音状态')), '环境音已关闭')
  assert.equal(ssrOne(ambientBlock, node => node.props && node.props['data-fw'] === 'ambient-play', '环境音播放按钮').props['aria-disabled'], 'true')
  assert.equal(ssrOne(ambientBlock, node => node.props && node.props['data-fw'] === 'ambient-stop', '环境音停止按钮').props['aria-disabled'], 'true')

  // Title, hint, outer group.
  assert.equal(ssrText(ssrOne(musicBlock, node => node.props && node.props.className === 'fw-block-title', '音乐块标题')), '音乐')
  assert.equal(ssrText(ssrOne(musicBlock, node => node.props && node.props.className === 'fw-block-hint', '音乐块提示')), MUSIC_COPY_ZH.musicHint)
  const outerGroup = ssrOne(musicBlock, node => node.props && node.props.role === 'group' && node.props['aria-label'] === '音乐曲目', '音乐曲目外层组')
  assert.equal(ssrFind(outerGroup, node => node.props && node.props['data-fw'] === 'music-track-off').length, 1)
  const groups = ssrFind(musicBlock, node => node.props && /^music-group-/.test(String(node.props['data-fw'] || '')))
  assert.deepEqual(groups.map(group => group.props['data-fw']), ['music-group-ambient', 'music-group-light'])
  assert.deepEqual(groups.map(group => group.props.role), ['group', 'group'])
  assert.deepEqual(groups.map(group => group.props['aria-label']), ['环境音乐', '轻音乐'])
  groups.forEach((group, index) => {
    assert.equal(ssrText(ssrOne(group, node => node.props && node.props.className === 'fw-music-group-label', '音乐分组标题')), index === 0 ? '环境音乐' : '轻音乐')
    const groupChips = ssrFind(group, node => node.props && /^music-track-/.test(String(node.props['data-fw'] || '')))
    assert.deepEqual(
      groupChips.map(chip => chip.props['data-fw']),
      index === 0 ? ['music-track-saltmirror', 'music-track-highmoor'] : ['music-track-between-pages', 'music-track-evening-lamp'],
    )
  })
  const chips = ssrFind(musicBlock, node => node.props && /^music-track-/.test(String(node.props['data-fw'] || '')))
  assert.deepEqual(chips.map(chip => chip.props['data-fw']), [
    'music-track-off', 'music-track-saltmirror', 'music-track-highmoor', 'music-track-between-pages', 'music-track-evening-lamp',
  ])
  assert.deepEqual(chips.map(chip => ssrText(chip)), ['关闭', '盐镜原', '云上坪', '纸页之间', '晚灯'])
  assert.deepEqual(chips.map(chip => chip.props['aria-pressed']), ['true', 'false', 'false', 'false', 'false'])
  assert.equal(chips.every(chip => chip.props.type === 'button' && chip.props.disabled === false), true)

  // Volume: initial 0.25 → 25%.
  const volume = ssrOne(musicBlock, node => node.props && node.props['data-fw'] === 'music-volume', '音乐音量')
  assert.equal(volume.props.type, 'range')
  assert.equal(volume.props.min, 0)
  assert.equal(volume.props.max, 1)
  assert.equal(volume.props.step, 0.05)
  assert.equal(volume.props.value, 0.25)
  assert.equal(volume.props['aria-label'], '音乐音量')
  assert.equal(volume.props['aria-valuetext'], '25%')
  assert.equal(ssrOne(musicBlock, node => node.props && node.props.className === 'fw-range-value', '音乐音量百分比').children[0], '25%')

  // Play/stop/status: off → both unusable, aria-disabled only (no native disabled), polite live region.
  const play = ssrOne(musicBlock, node => node.props && node.props['data-fw'] === 'music-play', '音乐播放按钮')
  const stop = ssrOne(musicBlock, node => node.props && node.props['data-fw'] === 'music-stop', '音乐停止按钮')
  assert.equal(play.props['aria-disabled'], 'true')
  assert.equal(stop.props['aria-disabled'], 'true')
  assert.equal(play.props.disabled, undefined)
  assert.equal(stop.props.disabled, undefined)
  assert.equal(ssrText(play), '播放')
  assert.equal(ssrText(stop), '停止')
  assert.equal(play.props['aria-label'], '播放所选音乐')
  assert.equal(stop.props['aria-label'], '停止音乐')
  const status = ssrOne(musicBlock, node => node.props && node.props['data-fw'] === 'music-status', '音乐状态')
  assert.equal(status.props.role, 'status')
  assert.equal(status.props['aria-live'], 'polite')
  assert.equal(ssrText(status), '音乐已关闭')
  const dot = ssrOne(status, node => node.props && /\bfw-ambient-dot\b/.test(String(node.props.className || '')), '音乐状态点')
  assert.equal(/\bis-(playing|pending)\b/.test(dot.props.className), false)

  // Render never autoplays, focuses, or writes settings.
  const musicJson = JSON.stringify(musicBlock)
  for (const token of ['autoFocus', 'autofocus', 'data-autofocus', 'autoPlay', 'autoplay', '"src"']) {
    assert.equal(musicJson.includes(token), false, `音乐块不应含 ${token}`)
  }
  play.props.onClick()
  stop.props.onClick()
  assert.deepEqual(music.calls, { play: [], stop: 0, setVolume: [] })
  assert.deepEqual(ambient.calls, { play: [], stop: 0, setVolume: [] })
  assert.deepEqual(acts, [])

  // English labels and statuses.
  const enMusic = makeLoopSpy()
  const enTree = renderPanelSettings({ lang: 'en', extraProps: { music: enMusic, ambient: makeLoopSpy() } })
  const enBlocks = ssrFind(enTree, node => node.props && (node.props['data-fw'] === 'ambient-block' || node.props['data-fw'] === 'music-block'))
  assert.deepEqual(enBlocks.map(block => block.props['data-fw']), ['ambient-block', 'music-block'])
  const enBlock = enBlocks[1]
  assert.equal(ssrText(ssrOne(enBlock, node => node.props && node.props.className === 'fw-block-title', 'EN 音乐块标题')), 'Music')
  assert.equal(ssrText(ssrOne(enBlock, node => node.props && node.props.className === 'fw-block-hint', 'EN 音乐块提示')), MUSIC_COPY_EN.musicHint)
  assert.equal(ssrFind(enBlock, node => node.props && node.props.role === 'group' && node.props['aria-label'] === 'Music tracks').length, 1)
  assert.deepEqual(
    ssrFind(enBlock, node => node.props && /^music-group-/.test(String(node.props['data-fw'] || ''))).map(group => group.props['aria-label']),
    ['Ambient music', 'Light music'],
  )
  const enChips = ssrFind(enBlock, node => node.props && /^music-track-/.test(String(node.props['data-fw'] || '')))
  assert.deepEqual(enChips.map(chip => ssrText(chip)), ['Off', 'Saltmirror Flats', 'Highmoor', 'Between Pages', 'Evening Lamp'])
  assert.deepEqual(enChips.map(chip => chip.props['aria-pressed']), ['true', 'false', 'false', 'false', 'false'])
  const enVolume = ssrOne(enBlock, node => node.props && node.props['data-fw'] === 'music-volume', 'EN 音乐音量')
  assert.equal(enVolume.props['aria-label'], 'Music volume')
  assert.equal(enVolume.props['aria-valuetext'], '25%')
  assert.equal(ssrText(ssrOne(enBlock, node => node.props && node.props['data-fw'] === 'music-status', 'EN 音乐状态')), 'Music is off')
  const enPlay = ssrOne(enBlock, node => node.props && node.props['data-fw'] === 'music-play', 'EN 音乐播放按钮')
  const enStop = ssrOne(enBlock, node => node.props && node.props['data-fw'] === 'music-stop', 'EN 音乐停止按钮')
  assert.equal(enPlay.props['aria-label'], 'Play the selected music track')
  assert.equal(enStop.props['aria-label'], 'Stop music')
  assert.equal(ssrText(enPlay), 'Play')
  assert.equal(ssrText(enStop), 'Stop')
  assert.equal(enPlay.props['aria-disabled'], 'true')
  assert.equal(enStop.props['aria-disabled'], 'true')
  assert.deepEqual(enMusic.calls, { play: [], stop: 0, setVolume: [] })
})

test('3D-05 Panel 音乐块交互：播放中切换/停止/关闭、仅选不播、待播状态、播放不写设置、无 music prop 回退', async () => {
  const renderWith = (state, music, ambient, calls, busy = false) => renderPanelSettings({
    state,
    busy,
    act: recordAction(calls),
    extraProps: { music, ambient },
  })

  // Playing state: status, aria, current-chip no-op, switch while playing, stop without act, off stops + persists.
  let calls = []
  const playing = makeLoopSpy({ playing: 'saltmirror' })
  let tree = renderWith(panelMusicState({ track: 'saltmirror' }), playing, makeLoopSpy(), calls)
  let block = musicBlockOf(tree)
  assert.equal(ssrText(ssrOne(block, node => node.props && node.props['data-fw'] === 'music-status', '音乐状态')), '正在播放：盐镜原')
  assert.equal(musicChip(block, 'music-track-saltmirror').props['aria-pressed'], 'true')
  assert.equal(musicChip(block, 'music-track-off').props['aria-pressed'], 'false')
  assert.equal(musicChip(block, 'music-play').props['aria-disabled'], 'true')
  assert.equal(musicChip(block, 'music-stop').props['aria-disabled'], undefined)
  assert.equal(ssrFind(block, node => node.props && /\bfw-ambient-dot\b/.test(String(node.props.className || '')) && /\bis-playing\b/.test(String(node.props.className || ''))).length, 1)
  await musicChip(block, 'music-track-saltmirror').props.onClick()
  assert.deepEqual(playing.calls.play, [], '点击当前曲目应为 no-op')
  assert.deepEqual(calls, [])
  await musicChip(block, 'music-track-evening-lamp').props.onClick()
  assert.deepEqual(playing.calls.play, ['evening-lamp'], '播放中切换应立即换播')
  assert.deepEqual(calls, [{ type: 'updateSettings', patch: { musicTrack: 'evening-lamp' } }])
  const callsAfterSwitch = calls.length
  musicChip(block, 'music-stop').props.onClick()
  assert.equal(playing.calls.stop, 1)
  assert.equal(calls.length, callsAfterSwitch, '停止按钮不写设置')
  await musicChip(block, 'music-track-off').props.onClick()
  assert.equal(playing.calls.stop, 2, '选择关闭应立即停止')
  assert.deepEqual(calls.at(-1), { type: 'updateSettings', patch: { musicTrack: 'off' } })

  // Persistence failure while switching stops playback (no silent orphan tune).
  const failMusic = makeLoopSpy({ playing: 'highmoor' })
  const failTree = renderPanelSettings({
    state: panelMusicState({ track: 'highmoor' }),
    act: async () => ({ ok: false }),
    extraProps: { music: failMusic, ambient: makeLoopSpy() },
  })
  const failBlock = musicBlockOf(failTree)
  await musicChip(failBlock, 'music-track-evening-lamp').props.onClick()
  assert.deepEqual(failMusic.calls.play, ['evening-lamp'])
  assert.equal(failMusic.calls.stop, 1, '设置写入失败后应停止播放')

  // Stopped selection: play enabled, selecting another track only persists, play never writes settings.
  calls = []
  const stopped = makeLoopSpy()
  tree = renderWith(panelMusicState({ track: 'highmoor' }), stopped, makeLoopSpy(), calls)
  block = musicBlockOf(tree)
  assert.equal(ssrText(ssrOne(block, node => node.props && node.props['data-fw'] === 'music-status', '音乐状态')), '已停止 · 已选：云上坪')
  assert.equal(musicChip(block, 'music-track-highmoor').props['aria-pressed'], 'true')
  assert.equal(musicChip(block, 'music-play').props['aria-disabled'], undefined)
  assert.equal(musicChip(block, 'music-stop').props['aria-disabled'], 'true')
  await musicChip(block, 'music-track-saltmirror').props.onClick()
  assert.deepEqual(stopped.calls.play, [], '停止时切换曲目不应自动播放')
  assert.deepEqual(calls, [{ type: 'updateSettings', patch: { musicTrack: 'saltmirror' } }])
  const callsBeforePlay = calls.length
  musicChip(block, 'music-play').props.onClick()
  assert.deepEqual(stopped.calls.play, ['highmoor'])
  assert.equal(calls.length, callsBeforePlay, '播放按钮不应写设置')
  const stopsBeforeUnavailable = stopped.calls.stop
  musicChip(block, 'music-stop').props.onClick()
  assert.equal(stopped.calls.stop, stopsBeforeUnavailable, '停止不可用时点击不应调用 stop')
  await musicChip(block, 'music-track-off').props.onClick()
  assert.equal(stopped.calls.stop, stopsBeforeUnavailable + 1)
  assert.deepEqual(calls.at(-1), { type: 'updateSettings', patch: { musicTrack: 'off' } })

  // Pending: pending wins in status/aria, stop enabled, off stops + persists.
  calls = []
  const pending = makeLoopSpy({ pending: 'highmoor' })
  tree = renderWith(panelMusicState({ track: 'highmoor' }), pending, makeLoopSpy(), calls)
  block = musicBlockOf(tree)
  assert.equal(ssrText(ssrOne(block, node => node.props && node.props['data-fw'] === 'music-status', '音乐状态')), '正在准备：云上坪…')
  assert.equal(musicChip(block, 'music-play').props['aria-disabled'], 'true')
  assert.equal(musicChip(block, 'music-stop').props['aria-disabled'], undefined)
  assert.equal(ssrFind(block, node => node.props && /\bfw-ambient-dot\b/.test(String(node.props.className || '')) && /\bis-pending\b/.test(String(node.props.className || ''))).length, 1)
  await musicChip(block, 'music-track-off').props.onClick()
  assert.equal(pending.calls.stop, 1)
  assert.deepEqual(calls, [{ type: 'updateSettings', patch: { musicTrack: 'off' } }])

  // Missing music prop: Panel falls back to the silent player; controls remain usable and persist.
  calls = []
  tree = renderPanelSettings({
    state: panelMusicState({ track: 'off' }),
    act: recordAction(calls),
    extraProps: { music: undefined, ambient: makeLoopSpy() },
  })
  block = musicBlockOf(tree)
  assert.equal(ssrText(ssrOne(block, node => node.props && node.props['data-fw'] === 'music-status', '音乐状态')), '音乐已关闭')
  musicChip(block, 'music-play').props.onClick()
  await musicChip(block, 'music-track-saltmirror').props.onClick()
  assert.deepEqual(calls, [{ type: 'updateSettings', patch: { musicTrack: 'saltmirror' } }])
  musicChip(block, 'music-volume').props.onChange({ target: { value: '0.4' } })
  const fallbackTree = HOOK_RUNTIME.render(TH.components.Panel, LAST_PANEL_SSR_PROPS)
  const fallbackVolume = musicChip(musicBlockOf(fallbackTree), 'music-volume')
  assert.equal(fallbackVolume.props.value, 0.4)
  assert.equal(fallbackVolume.props['aria-valuetext'], '40%')
  fallbackVolume.props.onPointerUp()
  assert.deepEqual(calls.at(-1), { type: 'updateSettings', patch: { musicVolume: 0.4 } })
  HOOK_RUNTIME.reset()
})

test('3D-05 Panel 音乐音量：草稿立即 setVolume、flush 写设置且不碰环境音、0 保留；busy 仅禁用 5 个曲目 chip', () => {
  const calls = []
  const music = makeLoopSpy({ playing: 'saltmirror' })
  const ambient = makeLoopSpy({ playing: 'rain' })
  const tree = renderPanelSettings({
    state: panelMusicState({ track: 'saltmirror', volume: 0.25 }),
    act: recordAction(calls),
    extraProps: { music, ambient },
  })
  let block = musicBlockOf(tree)
  let volume = ssrOne(block, node => node.props && node.props['data-fw'] === 'music-volume', '音乐音量')
  assert.equal(volume.props.value, 0.25)
  assert.equal(volume.props['aria-valuetext'], '25%')
  assert.equal(ssrOne(block, node => node.props && node.props.className === 'fw-range-value', '音乐百分比').children[0], '25%')
  volume.props.onChange({ target: { value: '0.4' } })
  assert.deepEqual(music.calls.setVolume, [0.4], '拖动应立即作用于播放器')
  assert.deepEqual(calls, [], '350ms 内的持久化应等待 flush/定时器')
  assert.deepEqual(ambient.calls.setVolume, [], '音乐音量不得触碰环境音')
  let tree2 = HOOK_RUNTIME.render(TH.components.Panel, LAST_PANEL_SSR_PROPS)
  block = musicBlockOf(tree2)
  volume = ssrOne(block, node => node.props && node.props['data-fw'] === 'music-volume', '音乐音量')
  assert.equal(volume.props.value, 0.4)
  assert.equal(volume.props['aria-valuetext'], '40%')
  assert.equal(ssrOne(block, node => node.props && node.props.className === 'fw-range-value', '音乐百分比').children[0], '40%')
  volume.props.onPointerUp()
  assert.deepEqual(calls, [{ type: 'updateSettings', patch: { musicVolume: 0.4 } }])
  assert.deepEqual(ambient.calls.setVolume, [])
  assert.equal(ambient.calls.play.length, 0)
  assert.equal(ambient.calls.stop, 0)
  // A second flush without a pending timer is a no-op → no duplicate write.
  volume.props.onPointerUp()
  assert.equal(calls.length, 1)

  // 0 is a valid volume: displayed as 0%, applied immediately, persisted as 0 (not 0.25).
  const zeroCalls = []
  const zeroMusic = makeLoopSpy({ playing: 'saltmirror' })
  let zeroTree = renderPanelSettings({
    state: panelMusicState({ track: 'saltmirror', volume: 0.25 }),
    act: recordAction(zeroCalls),
    extraProps: { music: zeroMusic, ambient: makeLoopSpy() },
  })
  let zeroBlock = musicBlockOf(zeroTree)
  let zeroVolume = ssrOne(zeroBlock, node => node.props && node.props['data-fw'] === 'music-volume', '音乐音量')
  zeroVolume.props.onChange({ target: { value: '0' } })
  assert.deepEqual(zeroMusic.calls.setVolume, [0], '0 应立即传给播放器，不得按假值回退')
  zeroTree = HOOK_RUNTIME.render(TH.components.Panel, LAST_PANEL_SSR_PROPS)
  zeroBlock = musicBlockOf(zeroTree)
  zeroVolume = ssrOne(zeroBlock, node => node.props && node.props['data-fw'] === 'music-volume', '音乐音量')
  assert.equal(zeroVolume.props.value, 0)
  assert.equal(zeroVolume.props['aria-valuetext'], '0%')
  assert.equal(ssrOne(zeroBlock, node => node.props && node.props.className === 'fw-range-value', '音乐百分比').children[0], '0%')
  zeroVolume.props.onTouchEnd()
  assert.deepEqual(zeroCalls, [{ type: 'updateSettings', patch: { musicVolume: 0 } }])

  // Busy: all five music chips are natively disabled; play/stop keep aria-disabled (focus preserved).
  const busyCalls = []
  const busyMusic = makeLoopSpy({ playing: 'saltmirror' })
  const busyTree = renderPanelSettings({
    state: panelMusicState({ track: 'saltmirror' }),
    busy: true,
    act: recordAction(busyCalls),
    extraProps: { music: busyMusic, ambient: makeLoopSpy() },
  })
  const busyBlock = musicBlockOf(busyTree)
  const busyChips = ssrFind(busyBlock, node => node.props && /^music-track-/.test(String(node.props['data-fw'] || '')))
  assert.equal(busyChips.length, 5)
  assert.equal(busyChips.every(chip => chip.props.disabled === true), true, 'busy 时五个曲目 chip 都应禁用')
  assert.equal(busyChips.every(chip => chip.props.type === 'button'), true)
  const busyPlay = musicChip(busyBlock, 'music-play')
  const busyStop = musicChip(busyBlock, 'music-stop')
  assert.equal(busyPlay.props.disabled, undefined, '播放按钮用 aria-disabled，不用原生 disabled')
  assert.equal(busyStop.props.disabled, undefined, '停止按钮用 aria-disabled，不用原生 disabled')
  assert.equal(busyPlay.props['aria-disabled'], 'true')
  assert.equal(busyStop.props['aria-disabled'], undefined)
  const ambientChips = ssrFind(busyTree, node => node.props && /^ambient-track-/.test(String(node.props['data-fw'] || '')))
  assert.equal(ambientChips.length, 4)
  assert.equal(ambientChips.every(chip => chip.props.disabled === true), true, '环境音 chip 的 busy 行为保持不变')
  assert.deepEqual(busyMusic.calls, { play: [], stop: 0, setVolume: [] })
  assert.deepEqual(busyCalls, [])
  HOOK_RUNTIME.reset()
})

test('3D-05 静态接线：Overlay 两个 <audio>、导入同时停两者、音乐 effect 不播放/不串环境音、Panel 收独立 music prop', () => {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  const overlay = sourceBetween(source, 'function Overlay(props) {', "inject: ['slots', 'locale'],", 'Overlay')
  assert.ok(overlay.includes('const ambientAudioRef = useRef(null)'))
  assert.ok(overlay.includes('const ambient = useAmbientAudio(showError, ambientAudioRef)'))
  assert.ok(overlay.includes('const musicAudioRef = useRef(null)'))
  assert.ok(overlay.includes('const music = useMusicAudio(showError, musicAudioRef)'))
  assert.equal((overlay.match(/h\('audio', \{/g) || []).length, 2, 'Overlay 应恰有两个 audio 元素')

  // Both audio elements are always-mounted hidden siblings at the overlay root.
  const compactOverlay = overlay.replace(/\s+/g, ' ')
  for (const [ref, fw] of [['ambientAudioRef', 'ambient-audio'], ['musicAudioRef', 'music-audio']]) {
    assert.ok(
      compactOverlay.includes(`ref: ${ref}, 'data-fw': '${fw}', preload: 'none', loop: true, 'aria-hidden': 'true', style: { display: 'none' },`),
      `${fw} audio 元素应完整声明且无 src/autoplay`,
    )
  }
  assert.equal(/\bautoPlay\b|\bautoplay\b/.test(overlay), false, 'Overlay 不应包含 autoplay')

  // Music effects own only volume/off/pagehide/release; they never start playback or touch ambient.
  const musicEffects = sourceBetween(overlay, '// ---- music playback:', '// ---- capsule position override', 'music effects')
  assert.ok(musicEffects.includes('music.setVolume(musicVolume)'))
  assert.ok(musicEffects.includes("if (selectedMusicTrack === 'off') music.stop()"))
  assert.ok(musicEffects.includes('const onPageHide = () => music.stop()'))
  assert.ok(musicEffects.includes("window.addEventListener('pagehide', onPageHide)"))
  assert.ok(musicEffects.includes("window.removeEventListener('pagehide', onPageHide)"))
  assert.ok(musicEffects.includes('music.release()'))
  assert.equal(musicEffects.includes('music.play('), false, 'music effect 不得自动播放')
  assert.equal(/ambient\./.test(musicEffects), false, 'music effect 不得触碰 ambient')
  const ambientEffects = sourceBetween(overlay, '// ---- ambient playback:', '// ---- music playback:', 'ambient effects')
  assert.equal(ambientEffects.includes('music.'), false, 'ambient effect 不得触碰 music')
  assert.ok(ambientEffects.includes('ambient.release()'))
  assert.ok(ambientEffects.includes("if (selectedTrack === 'off') ambient.stop()"))

  // Import stops both loops and depends on both stable stop callbacks.
  const importBlock = sourceBetween(overlay, 'const handleImport = useCallback(async envelope => {', "}, [ambient.stop, music.stop, importSave, showToast])", 'handleImport')
  assert.ok(importBlock.includes('ambient.stop()'), '导入应停环境音')
  assert.ok(importBlock.includes('music.stop()'), '导入应停音乐')
  assert.ok(overlay.includes('}, [ambient.stop, music.stop, importSave, showToast])'), 'handleImport 依赖应包含两者 stop')
  // Panel receives the music player as its own prop, and has a no-op fallback for old callers.
  assert.match(overlay, /ambient,\s*music,\s*seasonInfo,/)
  assert.ok(source.includes('const musicPlayer = music || SILENT_LOOP_AUDIO'))
  assert.ok(source.includes('const SILENT_LOOP_AUDIO = Object.freeze({'))
})
