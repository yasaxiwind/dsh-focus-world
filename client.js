/**
 * 专注小世界 · Client 半边（Focus World · Client half）
 *
 * 通过 DSH 的 shell.overlay 挂载：小岛胶囊 + 展开面板。
 * 所有游戏状态与结算都来自 Host 的 /api/focus-world/*（走 DSH 认证链路）；
 * 这里只负责展示、计时插值、通知、环境音、本地化与界面偏好。
 * P1 (v0.2.0): Flowtime、中英双语、统计、导出/导入、环境音、季节效果、
 * 胶囊拖动、装饰展示、可选的 DSH 会话标题/待办手动选择。
 */
window.__ModuleLoader__.load({
  id: 'dsh-focus-world',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React

    const API = '/api/focus-world'
    const VERSION = '0.3.2'
    const NS = 'focus-world'
    const ASSET = name => `${API}/asset?name=${encodeURIComponent(name)}&v=${VERSION}`
    const cx = (...parts) => parts.filter(Boolean).join(' ')
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
    const MAX_IMPORT_BYTES = 512 * 1024
    const DRAG_THRESHOLD = 6
    const HISTORY_VIEW_LIMIT = 50
const REPORT_BUBBLE_MS = 10000
const BUBBLE_LEAVE_MS = 180
    const CAPSULE_DOCK_BAND = 10
    const CAPSULE_DOCK_HANDLE_WIDTH = 44
    const CAPSULE_DOCK_HANDLE_HEIGHT = 88

    // ------------------------------------------------------------------ dictionaries
    // Keys are semantic so a missing English entry can never leak Chinese into
    // the English UI; {name} placeholders follow DSH's locale format.
    const DICT_ZH = {
      appName: '专注小世界',
      close: '关闭',
      cancel: '取消',
      errorGeneric: '操作没有完成，请再试一次。',
      errorConnect: '小岛暂时连不上。',
      errorPillLoading: '正在叫醒小岛…',
      errorPillRetry: '小岛暂时连不上，点这里再试一次',
      closePanelAria: '关闭小岛面板',

      modeIdleKicker: '小岛在等你',
      modeIdleTitle: '开始一段专注，让这里长一点',
      modeIdleShort: '等你开始',
      modeFocusKicker: '专注中',
      modeFocusTitle: '小岛正在替你生长',
      modeFocusShort: '专注中',
      modePausedKicker: '已暂停',
      modePausedTitle: '暂停一下也没关系',
      modePausedShort: '已暂停',
      modeBreakKicker: '休息中',
      modeBreakTitle: '小岛也在歇一会儿',
      modeBreakShort: '休息中',
      modeFlowKicker: 'Flowtime · 专注中',
      modeFlowPausedKicker: 'Flowtime · 已暂停',

      durationMin: '{n} 分钟',
      durationSec: '{n} 秒',
      durationMinSec: '{m} 分 {s} 秒',
      durationHour: '{h} 小时',
      durationHourMin: '{h} 小时 {m} 分钟',

      reportWelcomeBack: '欢迎回来',
      reportAway: '你不在的时候，小岛也在生长',
      reportGrew: '这一轮，小岛长出了这些',
      reportEarlyGained: '提前收工，也留下了一点东西',
      reportEarlyKept: '提前收工，小岛记下了这段时间',
      reportFlowGained: 'Flowtime 收工，小岛长出了这些',
      reportFlowKept: 'Flowtime 收工，小岛记下了这段时间',
      reportEventDone: '专注完成',
      reportEventEarly: '提前收工',
      reportEventFlowDone: 'Flowtime 收工',
      reportEventFlowEarly: 'Flowtime 结束',
      reportPillDone: '完整一轮',
      reportPillEarly: '已按实际时长结算',
      reportPillFlowDone: '按实际专注结算',
      reportPillFlowEarly: '不足 5 分钟',
      reportMeta: '{duration} 专注 · {destination}',
      reportMetaFlow: '实际专注 {duration} · {destination}',
      reportHarvestTitle: '小岛自己结了果',
      reportHarvestPill: '空闲收获',
      harvestTitle: '收成',
      reportDupe: '又遇见《{title}》',
      reportDupeGold: '+{gold} 金币',
      reportTooShort: '这一轮不到 5 分钟，云舟空着手回来了。',
      reportTooShortNext: '下次见',
      reportBreakNote: '休息中',
      reportAccept: '收下',
      reportAcceptRest: '收下，继续休息',
      reportContinueBreak: '跳过休息，开始下一轮',
      reportContinue: '开始下一轮',
      reportSummaryNew: '新发现 {count} 条',
      reportSummaryCoins: '带回 {gold} 金币',
      reportSummaryNone: '这次没有新的发现或收成',
      reportJournalTotal: '手记累计已记下 {found} 条',
      reportBubbleTitleComplete: '专注完成',
      reportBubbleBodyComplete: '小岛把这一轮的东西收好了，点这里看看。',
      reportBubbleTitleNews: '小岛有新消息',
      reportBubbleBodyNews: '小岛把东西收好了，点这里看看。',
      rarityRare: '稀有',
      rarityCommon: '普通',

      welcomeTitle: '小岛在等你',
      welcomeIntro: '专注时，小岛替你生长；结束时，它带着新发现回来。',
      welcomeBullet1: '开始专注，小苔照看田地，鲸鱼云舟会替你出门。',
      welcomeBullet1Sub: '你只需要专注，不必照料或盯着它。',
      welcomeBullet2: '结束时收成、读见闻；休息时再种下一轮。',
      welcomeBullet2Sub: '作物会变成金币，小岛会慢慢变丰富。',
      welcomeBullet3: '每一轮专注，都会留下一点看得见的东西。',
      welcomeBullet3Sub: '不联网、不读取工作区、不监控你的屏幕。',
      welcomePrivacy: '不联网、不需要 API Key、不占用模型调用；进度只保存在这台电脑上。',
      welcomeExplore: '先看看小岛',
      welcomeStart: '开始第一轮 {minutes} 分钟',

      startTitle: '开始一段专注',
      startFootFixed: '提前结束也会按已专注时间结算；不足 5 分钟不会带回发现。',
      startFootFlow: 'Flowtime 不设结束时间；结束时按实际专注时间结算；不足 5 分钟不会带回发现。',
      startLater: '先不开始',
      startBusy: '正在开始…',
      startCta: '开始 {minutes} 分钟',
      startCtaFlow: '开始 Flowtime',
      modeLabel: '专注模式',
      modeFixed: '固定时长',
      modeFlow: 'Flowtime',
      modeFlowHelp: '正计时，不设结束时间；随时可以暂停或结束。结束时按实际专注时间结算：满 5 分钟计为完成并有机会带回发现，不足 5 分钟不计发现。',
      growthHelpTitle: '植物怎样生长？',
      growthHelpTime: '专注时 1 分钟 = 1 生长分钟；休息、空闲或离线时按 1/4 速度。单次未结算的空闲最多按 8 小时计。',
      growthHelpHarvest: '未成熟的进度会保留。成熟作物在专注结束时结算一次；休息或离线中成熟则自动收下，之后不会自动补种。',
      growthHelpFlow: '自动补种只在下一轮开始时进行。Flowtime 没有终点；结束前会一直按专注速度累计。',
      durationLabel: '这一轮专注多久？',
      durationRange: '{min}–{max} 分钟',
      custom: '自定义',
      minutesN: '{value} 分钟',
      customAria: '自定义专注时长（分钟）',
      customPreview: '将专注 {minutes} 分钟',
      customInvalid: '请输入 {min}–{max} 的整数',
      minutesUnit: '分钟',
      labelTitle: '这轮想做什么？',
      labelHint: '可选，只用于本轮显示与结算',
      labelPlaceholder: '例如：写完周报 / 读完这一章',
      labelAria: '这一轮想做什么',
      destTitle: '云舟去哪里？',
      destHint: '云舟会陪你走完这一轮',
      destLocked: '未解锁',
      destLockedBlurb: '在成长中解锁这条路线。',
      planSeeding: '开始时会自动补种：{crops}，共 {cost} 金币。',
      seedCropItem: '{name} ×{count}（{minutes} 生长分钟）',
      planNonePoor: '金币不足，本轮不会自动补种。',
      planAllPlanted: '地块都已种下，本轮不需要补种。',
      planAutoOff: '自动补种已关闭，本轮的田地将保持现在的样子。',
      planSkipped: '金币不够，另有 {count} 块地暂时空着。',
      planRareFallback: '稀有种子不会自动补种，本轮这些空地会改种晨芽。',

      dshPickerTitle: '从 DSH 会话中选一个标签',
      dshPickerHint: '这里的会话列表只用于显示最近会话的标题与未完成待办；不会保存会话 ID，也不读取会话正文。只有你点选的那一项会作为本轮标签。',
      dshPickerUnavailable: '当前环境没有提供 DSH 会话列表。',
      dshPickerEmpty: '没有可选的最近会话。',
      dshPickerSessions: '最近会话',
      dshPickerTodos: '未完成待办',
      dshPickerPickSession: '用「{title}」作为本轮标签',
      dshPickerPickTodo: '用待办「{todo}」作为本轮标签',

      panelTabsAria: '小岛面板',
      tabIsland: '小岛',
      tabJournal: '手记',
      tabStats: '统计',
      tabSettings: '设置',
      statusIdle: '空闲',
      statusFocusing: '专注中',
      statusPaused: '已暂停',
      statusBreak: '休息中',
      chipCoins: '{coins} 金币',
      chipFocusMin: '{minutes} 分钟专注',
      chipFound: '已记下 {found} 条',
      chipFoundAria: '已记下 {found} 条发现',
      remainingAria: '剩余 {time}',
      elapsedAria: '已专注 {time}',
      startFocus: '开始专注',
      pauseButton: '暂停',
      resumeButton: '继续',
      endEarly: '提前结束',
      endFlow: '结束并结算',
      cancelEnd: '取消结束',
      confirmEndDuration: '已专注 {duration}，按实际时长结算。',
      confirmEndUnderFive: '已专注 {duration}；不足 5 分钟，结算不会带回发现。',
      endConfirmButton: '收工',
      endConfirmAria: '确认提前结束这轮专注',
      endFlowConfirmButton: '结束并结算',
      endFlowConfirmAria: '确认结束本轮 Flowtime 并结算',
      breakSub: '小岛慢下来，云舟也回来了',
      skipBreak: '跳过休息',

      fieldsTitle: '田地',
      fieldsHintFocus: '专注中，小苔在田边照料',
      fieldsHintPaused: '已暂停，小苔也在歇脚',
      fieldsHintIdle: '点空地，小苔来种下一轮',
      fieldsAuto: '下次开始会自动补种：{crops}，共 {cost} 金币。',
      fieldsPartial: '金币不够，下次开始时不会自动补种。',
      fieldsAllPlanted: '地块都已种下；专注结束时，成熟作物会自动收成并换成金币。',
      fieldsOff: '自动补种已关闭，田地将保持现在的样子。',
      fieldsRareFallback: '稀有种子不会自动补种，下次开始时这些空地会改种晨芽。',
      fieldsGrowthHint: '专注时生长；休息与闲置按 1/4 速度，未成熟进度保留。成熟在专注结束或休息/离线结算时收下。',
      plotLocked: '扩建后可用',
      plotTapTitle: '点这里种下一轮',
      plotAriaLocked: '第 {index} 块地，未开垦',
      plotBoardEyebrow: '草地告示牌',
      plotBoardView: '点击查看',
      plotBoardName: '扩建地块 {index}',
      plotBoardNeedGold: '还差 {n} 金币',
      plotBoardAria: '第 {index} 块地，扩建告示牌：{name}，需要 {cost} 金币。{hint}',
      plotUnlockTitle: '扩建第 {index} 块地？',
      plotUnlockCoins: '你现在有 {coins} 金币',
      plotUnlockConfirm: '花 {cost} 金币扩建',
      plotUnlockPrereq: '先完成「{name}」',
      plotAriaCrop: '第 {index} 块地，{crop}，{percent}%',
      plotAriaEmpty: '第 {index} 块地，空地，点击种植',
      plotAriaEmptyFocus: '第 {index} 块地，空地，专注结束后可种',
      plotEmpty: '空地',
      plotMature: '已成熟 · 等待结算',
      plotGrowing: '生长中 {percent}%',
      plotTapHint: '点击种下一轮',
      plotTapHintFocus: '专注中，结束后可种',
      pickerTitle: '在第 {index} 块地种什么？',
      pickTitle: '花 {cost} 金币种下{name}',
      pickTitlePoor: '金币不足（需要 {cost}）',
      pickPoorTag: '金币不足',
      pickerRareHint: '稀有种子不会自动补种（可在设置里开启）。',
      coinsAmount: '{coins} 金币',
      upgradesTitle: '慢慢长大',
      upgradesOwned: '已解锁 {owned}/{total}',
      decoTitle: '小岛陈设',
      decoOwnedCount: '已布置 {owned}/{total}',
      upgradeOwned: '已解锁',
      decoOwned: '已布置',
      unlockCost: '解锁 {cost}',
      placeCost: '布置 {cost}',
      upgradePrereq: '先完成前面的解锁',
      upgradePrereqNamed: '先解锁「{names}」',
      nameListSeparator: '、',
      upgradeNeedDiscoveries: '还需要 {n} 个发现',
      upgradeNeedGold: '还差 {n} 金币',
      upgradeCost: '需要 {n} 金币',
      upgradeWaitingPrereq: '前置未满足',
      upgradeWaitingDiscoveries: '发现还不够',
      upgradeWaitingGold: '金币还不够',
      upgradeFocusNote: '专注中，解锁和布置先等这一轮结束。',
      upgradeNeedRareDiscovery: '需要稀有发现「{name}」',
      upgradeRareDiscoveryFound: '已遇见稀有发现「{name}」',
      upgradeWaitingRareDiscovery: '还没遇见「{name}」',
      upgradeBalanceAfter: '购买后还剩 {coins} 金币',
      upgradeSeedAfterTitle: '下一轮补种预览（按现在的空地）',
      upgradeSeedAfterPlan: '自动补种将用 {cost} 金币种下 {planted} 块地',
      upgradeSeedAfterEmpty: '另有 {count} 块地会暂时空着',
      upgradeSeedAfterNone: '下一轮没有空地需要补种',
      upgradeSeedAfterOff: '自动补种已关闭，下一轮不会自动花种子钱',
      upgradeSeedConfirmTitle: '买下「{name}」后，下一轮种子钱不够',
      upgradeSeedConfirmContinue: '仍要购买',
      upgradeBenefitCrop: '解锁后：{crop} · {minutes} 生长分钟成熟 · 种子 {seed} → 收成 {harvest} 金币；{role}',
      cropRoleStar: '适合 50 分钟；也是后续三种种子的前置',
      cropRoleRainbud: '更适合 15 分钟；更长专注里每轮只收一茬',
      cropRoleRadish: '适合 25 分钟；也是夜光草的前置',
      cropRoleBerry: '适合 35 分钟；也是夜光草的前置',
      cropRoleGlowgrass: '适合 50–120 分钟；35 分钟低于山莓；默认不自动续种',
      cropUnlockNotice: '「{name}」已解锁。可在空地种下；开启自动补种时，下次开始会按地块最近种下的作物继续。',
      cropUnlockNoticeRare: '稀有种子默认不会自动续种：可在设置里开启「稀有种子也自动补种」，或每次手动种下。',
      cropUnlockNoticeDismiss: '知道了',
      plantToEmpty: '去种下',
      plantToEmptyMeta: '可种下 {count} 块空地（-{cost} 金币）',
      plantToEmptyPoor: '金币不够，暂时种不了',
      plantToEmptyAria: '把 {count} 块空地种成 {crop}，花 {cost} 金币',
      reportRareRenewHint: '第一次收到稀有作物。稀有种子默认不会自动续种：下一轮可在空地手动种下，或在设置里开启「稀有种子也自动补种」。',

      journalIntro: '旅者云舟带回来的小东西。完成专注，或专注满 5 分钟后收工，都会至少带回一条发现；完整完成时偶尔多带一条。',
      journalLockedTitle: '云舟还没有去过{destination}。',
      journalLockedNote: '等路通了，手记会自己多出几页。',
      journalEmptyUnlocked: '这一带还很安静。下一趟回来，也许会多出点什么。',
      journalSeenAgain: '又遇见了它。',
      journalCompleteEyebrow: '手记里多出来的一页',
      journalCompleteNearForest: '蕨芽、橡果、旧路标，还有溪水退去后留下的脚印，你都见过了。林径还是原来那条林径。往后再走，风景不会特意为你改变，但风经过时，会先认出你。',
      journalCompleteWindbellValley: '檐下的风铃、墙头的蓝藤、谷顶那只小铜铃，你都听过了。风铃谷不急着留你；往后再来，坐在坡上等一朵云，等风自己路过就好。',
      journalCompleteFireflyMarsh: '水面上的灯河、芦苇间的空水洼、泥里藏着的星，你都见过了。天黑时它们照旧亮着，天亮时照旧藏好；你来看它们，它们很高兴，你不来，它们也过得很好。',
      journalCompleteWickholmCape: '潮灯岬的灯里，养着一小片不肯熄的黄昏。潮水写过的台阶、朝着海的邮筒、窗台上的第二只杯子、没有地址的信——我都收在这几页里了。守灯的人叫阿汐；隔着雾，我们互相答了三次，我又多答了一下，门就开了。往后雾还会再起，潮水还会漫上石阶；只要那盏灯亮着，我就知道，雾那边有人留着窗。',
      journalCompleteWickholmCapeSign: '——云舟',
      journalCompleteWickholmCapeEyebrow: '潮灯岬留页',
      journalCompleteEmberSpringEyebrow: '暖泉坳留页',
      journalCompleteEmberSpring: '暖泉坳的石头里，藏着一小片不肯凉的地气。池沿的薄霜、石缝里的暖、平石上那把旧木勺、白气写了又散的字，我都收在这几页里了。这里没有谁守着，也没有门要敲；山坳只是暖着，谁飞累了，都可以在热石上歇一歇。往后风还会冷，霜还会落，只要想起这一小片暖，我就知道，自己也有个地方可以停一停。',
      journalCompleteEmberSpringSign: '——云舟',
      journalCompleteSaltmirrorFlatsEyebrow: '盐镜原留页',
      journalCompleteSaltmirrorFlats: '盐镜原的白天很亮，亮得把天放到了脚下。我记得盐壳上细小的盐花，记得正午那一道跟着翼尖走的淡影，也记得旧木耙在盐垄上留下的整齐纹路；风来时，盐粒滚成白浪，雨停后，一洼一洼的水把天收拢又散开。走到镜的边，我才看见水上只有自己的那盏灯，碎在涟漪里，又慢慢拢回来。这片原上没有人等我，也没有谁跟着我；天在上面，也在下面，我只管慢慢飞过去，把这一片白留在页间。',
      journalCompleteSaltmirrorFlatsSign: '——云舟',
      journalCompleteHighmoorEyebrow: '云上坪留页',
      journalCompleteHighmoor: '云上坪的风从更高处来，也更干净。穿过一层层云阶时，翼尖的水珠被吹干了；雨落在身下，云瀑在崖沿缓缓垂落。我记得石台上短暂的停歇，记得小湖里只盛着一小片天，记得一颗星先亮起来，也记得云缝底下那片深蓝里，小岛只亮着一点灯。从这么高的地方看，来处小了，却没有变远。等我看够了，就顺着风回去；天色还早，云还在，起飞时，翅膀上的风会和来时一样清。',
      journalCompleteHighmoorSign: '——云舟',
      regionPageEyebrow: '手记里的新地方',
      regionUnlockWickholmCapeTitle: '雾外有灯',
      regionUnlockWickholmCape: '云舟把那粒从泥里捡回的星片带在身边，让它挨着灯笼。入夜后，萤火湿地照旧亮成一条河，可更远的水面上，又浮起一点小小的光——不是应和萤火，是隔着雾，朝这边应了一声。云舟循着那点光飞过芦苇，飞过潮声，一直飞到雾的尽头。',
      regionKeeperNotMet: '守灯人 · 未遇见',
      regionKeeperMet: '阿汐 · 守灯人 · 已遇见',
      regionOpen: '翻开这一页',
      regionOpenAria: '翻开{destination}这一页',
      regionPageClose: '合上这一页',
      regionSceneAlt: '海雾里的岬角：一座亮着灯的灯塔、守灯人的小屋，石阶通向水边。',
      regionUnlockEmberSpringTitle: '霜停之处',
      regionUnlockEmberSpring: '云舟飞过许多地方，手记添了一页又一页，也认得了岛上那些细小的记号。这天清晨，它沿着背风的山脊飞，望见岩缝里升起一线白气，把四周的霜烘化了一小圈。别处的霜还硬着，只有那里是软的、暖的。云舟压低灯笼，跟着白气往里飞；山脊背后，石池一口接一口露出来——原来这山坳一直把一口暖气含在背风处，今天才呼给云舟看。',
      regionSceneAltEmberSpring: '背风山坳里的几口石池：白气缓缓升起，池沿结着薄霜，石缝里透着暖色，池边的平石上搁着一把旧木勺。',
      regionUnlockSaltmirrorFlatsTitle: '盐上有天',
      regionUnlockSaltmirrorFlats: '雨停不久，云舟飞过一道低矮的盐脊，前方的地面忽然亮了起来。起初它以为是贴着地平线的薄云，飞近些才看清，那是一大片盐壳，壳上积着浅浅一层水，把整片天安安稳稳地接住了。盐壳之间有一线亮光，顺着地势一直铺向远处。云舟放低灯笼，让自己飞得慢一点，贴着这道亮光往里飞；水里的天光跟着它往前移，白盐在身下一点点展开，像另一片刚被雨洗过的天空。',
      regionSceneAltSaltmirrorFlats: '雨后的盐镜原：浅水铺在白色盐壳上，把天光与云影收在脚下，左前方搁着一把旧木耙，近处结着细小的盐花。',
      whaleAltSaltmirror: '云舟低低掠过盐镜原，一侧云翼轻轻压低，灯笼垂向水面，灯光落在涟漪里，碎成几瓣。',
      regionUnlockHighmoorTitle: '晴在云上',
      regionUnlockHighmoor: '云舟往高处飞的那天，低处的雨云正一层层堆起来，一直铺到天边，云底还垂着雨丝。它钻过最下面一层湿云，翼尖挂满水珠，鼻尖全是雨的气味；越往上，风越干，湿意慢慢退尽。四周的云一团叠着一团，像被风随手堆起的阶；等最后一片云从身下退开，前面露出一片从没到过的高坪：草色很深，崖沿的云正缓缓往下淌，连空气都透着蓝。',
      regionSceneAltHighmoor: '云层之上的高坪：草甸贴着崖沿，云瀑缓缓垂进云海，高处亮着一颗星，极远的蓝里只有一粒岛影和一点灯。',
      whaleAltHighmoor: '云舟停在崖沿，云翼松松收拢，身子微微偏向远方的家岛，星灯低低亮着，云从身下流过。',

      tabMail: '邮局',
      mailTitle: '邮局',
      mailEyebrow: '潮灯岬来信',
      mailReplyPrompt: '写回信',
      mailReplyHint: '两封都可以寄，没有哪一封更对。寄出的那一封，会留在信里。',
      mailReplyGroupAria: '选一封回信',
      mailSendReply: '交给云舟',
      mailSendBusy: '正在交给云舟…',
      mailReplyFailed: '回信还没寄出去，还在这里。再试一次。',
      mailWaitingTitle: '回信还在路上',
      mailWaitingBody: '云舟把回信带走了。等信到了，下次打开这里时，就能读到回音。',
      mailTabNewLetterAria: '邮局，有新信',
      mailTabNewKeepsakeAria: '邮局，有新到的留页',
      mailFromAxi: '阿汐 · 寄给岛上的你',
      mailFromIslander: '岛上的你 · 寄给阿汐',
      mailYourReplyLabel: '你的回信',
      mailFinishedNote: '信就到这里了。想来的时候，再来读。',
      mailArchiveLabel: '往来信件',
      mailReplied: '已回信',
      mailBackMail: '邮局',
      mailBackArchive: '往来信件',

      statsIntro: '最近 {count} 轮专注的汇总，只保存在本机，不会上传。',
      statsRounds: '轮数',
      statsCompleted: '完成',
      statsEarly: '提前',
      statsTotalFocus: '总专注',
      statsAverage: '平均每轮',
      statsCompletionRate: '完成率',
      statsListTitle: '最近记录',
      statsEmptyTitle: '还没有专注记录',
      statsEmptyText: '完成一轮专注后，这里会记下实际时长、模式与收获。',
      roundModeFlow: 'Flowtime',
      roundModeFixed: '固定时长',
      roundStatusCompleted: '完成',
      roundStatusEarly: '提前结束',
      roundStatusFlowEarly: '不足 5 分钟',
      roundDestinationUnknown: '未知目的地',
      statsNewFinds: '新发现 {n}',
      statsDupeFinds: '重复 {n}',
      statsHarvestGold: '收成 +{gold} 金币',
      statsNoRewards: '这一轮没有带回发现或收成',
      statsNewList: '新发现：{titles}',
      statsRepeatList: '又遇见：{titles}',
      statsLabel: '标签：{label}',

      settingsIntro: '小岛只按你的指示计时。它不会监控你的屏幕，也不会验证你是否分心。',
      settingDefaultLabel: '默认专注时长',
      settingDefaultHint: '固定时长使用这个默认值；胶囊 ▶ 和开始面板会沿用最近一次专注的模式。开始固定时长专注后，会记住这轮选的分钟数。',
      settingCustomLabel: '自定义默认时长',
      settingCustomHint: '输入 {min}–{max} 的整数，按回车或移开输入框保存。',
      settingCustomAria: '自定义默认专注时长',
      settingDefaultAria: '{value} 分钟',
      autoBreakLabel: '自动开始休息',
      autoBreakHint: '完成专注后自动休息 5–10 分钟；随时可以跳过，也可以直接开始下一轮。',
      autoReplantLabel: '自动补种',
      autoReplantHint: '开始专注时，自动为空地买种、种下（花金币）。',
      autoSeedRareLabel: '稀有种子也自动补种',
      autoSeedRareHint: '仅当「自动补种」开启时生效，默认关闭。关闭时，稀有种子不会自动买种；上次种稀有作物的空地会改种晨芽。',
      soundLabel: '完成提示音',
      soundHint: '结算时播放一声很轻的合成音，不加载音频文件。',
      notifyLabel: '系统通知',
      notifyHint: '页面不在前台时，用系统通知告诉你专注结束了。只有在这里点「允许系统通知」后才会请求权限。',
      notifyStatusAllowed: '已允许系统通知',
      notifyStatusNeeded: '尚未允许系统通知',
      notifyStatusBlocked: '系统或浏览器已拦截通知；请在浏览器或系统设置里允许。',
      notifyStatusUnsupported: '当前环境不支持系统通知',
      notifyAllow: '允许系统通知',
      notifyRecheck: '检查权限',
      showCapsuleLabel: '显示小岛胶囊',
      showCapsuleHint: '关闭后只保留右下角的小叶子入口，仍可打开面板。',
      defaultDurationError: '默认专注时长需要是 {min}–{max} 的整数。',

      ambientTitle: '环境音',
      ambientHint: '本地合成的离线循环；只有点“播放”才会出声，播放中切换音轨会直接换播，切到“关闭”会立即停止。',
      ambientGroupAria: '环境音音轨',
      ambientOff: '关闭',
      ambientRain: '雨声',
      ambientBreeze: '林风',
      ambientStream: '溪流',
      ambientVolumeLabel: '环境音音量',
      ambientPlay: '播放',
      ambientStop: '停止',
      ambientPlayAria: '播放所选环境音',
      ambientStopAria: '停止环境音',
      ambientPlaying: '正在播放：{track}',
      ambientStopped: '已停止 · 已选：{track}',
      ambientOffState: '环境音已关闭',
      ambientStarting: '正在准备：{track}…',
      errAmbientPlay: '环境音没有播放成功，已停止。可以稍后再试。',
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

      seasonWeather: '{season} · {weather}',
      seasonSpring: '春',
      seasonSummer: '夏',
      seasonAutumn: '秋',
      seasonWinter: '冬',
      weatherClear: '晴',
      weatherRain: '雨',
      weatherSnow: '雪',
      seasonTitle: '季节与天气',
      seasonEffectsLabel: '场景氛围',
    seasonEffectsHint: '根据本机日期与时间，为小岛换上四季景色、晨/午/昏/夜的光线与少量天气和季节细节；纯装饰，不影响任何数值。关闭后回到原来的小岛。',

      capsuleLabel: '小岛胶囊位置',
      capsuleHint: '按住胶囊拖动可移动；拖到靠近左右边缘的地方松手，会收入侧边；点按侧边把手可再展开。位置只保存在本机，窗口变化时会自动收回可视区域。',
      capsuleReset: '重置胶囊位置',
      capsuleCornerBR: '右下',
      capsuleCornerBL: '左下',
      capsuleCornerTL: '左上',
      capsuleCornerTR: '右上',
      capsuleMoveTo: '把胶囊移到{corner}',
      capsuleQuickStart: '开始 {minutes} 分钟',
      quickStartAria: '开始 {minutes} 分钟专注',
      capsuleQuickStartFlow: '开始 Flowtime',
      quickStartFlowAria: '开始 Flowtime 专注',
      openPanelAria: '打开专注小世界',
      openPanelFullAria: '打开小岛面板',
      capsuleBreakDesc: '小岛正在歇一会儿',
      helperRoleLabel: '小苔 · 照看田地',
      whaleAlt: '云舟，一只带着星光灯笼的小鲸鱼',
      whaleAltRain: '云舟举着一片大叶子，替星灯挡雨',
      whaleAltSnow: '云舟戴着一顶雪帽，肩上落着薄雪',
      whaleAltHush: '云舟在晴夜里安静守灯，翅膀收拢，眼睛半闭',
      whaleAltEmber: '云舟朝暖融融的石池低下鼻尖，云翼松松收拢，灯笼垂得很低，光落在升起的白气上。',
      capsuleWorldCropRipe: '{crop}已经熟了',
      capsuleWorldCropGrowing: '{crop}正在长',
      capsuleWorldCropEmpty: '田里空着',
      capsuleWorldIdle: '{crop} · 小苔在田边',
      capsuleWorldFocus: '{crop} · 云舟在{destination}',
      capsuleWorldBreak: '{crop} · 云舟回来了',
      capsuleOpenAria: '打开小岛面板。{kicker}。{detail}。{world}',
      capsuleExpandAria: '展开小岛胶囊。{kicker}。{detail}。{world}',
      capsuleUnreadReport: '有新的结算',

      linkLabel: '关联 DSH 会话',
      linkHint: '开启后，开始面板会出现最近的 DSH 会话标题与未完成待办列表，供你手动点选一个作为本轮标签；不会读取会话正文，也不会保存会话 ID。关闭时完全不读取会话数据。',

      dataTitle: '存档与备份',
      dataCopy: '把存档导出为一个 JSON 文件，或从备份文件导入。导入会替换当前存档和进行中的会话。',
      exportButton: '导出存档',
      exporting: '正在导出…',
      importButton: '导入存档…',
      importTooLarge: '文件太大：存档不能超过 512 KiB。',
      importEmpty: '这个文件是空的。',
      importInvalidJson: '这个文件不是有效的 JSON。',
      importInvalidFormat: '这不是可读取的专注小世界存档（需要 focus-world-save 格式，或存档版本过新）。',
      importReadError: '读取文件失败，请重试。',
      importConfirmTitle: '确认导入这份存档？',
      importConfirmWarning: '导入会替换当前存档和进行中的专注/休息，界面也会按新存档重置。导入前会自动备份当前存档；此操作不可撤销。',
      importFile: '文件：{name}',
      importConfirmButton: '导入并替换',
      importing: '正在导入…',
      importSuccess: '已导入存档，小岛已换成新存档里的样子。',
      importFailed: '导入失败，当前存档没有变化。',
      exportSuccess: '存档已导出为文件。',
      exportFailed: '导出失败，请稍后再试。',
      exportInvalid: '导出的数据格式不对，没有保存文件。',

      dangerTitle: '重置存档',
      dangerCopy: '清空小岛、专注记录、发现与解锁，回到初始状态。此操作不可恢复；不会删除 DSH 的其他数据，也不会联网。',
      resetOpen: '重置…',
      resetConfirm: '确定清空所有进度',
      aboutLine: 'v{version} · 一个安静的专注陪伴插件',
      aboutPrivacy: '数据只保存在本机 DSH 数据目录的 focus-world 文件夹。不联网、不上传、不读取工作区或凭据、不占用模型调用。',
      aboutPrivacyLink: 'DSH 会话关联默认关闭；只有你开启关联并打开开始面板时，才读取最近会话的标题与未完成待办，且不会保存会话 ID 或会话正文。',

      notifyTitle: '专注完成',
      notifyBody: '小岛收下了这一轮，云舟也回来了。',
      errNotifyUnsupported: '这个环境不支持系统通知。',
      errNotifyDenied: '系统通知权限被拒绝了，可以在系统或应用的通知设置里重新允许。',
      errNotifyNotGranted: '没有拿到通知权限，之后可以再开启。',

      errFocusActive: '已经有一轮专注在进行中。',
      errNoActiveFocus: '现在没有进行中的专注。',
      errNoActiveBreak: '现在没有正在进行的休息。',
      errInvalidMinutes: '专注时长需要在 5–120 分钟之间。',
      errInvalidDestination: '没有这个目的地。',
      errDestinationLocked: '这个目的地还没有解锁。',
      errPlotUnavailable: '这块地还没有解锁。',
      errPlotOccupied: '这块地已经种下作物了。',
      errInvalidCrop: '没有这种作物。',
      errCropLocked: '这种作物还没有解锁。',
      errInsufficientGold: '金币还不够。',
      errInvalidUpgrade: '没有这项解锁。',
      errUpgradeOwned: '已经解锁过了。',
      errDiscoveryRequired: '还没遇见解锁它的稀有发现。',
      errUpgradeLocked: '需要先完成前面的解锁。',
      errInsufficientDiscoveries: '收集的独特发现还不够。',
      errInvalidSettings: '设置的值不合法。',
      errInvalidRequest: '请求格式不正确。',
      errUnknownAction: '这个操作不存在。',
      errImportTooLarge: '导入文件太大（上限 512 KiB），当前存档没有变化。',
      errImportInvalid: '导入文件格式或内容不合法，当前存档没有变化。',
      errImportEnvelope: '导入文件不是有效的专注小世界存档，当前存档没有变化。',
      errImportState: '导入文件里的存档没有通过校验，当前存档没有变化。',
      errImportFailed: '导入没有完成，当前存档没有变化。',
      errExportFailed: '导出失败，请稍后再试。',
      errInternal: '小岛暂时出了点问题，请稍后再试。',
      errMailLocked: '这里还没有你的信。',
      errMailWaiting: '回信还在路上，过一阵再来看看。',
      errMailComplete: '这些信已经写到了最后一页。',
      errMailNotCurrent: '这封信已经不在等你回信了。',
      errMailInvalidReply: '这封回信没能寄出。',
    }

    const DICT_EN = {
      appName: 'Focus World',
      close: 'Close',
      cancel: 'Cancel',
      errorGeneric: 'Something didn’t go through. Please try again.',
      errorConnect: 'The island can’t be reached right now.',
      errorPillLoading: 'Waking up the island…',
      errorPillRetry: 'Can’t reach the island. Click to try again.',
      closePanelAria: 'Close island panel',

      modeIdleKicker: 'Your island is waiting',
      modeIdleTitle: 'Start a focus session and let it grow',
      modeIdleShort: 'Ready',
      modeFocusKicker: 'Focusing',
      modeFocusTitle: 'Your island is growing for you',
      modeFocusShort: 'Focusing',
      modePausedKicker: 'Paused',
      modePausedTitle: 'It’s okay to take a pause',
      modePausedShort: 'Paused',
      modeBreakKicker: 'On a break',
      modeBreakTitle: 'The island is taking a breather too',
      modeBreakShort: 'On a break',
      modeFlowKicker: 'Flowtime · Focusing',
      modeFlowPausedKicker: 'Flowtime · Paused',

      durationMin: '{n} min',
      durationSec: '{n} sec',
      durationMinSec: '{m} min {s} sec',
      durationHour: '{h} hr',
      durationHourMin: '{h} hr {m} min',

      reportWelcomeBack: 'Welcome back',
      reportAway: 'The island kept growing while you were away',
      reportGrew: 'Here’s what grew this session',
      reportEarlyGained: 'You stopped early, and still brought something home',
      reportEarlyKept: 'You stopped early; the island remembers the time',
      reportFlowGained: 'Flowtime wrapped up, and here’s what grew',
      reportFlowKept: 'Flowtime wrapped up; the island remembers the time',
      reportEventDone: 'Focus complete',
      reportEventEarly: 'Stopped early',
      reportEventFlowDone: 'Flowtime complete',
      reportEventFlowEarly: 'Flowtime ended',
      reportPillDone: 'Full session',
      reportPillEarly: 'Settled by actual time',
      reportPillFlowDone: 'Settled by actual focus time',
      reportPillFlowEarly: 'Under 5 minutes',
      reportMeta: '{duration} focused · {destination}',
      reportMetaFlow: '{duration} of actual focus · {destination}',
      reportHarvestTitle: 'The island bore fruit on its own',
      reportHarvestPill: 'Idle harvest',
      harvestTitle: 'Harvest',
      reportDupe: 'Saw “{title}” again',
      reportDupeGold: '+{gold} coins',
      reportTooShort: 'Under 5 minutes, so Yunzhou came back empty-handed.',
      reportTooShortNext: 'Maybe next time',
      reportBreakNote: 'On a break',
      reportAccept: 'Keep it',
      reportAcceptRest: 'Keep it and keep resting',
      reportContinueBreak: 'Skip the break and start another round',
      reportContinue: 'Start another round',
      reportSummaryNew: 'New discoveries: {count}',
      reportSummaryCoins: 'Brought back {gold} coins',
      reportSummaryNone: 'No new discoveries or harvest this time',
      reportJournalTotal: 'Journal total: {found}',
      reportBubbleTitleComplete: 'Focus complete',
      reportBubbleBodyComplete: 'The island has put this round’s finds away. Click to take a look.',
      reportBubbleTitleNews: 'News from the island',
      reportBubbleBodyNews: 'The island has put everything away. Click to take a look.',
      rarityRare: 'Rare',
      rarityCommon: 'Common',

      welcomeTitle: 'Your island is waiting',
      welcomeIntro: 'While you focus, the island grows for you. When you finish, it comes back with new discoveries.',
      welcomeBullet1: 'Start a session: Xiaotai tends the fields, and Yunzhou the whale sets off.',
      welcomeBullet1Sub: 'You just focus — no tending or watching needed.',
      welcomeBullet2: 'Collect the harvest and read the finds when you finish; plant the next round during a break.',
      welcomeBullet2Sub: 'Crops turn into coins, and the island slowly fills with life.',
      welcomeBullet3: 'Every focus session leaves something you can see.',
      welcomeBullet3Sub: 'No network, no workspace reads, no screen monitoring.',
      welcomePrivacy: 'No network, no API key, no model calls; progress stays on this computer.',
      welcomeExplore: 'Look around first',
      welcomeStart: 'Start a {minutes}-minute first session',

      startTitle: 'Start a focus session',
      startFootFixed: 'Ending early still settles by the time you focused; under 5 minutes brings no discovery.',
      startFootFlow: 'Flowtime has no set end time; when you end it, it settles by the time you actually focused; under 5 minutes brings no discovery.',
      startLater: 'Not now',
      startBusy: 'Starting…',
      startCta: 'Start {minutes} min',
      startCtaFlow: 'Start Flowtime',
      modeLabel: 'Focus mode',
      modeFixed: 'Fixed',
      modeFlow: 'Flowtime',
      modeFlowHelp: 'A count-up timer with no set end; pause or end it whenever you like. It settles by your actual focus time: 5 minutes or more counts as complete and may bring discoveries home; under 5 minutes brings none.',
      growthHelpTitle: 'How crops grow',
      growthHelpTime: 'Focus grows crops 1 minute per minute. Breaks and idle grow them at 1/4 speed; one unsettled idle gap counts up to 8 hours.',
      growthHelpHarvest: 'Growing progress carries over. Ripe crops settle once when a focus session ends; if they ripen during a break or offline, they are harvested once automatically. Neither auto-replants.',
      growthHelpFlow: 'Auto-seeding happens only when the next round starts. Flowtime has no endpoint; it keeps counting at focus speed until you end it.',
      durationLabel: 'How long is this session?',
      durationRange: '{min}–{max} min',
      custom: 'Custom',
      minutesN: '{value} min',
      customAria: 'Custom focus length (minutes)',
      customPreview: 'You’ll focus for {minutes} min',
      customInvalid: 'Enter a whole number from {min} to {max}',
      minutesUnit: 'minutes',
      labelTitle: 'What are you working on?',
      labelHint: 'Optional; shown for this round and its report',
      labelPlaceholder: 'e.g. Finish the weekly report / Read this chapter',
      labelAria: 'What are you working on this round',
      destTitle: 'Where should Yunzhou go?',
      destHint: 'Yunzhou will be with you for the whole round',
      destLocked: 'Locked',
      destLockedBlurb: 'Unlock this route as your island grows.',
      planSeeding: 'Auto-seed: {crops} · {cost} coins total.',
      seedCropItem: '{name} ×{count} ({minutes} growth min)',
      planNonePoor: 'Not enough coins, so nothing will be seeded this round.',
      planAllPlanted: 'Every plot is planted already; no seeding needed this round.',
      planAutoOff: 'Auto-seeding is off, so the fields stay as they are this round.',
      planSkipped: 'Not enough coins; plots left empty for now: {count}.',
      planRareFallback: 'Rare seeds are not auto-seeded; those plots will be sown with Morning Sprout this round.',

      dshPickerTitle: 'Pick a label from a DSH session',
      dshPickerHint: 'This list is used only to show recent session titles and open todos; session IDs are never saved and conversation content is never read or saved. Only the item you click becomes this round’s label.',
      dshPickerUnavailable: 'This environment doesn’t expose the DSH session list.',
      dshPickerEmpty: 'No recent sessions to pick from.',
      dshPickerSessions: 'Recent sessions',
      dshPickerTodos: 'Open todos',
      dshPickerPickSession: 'Use “{title}” as this round’s label',
      dshPickerPickTodo: 'Use the todo “{todo}” as this round’s label',

      panelTabsAria: 'Island panel',
      tabIsland: 'Island',
      tabJournal: 'Journal',
      tabStats: 'Stats',
      tabSettings: 'Settings',
      statusIdle: 'Idle',
      statusFocusing: 'Focusing',
      statusPaused: 'Paused',
      statusBreak: 'On a break',
      chipCoins: '{coins} coins',
      chipFocusMin: '{minutes}m focused',
      chipFound: 'Recorded {found}',
      chipFoundAria: 'Recorded {found} discoveries',
      remainingAria: '{time} remaining',
      elapsedAria: '{time} focused',
      startFocus: 'Start focusing',
      pauseButton: 'Pause',
      resumeButton: 'Resume',
      endEarly: 'End early',
      endFlow: 'End & settle',
      cancelEnd: 'Keep going',
      confirmEndDuration: '{duration} focused; it settles by actual time.',
      confirmEndUnderFive: 'Focused {duration}; under 5 minutes, no discovery comes back.',
      endConfirmButton: 'Wrap up',
      endConfirmAria: 'Confirm ending this focus session early',
      endFlowConfirmButton: 'End & settle',
      endFlowConfirmAria: 'Confirm ending this Flowtime session and settling',
      breakSub: 'The island slows down, and Yunzhou is back',
      skipBreak: 'Skip break',

      fieldsTitle: 'Fields',
      fieldsHintFocus: 'Focusing — Xiaotai is tending the fields',
      fieldsHintPaused: 'Paused — Xiaotai is taking a breather too',
      fieldsHintIdle: 'Tap an empty plot — Xiaotai will plant the next round',
      fieldsAuto: 'Next session will auto-seed: {crops} · {cost} coins total.',
      fieldsPartial: 'Not enough coins, so the next session won’t auto-seed.',
      fieldsAllPlanted: 'All plots are planted; ripe crops are harvested for coins when a focus session ends.',
      fieldsOff: 'Auto-seeding is off; the fields will stay as they are.',
      fieldsRareFallback: 'Rare seeds are not auto-seeded; those plots will get Morning Sprout next session.',
      fieldsGrowthHint: 'Focus grows crops at full speed; breaks and idle take 1/4 speed, and growing progress carries over. Ripe crops settle once when focus ends or at a break/offline settlement.',
      plotLocked: 'Expand to unlock',
      plotTapTitle: 'Tap to plant for the next round',
      plotAriaLocked: 'Plot {index}, not cleared yet',
      plotBoardEyebrow: 'Meadow notice',
      plotBoardView: 'View cost',
      plotBoardName: 'Plot {index}',
      plotBoardNeedGold: 'Need {n} more',
      plotBoardAria: 'Plot {index}, expansion notice board: {name}, costs {cost} coins. {hint}',
      plotUnlockTitle: 'Expand plot {index}?',
      plotUnlockCoins: 'You have {coins} coins',
      plotUnlockConfirm: 'Expand for {cost} coins',
      plotUnlockPrereq: 'Unlock {name} first',
      plotAriaCrop: 'Plot {index}, {crop}, {percent}%',
      plotAriaEmpty: 'Plot {index}, empty, tap to plant',
      plotAriaEmptyFocus: 'Plot {index}, empty; available after this focus session',
      plotEmpty: 'Empty',
      plotMature: 'Ripe · waiting for settlement',
      plotGrowing: 'Growing {percent}%',
      plotTapHint: 'Tap to plant',
      plotTapHintFocus: 'Focusing — plant after this round',
      pickerTitle: 'What should grow in plot {index}?',
      pickTitle: 'Plant {name} for {cost} coins',
      pickTitlePoor: 'Not enough coins (needs {cost})',
      pickPoorTag: 'Not enough coins',
      pickerRareHint: 'Rare seeds are not auto-seeded (you can turn this on in Settings).',
      coinsAmount: '{coins} coins',
      upgradesTitle: 'Growing up',
      upgradesOwned: '{owned}/{total} unlocked',
      decoTitle: 'Island decor',
      decoOwnedCount: '{owned}/{total} placed',
      upgradeOwned: 'Unlocked',
      decoOwned: 'Placed',
      unlockCost: 'Unlock {cost}',
      placeCost: 'Place {cost}',
      upgradePrereq: 'Unlock the previous item first',
      upgradePrereqNamed: 'Unlock “{names}” first',
      nameListSeparator: ', ',
      upgradeNeedDiscoveries: 'Discoveries still needed: {n}',
      upgradeNeedGold: 'Coins still needed: {n}',
      upgradeCost: '{n} coins needed',
      upgradeWaitingPrereq: 'Prerequisite missing',
      upgradeWaitingDiscoveries: 'Not enough discoveries',
      upgradeWaitingGold: 'Not enough coins',
      upgradeFocusNote: 'While focusing, unlocking and placing are paused until this round ends.',
      upgradeNeedRareDiscovery: 'Requires the rare discovery “{name}”',
      upgradeRareDiscoveryFound: 'Rare discovery found: “{name}”',
      upgradeWaitingRareDiscovery: 'Not found yet: “{name}”',
      upgradeBalanceAfter: 'Coins left after purchase: {coins}',
      upgradeSeedAfterTitle: 'Next seeding preview (current empty plots)',
      upgradeSeedAfterPlan: 'Auto-seeding would spend {cost} coins on {planted} plots',
      upgradeSeedAfterEmpty: '{count} more plots would stay empty',
      upgradeSeedAfterNone: 'No empty plots need seeding next round',
      upgradeSeedAfterOff: 'Auto-seeding is off; no seed coins will be spent next round',
      upgradeSeedConfirmTitle: 'Buying {name} leaves too few coins for next round’s seeds',
      upgradeSeedConfirmContinue: 'Buy anyway',
      upgradeBenefitCrop: 'After unlocking: {crop} · {minutes} growth min · seed {seed} → harvest {harvest} coins; {role}',
      cropRoleStar: 'fits 50-minute focus; prerequisite for three later seeds',
      cropRoleRainbud: 'best fit for 15-minute focus; only one harvest in longer sessions',
      cropRoleRadish: 'fits 25-minute focus; also required for Glowgrass',
      cropRoleBerry: 'fits 35-minute focus; also required for Glowgrass',
      cropRoleGlowgrass: 'fits 50–120-minute focus; below Wild Berry at 35 minutes; not auto-replanted by default',
      cropUnlockNotice: '{name} unlocked. Plant it on empty plots; with auto-seeding on, the next round keeps what each plot was last planted with.',
      cropUnlockNoticeRare: 'Rare seeds are not auto-replanted by default. Turn on “Auto-seed rare seeds too” in Settings, or plant it on an empty plot each time.',
      cropUnlockNoticeDismiss: 'Got it',
      plantToEmpty: 'Plant now',
      plantToEmptyMeta: 'Can plant {count} empty plots (-{cost} coins)',
      plantToEmptyPoor: 'Not enough coins to plant',
      plantToEmptyAria: 'Plant {crop} on {count} empty plots for {cost} coins',
      reportRareRenewHint: 'First rare harvest. Rare seeds are not auto-replanted by default: plant it on an empty plot next round, or turn on “Auto-seed rare seeds too” in Settings.',

      journalIntro: 'Little things the traveler Yunzhou brings back. Finishing after at least 5 minutes of focus brings at least one discovery; a completed session sometimes brings one more.',
      journalLockedTitle: 'Yunzhou hasn’t been to {destination} yet.',
      journalLockedNote: 'When the road opens, a few pages will find their way here.',
      journalEmptyUnlocked: 'This place is still quiet. Another trip might bring something back.',
      journalSeenAgain: 'Met it again.',
      journalCompleteEyebrow: 'An extra page in the journal',
      journalCompleteNearForest: 'The curled ferns, the empty acorn shell, the crooked signpost, and the prints left when the creek drew back — you have met them all. The trail is still the same trail. It will not rearrange itself for you; but when the wind passes, it will know you first.',
      journalCompleteWindbellValley: 'The wind chime under the eaves, the blue vines on the wall, the little bronze bell at the top of the valley — you have heard them all. Windbell Valley is in no hurry to keep you; come again, sit on the slope, and wait for a cloud and a passing wind.',
      journalCompleteFireflyMarsh: 'The river of lights on the water, the open pools among the reeds, the star hidden in the mud — you have seen them all. They glow again when the sky darkens and tuck themselves away at dawn. They are glad when you visit, and they are fine when you do not.',
      journalCompleteWickholmCape: 'The lamp at Wickholm Cape keeps a small piece of dusk that will not go out. The steps the tide writes, the postbox facing the sea, the second cup on the sill, the letter with no address — I have kept every one of them on these pages. The keeper’s name is Axi. Through the mist, we answered each other three times; I added one more, and the door opened. Mist will come again, and the tide will climb the steps. But as long as that lamp is lit, I will know there is someone on the far side of the mist who leaves the window open.',
      journalCompleteWickholmCapeSign: '— Yunzhou',
      journalCompleteWickholmCapeEyebrow: 'A page kept from Wickholm Cape',
      journalCompleteEmberSpringEyebrow: 'A page kept from Ember Spring',
      journalCompleteEmberSpring: 'In the rocks of Ember Spring there is a small warmth that will not cool. The thin frost on the rims, the heat in the seams, the old wooden ladle on the flat stone, the words the steam wrote and let go — I have kept them all on these pages. No one watches over this place, and there is no door to knock on; the hollow is simply warm, and whoever has flown far may rest a while on the hot stone. The wind will turn cold again and the frost will fall; but when I remember this small warmth, I know I too have a place where I can stop for a while.',
      journalCompleteEmberSpringSign: '— Yunzhou',
      journalCompleteSaltmirrorFlatsEyebrow: 'A page kept from Saltmirror Flats',
      journalCompleteSaltmirrorFlats: 'At Saltmirror Flats the day is so bright that the sky is laid underfoot. I remember the tiny salt flowers on the crust, the pale shadow that kept pace with my wing tip at noon, and the neat lines the old wooden rake left along the salt rows; when the wind came, the grains rolled into white waves, and when the rain stopped, the shallow pools gathered the sky and let it go again. Only at the mirror’s edge did I see that the water held nothing but my own lantern, broken across the ripples and slowly closing back together. On this flat no one waits for me, and no one follows me; the sky is above, and the sky is below, and I have only to fly on slowly and keep this whiteness between these pages.',
      journalCompleteSaltmirrorFlatsSign: '— Yunzhou',
      journalCompleteHighmoorEyebrow: 'A page kept from Highmoor',
      journalCompleteHighmoor: 'The wind on Highmoor comes from higher up than elsewhere, and it is cleaner. When I passed through the steps of cloud, the water beads on my wing tips dried in the air; the rain fell below me, and the cloudfall slipped slowly over the cliff edge. I remember the short rest on the stone shelf, the small tarn that held only a patch of sky, the star that came out first, and, far down in the blue beneath a seam of cloud, the small island with its single light. Seen from so high, the place I came from looks smaller, but has not grown farther away. When I have looked my fill, I will follow the wind home. It is still early; the clouds are still here; and when I take off, the wind on my wings will be as clear as on the way up.',
      journalCompleteHighmoorSign: '— Yunzhou',
      regionPageEyebrow: 'A new place in the journal',
      regionUnlockWickholmCapeTitle: 'A Light Beyond the Mist',
      regionUnlockWickholmCape: 'Yunzhou kept the star from the mud close by the lantern. After dark, Firefly Marsh glowed as it always did, but farther out on the water another small light rose — not answering the fireflies. It was answering Yunzhou, across the mist. Yunzhou followed it over the reeds and the sound of the tide, all the way to the edge of the mist.',
      regionKeeperNotMet: 'Lamp Keeper · Not met yet',
      regionKeeperMet: 'Axi, Lamp Keeper · Met',
      regionOpen: 'Open this page',
      regionOpenAria: 'Open the {destination} page',
      regionPageClose: 'Close this page',
      regionSceneAlt: "A cape in the sea mist: a lit lighthouse, the keeper's cottage, and stone steps down to the water.",
      regionUnlockEmberSpringTitle: 'Where the Frost Stops',
      regionUnlockEmberSpring: 'Yunzhou had flown many places, filled page after page of the journal, and learned the island’s small signs. One morning, flying along the leeward ridge, it saw a thin thread of white rise from a seam in the rock and soften the frost in a small ring around it. Everywhere else the frost still held firm; here alone it had gone soft and warm. Yunzhou lowered the lantern and followed the thread inward; behind the ridge, stone pools came into view one after another — the hollow had held a mouthful of warmth on its sheltered side all along, and only now breathed it out for Yunzhou to see.',
      regionSceneAltEmberSpring: 'A few stone pools in a sheltered hollow: pale steam rises from the water, thin frost rings the rims, warmth shows in the seams of the rock, and an old wooden ladle rests on a flat stone.',
      regionUnlockSaltmirrorFlatsTitle: 'The Sky on the Salt',
      regionUnlockSaltmirrorFlats: 'Not long after the rain, Yunzhou flew over a low salt ridge, and the ground ahead suddenly brightened. At first it took the white for thin cloud lying along the horizon; closer, it saw a wide salt crust with a shallow film of water resting on it, holding the whole sky steady. A thin line of light ran along the salt, following the land’s contours into the distance. Yunzhou lowered its lantern, slowed its flight, and followed that line inward; the daylight in the water moved forward with it, and the white salt spread out below like another sky fresh from the rain.',
      regionSceneAltSaltmirrorFlats: 'Saltmirror Flats after rain: shallow water over a white salt crust holds the daylight and clouds beneath, an old wooden rake lies at the front left, and tiny salt flowers have formed nearby.',
      whaleAltSaltmirror: 'Yunzhou skims low over Saltmirror Flats, one cloud wing dipped, lantern lowered toward the water, its light breaking into petals across the ripples.',
      regionUnlockHighmoorTitle: 'Clear Above the Clouds',
      regionUnlockHighmoor: 'The day Yunzhou flew upward, rain clouds were piling up around it, layer upon layer, all the way to the horizon, with rain still trailing from their bases. It slipped through the lowest layer of wet cloud, beads of water hanging from its wing tips and the smell of rain filling its nose; higher up, the wind grew drier, and the wetness faded away. The cloud banks around it lay heaped in tiers, like steps the wind had piled up in passing; when the last layer slipped away beneath it, a high moor it had never visited came into view ahead: deep green grass, cloud flowing slowly over the cliff edge, and the very air held a hint of blue.',
      regionSceneAltHighmoor: 'A high moor above the clouds: grass along the cliff edge, a cloudfall spilling slowly into the cloud sea, one star bright overhead, and, far off in the blue, a tiny island shadow with a single light.',
      whaleAltHighmoor: 'Yunzhou resting at the cliff edge, cloud wings loosely folded, body turned a little toward the distant home island, star lantern glowing low, clouds streaming beneath.',

      tabMail: 'Mail',
      mailTitle: 'Post Office',
      mailEyebrow: 'Letters from Wickholm Cape',
      mailReplyPrompt: 'Write back',
      mailReplyHint: 'Either reply can go; neither is more right. The one you send is the one that’s kept.',
      mailReplyGroupAria: 'Choose a reply',
      mailSendReply: 'Send it with Yunzhou',
      mailSendBusy: 'Sending it with Yunzhou…',
      mailReplyFailed: 'Your reply hasn’t left yet. It’s still here — try again.',
      mailWaitingTitle: 'An answer is on its way',
      mailWaitingBody: 'Yunzhou has carried your reply off. Once it arrives, the answer will be waiting the next time you open this page.',
      mailTabNewLetterAria: 'Mail, new letter',
      mailTabNewKeepsakeAria: 'Mail, a new keepsake',
      mailFromAxi: 'From Axi · To you on the island',
      mailFromIslander: 'From you on the island · To Axi',
      mailYourReplyLabel: 'Your reply',
      mailFinishedNote: 'The letters end here. Come back and read them whenever you like.',
      mailArchiveLabel: 'Correspondence',
      mailReplied: 'Replied',
      mailBackMail: 'Mail',
      mailBackArchive: 'Correspondence',

      statsIntro: 'A summary of up to {count} recent focus sessions, stored only on this computer and never uploaded.',
      statsRounds: 'Rounds',
      statsCompleted: 'Completed',
      statsEarly: 'Early',
      statsTotalFocus: 'Total focus',
      statsAverage: 'Avg / round',
      statsCompletionRate: 'Completion rate',
      statsListTitle: 'Recent rounds',
      statsEmptyTitle: 'No sessions yet',
      statsEmptyText: 'After your first focus session, its actual time, mode and harvest will show up here.',
      roundModeFlow: 'Flowtime',
      roundModeFixed: 'Fixed',
      roundStatusCompleted: 'Completed',
      roundStatusEarly: 'Ended early',
      roundStatusFlowEarly: 'Under 5 min',
      roundDestinationUnknown: 'Unknown destination',
      statsNewFinds: '{n} new',
      statsDupeFinds: '{n} repeat',
      statsHarvestGold: 'Harvest +{gold}',
      statsNoRewards: 'No discoveries or harvest this round',
      statsNewList: 'New: {titles}',
      statsRepeatList: 'Again: {titles}',
      statsLabel: 'Label: {label}',

      settingsIntro: 'The island only times what you tell it to. It never watches your screen or checks whether you’re distracted.',
      settingDefaultLabel: 'Default focus length',
      settingDefaultHint: 'Fixed sessions use this default; the capsule ▶ and start sheet reuse the latest session’s mode. Starting a fixed session remembers the minutes you chose.',
      settingCustomLabel: 'Custom default length',
      settingCustomHint: 'Enter a whole number from {min} to {max}; press Enter or leave the field to save.',
      settingCustomAria: 'Custom default focus length',
      settingDefaultAria: '{value} min',
      autoBreakLabel: 'Start breaks automatically',
      autoBreakHint: 'After a completed focus session, take a 5–10 minute break; skip it anytime or start the next round directly.',
      autoReplantLabel: 'Auto-seed',
      autoReplantHint: 'When a focus session starts, buy and sow seeds on empty plots (costs coins).',
      autoSeedRareLabel: 'Auto-seed rare seeds too',
      autoSeedRareHint: 'Only applies while Auto-seed is on. Off by default. When off, rare seeds are never bought automatically; empty plots that last grew a rare crop get Morning Sprout instead.',
      soundLabel: 'Completion chime',
      soundHint: 'A faint synthesized chime on settlement; no audio files are loaded.',
      notifyLabel: 'System notifications',
      notifyHint: 'When the page isn’t in front, tell you with a system notification that the session ended. Permission is requested only when you choose “Allow notifications” here.',
      notifyStatusAllowed: 'System notifications allowed',
      notifyStatusNeeded: 'System notifications not allowed yet',
      notifyStatusBlocked: 'Notifications are blocked by your system or browser. Allow them in browser or system settings.',
      notifyStatusUnsupported: 'System notifications are not supported in this environment',
      notifyAllow: 'Allow notifications',
      notifyRecheck: 'Check permission',
      showCapsuleLabel: 'Show the island capsule',
      showCapsuleHint: 'When off, only the small leaf entry stays in the bottom-right corner; the panel is still reachable.',
      defaultDurationError: 'The default focus length must be a whole number from {min} to {max}.',

      ambientTitle: 'Ambient sound',
      ambientHint: 'Locally synthesized offline loops. Nothing plays until you press Play; switching tracks while playing changes right away, and choosing Off stops at once.',
      ambientGroupAria: 'Ambient track',
      ambientOff: 'Off',
      ambientRain: 'Rain',
      ambientBreeze: 'Breeze',
      ambientStream: 'Stream',
      ambientVolumeLabel: 'Ambient volume',
      ambientPlay: 'Play',
      ambientStop: 'Stop',
      ambientPlayAria: 'Play the selected ambient track',
      ambientStopAria: 'Stop ambient sound',
      ambientPlaying: 'Now playing: {track}',
      ambientStopped: 'Stopped · selected: {track}',
      ambientOffState: 'Ambient sound is off',
      ambientStarting: 'Starting: {track}…',
      errAmbientPlay: 'The ambient track couldn’t play and has been stopped. Try again in a moment.',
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

      seasonWeather: '{season} · {weather}',
      seasonSpring: 'Spring',
      seasonSummer: 'Summer',
      seasonAutumn: 'Autumn',
      seasonWinter: 'Winter',
      weatherClear: 'Clear',
      weatherRain: 'Rain',
      weatherSnow: 'Snow',
      seasonTitle: 'Season & weather',
      seasonEffectsLabel: 'Scene atmosphere',
    seasonEffectsHint: 'Dresses the island in seasonal scenery, morning/afternoon/dusk/night light, and a little weather and seasonal detail — all from your local date and time. Decorative only — it never changes any numbers. Turn it off for the original island.',

      capsuleLabel: 'Capsule position',
      capsuleHint: 'Press and drag the capsule to move it; release near the left or right edge to tuck it into a side tab, and click the tab to bring it back. The position is stored locally and pulled back into view when the window changes.',
      capsuleReset: 'Reset capsule position',
      capsuleCornerBR: 'Bottom right',
      capsuleCornerBL: 'Bottom left',
      capsuleCornerTL: 'Top left',
      capsuleCornerTR: 'Top right',
      capsuleMoveTo: 'Move capsule to {corner}',
      capsuleQuickStart: 'Start {minutes} min',
      quickStartAria: 'Start a {minutes}-minute focus',
      capsuleQuickStartFlow: 'Start Flowtime',
      quickStartFlowAria: 'Start a Flowtime focus',
      openPanelAria: 'Open Focus World',
      openPanelFullAria: 'Open island panel',
      capsuleBreakDesc: 'The island is taking a short break',
      helperRoleLabel: 'Xiaotai · tending the fields',
      whaleAlt: 'Yunzhou, a little whale carrying a star lantern',
      whaleAltRain: 'Yunzhou holding a broad leaf over the star lantern in the rain',
      whaleAltSnow: 'Yunzhou wearing a snow cap, with a light dusting of snow on its shoulders',
      whaleAltHush: 'Yunzhou quietly keeping the lantern on a clear night, wings folded and eyes half closed',
      whaleAltEmber: 'Yunzhou lowering its nose toward the warm stone pool, cloud wings loosely folded, lantern hanging low so its light rests on the rising steam.',
      capsuleWorldCropRipe: '{crop} is ripe',
      capsuleWorldCropGrowing: '{crop} is growing',
      capsuleWorldCropEmpty: 'The fields are empty',
      capsuleWorldIdle: '{crop} · Xiaotai by the fields',
      capsuleWorldFocus: '{crop} · Yunzhou in {destination}',
      capsuleWorldBreak: '{crop} · Yunzhou is back',
      capsuleOpenAria: 'Open the island panel. {kicker}. {detail}. {world}',
      capsuleExpandAria: 'Expand the island capsule. {kicker}. {detail}. {world}',
      capsuleUnreadReport: 'New report ready',

      linkLabel: 'Link DSH sessions',
      linkHint: 'When on, the start sheet shows a list of recent DSH session titles and open todos for you to choose as the round label. Conversation content is never read and session IDs are never saved. When off, no session data is read at all.',

      dataTitle: 'Save & backup',
      dataCopy: 'Export your save as a JSON file, or import one from a backup. Importing replaces the current save and any session in progress.',
      exportButton: 'Export save',
      exporting: 'Exporting…',
      importButton: 'Import save…',
      importTooLarge: 'The file is too large: saves must be 512 KiB or smaller.',
      importEmpty: 'This file is empty.',
      importInvalidJson: 'This file isn’t valid JSON.',
      importInvalidFormat: 'This isn’t a readable Focus World save (it needs the focus-world-save format, or the save is from a newer version).',
      importReadError: 'Couldn’t read the file. Please try again.',
      importConfirmTitle: 'Import this save?',
      importConfirmWarning: 'Importing replaces the current save and any focus or break in progress, and resets the interface to the new save. Your current save is backed up automatically first; this can’t be undone.',
      importFile: 'File: {name}',
      importConfirmButton: 'Import and replace',
      importing: 'Importing…',
      importSuccess: 'Save imported; the island now matches the new save.',
      importFailed: 'Import failed; your current save is unchanged.',
      exportSuccess: 'Save exported as a file.',
      exportFailed: 'Export failed. Please try again.',
      exportInvalid: 'The exported data had an unexpected format, so no file was saved.',

      dangerTitle: 'Reset save',
      dangerCopy: 'Clear the island, focus history, discoveries and unlocks back to the start. This can’t be undone; other DSH data is untouched, and nothing goes online.',
      resetOpen: 'Reset…',
      resetConfirm: 'Yes, clear everything',
      aboutLine: 'v{version} · A quiet focus companion',
      aboutPrivacy: 'Data lives only in the focus-world folder under the local DSH data directory. No network, no uploads, no workspace or credential reads, no model calls.',
      aboutPrivacyLink: 'DSH session linking is off by default; only when you turn it on and open the start sheet are recent session titles and open todos read. Conversation content is never read or saved, and session IDs are never saved.',

      notifyTitle: 'Focus complete',
      notifyBody: 'The island has received this session, and Yunzhou is back.',
      errNotifyUnsupported: 'This environment doesn’t support system notifications.',
      errNotifyDenied: 'Notification permission was denied; you can allow it again in your system or app notification settings.',
      errNotifyNotGranted: 'Notification permission wasn’t granted; you can turn it on again later.',

      errFocusActive: 'A focus session is already in progress.',
      errNoActiveFocus: 'There’s no focus session in progress.',
      errNoActiveBreak: 'There’s no break in progress.',
      errInvalidMinutes: 'Focus length must be between 5 and 120 minutes.',
      errInvalidDestination: 'That destination doesn’t exist.',
      errDestinationLocked: 'That destination isn’t unlocked yet.',
      errPlotUnavailable: 'That plot isn’t unlocked yet.',
      errPlotOccupied: 'That plot already has a crop.',
      errInvalidCrop: 'That crop doesn’t exist.',
      errCropLocked: 'That crop isn’t unlocked yet.',
      errInsufficientGold: 'Not enough coins.',
      errInvalidUpgrade: 'That upgrade doesn’t exist.',
      errUpgradeOwned: 'Already unlocked.',
      errDiscoveryRequired: 'The rare discovery that unlocks it hasn’t been found yet.',
      errUpgradeLocked: 'Unlock the previous item first.',
      errInsufficientDiscoveries: 'Not enough unique discoveries yet.',
      errInvalidSettings: 'That setting value isn’t valid.',
      errInvalidRequest: 'The request format is invalid.',
      errUnknownAction: 'That action doesn’t exist.',
      errImportTooLarge: 'The import file is too large (512 KiB max); your current save is unchanged.',
      errImportInvalid: 'The import file’s format or contents are invalid; your current save is unchanged.',
      errImportEnvelope: 'The file isn’t a valid Focus World save; your current save is unchanged.',
      errImportState: 'The save inside the file failed validation; your current save is unchanged.',
      errImportFailed: 'The import didn’t complete; your current save is unchanged.',
      errExportFailed: 'Export failed. Please try again.',
      errInternal: 'The island hit a small snag. Please try again shortly.',
      errMailLocked: 'No letters have arrived for you yet.',
      errMailWaiting: 'The reply is still on its way. Check back a little later.',
      errMailComplete: 'These letters have reached their last page.',
      errMailNotCurrent: 'This letter is no longer waiting for a reply.',
      errMailInvalidReply: 'That reply couldn’t be sent.',
    }

    const ERROR_KEYS = {
      'focus-active': 'errFocusActive',
      'no-active-focus': 'errNoActiveFocus',
      'no-active-break': 'errNoActiveBreak',
      'invalid-minutes': 'errInvalidMinutes',
      'invalid-destination': 'errInvalidDestination',
      'destination-locked': 'errDestinationLocked',
      'plot-unavailable': 'errPlotUnavailable',
      'plot-occupied': 'errPlotOccupied',
      'invalid-crop': 'errInvalidCrop',
      'crop-locked': 'errCropLocked',
      'insufficient-gold': 'errInsufficientGold',
      'invalid-upgrade': 'errInvalidUpgrade',
      'upgrade-owned': 'errUpgradeOwned',
      'upgrade-locked': 'errUpgradeLocked',
      'discovery-required': 'errDiscoveryRequired',
      'insufficient-discoveries': 'errInsufficientDiscoveries',
      'invalid-settings': 'errInvalidSettings',
      'invalid-request': 'errInvalidRequest',
      'unknown-action': 'errUnknownAction',
      'invalid-mode': 'errInvalidRequest',
      'invalid-flow-mode': 'errInvalidRequest',
      // Import / export failures (stable codes from the Host; unmapped codes fall
      // back to the Host message, then to a localized generic line).
      'import-too-large': 'errImportTooLarge',
      'import-too-big': 'errImportTooLarge',
      'save-too-large': 'errImportTooLarge',
      'payload-too-large': 'errImportTooLarge',
      'body-too-large': 'errImportTooLarge',
      'request-too-large': 'errImportTooLarge',
      'too-large': 'errImportTooLarge',
      'import-invalid': 'errImportInvalid',
      'invalid-import': 'errImportInvalid',
      'import-invalid-json': 'errImportInvalid',
      'invalid-json': 'errImportInvalid',
      'invalid-envelope': 'errImportEnvelope',
      'invalid-format': 'errImportEnvelope',
      'unsupported-format': 'errImportEnvelope',
      'unsupported-format-version': 'errImportEnvelope',
      'invalid-state': 'errImportState',
      'invalid-save': 'errImportState',
      'import-failed': 'errImportFailed',
      'export-failed': 'errExportFailed',
      // 3B mail reply errors (Host codes).
      'mail-locked': 'errMailLocked',
      'mail-complete': 'errMailComplete',
      'mail-waiting': 'errMailWaiting',
      'mail-not-current': 'errMailNotCurrent',
      'invalid-mail-reply': 'errMailInvalidReply',
      'internal': 'errInternal',
    }

    // ------------------------------------------------------------------ locale plumbing
    function interpolate(template, params) {
      if (typeof template !== 'string') return ''
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (match, name) => (Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match))
    }

    function fallbackT(key, params) {
      const template = Object.prototype.hasOwnProperty.call(DICT_ZH, key) ? DICT_ZH[key] : key
      return interpolate(template, params)
    }

    // Set to ctx.locale.bind(NS) in apply(); reads the active locale at call time.
    let activeT = fallbackT

    function langOf(activeLocale) {
      return activeLocale === 'zh' ? 'zh' : 'en'
    }

    function localeTag(lang) {
      return lang === 'zh' ? 'zh-CN' : 'en'
    }

    // ------------------------------------------------------------------ formatting
    function pad2(value) {
      return String(value).padStart(2, '0')
    }

    // Countdown clock (rounded up, so "00:00" only shows when time is up).
    function fmtClock(ms) {
      const totalSeconds = Math.max(0, Math.ceil(Number(ms || 0) / 1000))
      const minutes = Math.floor(totalSeconds / 60)
      const seconds = totalSeconds % 60
      return `${pad2(minutes)}:${pad2(seconds)}`
    }

    // Count-up clock for Flowtime: mm:ss, or h:mm:ss from one hour on.
    function fmtElapsed(ms) {
      const totalSeconds = Math.max(0, Math.floor(Number(ms || 0) / 1000))
      const hours = Math.floor(totalSeconds / 3600)
      const minutes = Math.floor((totalSeconds % 3600) / 60)
      const seconds = totalSeconds % 60
      if (hours > 0) return `${hours}:${pad2(minutes)}:${pad2(seconds)}`
      return `${pad2(minutes)}:${pad2(seconds)}`
    }

    function fmtDuration(ms, t) {
      const totalSeconds = Math.max(0, Math.floor(Number(ms || 0) / 1000))
      const hours = Math.floor(totalSeconds / 3600)
      const minutes = Math.floor((totalSeconds % 3600) / 60)
      const seconds = totalSeconds % 60
      if (hours > 0) {
        return minutes === 0 ? t('durationHour', { h: hours }) : t('durationHourMin', { h: hours, m: minutes })
      }
      if (minutes > 0) {
        return seconds === 0 ? t('durationMin', { n: minutes }) : t('durationMinSec', { m: minutes, s: seconds })
      }
      return t('durationSec', { n: seconds })
    }

    function formatDateTime(ms, lang) {
      const value = Number(ms)
      const date = new Date(value)
      if (!Number.isFinite(value) || Number.isNaN(date.getTime())) return '—'
      try {
        return new Intl.DateTimeFormat(localeTag(lang), {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(date)
      } catch {
        try { return date.toLocaleString(localeTag(lang)) } catch { return date.toISOString() }
      }
    }

    function stampForFile(date = new Date()) {
      return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
    }

    // ------------------------------------------------------------------ session / mode helpers
    function isFlowSession(session) {
      if (!session || session.kind !== 'focus') return false
      return session.flow === true || (session.plannedMs == null && session.endsAt == null)
    }

    function isFlowEvent(event) {
      return Boolean(event) && event.flow === true
    }

    function isFlowRecord(record) {
      return Boolean(record) && record.flow === true
    }

    // Remember the mode of the most recently finished focus session so quick
    // start and the start sheet can treat Flowtime as a first-class choice.
    function lastFocusMode(state) {
      const history = Array.isArray(state?.history) ? state.history : []
      for (const record of history) {
        if (!record || typeof record !== 'object') continue
        if (record.kind !== undefined && record.kind !== 'focus') continue
        return record.flow === true ? 'flow' : 'fixed'
      }
      return 'fixed'
    }

    // Render the crops an upcoming auto-seed will plant, grouped by crop id and
    // ordered like the crop list. The minutes shown come from the crop data.
    function formatSeedCrops(plantings, content, t, lang) {
      if (!Array.isArray(plantings) || plantings.length === 0) return ''
      const counts = new Map()
      for (const planting of plantings) {
        if (!planting || typeof planting.cropId !== 'string') continue
        counts.set(planting.cropId, (counts.get(planting.cropId) || 0) + 1)
      }
      if (counts.size === 0) return ''
      const order = Array.isArray(content?.cropOrder) ? content.cropOrder : []
      const ids = [
        ...order.filter(id => counts.has(id)),
        ...[...counts.keys()].filter(id => !order.includes(id)),
      ]
      const parts = []
      for (const id of ids) {
        const count = counts.get(id)
        const crop = content?.crops?.[id]
        const name = crop && typeof crop.name === 'string' && crop.name ? crop.name : id
        const growMs = Number(crop?.growMs)
        const minutes = Number.isFinite(growMs) && growMs > 0 ? Math.max(1, Math.round(growMs / 60000)) : null
        parts.push(minutes == null
          ? `${name} ×${count}`
          : t('seedCropItem', { name, count, minutes }))
      }
      return parts.join(lang === 'en' ? ', ' : '、')
    }

    function remainingOf(session, now, lastSettledAt) {
      if (!session) return 0
      if (session.pausedAt != null) return Math.max(0, Number(session.remainingMs) || 0)
      let current = Number(now)
      if (!Number.isFinite(current)) current = 0
      const base = Number(lastSettledAt)
      if (Number.isFinite(base) && current < base) current = base
      return Math.max(0, Number(session.endsAt || 0) - current)
    }

    // Live focus elapsed time (interpolated between Host snapshots).
    function liveElapsedOf(session, now, snapshotNow) {
      if (!session || session.kind !== 'focus') return 0
      const base = Math.max(0, Number(session.elapsedMs) || 0)
      if (session.pausedAt != null) return base
      const since = Math.max(0, Number(now) - (Number.isFinite(Number(snapshotNow)) ? Number(snapshotNow) : Number(now)))
      return base + since
    }

    // Fixed sessions never count beyond their plan; Flowtime is open-ended.
    function focusedOf(session, now, snapshotNow) {
      const raw = liveElapsedOf(session, now, snapshotNow)
      if (!session || session.kind !== 'focus') return 0
      if (isFlowSession(session)) return raw
      const plan = Number(session.plannedMs)
      return Number.isFinite(plan) ? Math.min(Math.max(0, plan), raw) : raw
    }

    function rateFor(snapshot) {
      const state = snapshot?.state
      if (!state?.session) return snapshot?.content?.rules?.growthRates?.idle ?? 0.25
      if (state.session.pausedAt != null) return 0
      return state.session.kind === 'focus'
        ? (snapshot?.content?.rules?.growthRates?.focus ?? 1)
        : (snapshot?.content?.rules?.growthRates?.break ?? 0.25)
    }

    function cropStage(cropId, growthMs, crop) {
      const ratio = clamp(growthMs / crop.growMs, 0, 1)
      if (ratio >= 1) return 'ripe'
      if (ratio >= 0.34) return 'young'
      return 'seed'
    }

    function cropArt(cropId, stage) {
      return `crop-${cropId}-${stage}.svg`
    }

    function modeCopy(state, t) {
      const session = state?.session
      if (session?.kind === 'focus') {
        const flow = isFlowSession(session)
        if (session.pausedAt != null) {
          return {
            kicker: t(flow ? 'modeFlowPausedKicker' : 'modePausedKicker'),
            title: t('modePausedTitle'),
            short: t('modePausedShort'),
          }
        }
        return {
          kicker: t(flow ? 'modeFlowKicker' : 'modeFocusKicker'),
          title: t('modeFocusTitle'),
          short: t('modeFocusShort'),
        }
      }
      if (session?.kind === 'break') {
        return { kicker: t('modeBreakKicker'), title: t('modeBreakTitle'), short: t('modeBreakShort') }
      }
      return { kicker: t('modeIdleKicker'), title: t('modeIdleTitle'), short: t('modeIdleShort') }
    }

    function reportTitle(events, t) {
      const list = Array.isArray(events) ? events.filter(Boolean) : []
      const focusEvents = list.filter(event => event.type === 'focus')
      if (focusEvents.length === 0) return t('reportWelcomeBack')
      const anyCompleted = focusEvents.some(event => event.status === 'completed')
      if (focusEvents.length > 1 || list.length > focusEvents.length) return t('reportAway')
      if (anyCompleted) return t('reportGrew')
      const gained = focusEvents.some(event => (
        (event.harvestGold || 0) > 0
        || (event.duplicateGold || 0) > 0
        || (Array.isArray(event.harvest) && event.harvest.length > 0)
        || (Array.isArray(event.discoveries) && event.discoveries.length > 0)
      ))
      const allFlow = focusEvents.every(isFlowEvent)
      if (allFlow) return gained ? t('reportFlowGained') : t('reportFlowKept')
      return gained ? t('reportEarlyGained') : t('reportEarlyKept')
    }

    function journalFoundCount(state, destinationId, discoveries) {
      let found = 0
      const map = state?.world?.discoveries || {}
      for (const item of discoveries || []) {
        if (item && item.destinationId === destinationId && map[item.id]) found += 1
      }
      return found
    }

    const JOURNAL_COMPLETE_KEYS = {
      'near-forest': 'journalCompleteNearForest',
      'windbell-valley': 'journalCompleteWindbellValley',
      'firefly-marsh': 'journalCompleteFireflyMarsh',
      'wickholm-cape': 'journalCompleteWickholmCape',
      'ember-spring': 'journalCompleteEmberSpring',
      'saltmirror-flats': 'journalCompleteSaltmirrorFlats',
      'highmoor': 'journalCompleteHighmoor',
    }

    function journalCompletionKey(destinationId) {
      return Object.prototype.hasOwnProperty.call(JOURNAL_COMPLETE_KEYS, destinationId)
        ? JOURNAL_COMPLETE_KEYS[destinationId]
        : null
    }

    // 3A/3C-12: art-bearing regions have their own eyebrow and a signed line;
    // the three old regions keep the shared eyebrow and no signature.
    const JOURNAL_COMPLETE_EYEBROW_KEYS = {
      'wickholm-cape': 'journalCompleteWickholmCapeEyebrow',
      'ember-spring': 'journalCompleteEmberSpringEyebrow',
      'saltmirror-flats': 'journalCompleteSaltmirrorFlatsEyebrow',
      'highmoor': 'journalCompleteHighmoorEyebrow',
    }

    const JOURNAL_COMPLETE_SIGN_KEYS = {
      'wickholm-cape': 'journalCompleteWickholmCapeSign',
      'ember-spring': 'journalCompleteEmberSpringSign',
      'saltmirror-flats': 'journalCompleteSaltmirrorFlatsSign',
      'highmoor': 'journalCompleteHighmoorSign',
    }

    function journalCompletionEyebrowKey(destinationId) {
      return Object.prototype.hasOwnProperty.call(JOURNAL_COMPLETE_EYEBROW_KEYS, destinationId)
        ? JOURNAL_COMPLETE_EYEBROW_KEYS[destinationId]
        : 'journalCompleteEyebrow'
    }

    function journalCompletionSignKey(destinationId) {
      return Object.prototype.hasOwnProperty.call(JOURNAL_COMPLETE_SIGN_KEYS, destinationId)
        ? JOURNAL_COMPLETE_SIGN_KEYS[destinationId]
        : null
    }

    // 3A/3C-12 region page: a destination gets a page only when its definition
    // carries a safe flat asset name AND has an explicit REGION_KEYS entry.
    // Art names are validated before reaching <img>, so content can never
    // inject a path. Unknown/art-only destinations fail closed (no Wickholm
    // copy fallback); the old three regions have no art and never open a page.
    const ART_NAME = /^[a-z0-9-]+\.svg$/

    // 3C-12: per-destination region-page copy/status keys. Explicit and frozen;
    // Ember Spring has no keeper (keeperDiscoveryId null, no substitute row).
    const REGION_KEYS = Object.freeze({
      'wickholm-cape': Object.freeze({
        unlockTitle: 'regionUnlockWickholmCapeTitle',
        unlockNarrative: 'regionUnlockWickholmCape',
        sceneAlt: 'regionSceneAlt',
        keeperDiscoveryId: 'wickholm-cape-08',
        keeperMet: 'regionKeeperMet',
        keeperNotMet: 'regionKeeperNotMet',
        arrivalWhaleAlt: 'whaleAlt',
      }),
      'ember-spring': Object.freeze({
        unlockTitle: 'regionUnlockEmberSpringTitle',
        unlockNarrative: 'regionUnlockEmberSpring',
        sceneAlt: 'regionSceneAltEmberSpring',
        keeperDiscoveryId: null,
        arrivalWhaleAlt: 'whaleAltEmber',
      }),
      'saltmirror-flats': Object.freeze({
        unlockTitle: 'regionUnlockSaltmirrorFlatsTitle',
        unlockNarrative: 'regionUnlockSaltmirrorFlats',
        sceneAlt: 'regionSceneAltSaltmirrorFlats',
        keeperDiscoveryId: null,
        arrivalWhaleAlt: 'whaleAltSaltmirror',
      }),
      'highmoor': Object.freeze({
        unlockTitle: 'regionUnlockHighmoorTitle',
        unlockNarrative: 'regionUnlockHighmoor',
        sceneAlt: 'regionSceneAltHighmoor',
        keeperDiscoveryId: null,
        arrivalWhaleAlt: 'whaleAltHighmoor',
      }),
    })

    // 3C-12: the region-page arrival whale is separate from the 8-key
    // session-pose table WHALE_ASSETS (whale-ember is not a session pose).
    // Missing mapping → no whale node; never fall back to whale-hail.
    const REGION_ARRIVAL_WHALE = Object.freeze({
      'wickholm-cape': 'whale-hail.svg',
      'ember-spring': 'whale-ember.svg',
      'saltmirror-flats': 'whale-saltmirror.svg',
      'highmoor': 'whale-highmoor.svg',
    })

    // Fail closed: an unmapped (or malformed) destination has no arrival whale
    // node at all; the region page never falls back to whale-hail.
    function regionArrivalWhale(destinationId, map = REGION_ARRIVAL_WHALE) {
      const whale = map && Object.prototype.hasOwnProperty.call(map, destinationId)
        ? map[destinationId]
        : null
      return typeof whale === 'string' && ART_NAME.test(whale) ? whale : null
    }

    function validArtName(value) {
      return typeof value === 'string' && ART_NAME.test(value) ? value : null
    }

    function regionPageAvailable(destination) {
      return Boolean(
        destination
        && typeof destination === 'object'
        && validArtName(destination.art)
        && Object.prototype.hasOwnProperty.call(REGION_KEYS, destination.id),
      )
    }

    // A route purchase reveals the region page only for a destination upgrade
    // whose destination definition has a safe art name. Old routes and
    // non-destination purchases return null (nothing to open).
    function regionUpgradeTarget(upgrade, content) {
      if (!upgrade || upgrade.kind !== 'destination') return null
      const destinationId = typeof upgrade.destinationId === 'string' && upgrade.destinationId ? upgrade.destinationId : null
      if (!destinationId) return null
      const destination = content?.destinations ? content.destinations[destinationId] : null
      return regionPageAvailable(destination) ? destinationId : null
    }

    // Modal-stack slot for the region page: the panel must be open, the target
    // must still be an unlocked art-bearing destination, and the higher-priority
    // modals (onboarding, report, start sheet, plot unlock) must not be showing.
    function regionPageVisible({ regionTarget, content, state, panelOpen, onboardingVisible, reportVisible, startOpen, plotUnlockVisible }) {
      if (!regionTarget) return false
      const destination = content?.destinations ? content.destinations[regionTarget] : null
      if (!regionPageAvailable(destination)) return false
      const unlocked = Array.isArray(state?.world?.unlockedDestinations)
        && state.world.unlockedDestinations.includes(regionTarget)
      if (!unlocked) return false
      return Boolean(panelOpen && !onboardingVisible && !reportVisible && !startOpen && !plotUnlockVisible)
    }

    // Keeper line state: derived only from the encounter discovery, never saved.
    // Only destinations with an explicit keeperDiscoveryId have a row; Ember
    // Spring (null) and unknown destinations fail closed to no row.
    function regionKeeperKey(state, destinationId) {
      const region = Object.prototype.hasOwnProperty.call(REGION_KEYS, destinationId)
        ? REGION_KEYS[destinationId]
        : null
      const keeperId = region?.keeperDiscoveryId
      if (!keeperId) return null
      const met = Boolean(state?.world?.discoveries && state.world.discoveries[keeperId])
      return met ? region.keeperMet : region.keeperNotMet
    }

    function reportBubbleCopy(report, t) {
      const events = Array.isArray(report?.events) ? report.events : []
      const completedFocus = events.some(event => event && event.type === 'focus' && event.status === 'completed')
      return completedFocus
        ? { title: t('reportBubbleTitleComplete'), body: t('reportBubbleBodyComplete') }
        : { title: t('reportBubbleTitleNews'), body: t('reportBubbleBodyNews') }
    }

    // A pending report can be reused by the Host: it updates createdAt and
    // appends events to the same report id. The local quiet-mode notice needs
    // a stable identity for that growing report so a new event re-opens/re-
    // announces the bubble instead of being hidden by a prior auto-dismiss.
    function reportNoticeKey(report) {
      if (!report || report.id == null) return ''
      const events = Array.isArray(report.events) ? report.events : []
      return `${report.id}:${report.createdAt ?? ''}:${events.length}`
    }

    // The most mature planted crop powers the capsule's one-line world status.
    // It uses the same live growth interpolation as the field cards, without
    // asking the Host for a new field.
    function representativeCrop(snapshot, content, now) {
      const state = snapshot?.state
      const crops = content?.crops || {}
      const at = Number.isFinite(Number(now)) ? Number(now) : Number(snapshot?.now) || 0
      const baseNow = Number.isFinite(Number(snapshot?.now)) ? Number(snapshot.now) : at
      const elapsed = Math.max(0, at - baseNow)
      const rate = rateFor(snapshot)
      let best = null
      const unlockedCount = Number(state?.world?.plotCount) || 0
      for (const [index, plot] of (state?.world?.plots || []).entries()) {
        if (index >= unlockedCount) continue
        if (!plot || !plot.cropId) continue
        const crop = crops[plot.cropId]
        if (!crop) continue
        const growMs = Math.max(0, Number(crop.growMs) || 0)
        const growth = Math.max(0, Number(plot.growthMs) || 0)
        const displayed = Math.min(growMs, growth + elapsed * rate)
        const progress = growMs > 0 ? clamp(displayed / growMs, 0, 1) : 1
        if (!best || progress > best.progress) best = { crop, progress, mature: progress >= 1 }
      }
      if (!best) return { key: 'empty' }
      return { key: best.mature ? 'ripe' : 'growing', cropName: best.crop.name || best.crop.id || '' }
    }

    // 2B whale companion: pose and scene asset derive only from the existing
    // session shape (no new save/snapshot fields). Paused and Flowtime focus
    // share the away pose; break is back; null/idle/unknown is idle.
    const WHALE_ASSETS = Object.freeze({
      idle: 'whale-idle.svg',
      away: 'whale-away.svg',
      back: 'whale-back.svg',
      icon: 'whale-icon.svg',
      hail: 'whale-hail.svg',
      rain: 'whale-rain.svg',
      snow: 'whale-snow.svg',
      hush: 'whale-hush.svg',
    })

    function whalePoseForSession(session) {
      if (session?.kind === 'focus') return 'away'
      if (session?.kind === 'break') return 'back'
      return 'idle'
    }

    function whaleSceneAsset(session) {
      return WHALE_ASSETS[whalePoseForSession(session)]
    }

    // 3C-08: only an idle base pose may pick a seasonal context pose. Focus,
    // paused focus and break keep their 2B meanings; hail belongs to the
    // region page only. Unknown enums fall back to the original idle.
    function whaleIdlePose(context) {
      const { season, weather, time, enabled } = context || {}
      if (enabled !== true) return 'idle'
      if (weather === 'rain') return 'rain'
      if (season === 'winter' && weather === 'snow') return 'snow'
      if (weather === 'clear' && time === 'night') return 'hush'
      return 'idle'
    }

    function whaleScenePose(session, context) {
      const pose = whalePoseForSession(session)
      return pose === 'idle' ? whaleIdlePose(context) : pose
    }

    function whaleAltKey(pose) {
      if (pose === 'rain') return 'whaleAltRain'
      if (pose === 'snow') return 'whaleAltSnow'
      if (pose === 'hush') return 'whaleAltHush'
      return 'whaleAlt'
    }

    function capsuleWorldText(snapshot, content, now, t) {
      const session = snapshot?.state?.session
      const crop = representativeCrop(snapshot, content, now)
      const cropText = crop.key === 'empty'
        ? t('capsuleWorldCropEmpty')
        : t(crop.key === 'ripe' ? 'capsuleWorldCropRipe' : 'capsuleWorldCropGrowing', { crop: crop.cropName || '' })
      if (session?.kind === 'focus') {
        return t('capsuleWorldFocus', { crop: cropText, destination: destinationName(content, session.destinationId, '', t) })
      }
      if (session?.kind === 'break') return t('capsuleWorldBreak', { crop: cropText })
      return t('capsuleWorldIdle', { crop: cropText })
    }

    // ------------------------------------------------------------------ content localization
    function nonEmpty(value) {
      return typeof value === 'string' && value.trim() !== '' ? value : ''
    }

    // ------------------------------------------------------------------ 3B mail helpers
    // Story text lives in content (ZH) with an id-keyed EN map. These helpers
    // merge the two without ever writing story copy into the client.
    const MAIL_KEEPSAKE_ID = 'axi-keepsake'
    const MAIL_POSTMARK_ASSET = 'mail-postmark.svg'
    const MAIL_SEAL_ASSET = 'mail-seal.svg'
    const MAIL_ASSETS = Object.freeze([MAIL_POSTMARK_ASSET, MAIL_SEAL_ASSET])
    // 3C-06: Axi portrait + keepsake band are separate from the two frozen mail-* stationery files.
    const MAIL_ART_PORTRAIT_ASSET = 'portrait-axi.svg'
    const MAIL_ART_KEEPSAKE_BAND_ASSET = 'letter-keepsake-band.svg'
    const MAIL_ART_ASSETS = Object.freeze([MAIL_ART_PORTRAIT_ASSET, MAIL_ART_KEEPSAKE_BAND_ASSET])
    const MAIL_ART = Object.freeze({
      'axi-1': Object.freeze({ portrait: MAIL_ART_PORTRAIT_ASSET }),
      'axi-2': Object.freeze({ portrait: MAIL_ART_PORTRAIT_ASSET }),
      'axi-3': Object.freeze({ portrait: MAIL_ART_PORTRAIT_ASSET }),
      'axi-4': Object.freeze({ portrait: MAIL_ART_PORTRAIT_ASSET }),
      [MAIL_KEEPSAKE_ID]: Object.freeze({ portrait: MAIL_ART_PORTRAIT_ASSET, band: MAIL_ART_KEEPSAKE_BAND_ASSET }),
    })
    const BASE_TAB_ORDER = Object.freeze(['island', 'journal', 'stats', 'settings'])
    const MAIL_TAB_ORDER = Object.freeze(['island', 'journal', 'mail', 'stats', 'settings'])

    function mailCopyText(value) {
      if (typeof value === 'string') return value.trim() !== '' ? value : ''
      if (Array.isArray(value)) {
        const parts = value.filter(part => typeof part === 'string' && part.trim() !== '')
        return parts.join('\n')
      }
      return ''
    }

    function mailParagraphs(value) {
      if (Array.isArray(value)) return value.filter(part => typeof part === 'string' && part.trim() !== '')
      if (typeof value === 'string' && value.trim() !== '') return [value]
      return []
    }

    function mergeMailBody(baseBody, enBody) {
      const base = mailParagraphs(baseBody)
      const english = mailParagraphs(enBody)
      if (english.length === 0) return base
      if (base.length === 0) return english
      return base.map((paragraph, index) => (english[index] && english[index].trim() !== '' ? english[index] : paragraph))
    }

    function localizedMail(baseMail, enMail) {
      if (!baseMail || typeof baseMail !== 'object') return null
      const en = enMail && typeof enMail === 'object' ? enMail : null
      const enLettersSource = en ? en.letters : null
      const enLetters = Array.isArray(enLettersSource)
        ? enLettersSource.reduce((map, item) => {
            if (item && typeof item.id === 'string') map[item.id] = item
            return map
          }, {})
        : (enLettersSource && typeof enLettersSource === 'object' ? enLettersSource : {})
      const baseLetters = Array.isArray(baseMail.letters)
        ? baseMail.letters
        : (baseMail.letters && typeof baseMail.letters === 'object' ? Object.values(baseMail.letters) : [])
      const letters = baseLetters
        .filter(letter => letter && typeof letter === 'object' && typeof letter.id === 'string')
        .slice()
        .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
        .map(letter => {
          const e = enLetters[letter.id] && typeof enLetters[letter.id] === 'object' ? enLetters[letter.id] : {}
          const enReplySource = e.replies
          const englishReply = replyId => {
            if (Array.isArray(enReplySource)) {
              const hit = enReplySource.find(row => row && row.id === replyId)
              return hit ? mailCopyText(hit.text) : ''
            }
            if (enReplySource && typeof enReplySource === 'object') return mailCopyText(enReplySource[replyId])
            return ''
          }
          const baseReplies = Array.isArray(letter.replies) ? letter.replies : []
          const replies = baseReplies.map(reply => {
            const baseText = mailCopyText(reply && reply.text)
            const enText = reply && reply.id ? englishReply(reply.id) : ''
            return { ...reply, text: enText || baseText }
          })
          const baseOpener = letter.opener
          let opener = baseOpener
          if (e.opener != null) opener = mailCopyText(e.opener) || baseOpener
          let openerVariants = letter.openerVariants
          if (letter.openerVariants && typeof letter.openerVariants === 'object') {
            const enVariants = e.openerVariants && typeof e.openerVariants === 'object' ? e.openerVariants : {}
            const merged = {}
            for (const key of Object.keys(letter.openerVariants)) {
              merged[key] = mailCopyText(enVariants[key]) || letter.openerVariants[key]
            }
            openerVariants = merged
          }
          return {
            ...letter,
            title: mailCopyText(e.title) || mailCopyText(letter.title),
            salutation: mailCopyText(e.salutation) || mailCopyText(letter.salutation),
            ...(opener != null ? { opener } : {}),
            ...(openerVariants != null ? { openerVariants } : {}),
            body: mergeMailBody(letter.body, e.body),
            signOff: mailCopyText(e.signOff) || mailCopyText(letter.signOff),
            replies,
          }
        })
      const baseKeep = baseMail.keepsake && typeof baseMail.keepsake === 'object' ? baseMail.keepsake : null
      let keepsake = baseKeep
      if (baseKeep) {
        const ek = en && en.keepsake && typeof en.keepsake === 'object' ? en.keepsake : {}
        let openerVariants = baseKeep.openerVariants
        if (baseKeep.openerVariants && typeof baseKeep.openerVariants === 'object') {
          const enVariants = ek.openerVariants && typeof ek.openerVariants === 'object' ? ek.openerVariants : {}
          openerVariants = {}
          for (const key of Object.keys(baseKeep.openerVariants)) {
            openerVariants[key] = mailCopyText(enVariants[key]) || baseKeep.openerVariants[key]
          }
        }
        keepsake = {
          ...baseKeep,
          eyebrow: mailCopyText(ek.eyebrow) || mailCopyText(baseKeep.eyebrow),
          title: mailCopyText(ek.title) || mailCopyText(baseKeep.title),
          ...(openerVariants != null ? { openerVariants } : {}),
          body: mergeMailBody(baseKeep.body, ek.body),
          signature: mailCopyText(ek.signature) || mailCopyText(baseKeep.signature),
        }
      }
      const letterById = {}
      const replyById = {}
      for (const letter of letters) {
        letterById[letter.id] = letter
        for (const reply of letter.replies || []) {
          if (reply && reply.id) replyById[reply.id] = { ...reply, letterId: letter.id }
        }
      }
      return { ...baseMail, letters, keepsake, letterById, replyById }
    }

    // Pick the opener by the full previous reply id. No fallback variant exists:
    // a missing key is a content error and simply yields null (never the other reply).
    function mailOpener(item, previousReplyId) {
      if (!item || typeof item !== 'object') return null
      if (item.opener != null) return mailCopyText(item.opener) || null
      const variants = item.openerVariants
      if (!variants || typeof variants !== 'object') return null
      if (typeof previousReplyId !== 'string' || previousReplyId === '') return null
      if (!Object.prototype.hasOwnProperty.call(variants, previousReplyId)) return null
      return mailCopyText(variants[previousReplyId]) || null
    }

    // Session-local "new item" key: the current unanswered letter, or the
    // keepsake once delivered. Waiting has no current item (nothing new to flag).
    function mailCurrentItemKey(mailView) {
      if (!mailView || !mailView.unlocked) return null
      if (mailView.friends) return MAIL_KEEPSAKE_ID
      if (mailView.currentLetterId) return mailView.currentLetterId
      return null
    }

    function visibleTabOrder(mailUnlocked) {
      return mailUnlocked ? MAIL_TAB_ORDER.slice() : BASE_TAB_ORDER.slice()
    }

    function effectiveTabFor(tab, mailUnlocked) {
      const order = visibleTabOrder(mailUnlocked)
      return order.indexOf(tab) >= 0 ? tab : 'island'
    }

    function nextTabId(order, currentId, key) {
      if (!Array.isArray(order) || order.length === 0) return null
      let index = order.indexOf(currentId)
      if (index < 0) index = 0
      if (key === 'ArrowRight') return order[(index + 1) % order.length]
      if (key === 'ArrowLeft') return order[(index - 1 + order.length) % order.length]
      if (key === 'Home') return order[0]
      if (key === 'End') return order[order.length - 1]
      return null
    }

    function mailTabIndicator(mailView, activeTab, seenKey) {
      const itemKey = mailCurrentItemKey(mailView)
      const keepsake = itemKey === MAIL_KEEPSAKE_ID
      const show = Boolean(itemKey && activeTab !== 'mail' && seenKey !== itemKey)
      return {
        itemKey,
        show,
        kind: itemKey ? (keepsake ? 'keepsake' : 'letter') : null,
        ariaKey: show ? (keepsake ? 'mailTabNewKeepsakeAria' : 'mailTabNewLetterAria') : 'tabMail',
      }
    }

    function mailSeenKeyAfter(seenKey, activeTab, mailView) {
      const itemKey = mailCurrentItemKey(mailView)
      return activeTab === 'mail' && itemKey ? itemKey : seenKey
    }

    // One pure source for the visible tablist's aria/keyboard state.
    function tabAriaState(activeId, mailUnlocked, indicator) {
      const order = visibleTabOrder(mailUnlocked)
      const active = order.indexOf(activeId) >= 0 ? activeId : 'island'
      return order.map(id => ({
        id,
        active: id === active,
        tabIndex: id === active ? 0 : -1,
        controls: id === active ? `fw-tabpanel-${id}` : null,
        dot: id === 'mail' && Boolean(indicator && indicator.show),
        ariaKey: id === 'mail' && indicator && indicator.show ? indicator.ariaKey : null,
      }))
    }

    // Assemble everything one mail exchange view needs from the (already
    // localized) content and the Host-derived view. Archive entries exclude the
    // exchange shown as the current waiting item; the keepsake leaves all four.
    function mailViewItems(mail, mailView, replies) {
      const unlocked = Boolean(mailView && mailView.unlocked)
      const out = {
        unlocked,
        kind: null,
        itemKey: null,
        letter: null,
        keepsake: null,
        opener: null,
        previousReplyId: null,
        replies: [],
        replyId: null,
        replyText: '',
        archive: [],
      }
      if (!unlocked || !mail) return out
      const letters = Array.isArray(mail.letters) ? mail.letters.filter(letter => letter && typeof letter === 'object') : []
      const letterById = mail.letterById && typeof mail.letterById === 'object' ? mail.letterById : {}
      const findLetter = id => (id && letterById[id]) || letters.find(letter => letter.id === id) || null
      const replyOwner = new Map()
      for (const letter of letters) {
        for (const reply of letter.replies || []) {
          if (reply && reply.id) replyOwner.set(reply.id, letter)
        }
      }
      const replyTextOf = (letter, replyId) => {
        if (!letter || !replyId) return ''
        const hit = (letter.replies || []).find(reply => reply && reply.id === replyId)
        return hit ? mailCopyText(hit.text) : ''
      }
      const chosen = new Map()
      const replyList = Array.isArray(replies) ? replies : []
      for (const row of replyList) {
        const id = typeof row === 'string' ? row : (row && typeof row.replyId === 'string' ? row.replyId : '')
        if (!id) continue
        const owner = replyOwner.get(id)
        if (owner) chosen.set(owner.id, id)
      }
      const chosenFor = letter => (letter ? (chosen.get(letter.id) || null) : null)
      const indexOf = letter => letters.findIndex(row => row.id === letter.id)
      const openerFor = letter => {
        if (!letter) return null
        const index = indexOf(letter)
        const previousReplyId = index > 0 ? chosenFor(letters[index - 1]) : null
        return mailOpener(letter, previousReplyId)
      }

      const entries = []
      for (const letter of letters) {
        const replyId = chosenFor(letter)
        if (!replyId) continue
        const index = indexOf(letter)
        const previousReplyId = index > 0 ? chosenFor(letters[index - 1]) : null
        entries.push({
          letter,
          opener: mailOpener(letter, previousReplyId),
          previousReplyId,
          replyId,
          replyText: replyTextOf(letter, replyId),
        })
      }
      out.archive = entries

      if (mailView.friends && mail.keepsake) {
        const keepsake = mail.keepsake
        const quotedLetterId = keepsake.replyQuoteFrom || (letters.length ? letters[letters.length - 1].id : '')
        const quotedLetter = findLetter(quotedLetterId)
        const quoteReplyId = chosenFor(quotedLetter)
        out.kind = 'keepsake'
        out.itemKey = keepsake.id || MAIL_KEEPSAKE_ID
        out.keepsake = keepsake
        out.replyId = quoteReplyId
        out.replyText = replyTextOf(quotedLetter, quoteReplyId)
        out.opener = mailOpener(keepsake, quoteReplyId)
        return out
      }
      if (mailView.currentLetterId) {
        const index = letters.findIndex(letter => letter.id === mailView.currentLetterId)
        const letter = index >= 0 ? letters[index] : null
        if (letter) {
          const previousReplyId = index > 0 ? chosenFor(letters[index - 1]) : null
          out.kind = 'letter'
          out.itemKey = letter.id
          out.letter = letter
          out.previousReplyId = previousReplyId
          out.opener = mailOpener(letter, previousReplyId)
          out.replies = Array.isArray(letter.replies) ? letter.replies : []
          return out
        }
      }
      if (mailView.waiting && entries.length > 0) {
        const latest = entries[entries.length - 1]
        out.kind = 'waiting'
        out.letter = latest.letter
        out.opener = latest.opener
        out.previousReplyId = latest.previousReplyId
        out.replyId = latest.replyId
        out.replyText = latest.replyText
        out.archive = entries.slice(0, -1)
        return out
      }
      return out
    }

    function localizedContent(snapshot, lang) {
      const c = snapshot?.content
      if (!c || typeof c !== 'object') return null
      const en = lang === 'en' && c.en && typeof c.en === 'object' ? c.en : null
      const enGroup = name => (en && en[name] && typeof en[name] === 'object' ? en[name] : null)
      const enCrops = enGroup('crops')
      const enDestinations = enGroup('destinations')
      const enCompanions = enGroup('companions')
      const enUpgrades = enGroup('upgrades')
      const enDiscoveries = enGroup('discoveries')
      const enMail = enGroup('mail')

      const crops = {}
      for (const [id, raw] of Object.entries(c.crops || {})) {
        const base = raw && typeof raw === 'object' ? raw : {}
        const e = enCrops ? enCrops[id] : null
        crops[id] = {
          ...base,
          name: (e && nonEmpty(e.name)) || base.name || id,
          blurb: (e && nonEmpty(e.blurb)) || base.blurb || '',
        }
      }

      const destinations = {}
      for (const [id, raw] of Object.entries(c.destinations || {})) {
        const base = raw && typeof raw === 'object' ? raw : {}
        const e = enDestinations ? enDestinations[id] : null
        destinations[id] = {
          ...base,
          name: (e && nonEmpty(e.name)) || base.name || id,
          blurb: (e && nonEmpty(e.blurb)) || base.blurb || '',
        }
      }

      const companions = {}
      for (const [id, raw] of Object.entries(c.companions || {})) {
        const base = raw && typeof raw === 'object' ? raw : {}
        const e = enCompanions ? enCompanions[id] : null
        companions[id] = {
          ...base,
          name: (e && nonEmpty(e.name)) || base.name || id,
        }
      }

      const upgrades = {}
      // Host content sends upgrades as an array (rules.js order); older/test
      // fixtures may send an id-keyed object. Normalize both into a map keyed
      // by the upgrade id so localizedUpgradeView/content.upgrades[id] works.
      const upgradeEntries = Array.isArray(c.upgrades)
        ? c.upgrades.map(raw => [raw && raw.id, raw])
        : Object.entries(c.upgrades || {})
      for (const [id, raw] of upgradeEntries) {
        if (!id) continue
        const base = raw && typeof raw === 'object' ? raw : {}
        const e = enUpgrades ? enUpgrades[id] : null
        upgrades[id] = {
          ...base,
          name: (e && nonEmpty(e.name)) || base.name || id,
          desc: (e && nonEmpty(e.desc)) || base.desc || '',
        }
      }

      const discoveryById = {}
      const sourceDiscoveries = Array.isArray(c.discoveries) ? c.discoveries : []
      const discoveries = sourceDiscoveries.map(raw => {
        const base = raw && typeof raw === 'object' ? raw : {}
        const e = enDiscoveries && base.id ? enDiscoveries[base.id] : null
        const item = {
          ...base,
          title: (e && nonEmpty(e.title)) || base.title || '',
          text: (e && nonEmpty(e.text)) || base.text || '',
        }
        if (base.id) discoveryById[base.id] = item
        return item
      })

      return {
        ...c,
        crops,
        destinations,
        companions,
        upgrades,
        discoveries,
        discoveryById,
        cropOrder: Array.isArray(c.cropOrder) ? c.cropOrder : Object.keys(crops),
        destinationOrder: Array.isArray(c.destinationOrder) ? c.destinationOrder : Object.keys(destinations),
        upgradeOrder: Array.isArray(c.upgradeOrder) ? c.upgradeOrder : Object.keys(upgrades),
        mail: localizedMail(c.mail, enMail),
      }
    }

    function destinationName(localized, destinationId, fallbackName, t) {
      const item = destinationId && localized?.destinations ? localized.destinations[destinationId] : null
      if (item && nonEmpty(item.name)) return item.name
      if (nonEmpty(fallbackName)) return fallbackName
      return t ? t('roundDestinationUnknown') : 'unknown-destination'
    }

    function localizedDiscovery(localized, item) {
      if (!item || typeof item !== 'object') return null
      const def = (item.id && localized?.discoveryById && localized.discoveryById[item.id]) || null
      return {
        ...item,
        title: (def && nonEmpty(def.title)) || item.title || '',
        text: (def && nonEmpty(def.text)) || item.text || '',
        rarity: item.rarity || (def && def.rarity) || 'common',
        art: validArtName((def && def.art) || item.art),
        companionId: (def && nonEmpty(def.companionId)) || nonEmpty(item.companionId) || null,
      }
    }

    function localizedCropName(localized, cropId, fallbackName) {
      const item = cropId && localized?.crops ? localized.crops[cropId] : null
      return (item && nonEmpty(item.name)) || fallbackName || cropId || ''
    }

    function localizedUpgradeView(localized, upgrade) {
      const def = upgrade && localized?.upgrades ? localized.upgrades[upgrade.id] : null
      return {
        ...upgrade,
        name: (def && nonEmpty(def.name)) || upgrade.name || upgrade.id || '',
        desc: (def && nonEmpty(def.desc)) || upgrade.desc || '',
      }
    }

    const GROWTH_DISPLAY_ORDER = Object.freeze([
      'star', 'rainbud', 'radish', 'berry', 'glowgrass',
      'windbell-valley', 'firefly-marsh', 'wickholm-cape', 'ember-spring',
      'saltmirror-flats', 'highmoor',
    ])
    const CROP_ROLE_KEYS = Object.freeze({
      star: 'cropRoleStar',
      rainbud: 'cropRoleRainbud',
      radish: 'cropRoleRadish',
      berry: 'cropRoleBerry',
      glowgrass: 'cropRoleGlowgrass',
    })

    /** 「慢慢长大」列表：地块扩建改走告示牌，装饰另列；雨前笋摆在同层的星蓝花之后。 */
    function growthUpgradeList(upgrades) {
      return (Array.isArray(upgrades) ? upgrades : [])
        .filter(upgrade => upgrade && upgrade.kind !== 'decoration' && upgrade.kind !== 'plot')
        .map((upgrade, index) => ({ upgrade, index }))
        .sort((left, right) => {
          const leftRank = GROWTH_DISPLAY_ORDER.indexOf(left.upgrade.id)
          const rightRank = GROWTH_DISPLAY_ORDER.indexOf(right.upgrade.id)
          return (leftRank < 0 ? 999 : leftRank) - (rightRank < 0 ? 999 : rightRank)
            || left.index - right.index
        })
        .map(item => item.upgrade)
    }

    function upgradePrerequisiteNames(upgrade, content, t) {
      const required = Array.isArray(upgrade?.requires) ? upgrade.requires : []
      if (required.length === 0) return ''
      return required
        .map(id => content?.upgrades?.[id]?.name || id)
        .filter(Boolean)
        .join(t('nameListSeparator'))
    }

    /** 升级行的 meta / 锁定短句；前置与稀有发现同时未满足时，额外露出发现门槛。 */
    function upgradeRequirementCopy(upgrade, state, t, content) {
      if (!upgrade) return { meta: '', extraMeta: null, lockedText: '' }
      const reason = upgrade.reason
      const rareDiscoveryName = upgrade.requiresDiscoveryId
        ? (content?.discoveryById?.[upgrade.requiresDiscoveryId]?.title || upgrade.requiresDiscoveryId)
        : ''
      const discoveryMissing = Boolean(upgrade.requiresDiscoveryId)
        && !(state?.world?.discoveries && state.world.discoveries[upgrade.requiresDiscoveryId])
      const prerequisiteNames = upgradePrerequisiteNames(upgrade, content, t)
      const meta = reason === 'prerequisite'
        ? (prerequisiteNames ? t('upgradePrereqNamed', { names: prerequisiteNames }) : t('upgradePrereq'))
        : reason === 'discovery-required'
          ? t('upgradeNeedRareDiscovery', { name: rareDiscoveryName })
          : reason === 'insufficient-discoveries'
            ? t('upgradeNeedDiscoveries', { n: upgrade.missingDiscoveries ?? 0 })
            : reason === 'insufficient-gold'
              ? t('upgradeNeedGold', { n: upgrade.missingGold ?? 0 })
              : upgrade.requiresDiscoveryId
                ? t('upgradeRareDiscoveryFound', { name: rareDiscoveryName })
                : t('upgradeCost', { n: upgrade.costGold ?? 0 })
      // When a prerequisite or the required discovery blocks the row, the
      // discovery-count gate must not disappear: keep the rare-discovery line
      // (for prerequisite only; discovery-required already says it in meta) and
      // the real missing count as hidden extras joined with ' · '. Glowgrass has
      // no discoveriesRequired, so its existing extras stay exactly the same.
      const extras = []
      if (reason === 'prerequisite' && discoveryMissing) {
        extras.push(t('upgradeNeedRareDiscovery', { name: rareDiscoveryName }))
      }
      const missingDiscoveries = Number(upgrade.missingDiscoveries) || 0
      if ((reason === 'prerequisite' || reason === 'discovery-required') && missingDiscoveries > 0) {
        extras.push(t('upgradeNeedDiscoveries', { n: missingDiscoveries }))
      }
      const extraMeta = extras.length > 0 ? extras.join(' · ') : null
      const lockedText = reason === 'prerequisite'
        ? t('upgradeWaitingPrereq')
        : reason === 'discovery-required'
          ? t('upgradeWaitingRareDiscovery', { name: rareDiscoveryName })
          : reason === 'insufficient-discoveries'
            ? t('upgradeWaitingDiscoveries')
            : t('upgradeWaitingGold')
      return { meta, extraMeta, lockedText }
    }

    /** 购买前可比较的解锁后回报与适配时长；只读展示，不改变数值。 */
    function upgradeBenefitCopy(upgrade, t, content) {
      if (!upgrade || upgrade.kind !== 'crop') return ''
      const crop = content?.crops?.[upgrade.cropId]
      const growMs = Number(crop?.growMs)
      if (!crop || !Number.isFinite(growMs)) return ''
      const roleKey = CROP_ROLE_KEYS[upgrade.cropId]
      return t('upgradeBenefitCrop', {
        crop: crop.name || upgrade.cropId,
        minutes: Math.round(growMs / 60000),
        seed: Number(crop.seedCost) || 0,
        harvest: Number(crop.harvestGold) || 0,
        role: roleKey ? t(roleKey) : '',
      })
    }

    /** 一次性「种到空地」的只读计划：仅在未种地块上按现有金币从索引小到大购买。 */
    function cropPlantingPlan(state, cropId, content) {
      const crop = content?.crops?.[cropId] || null
      if (!crop) {
        return { crop: null, cropId, emptyIndexes: [], affordableIndexes: [], emptyCount: 0, count: 0, cost: 0, affordable: false }
      }
      const plots = state?.world?.plots
      const plotCount = Math.min(Number(state?.world?.plotCount) || 0, Array.isArray(plots) ? plots.length : 0)
      const emptyIndexes = []
      if (Array.isArray(plots)) {
        for (let index = 0; index < plotCount; index += 1) {
          if (plots[index] && !plots[index].cropId) emptyIndexes.push(index)
        }
      }
      const seedCost = Math.max(0, Number(crop.seedCost) || 0)
      const coins = Math.max(0, Number(state?.world?.coins) || 0)
      const count = seedCost > 0
        ? Math.min(emptyIndexes.length, Math.floor(coins / seedCost))
        : emptyIndexes.length
      return {
        crop,
        cropId,
        emptyIndexes,
        affordableIndexes: emptyIndexes.slice(0, count),
        emptyCount: emptyIndexes.length,
        count,
        cost: count * seedCost,
        affordable: count > 0,
      }
    }

    /** 锁定地块对应的扩建项：plotCount 等于地块序号（1 起算）。 */
    function plotUpgradeForIndex(upgrades, plotIndex) {
      const index = Number(plotIndex)
      if (!Number.isInteger(index) || index < 0 || !Array.isArray(upgrades)) return null
      return upgrades.find(upgrade => upgrade && upgrade.kind === 'plot' && Number(upgrade.plotCount) === index + 1) || null
    }

    /** 告示牌上的状态短句与可访问名；无对应扩建项时退回旧锁定文案。 */
    function plotBoardCopy(upgrade, plotIndex, t) {
      if (!upgrade) {
        return {
          hint: t('plotLocked'),
          aria: t('plotAriaLocked', { index: plotIndex + 1 }),
          title: t('plotLocked'),
          label: t('plotLocked'),
        }
      }
      let hint
      if (upgrade.reason === 'prerequisite') hint = t('upgradeWaitingPrereq')
      else if (upgrade.reason === 'insufficient-gold') hint = t('plotBoardNeedGold', { n: Number(upgrade.missingGold) || 0 })
      else if (upgrade.reason === 'insufficient-discoveries') hint = t('upgradeNeedDiscoveries', { n: Number(upgrade.missingDiscoveries) || 0 })
      else if (upgrade.owned) hint = t('upgradeOwned')
      else hint = t('plotBoardView')
      const name = upgrade.name || upgrade.id || ''
      const cost = Number.isFinite(Number(upgrade.costGold)) ? Number(upgrade.costGold) : 0
      const aria = t('plotBoardAria', { index: plotIndex + 1, name, cost, hint })
      return { hint, aria, title: aria, label: t('plotBoardName', { index: plotIndex + 1 }) }
    }

    /** 确认窗状态：不可购买时给出原因；专注中条件已够时给出专注提示。 */
    function plotUnlockAvailability(upgrade, mode, prerequisiteName) {
      if (!upgrade) return { confirmable: false, statusKey: 'plotLocked', statusParams: {} }
      if (upgrade.owned) return { confirmable: false, statusKey: 'upgradeOwned', statusParams: {} }
      if (upgrade.reason === 'prerequisite') {
        return prerequisiteName
          ? { confirmable: false, statusKey: 'plotUnlockPrereq', statusParams: { name: prerequisiteName } }
          : { confirmable: false, statusKey: 'upgradePrereq', statusParams: {} }
      }
      if (upgrade.reason === 'insufficient-gold') {
        return { confirmable: false, statusKey: 'upgradeNeedGold', statusParams: { n: Number(upgrade.missingGold) || 0 } }
      }
      if (upgrade.reason === 'insufficient-discoveries') {
        return { confirmable: false, statusKey: 'upgradeNeedDiscoveries', statusParams: { n: Number(upgrade.missingDiscoveries) || 0 } }
      }
      if (!upgrade.available) return { confirmable: false, statusKey: null, statusParams: {} }
      if (mode === 'focus') return { confirmable: false, statusKey: 'upgradeFocusNote', statusParams: {} }
      return { confirmable: true, statusKey: null, statusParams: {} }
    }

    // ------------------------------------------------------------------ season / weather (offline, deterministic)
    const SEASON_LABEL_KEYS = { spring: 'seasonSpring', summer: 'seasonSummer', autumn: 'seasonAutumn', winter: 'seasonWinter' }
    const WEATHER_LABEL_KEYS = { clear: 'weatherClear', rain: 'weatherRain', snow: 'weatherSnow' }
    const SEASON_ASSETS = {
      spring: 'season-petal.svg',
      summer: 'season-firefly.svg',
      autumn: 'season-leaf.svg',
      winter: 'season-snow.svg',
    }
    // Snow uses the single season-snow.svg sprite through SEASON_ASSETS; the
    // snow entry here is kept only for the read-only testing export.
    const WEATHER_ASSETS = { rain: 'weather-rain.svg', snow: 'season-snow.svg' }
    const SCENE_LIGHT_ASSETS = {
      morning: 'island-light-morning.svg',
      afternoon: 'island-light-afternoon.svg',
      dusk: 'island-light-dusk.svg',
      night: 'island-light-night.svg',
    }
    const SCENE_GLOW_ASSETS = {
      lights: 'island-glow-lights.svg',
      lantern: 'island-glow-lantern.svg',
    }
    const SCENE_BASE_ASSETS = {
      spring: 'island-base-spring.svg',
      summer: 'island-base-summer.svg',
      autumn: 'island-base-autumn.svg',
      winter: 'island-base-winter.svg',
    }
    const SCENE_FEATURE_ASSETS = {
      spring: 'island-feature-spring.svg',
      summer: 'island-feature-summer.svg',
      autumn: 'island-feature-autumn.svg',
      winter: 'island-feature-winter.svg',
    }
    const SCENE_WEATHER_ASSETS = {
      rain: 'island-weather-rain.svg',
      snow: 'island-weather-snow.svg',
    }
    // 3C-07 field season decals: a pure, enabled-gated lookup that reuses the
    // 3C-03 derived season. Unknown seasons are safer to leave undecorated.
    const PLOT_SEASON_ASSETS = Object.freeze({
      spring: 'plot-season-spring.svg',
      summer: 'plot-season-summer.svg',
      autumn: 'plot-season-autumn.svg',
      winter: 'plot-season-winter.svg',
    })

    function plotSeasonDecal(season, enabled) {
      if (enabled !== true) return null
      return Object.prototype.hasOwnProperty.call(PLOT_SEASON_ASSETS, season)
        ? PLOT_SEASON_ASSETS[season]
        : null
    }

    function deriveSeasonWeather(date) {
      const day = date && typeof date.getTime === 'function' && !Number.isNaN(date.getTime()) ? date : new Date()
      const month = day.getMonth()
      const season = month >= 2 && month <= 4
        ? 'spring'
        : month >= 5 && month <= 7
          ? 'summer'
          : month >= 8 && month <= 10
            ? 'autumn'
            : 'winter'
      // Same local calendar day -> same result on every render/launch, no network.
      const year = day.getFullYear()
      let h = (year * 372 + (month + 1) * 31 + day.getDate()) >>> 0
      h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0
      h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0
      h = (h ^ (h >>> 15)) >>> 0
      const wet = h % 100 < 32
      const weather = wet ? (season === 'winter' ? 'snow' : 'rain') : 'clear'
      return {
        season,
        weather,
        dayKey: `${year}-${pad2(month + 1)}-${pad2(day.getDate())}`,
      }
    }

    /** Four local-clock bands for the decorative scene light. */
    function deriveTimeOfDay(date) {
      const day = date && typeof date.getTime === 'function' && !Number.isNaN(date.getTime()) ? date : new Date()
      const hour = day.getHours()
      if (hour >= 5 && hour < 12) return 'morning'
      if (hour >= 12 && hour < 17) return 'afternoon'
      if (hour >= 17 && hour < 20) return 'dusk'
      return 'night'
    }

    /**
     * Deterministic scene-layer contract for the 3C layered stage.
     * It never reads the clock/state; callers pass the derived values and the
     * effective seasonEffects switch. Unknown values normalize to safe defaults.
     * Legacy island.svg + CSS tints remain only the runtime fallback.
     */
    function sceneLayerPlan({ season, weather, time, enabled, lanternOwned } = {}) {
      const active = enabled === true
      const safeSeason = Object.prototype.hasOwnProperty.call(SEASON_LABEL_KEYS, season) ? season : 'spring'
      const safeWeather = Object.prototype.hasOwnProperty.call(WEATHER_LABEL_KEYS, weather) ? weather : 'clear'
      const safeTime = Object.prototype.hasOwnProperty.call(SCENE_LIGHT_ASSETS, time) ? time : 'afternoon'
      const dark = safeTime === 'dusk' || safeTime === 'night'
      return {
        mode: active ? 'layered' : 'plain',
        season: safeSeason,
        weather: safeWeather,
        time: safeTime,
        base: active ? SCENE_BASE_ASSETS[safeSeason] : 'island.svg',
        feature: active ? SCENE_FEATURE_ASSETS[safeSeason] : null,
        light: active ? SCENE_LIGHT_ASSETS[safeTime] : null,
        weatherOverlay: active && safeWeather !== 'clear' ? SCENE_WEATHER_ASSETS[safeWeather] : null,
        glowLights: active && dark ? SCENE_GLOW_ASSETS.lights : null,
        glowLantern: active && dark && lanternOwned === true ? SCENE_GLOW_ASSETS.lantern : null,
        seasonTint: false,
        timeTint: false,
        fallback: active ? 'legacy' : null,
      }
    }

    // ------------------------------------------------------------------ capsule geometry
    const CAPSULE_EDGE = 8

    function capsuleLayout(viewport) {
      const compact = Number(viewport?.width) <= 1024
      const width = compact ? 294 : 314
      const height = 90
      const edge = compact ? 12 : 18
      return { width, height, edge }
    }

    function defaultCapsuleCenter(viewport) {
      const { width, height, edge } = capsuleLayout(viewport)
      return {
        x: Number(viewport.width) - edge - width / 2,
        y: Number(viewport.height) - edge - height / 2,
      }
    }

    function clampCapsuleCenter(center, viewport) {
      const { width, height } = capsuleLayout(viewport)
      const minX = CAPSULE_EDGE + width / 2
      const maxX = Number(viewport.width) - CAPSULE_EDGE - width / 2
      const minY = CAPSULE_EDGE + height / 2
      const maxY = Number(viewport.height) - CAPSULE_EDGE - height / 2
      const axis = (value, min, max, fallback) => {
        if (!Number.isFinite(Number(value))) return fallback
        if (max < min) return (min + max) / 2
        return Math.min(max, Math.max(min, Number(value)))
      }
      return {
        x: axis(center?.x, minX, maxX, Number(viewport.width) / 2),
        y: axis(center?.y, minY, maxY, Number(viewport.height) / 2),
      }
    }

    function validCapsulePos(pos) {
      return Boolean(pos) && typeof pos === 'object'
        && Number.isFinite(pos.x) && Number.isFinite(pos.y)
        && pos.x >= 0 && pos.x <= 1 && pos.y >= 0 && pos.y <= 1
    }

    function validCapsuleDock(side) {
      return side === 'left' || side === 'right' ? side : null
    }

    // Dock only when the dragged capsule's outer edge is within the narrow
    // side band. The default corner gaps (18px wide, 12px compact; rounded
    // saves can land at 11.996px) stay outside it, so an ordinary vertical
    // drag never docks. A 10px band also leaves a tiny release margin above
    // the hard 8px clamp.
    function capsuleDockSide(center, viewport) {
      const { width } = capsuleLayout(viewport)
      const W = Number(viewport?.width)
      if (!Number.isFinite(W) || W <= 0 || !center || !Number.isFinite(Number(center.x))) return null
      const leftGap = Number(center.x) - width / 2
      const rightGap = W - Number(center.x) - width / 2
      const nearLeft = leftGap < CAPSULE_DOCK_BAND
      const nearRight = rightGap < CAPSULE_DOCK_BAND
      if (!nearLeft && !nearRight) return null
      if (nearLeft && nearRight) {
        if (Math.abs(leftGap - rightGap) > 0.5) return leftGap < rightGap ? 'left' : 'right'
        return Number(center.x) < W / 2 ? 'left' : 'right'
      }
      return nearLeft ? 'left' : 'right'
    }

    function effectiveCapsuleCenter(pos, viewport) {
      if (!validCapsulePos(pos)) return defaultCapsuleCenter(viewport)
      return clampCapsuleCenter({ x: pos.x * Number(viewport.width), y: pos.y * Number(viewport.height) }, viewport)
    }

    // Corner preset in normalized viewport coordinates; bottom-right is the
    // default layout (capsulePos = null) so it can share the original CSS.
    function capsulePresetPosition(corner, viewport) {
      const { width, height, edge } = capsuleLayout(viewport)
      const W = Number(viewport.width)
      const H = Number(viewport.height)
      const left = edge + width / 2
      const right = W - edge - width / 2
      const top = edge + height / 2
      const bottom = H - edge - height / 2
      let center
      if (corner === 'bl') center = { x: left, y: bottom }
      else if (corner === 'tl') center = { x: left, y: top }
      else if (corner === 'tr') center = { x: right, y: top }
      else return null
      const clamped = clampCapsuleCenter(center, viewport)
      return {
        x: Math.round(clamp(clamped.x / W, 0, 1) * 100000) / 100000,
        y: Math.round(clamp(clamped.y / H, 0, 1) * 100000) / 100000,
      }
    }

    function activeCapsuleCorner(pos, viewport) {
      if (pos == null) return 'br'
      if (!validCapsulePos(pos)) return null
      for (const corner of ['bl', 'tl', 'tr']) {
        const preset = capsulePresetPosition(corner, viewport)
        if (preset && Math.abs(preset.x - pos.x) < 0.01 && Math.abs(preset.y - pos.y) < 0.01) return corner
      }
      return null
    }

    // ------------------------------------------------------------------ import / export helpers
    function errorFromBody(body, status) {
      const raw = body && typeof body === 'object' ? body.error : null
      const code = raw && typeof raw === 'object' && typeof raw.code === 'string' && raw.code
        ? raw.code
        : (typeof raw === 'string' && raw ? raw : null)
      const message = raw && typeof raw === 'object' && typeof raw.message === 'string'
        ? raw.message
        : (typeof raw === 'string' ? raw : '')
      return { code, message, status }
    }

    function hostFailure(info) {
      const failure = new Error(info.message || 'focus-world request failed')
      failure.focusWorldHost = true
      failure.code = info.code || null
      failure.hostMessage = info.message || ''
      failure.status = info.status
      return failure
    }

    function toastText(toast, t) {
      if (!toast) return ''
      if (typeof toast === 'string') return toast
      if (toast.key) return t(toast.key, toast.params)
      if (toast.code && Object.prototype.hasOwnProperty.call(ERROR_KEYS, toast.code)) {
        return t(ERROR_KEYS[toast.code], toast.params)
      }
      if (toast.message) return toast.message
      return t(toast.fallbackKey || 'errorGeneric')
    }

    // Local shape/size validation for an import file. The Host remains the
    // authority for strict save validation (including v1-v8 migration).
    function validateImportText(text) {
      if (typeof text !== 'string' || text.trim() === '') return { ok: false, key: 'importEmpty' }
      let data = null
      try {
        data = JSON.parse(text)
      } catch {
        return { ok: false, key: 'importInvalidJson' }
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, key: 'importInvalidFormat' }
      if (data.format !== 'focus-world-save' || data.formatVersion !== 1) return { ok: false, key: 'importInvalidFormat' }
      const save = data.state
      if (!save || typeof save !== 'object' || Array.isArray(save)) return { ok: false, key: 'importInvalidFormat' }
      const schemaVersion = save.schemaVersion
      if (schemaVersion !== 1 && schemaVersion !== 2 && schemaVersion !== 3 && schemaVersion !== 4 &&
        schemaVersion !== 5 && schemaVersion !== 6 && schemaVersion !== 7 && schemaVersion !== 8) {
        return { ok: false, key: 'importInvalidFormat' }
      }
      return { ok: true, envelope: data }
    }

    function readFileText(file) {
      if (file && typeof file.text === 'function') return file.text()
      return new Promise((resolve, reject) => {
        try {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result || ''))
          reader.onerror = () => reject(reader.error || new Error('read failed'))
          reader.readAsText(file)
        } catch (error) {
          reject(error)
        }
      })
    }

    function decorationAsset(id) {
      if (typeof id !== 'string') return null
      if (!/^deco-[a-z0-9-]+$/.test(id)) return null
      if (!['deco-lantern', 'deco-birdhouse', 'deco-swing', 'deco-mailbox'].includes(id)) return null
      return `${id}.svg`
    }

    function decorationList(upgrades) {
      const list = Array.isArray(upgrades) ? upgrades : []
      return list
        .filter(item => item && item.kind === 'decoration' && item.owned && decorationAsset(item.id))
        .map(item => ({ id: item.id, asset: decorationAsset(item.id), name: item.name || item.id }))
    }

    const AMBIENT_TRACKS = ['off', 'rain', 'breeze', 'stream']
    const AMBIENT_LABEL_KEYS = { off: 'ambientOff', rain: 'ambientRain', breeze: 'ambientBreeze', stream: 'ambientStream' }
    const AMBIENT_ASSETS = { rain: 'ambient-rain.wav', breeze: 'ambient-breeze.wav', stream: 'ambient-stream.wav' }

    const MUSIC_TRACKS = ['off', 'saltmirror', 'highmoor', 'between-pages', 'evening-lamp']
    const MUSIC_LABEL_KEYS = {
      off: 'musicOff',
      saltmirror: 'musicSaltmirror',
      highmoor: 'musicHighmoor',
      'between-pages': 'musicBetweenPages',
      'evening-lamp': 'musicEveningLamp',
    }
    const MUSIC_ASSETS = {
      saltmirror: 'music-saltmirror.ogg',
      highmoor: 'music-highmoor.ogg',
      'between-pages': 'music-between-pages.ogg',
      'evening-lamp': 'music-evening-lamp.ogg',
    }
    const MUSIC_GROUPS = [
      { id: 'ambient', labelKey: 'musicGroupAmbient', tracks: ['saltmirror', 'highmoor'] },
      { id: 'light', labelKey: 'musicGroupLight', tracks: ['between-pages', 'evening-lamp'] },
    ]
    const MUSIC_DEFAULT_VOLUME = 0.25
    const SILENT_LOOP_AUDIO = Object.freeze({
      playing: null,
      pending: null,
      play() {},
      stop() {},
      setVolume() {},
    })

    function resolveMusicTrack(settings) {
      return MUSIC_TRACKS.includes(settings?.musicTrack) ? settings.musicTrack : 'off'
    }

    function resolveMusicVolume(settings) {
      const raw = settings?.musicVolume
      return typeof raw === 'number' && Number.isFinite(raw) ? clamp(raw, 0, 1) : MUSIC_DEFAULT_VOLUME
    }


    // ------------------------------------------------------------------ audio (chime + ambient)
    let audioContext = null

    function unlockAudio() {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext
        if (!Ctor) return
        if (!audioContext) audioContext = new Ctor()
        if (audioContext.state === 'suspended') audioContext.resume().catch(() => {})
      } catch {
        // Audio is optional; never let it block starting a focus session.
      }
    }

    function playChime() {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext
        if (!Ctor) return
        if (!audioContext) audioContext = new Ctor()
        if (audioContext.state === 'suspended') audioContext.resume().catch(() => {})
        const t = audioContext.currentTime
        const notes = [
          [783.99, 0, 0.18, 0.045],
          [1046.5, 0.12, 0.36, 0.04],
        ]
        for (const [frequency, at, duration, volume] of notes) {
          const oscillator = audioContext.createOscillator()
          const gain = audioContext.createGain()
          oscillator.type = 'sine'
          oscillator.frequency.value = frequency
          gain.gain.setValueAtTime(0.0001, t + at)
          gain.gain.exponentialRampToValueAtTime(volume, t + at + 0.025)
          gain.gain.exponentialRampToValueAtTime(0.0001, t + at + duration)
          oscillator.connect(gain)
          gain.connect(audioContext.destination)
          oscillator.start(t + at)
          oscillator.stop(t + at + duration + 0.05)
        }
      } catch {
        // Optional nice-to-have.
      }
    }

    // Loop players live at Overlay level (so they survive tab switches) and
    // only ever start from an explicit user gesture. Playback state is local
    // to the mounted plugin, never persisted. Each call owns its own refs and
    // state, so ambient and music can play at the same time independently.
    function useLoopAudio({ showError, audioElementRef, assets, errorKey, dataFw, defaultVolume }) {
      const audioRef = useRef(null)
      const tokenRef = useRef(0)
      const volumeRef = useRef(defaultVolume)
      const [playing, setPlaying] = useState(null)
      const [pending, setPending] = useState(null)
      const getAudio = useCallback(() => {
        if (audioElementRef && audioElementRef.current) return audioElementRef.current
        return audioRef.current
      }, [audioElementRef])

      const stop = useCallback(() => {
        tokenRef.current += 1
        const audio = getAudio()
        setPlaying(null)
        setPending(null)
        if (audio) {
          try {
            audio.pause()
            audio.removeAttribute('src')
            audio.load()
          } catch {
            // ignore teardown issues
          }
        }
      }, [getAudio])

      const fail = useCallback(() => {
        stop()
        showError({ key: errorKey })
      }, [errorKey, showError, stop])

      const play = useCallback(track => {
        const asset = assets[track]
        if (!asset) return
        if (typeof Audio === 'undefined') {
          fail()
          return
        }
        const token = tokenRef.current + 1
        tokenRef.current = token
        setPending(track)
        try {
          let audio = getAudio()
          if (!audio) {
            audio = new Audio()
            audio.loop = true
            audio.preload = 'auto'
            audio.setAttribute('data-fw', dataFw)
            audioRef.current = audio
          }
          audio.pause()
          audio.onerror = () => {
            if (tokenRef.current === token) fail()
          }
          audio.src = ASSET(asset)
          audio.volume = clamp(Number(volumeRef.current) || 0, 0, 1)
          try { audio.currentTime = 0 } catch { /* not loaded yet */ }
          const started = audio.play()
          if (started && typeof started.then === 'function') {
            started.then(() => {
              if (tokenRef.current !== token) return
              setPlaying(track)
              setPending(null)
            }).catch(error => {
              if (tokenRef.current !== token) return
              if (error && error.name === 'AbortError') {
                setPending(null)
                return
              }
              fail()
            })
          } else {
            setPlaying(track)
            setPending(null)
          }
        } catch {
          fail()
        }
      }, [assets, dataFw, fail, getAudio])

      const setVolume = useCallback(value => {
        const next = clamp(Number(value), 0, 1)
        volumeRef.current = Number.isFinite(next) ? next : 0
        const audio = getAudio()
        if (audio) {
          try { audio.volume = volumeRef.current } catch { /* ignore */ }
        }
      }, [getAudio])

      const release = useCallback(() => {
        tokenRef.current += 1
        const audio = getAudio()
        audioRef.current = null
        setPlaying(null)
        setPending(null)
        if (audio) {
          try {
            audio.onerror = null
            audio.pause()
            audio.removeAttribute('src')
            audio.load()
          } catch {
            // ignore teardown issues
          }
        }
      }, [getAudio])

      return { playing, pending, play, stop, release, setVolume }
    }

    function useAmbientAudio(showError, audioElementRef) {
      return useLoopAudio({
        showError,
        audioElementRef,
        assets: AMBIENT_ASSETS,
        errorKey: 'errAmbientPlay',
        dataFw: 'ambient-audio',
        defaultVolume: 0.35,
      })
    }

    function useMusicAudio(showError, audioElementRef) {
      return useLoopAudio({
        showError,
        audioElementRef,
        assets: MUSIC_ASSETS,
        errorKey: 'errMusicPlay',
        dataFw: 'music-audio',
        defaultVolume: MUSIC_DEFAULT_VOLUME,
      })
    }

    // ------------------------------------------------------------------ icons
    const ICON_PATHS = {
      play: [['path', { d: 'M8 5.4v13.2l10.2-6.6z', fill: 'currentColor', stroke: 'none' }]],
      pause: [
        ['rect', { x: 7, y: 5.5, width: 3.4, height: 13, rx: 1, fill: 'currentColor', stroke: 'none' }],
        ['rect', { x: 13.6, y: 5.5, width: 3.4, height: 13, rx: 1, fill: 'currentColor', stroke: 'none' }],
      ],
      close: [
        ['path', { d: 'M6 6l12 12' }],
        ['path', { d: 'M18 6L6 18' }],
      ],
      lock: [
        ['rect', { x: 5.5, y: 10.5, width: 13, height: 9.5, rx: 2.2 }],
        ['path', { d: 'M8.3 10.5V8.2a3.7 3.7 0 017.4 0v2.3' }],
      ],
      check: [['path', { d: 'M5 12.5l4.2 4.2L19 6.9' }]],
      chevron: [['path', { d: 'M9 5.5l6.5 6.5L9 18.5' }]],
      gear: [
        ['path', { d: 'M12 8.6a3.4 3.4 0 100 6.8 3.4 3.4 0 000-6.8z' }],
        ['path', { d: 'M19.2 13.3l1.6 1.2-1.5 2.6-1.9-.6a7 7 0 01-1.6 1l-.3 2h-3l-.3-2a7 7 0 01-1.6-1l-1.9.6-1.5-2.6 1.6-1.2a7 7 0 010-1.9L5.2 9.2l1.5-2.6 1.9.6a7 7 0 011.6-1l.3-2h3l.3 2a7 7 0 011.6 1l1.9-.6 1.5 2.6-1.6 1.2a7 7 0 010 1.9z' }],
      ],
      leaf: [
        ['path', { d: 'M19.5 5.2c-7.9-.8-12.8 2.6-12.8 8.2 0 2 .7 3.5 1.7 4.7 1.2 1 2.8 1.6 4.7 1.6 5.6 0 8.8-5 6.4-14.5z' }],
        ['path', { d: 'M6.2 19.3c2.5-4.8 5.4-7.5 9.6-9.5' }],
      ],
      compass: [
        ['circle', { cx: 12, cy: 12, r: 8.1 }],
        ['path', { d: 'M15.6 8.4l-1.9 5.3-5.3 1.9 1.9-5.3z' }],
      ],
      clock: [
        ['circle', { cx: 12, cy: 12, r: 7.6 }],
        ['path', { d: 'M12 7.5V12l3 1.8' }],
      ],
      spark: [
        ['path', { d: 'M12 3.2l1.7 5.1 5.1 1.7-5.1 1.7L12 16.8l-1.7-5.1L5.2 10l5.1-1.7z' }],
        ['path', { d: 'M18.3 15.4l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z' }],
      ],
      arrow: [
        ['path', { d: 'M5 12h13' }],
        ['path', { d: 'M13 6.5l5.5 5.5L13 17.5' }],
      ],
      refresh: [
        ['path', { d: 'M19 8.2V4.5m0 0h-3.7' }],
        ['path', { d: 'M19 4.5l-2.7 2.7A7.2 7.2 0 105.4 13' }],
      ],
      download: [
        ['path', { d: 'M12 4v11' }],
        ['path', { d: 'M7.5 10.5L12 15l4.5-4.5' }],
        ['path', { d: 'M5 19.5h14' }],
      ],
      upload: [
        ['path', { d: 'M12 16V5' }],
        ['path', { d: 'M7.5 9.5L12 5l4.5 4.5' }],
        ['path', { d: 'M5 19.5h14' }],
      ],
      stop: [['rect', { x: 6.5, y: 6.5, width: 11, height: 11, rx: 2, fill: 'currentColor', stroke: 'none' }]],
      sound: [
        ['path', { d: 'M5 9.5h3.2L12 6v12l-3.8-3.5H5z' }],
        ['path', { d: 'M15.2 9a4.2 4.2 0 010 6' }],
        ['path', { d: 'M17.6 6.6a7.6 7.6 0 010 10.8' }],
      ],
    }

    function Icon({ name, size = 18, className }) {
      const paths = ICON_PATHS[name] || ICON_PATHS.leaf
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          className,
          'aria-hidden': 'true',
          focusable: 'false',
        },
        paths.map(([tag, attrs], index) => h(tag, { key: index, ...attrs })),
      )
    }

    function Art({ name, alt = '', className, style, ...rest }) {
      return h('img', {
        src: ASSET(name),
        alt,
        draggable: false,
        className,
        style,
        onError: event => {
          // A missing optional illustration must never leave a broken-image
          // glyph in the middle of the extraction layer.
          event.currentTarget.style.visibility = 'hidden'
        },
        ...rest,
      })
    }

    function PlotSeasonDecal({ season, enabled, locked }) {
      if (locked === true) return null
      const name = plotSeasonDecal(season, enabled)
      if (!name) return null
      return h(Art, {
        name,
        alt: '',
        'aria-hidden': 'true',
        className: 'fw-plot-season',
        'data-fw': 'plot-season',
        'data-season': season,
      })
    }

    function Button({ variant = 'ghost', size = 'md', className, children, type = 'button', ...rest }) {
      return h(
        'button',
        {
          type,
          className: cx('fw-btn', `fw-btn--${variant}`, `fw-btn--${size}`, className),
          ...rest,
        },
        children,
      )
    }

    function IconButton({ icon, label, className, size = 16, ...rest }) {
      return h(
        'button',
        {
          type: 'button',
          className: cx('fw-icon-btn', className),
          'aria-label': label,
          title: label,
          ...rest,
        },
        h(Icon, { name: icon, size }),
      )
    }

    function Modal({ title, eyebrow, onClose, children, footer, className, dataFw, width = 460, labelledBy, t, returnFocus }) {
      const ref = useRef(null)
      const translate = typeof t === 'function' ? t : activeT
      useEffect(() => {
        const node = ref.current
        if (!node) return undefined
        // An explicitly captured trigger survives browsers that blur a focused
        // descendant when its ancestor becomes inert in the same commit.
        const previous = returnFocus instanceof HTMLElement
          ? returnFocus
          : (document.activeElement instanceof HTMLElement ? document.activeElement : null)
        const focusable = () => Array.from(node.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        )).filter(element => element.getClientRects().length > 0)
        const focusInitial = () => {
          const preferred = node.querySelector('[data-autofocus]')
          const target = (preferred instanceof HTMLElement && !preferred.disabled ? preferred : null)
            || focusable()[0]
            || node
          if (target instanceof HTMLElement) target.focus({ preventScroll: true })
        }
        const frame = requestAnimationFrame(focusInitial)
        const onFocusIn = event => {
          const owner = node.closest('.fw-backdrop')
          if (!owner || owner !== Array.from(document.querySelectorAll('.fw-backdrop')).pop()) return
          if (node.contains(event.target)) return
          focusInitial()
        }
        const onKeyDown = event => {
          if (event.key !== 'Tab') return
          const items = focusable()
          if (items.length === 0) {
            event.preventDefault()
            node.focus({ preventScroll: true })
            return
          }
          const first = items[0]
          const last = items[items.length - 1]
          const current = document.activeElement
          if (!node.contains(current)) {
            event.preventDefault()
            ;(event.shiftKey ? last : first).focus()
          } else if (event.shiftKey && current === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && current === last) {
            event.preventDefault()
            first.focus()
          }
        }
        node.addEventListener('keydown', onKeyDown)
        document.addEventListener('focusin', onFocusIn)
        let restoreFrame = 0
        return () => {
          cancelAnimationFrame(frame)
          cancelAnimationFrame(restoreFrame)
          node.removeEventListener('keydown', onKeyDown)
          document.removeEventListener('focusin', onFocusIn)
          restoreFrame = requestAnimationFrame(() => {
            // A modal may replace another modal in the same render; the new
            // dialog will manage its own focus. Never steal it back.
            if (document.querySelector('.fw-backdrop')) return
            const canRestore = previous
              && previous !== document.body
              && previous !== document.documentElement
              && document.contains(previous)
              && !previous.disabled
            if (canRestore) {
              previous.focus({ preventScroll: true })
              return
            }
            const fallback = document.querySelector('[data-fw="panel"], [data-fw="open-panel"], [data-fw="open-panel-mini"], [data-fw="dock-handle"]')
            if (fallback instanceof HTMLElement) fallback.focus({ preventScroll: true })
          })
        }
      }, [])
      return h(
        'div',
        {
          className: 'fw-backdrop',
          role: 'presentation',
          onMouseDown: event => {
            if (event.target === event.currentTarget && onClose) onClose()
          },
        },
        h(
          'section',
          {
            ref,
            tabIndex: -1,
            className: cx('fw-modal', className),
            style: { width: `min(${width}px, 100%)` },
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': title || eyebrow || translate('appName'),
            'aria-labelledby': labelledBy,
            'data-fw': dataFw,
          },
          h(
            'header',
            { className: 'fw-modal-head' },
            h(
              'div',
              { className: 'fw-modal-headtext' },
              eyebrow ? h('div', { className: 'fw-eyebrow' }, eyebrow) : null,
              title ? h('h2', { className: 'fw-modal-title', id: labelledBy }, title) : null,
            ),
            onClose
              ? h(IconButton, { icon: 'close', label: translate('close'), className: 'fw-modal-close', onClick: onClose })
              : null,
          ),
          h('div', { className: 'fw-modal-body' }, children),
          footer ? h('footer', { className: 'fw-modal-foot' }, footer) : null,
        ),
      )
    }

    function Switch({ checked, onChange, label, hint, disabled, dataFw, extra }) {
      return h(
        'div',
        { className: 'fw-settings-row' },
        h(
          'div',
          { className: 'fw-setting-copy' },
          h('div', { className: 'fw-setting-label' }, label),
          hint ? h('div', { className: 'fw-setting-hint' }, hint) : null,
          extra || null,
        ),
        h(
          'button',
          {
            type: 'button',
            role: 'switch',
            'aria-checked': checked ? 'true' : 'false',
            'aria-label': label,
            disabled,
            className: cx('fw-switch', checked && 'is-on'),
            onClick: () => onChange(!checked),
            'data-fw': dataFw,
          },
          h('span', { className: 'fw-switch-knob' }),
        ),
      )
    }

    function Coin({ children, className }) {
      return h(
        'span',
        { className: cx('fw-coin', className) },
        h(Art, { name: 'coin.svg', className: 'fw-coin-icon', alt: '' }),
        children,
      )
    }

    function Pill({ children, tone = 'default', className }) {
      return h('span', { className: cx('fw-pill', `fw-pill--${tone}`, className) }, children)
    }

    function Toast({ children, tone, visible = true }) {
      // Keep the live region mounted even while empty so assistive tech
      // observes the later text change instead of a freshly inserted node.
      return h(
        'div',
        {
          className: cx(
            'fw-toast',
            tone === 'success' && 'fw-toast--success',
            tone === 'error' && 'fw-toast--error',
            !visible && 'is-idle',
          ),
          role: 'status',
          'aria-live': 'polite',
          'aria-atomic': 'true',
          'data-fw': 'toast',
        },
        children,
      )
    }

    // ------------------------------------------------------------------ hooks
    function useMediaQuery(query) {
      const [matches, setMatches] = useState(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
        return window.matchMedia(query).matches
      })
      useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
        const media = window.matchMedia(query)
        const onChange = () => setMatches(media.matches)
        onChange()
        if (typeof media.addEventListener === 'function') {
          media.addEventListener('change', onChange)
          return () => media.removeEventListener('change', onChange)
        }
        media.addListener(onChange)
        return () => media.removeListener(onChange)
      }, [query])
      return matches
    }

    function useViewportSize() {
      const [size, setSize] = useState(() => ({
        width: typeof window !== 'undefined' ? window.innerWidth : 1280,
        height: typeof window !== 'undefined' ? window.innerHeight : 800,
      }))
      useEffect(() => {
        if (typeof window === 'undefined') return undefined
        const update = () => setSize(prev => (
          prev.width === window.innerWidth && prev.height === window.innerHeight
            ? prev
            : { width: window.innerWidth, height: window.innerHeight }
        ))
        update()
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
      }, [])
      return size
    }

    function readActiveLocale(getActiveLocale) {
      try {
        const value = typeof getActiveLocale === 'function' ? getActiveLocale() : ''
        return typeof value === 'string' && value ? value : 'zh'
      } catch {
        return 'zh'
      }
    }

    // Re-renders the overlay on a DSH language change (in addition to the
    // reactive `t` seat that `locale: NS` provides).
    function useActiveLocale(getActiveLocale, subscribeLocale) {
      const [active, setActive] = useState(() => readActiveLocale(getActiveLocale))
      useEffect(() => {
        let unsubscribe = null
        const sync = () => {
          const next = readActiveLocale(getActiveLocale)
          setActive(prev => (prev === next ? prev : next))
        }
        sync()
        if (typeof subscribeLocale === 'function') {
          try {
            unsubscribe = subscribeLocale(sync)
          } catch {
            unsubscribe = null
          }
        }
        return () => {
          if (typeof unsubscribe === 'function') {
            try { unsubscribe() } catch { /* ignore */ }
          }
        }
      }, [getActiveLocale, subscribeLocale])
      return active
    }

    // ------------------------------------------------------------------ data hook
    function useFocusWorld() {
      const [snapshot, setSnapshot] = useState(null)
      const [now, setNow] = useState(() => Date.now())
      const [loaded, setLoaded] = useState(false)
      const [loadFailed, setLoadFailed] = useState(false)
      const [toast, setToast] = useState(null)
      const [busy, setBusy] = useState(false)
      const lockRef = useRef(false)
      const snapshotRef = useRef(null)
      const requestQueueRef = useRef(Promise.resolve())
      const pendingActionsRef = useRef(0)

      useEffect(() => {
        snapshotRef.current = snapshot
      }, [snapshot])

      const showToast = useCallback(input => {
        const base = typeof input === 'string' ? { key: input } : (input || { key: 'errorGeneric' })
        setToast({ ...base, id: `${Date.now()}-${Math.random()}` })
      }, [])
      const showError = useCallback(input => {
        const base = typeof input === 'string' ? { key: input } : (input || { key: 'errorGeneric' })
        showToast({ ...base, tone: base.tone || 'error' })
      }, [showToast])
      const dismissToast = useCallback(() => setToast(null), [])

      // All state reading and mutating requests go through one chain. The Host
      // processes them in send order, so responses can never overwrite a newer
      // world with an older snapshot — and ordering does not depend on the
      // wall clock, which may be rolled back.
      const enqueueRequest = useCallback(task => {
        const next = requestQueueRef.current.then(task, task)
        requestQueueRef.current = next.then(() => undefined, () => undefined)
        return next
      }, [])

      const refresh = useCallback((options = {}) => {
        const quiet = options.quiet !== false
        if (lockRef.current) return Promise.resolve()
        lockRef.current = true
        return enqueueRequest(async () => {
          try {
            const response = await fetch(`${API}/snapshot`, {
              headers: { accept: 'application/json' },
              cache: 'no-store',
            })
            let body = null
            try {
              body = await response.json()
            } catch {
              body = null
            }
            if (!response.ok || !body || body.ok !== true) {
              throw hostFailure(errorFromBody(body, response.status))
            }
            setSnapshot(body.snapshot)
            setLoaded(true)
            setLoadFailed(false)
          } catch (err) {
            setLoaded(true)
            if (!snapshotRef.current) setLoadFailed(true)
            if (!quiet) {
              if (err && err.focusWorldHost) {
                showError({ code: err.code, message: err.hostMessage, fallbackKey: 'errorConnect' })
              } else {
                showError({ key: 'errorConnect' })
              }
            }
          } finally {
            lockRef.current = false
          }
        })
      }, [enqueueRequest, showError])

      const act = useCallback((type, payload = {}) => {
        pendingActionsRef.current += 1
        setBusy(true)
        const run = async () => {
          try {
            const response = await fetch(`${API}/action`, {
              method: 'POST',
              headers: { 'content-type': 'application/json', accept: 'application/json' },
              body: JSON.stringify({ type, ...payload }),
            })
            let body = null
            try {
              body = await response.json()
            } catch {
              body = null
            }
            if (!response.ok || !body || body.ok !== true) {
              throw hostFailure(errorFromBody(body, response.status))
            }
            setSnapshot(body.snapshot)
            setLoaded(true)
            setLoadFailed(false)
            return { ok: true, result: body.result ?? null }
          } catch (err) {
            if (err && err.focusWorldHost) {
              showError({ code: err.code, message: err.hostMessage, fallbackKey: 'errorGeneric' })
            } else {
              showError({ key: 'errorGeneric' })
            }
            refresh({ quiet: true })
            return { ok: false }
          }
        }
        return enqueueRequest(run).finally(() => {
          pendingActionsRef.current -= 1
          if (pendingActionsRef.current === 0) setBusy(false)
        })
      }, [enqueueRequest, refresh, showError])

      // Import replaces the whole save. On failure the local snapshot is left
      // untouched; on success it comes straight from the Host response.
      const importSave = useCallback(envelope => {
        pendingActionsRef.current += 1
        setBusy(true)
        const run = async () => {
          try {
            const response = await fetch(`${API}/import`, {
              method: 'POST',
              headers: { 'content-type': 'application/json', accept: 'application/json' },
              cache: 'no-store',
              body: JSON.stringify(envelope),
            })
            let body = null
            try {
              body = await response.json()
            } catch {
              body = null
            }
            if (response.status === 413) {
              throw hostFailure({ code: 'import-too-large', message: '', status: 413 })
            }
            if (!response.ok || !body || body.ok !== true || !body.snapshot) {
              throw hostFailure(errorFromBody(body, response.status))
            }
            setSnapshot(body.snapshot)
            setLoaded(true)
            setLoadFailed(false)
            return { ok: true, snapshot: body.snapshot }
          } catch (err) {
            if (err && err.focusWorldHost) {
              showError({ code: err.code || null, message: err.hostMessage || '', fallbackKey: 'importFailed' })
            } else {
              showError({ key: 'importFailed' })
            }
            return { ok: false }
          }
        }
        return enqueueRequest(run).finally(() => {
          pendingActionsRef.current -= 1
          if (pendingActionsRef.current === 0) setBusy(false)
        })
      }, [enqueueRequest, showError])

      // Export only reads the authenticated export route; it never touches the
      // local world. The caller downloads the returned text as a local file.
      const exportSave = useCallback(() => {
        return enqueueRequest(async () => {
          try {
            const response = await fetch(`${API}/export`, {
              headers: { accept: 'application/json' },
              cache: 'no-store',
            })
            let text = ''
            try {
              text = await response.text()
            } catch {
              text = ''
            }
            let body = null
            try {
              body = JSON.parse(text)
            } catch {
              body = null
            }
            if (!response.ok) {
              throw hostFailure(errorFromBody(body, response.status))
            }
            if (!body || typeof body !== 'object' || body.format !== 'focus-world-save' || body.formatVersion !== 1 || !body.state || typeof body.state !== 'object') {
              const failure = new Error('invalid export envelope')
              failure.focusWorldInvalidExport = true
              throw failure
            }
            return {
              ok: true,
              text,
              filename: `focus-world-save-${stampForFile(new Date())}.json`,
            }
          } catch (err) {
            if (err && err.focusWorldHost) {
              showError({ code: err.code || null, message: err.hostMessage || '', fallbackKey: 'exportFailed' })
            } else if (err && err.focusWorldInvalidExport) {
              showError({ key: 'exportInvalid' })
            } else {
              showError({ key: 'exportFailed' })
            }
            return { ok: false }
          }
        })
      }, [enqueueRequest, showError])

      useEffect(() => {
        refresh({ quiet: false })
      }, [refresh])

      const mode = snapshot?.derived?.mode || 'idle'
      useEffect(() => {
        const interval = mode === 'idle' ? 20000 : 5000
        const timer = setInterval(() => {
          // Pausing polls while the window/tab is away is what lets the Host
          // observe a real absence (>= 30 s) and produce its welcome-back
          // report, instead of silently harvesting every 20 s in the background.
          if (document.visibilityState === 'visible' && document.hasFocus()) refresh({ quiet: true })
        }, interval)
        return () => clearInterval(timer)
      }, [mode, refresh])

      useEffect(() => {
        const onFocus = () => {
          if (document.visibilityState === 'visible') refresh({ quiet: true })
        }
        const onVisibility = () => {
          if (document.visibilityState === 'visible' && document.hasFocus()) refresh({ quiet: true })
        }
        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('focus', onFocus)
        return () => {
          document.removeEventListener('visibilitychange', onVisibility)
          window.removeEventListener('focus', onFocus)
        }
      }, [refresh])

      useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 500)
        return () => clearInterval(timer)
      }, [])

      const sessionId = snapshot?.state?.session?.id
      const sessionEndsAt = snapshot?.state?.session?.endsAt
      const sessionPausedAt = snapshot?.state?.session?.pausedAt
      const sessionFlow = isFlowSession(snapshot?.state?.session)
      useEffect(() => {
        if (!sessionId || sessionPausedAt != null || sessionFlow) return undefined
        const endsAt = Number(sessionEndsAt)
        if (!Number.isFinite(endsAt)) return undefined
        const delay = Math.max(0, endsAt - Date.now()) + 300
        const timer = setTimeout(() => refresh({ quiet: true }), delay)
        return () => clearTimeout(timer)
      }, [sessionId, sessionEndsAt, sessionPausedAt, sessionFlow, refresh])

      useEffect(() => {
        if (!toast) return undefined
        const timer = setTimeout(() => setToast(null), toast.tone === 'error' ? 8000 : 5000)
        return () => clearTimeout(timer)
      }, [toast])

      return {
        snapshot,
        now,
        loaded,
        loadFailed,
        toast,
        busy,
        act,
        refresh,
        showError,
        showToast,
        dismissToast,
        importSave,
        exportSave,
      }
    }


    // ------------------------------------------------------------------ styles
    const CSS = `
.fw-root {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 80;
  display: flex;
  justify-content: flex-end;
  align-items: flex-end;
  pointer-events: none;
  font-family: inherit;
  color: var(--dsw-alias-label-primary, #2b2620);
}
.fw-root * { box-sizing: border-box; }
.fw-root, .fw-backdrop {
  --fw-ink-success: #166534;
  --fw-ink-warn: #92400e;
  --fw-ink-rare: #7a3e00;
  --fw-pill-success-bg: color-mix(in srgb, var(--dsw-alias-state-success-primary, #4f8562) 14%, transparent);
  --fw-pill-warm-bg: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #c49a62) 18%, transparent);
  --fw-pill-rare-bg: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #c49a62) 26%, transparent);
}
/* DSH dark theme sets a secondary ink tuned for cards; on the overlay surface
   it falls below 4.5:1. Keep replacements local to the plugin UI, and use
   brighter semantic inks with darker translucent pills for status labels. */
body[data-ds-dark-theme] .fw-root,
body[data-ds-dark-theme] .fw-backdrop {
  --dsw-alias-label-secondary: #e4e7e9;
  --fw-ink-success: #d1fae5;
  --fw-ink-warn: #fde68a;
  --fw-ink-rare: #fef3c7;
  --fw-pill-success-bg: color-mix(in srgb, var(--dsw-alias-bg-layer-2, #2c2c2e) 78%, var(--dsw-alias-state-success-primary, #22c55e));
  --fw-pill-warm-bg: color-mix(in srgb, var(--dsw-alias-bg-layer-2, #2c2c2e) 82%, var(--dsw-alias-state-warn-primary, #f59e0b));
  --fw-pill-rare-bg: color-mix(in srgb, var(--dsw-alias-bg-layer-2, #2c2c2e) 74%, var(--dsw-alias-state-warn-primary, #f59e0b));
}
.fw-sr-only { position: absolute !important; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.fw-root button, .fw-modal button, .fw-backdrop button, .fw-backdrop input { font: inherit; }
.fw-root :focus-visible, .fw-modal :focus-visible, .fw-backdrop :focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #3b7b6a); outline-offset: 2px; }

.fw-capsule {
  pointer-events: auto;
  display: flex;
  align-items: stretch;
  gap: 2px;
  width: 314px;
  height: 90px;
  padding: 6px;
  border-radius: 20px;
  background: var(--dsw-alias-bg-overlay, #fffdf7);
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16));
  box-shadow: 0 14px 38px rgba(38, 31, 22, .18), 0 2px 5px rgba(38, 31, 22, .06);
  overflow: hidden;
  animation: fw-rise .22s ease-out both;
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.fw-capsule.is-placed { position: fixed; margin: 0; animation: none; z-index: 2; }
.fw-capsule.is-dragging { cursor: grabbing; animation: none; box-shadow: 0 20px 48px rgba(38, 31, 22, .26), 0 2px 6px rgba(38, 31, 22, .08); }
.fw-capsule-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: 14px;
}
.fw-capsule-main:hover { background: color-mix(in srgb, var(--dsw-alias-bg-layer-2, #f3ede0) 55%, transparent); }
.fw-capsule-art {
  width: 86px;
  height: 58px;
  flex: 0 0 86px;
  border-radius: 14px;
  overflow: hidden;
  background: #c9dce3;
  position: relative;
}
.fw-capsule-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.fw-capsule-art::after { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; border-radius: inherit; }
.fw-capsule-whale {
  position: absolute;
  top: 3px;
  right: 3px;
  z-index: 2;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: rgba(255, 250, 240, .94);
  border: 1px solid rgba(80, 65, 45, .16);
  box-shadow: 0 2px 6px rgba(38, 31, 22, .14);
  display: grid;
  place-items: center;
  pointer-events: none;
}
.fw-capsule-whale img { width: 24px; height: 24px; object-fit: contain; display: block; }
.fw-capsule-body { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.fw-capsule-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: .06em;
  color: var(--dsw-alias-label-secondary, #746a5a);
}
.fw-capsule-kicker .fw-live-dot { width: 6px; height: 6px; border-radius: 99px; background: var(--dsw-alias-brand-primary, #4d8a73); }
.fw-capsule-kicker .fw-live-dot.is-break { background: var(--dsw-alias-state-warn-primary, #c49a62); }
.fw-capsule-kicker .fw-live-dot.is-paused { background: var(--dsw-alias-state-idle-primary, #b8ad99); }
.fw-capsule-time { font-size: 21px; line-height: 1.05; font-weight: 650; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
.fw-capsule-desc { font-size: 11px; line-height: 1.25; color: var(--dsw-alias-label-secondary, #746a5a); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fw-capsule-world { font-size: 10.5px; line-height: 1.25; }
.fw-unread-dot { width: 7px; height: 7px; border-radius: 99px; background: var(--dsw-alias-state-warn-primary, #c49a62); display: inline-block; flex: 0 0 auto; box-shadow: 0 0 0 2px rgba(255, 253, 247, .95); }
.fw-capsule-kicker .fw-unread-dot { margin-left: 1px; }
.fw-capsule-action { display: flex; align-items: center; justify-content: center; padding: 0 2px 0 0; }
.fw-capsule-play {
  pointer-events: auto;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  border: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-bg-base, #fff);
  background: var(--dsw-alias-brand-primary, #4d7a67);
  cursor: pointer;
  box-shadow: 0 5px 12px rgba(47, 86, 69, .25);
  transition: transform .15s ease, filter .15s ease;
}
.fw-capsule-play:hover { transform: translateY(-1px); filter: brightness(1.04); }
.fw-capsule-play:active { transform: translateY(0); }
.fw-capsule-chevron { width: 32px; height: 32px; color: var(--dsw-alias-label-secondary, #746a5a); }

.fw-mini {
  position: relative;
  pointer-events: auto;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16));
  background: var(--dsw-alias-bg-overlay, #fffdf7);
  color: var(--dsw-alias-label-primary, #2b2620);
  box-shadow: 0 8px 20px rgba(38, 31, 22, .14);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.fw-mini:hover { background: var(--dsw-alias-bg-layer-2, #f3ede0); }
.fw-mini .fw-unread-dot { position: absolute; top: 1px; right: 1px; width: 6px; height: 6px; box-shadow: none; }

.fw-dock {
  position: fixed;
  width: 44px;
  height: 88px;
  display: flex;
  align-items: stretch;
  background: var(--dsw-alias-bg-overlay, #fffdf7);
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16));
  box-shadow: 0 10px 28px rgba(38, 31, 22, .16), 0 2px 5px rgba(38, 31, 22, .06);
  overflow: hidden;
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  z-index: 2;
}
.fw-dock.is-left { left: 0; border-left: 0; border-radius: 0 18px 18px 0; }
.fw-dock.is-right { right: 0; border-right: 0; border-radius: 18px 0 0 18px; }
.fw-dock-main {
  position: relative;
  flex: 1;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  border-radius: inherit;
}
.fw-dock-main:hover { background: color-mix(in srgb, var(--dsw-alias-bg-layer-2, #f3ede0) 55%, transparent); }
.fw-dock-art { width: 32px; height: 32px; border-radius: 10px; overflow: hidden; background: #c9dce3; display: block; flex: 0 0 32px; }
.fw-dock-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.fw-dock-live { position: absolute; left: 7px; top: 7px; width: 6px; height: 6px; border-radius: 99px; background: var(--dsw-alias-brand-primary, #4d8a73); }
.fw-dock-live.is-break { background: var(--dsw-alias-state-warn-primary, #c49a62); }
.fw-dock-live.is-paused { background: var(--dsw-alias-state-idle-primary, #b8ad99); }
.fw-dock .fw-unread-dot { position: absolute; right: 7px; top: 7px; box-shadow: none; }

.fw-report-bubble {
  position: fixed;
  z-index: 2;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  width: 236px;
  max-width: calc(100vw - 32px);
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16));
  border-radius: 16px;
  background: var(--dsw-alias-bg-overlay, #fffdf7);
  color: var(--dsw-alias-label-primary, #2b2620);
  box-shadow: 0 14px 38px rgba(38, 31, 22, .18), 0 2px 5px rgba(38, 31, 22, .06);
  text-align: left;
  cursor: pointer;
  animation: fw-rise .22s ease-out both;
}
.fw-report-bubble:hover { background: var(--dsw-alias-bg-layer-2, #f6f0e4); }
.fw-report-bubble.is-leaving { animation: fw-fade-out .18s ease forwards; pointer-events: none; }
.fw-report-bubble-title { font-size: 12px; line-height: 1.25; font-weight: 650; }
.fw-report-bubble-body { font-size: 11px; line-height: 1.4; color: var(--dsw-alias-label-secondary, #746a5a); white-space: normal; }

.fw-panel {
  pointer-events: auto;
  width: 430px;
  max-width: calc(100vw - 28px);
  max-height: calc(100vh - 36px);
  height: calc(100vh - 36px);
  height: calc(100dvh - 36px);
  display: flex;
  flex-direction: column;
  border-radius: 26px;
  background: var(--dsw-alias-bg-overlay, #fffdf7);
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16));
  box-shadow: 0 24px 70px rgba(31, 25, 18, .24), 0 3px 10px rgba(31, 25, 18, .08);
  overflow: hidden;
  animation: fw-rise .2s ease-out both;
}
.fw-panel:focus, .fw-panel:focus-visible { outline: none; }
.fw-panel * { box-sizing: border-box; }
.fw-panel-top { position: relative; padding: 12px 12px 0; flex: 0 0 auto; }
.fw-scene {
  position: relative;
  width: 100%;
  aspect-ratio: 560 / 260;
  border-radius: 18px;
  overflow: hidden;
  background: #c9dce3;
  isolation: isolate;
}
.fw-scene-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.fw-scene-title {
  position: absolute;
  left: 12px;
  top: 12px;
  z-index: 5;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 11px;
  border-radius: 999px;
  background: rgba(255, 250, 240, .9);
  color: #3e372c;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: .03em;
  box-shadow: 0 2px 8px rgba(70, 54, 32, .12);
  backdrop-filter: blur(6px);
}
.fw-scene-title-icon, .fw-inline-icon { width: 15px; height: 15px; object-fit: contain; display: block; }
.fw-panel-close {
  position: absolute;
  right: 20px;
  top: 20px;
  z-index: 6;
  background: rgba(255, 250, 240, .9);
  color: #3e372c;
  box-shadow: 0 2px 8px rgba(70, 54, 32, .12);
  backdrop-filter: blur(6px);
}
.fw-panel-close:hover { background: #fff7e8; color: #2b231a; }
.fw-helper {
  position: absolute;
  left: 16px;
  bottom: 8px;
  z-index: 4;
  width: 62px;
  height: 62px;
  object-fit: contain;
  filter: drop-shadow(0 3px 3px rgba(40, 33, 22, .2));
  animation: fw-bob 2.8s ease-in-out infinite;
  pointer-events: none;
}
.fw-helper-role {
  position: absolute;
  left: 84px;
  bottom: 10px;
  z-index: 5;
  max-width: min(170px, calc(100% - 180px));
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(255, 250, 240, .88);
  color: #3e372c;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 2px 8px rgba(70, 54, 32, .1);
  backdrop-filter: blur(6px);
  pointer-events: none;
}
.fw-whale {
  position: absolute;
  left: 65%;
  top: 5%;
  width: min(20%, 90px);
  height: auto;
  z-index: 4;
  pointer-events: none;
  filter: drop-shadow(0 2px 2px rgba(40, 33, 22, .18));
  animation: fw-whale-bob 4.9s ease-in-out infinite;
}
.fw-whale.is-away { animation: fw-whale-drift 4.6s ease-in-out infinite; }
.fw-scene-status {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 5;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(255, 250, 240, .9);
  color: #3e372c;
  font-size: 11px;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(70, 54, 32, .12);
  backdrop-filter: blur(6px);
}
.fw-season-chip {
  position: absolute;
  left: 50%;
  top: 10px;
  transform: translateX(-50%);
  z-index: 5;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 250, 240, .84);
  color: #3e372c;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: .02em;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(70, 54, 32, .1);
  backdrop-filter: blur(6px);
  pointer-events: none;
}
.fw-deco {
  position: absolute;
  z-index: 3;
  height: auto;
  pointer-events: none;
  filter: drop-shadow(0 2px 2px rgba(40, 33, 22, .22));
}
.fw-deco--lantern { left: 64%; top: 45%; width: 5.6%; animation: fw-sway 4.4s ease-in-out infinite; }
.fw-deco--birdhouse { left: 20%; top: 21%; width: 7%; animation: fw-bob 3.4s ease-in-out infinite; }
.fw-deco--swing { left: 21%; top: 54%; width: 9%; transform-origin: top center; animation: fw-swing 3.8s ease-in-out infinite; }
.fw-deco--mailbox { left: 73.5%; top: 60%; width: 5.8%; }
.fw-season-tint { position: absolute; inset: 0; z-index: 1; pointer-events: none; transition: opacity .3s ease; }
.fw-season-tint.is-spring { background: linear-gradient(180deg, rgba(255, 214, 224, .14), rgba(176, 216, 164, .07)); }
.fw-season-tint.is-summer { background: linear-gradient(180deg, rgba(255, 236, 160, .14), rgba(120, 190, 168, .08)); }
.fw-season-tint.is-autumn { background: linear-gradient(180deg, rgba(255, 190, 112, .17), rgba(196, 144, 84, .07)); }
.fw-season-tint.is-winter { background: linear-gradient(180deg, rgba(200, 224, 244, .20), rgba(150, 184, 206, .09)); }
.fw-season-tint.is-rain { background: linear-gradient(180deg, rgba(86, 116, 138, .20), rgba(66, 96, 116, .11)); }
.fw-season-tint.is-snow { background: linear-gradient(180deg, rgba(214, 230, 244, .18), rgba(170, 196, 214, .09)); }
.fw-time-tint { position: absolute; inset: 0; z-index: 1; pointer-events: none; transition: opacity .45s ease; }
.fw-time-tint.is-morning, .fw-capsule-art.is-morning::after { background: linear-gradient(180deg, rgba(255, 216, 158, .16), rgba(255, 244, 214, .05)); }
.fw-time-tint.is-afternoon, .fw-capsule-art.is-afternoon::after { background: linear-gradient(180deg, rgba(255, 250, 228, .05), rgba(255, 255, 255, 0)); }
.fw-time-tint.is-dusk, .fw-capsule-art.is-dusk::after { background: linear-gradient(180deg, rgba(255, 156, 104, .16), rgba(132, 86, 120, .10)); }
.fw-time-tint.is-night, .fw-capsule-art.is-night::after { background: linear-gradient(180deg, rgba(38, 56, 104, .24), rgba(20, 31, 62, .18)); }
.fw-art-stack { position: absolute; inset: 0; z-index: 1; overflow: hidden; border-radius: inherit; isolation: isolate; pointer-events: none; }
.fw-art-base { position: absolute; inset: 0; z-index: 0; opacity: 1; mix-blend-mode: normal; }
.fw-art-layer { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; }
.fw-art-feature { z-index: 1; opacity: 1; mix-blend-mode: normal; }
.fw-art-light { z-index: 2; transition: opacity .45s ease; }
.fw-art-light.is-morning { opacity: .24; mix-blend-mode: normal; }
.fw-art-light.is-afternoon { opacity: .15; mix-blend-mode: normal; }
.fw-art-light.is-dusk { opacity: .82; mix-blend-mode: multiply; }
.fw-art-light.is-night { opacity: .94; mix-blend-mode: multiply; }
.fw-art-glow { z-index: 3; opacity: .86; mix-blend-mode: screen; }
.fw-art-weather { z-index: 4; mix-blend-mode: normal; }
.fw-art-weather.is-rain { opacity: .66; }
.fw-art-weather.is-snow { opacity: .86; }
.fw-art-stack .fw-particles { z-index: 5; }
.fw-particles {
  position: absolute;
  inset: 31% 0 0 0;
  z-index: 2;
  pointer-events: none;
  overflow: hidden;
}
.fw-particles--weather { z-index: 2; }
.fw-particle {
  position: absolute;
  display: block;
  background-image: var(--fw-particle-sprite);
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  animation-duration: var(--fw-particle-duration, 18s);
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  opacity: .82;
}
.fw-particles--season .fw-particle { animation-name: fw-particle-fall; }
.fw-particles--season.is-summer .fw-particle { animation-name: fw-particle-rise; animation-duration: 22s; opacity: .88; }
.fw-particles--season.is-autumn .fw-particle { animation-duration: 15s; }
.fw-particles--season.is-winter .fw-particle { animation-duration: 26s; opacity: .8; }
.fw-particles--weather.is-rain .fw-particle { animation-name: fw-particle-rain; animation-duration: 1.05s; opacity: .8; }
.fw-panel-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 0 16px 18px; }
.fw-panel-scroll::-webkit-scrollbar { width: 8px; }
.fw-panel-scroll::-webkit-scrollbar-thumb { background: var(--dsw-alias-border-l1, rgba(80, 65, 45, .18)); border-radius: 99px; border: 2px solid transparent; background-clip: padding-box; }
.fw-panel-sticky { position: sticky; top: 0; z-index: 6; display: flow-root; margin: 0 -16px; padding: 0 16px; background: var(--dsw-alias-bg-overlay, #fffdf7); }
.fw-resource-row { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin: 11px 2px 0; }
.fw-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 27px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, rgba(128, 110, 84, .1));
  color: var(--dsw-alias-label-primary, #2b2620);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}
.fw-chip img { width: 16px; height: 16px; display: block; object-fit: contain; }
.fw-chip--muted { color: var(--dsw-alias-label-secondary, #746a5a); font-weight: 500; }
.fw-chip--mode { color: var(--dsw-alias-label-secondary, #746a5a); }

.fw-focusbar {
  margin-top: 12px;
  padding: 13px 13px 12px;
  border-radius: 17px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .14));
  background: var(--dsw-alias-bg-layer-2, #f6f0e4);
  display: flex;
  align-items: center;
  gap: 10px;
}
.fw-focusbar-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.fw-focusbar-kicker { font-size: 10.5px; font-weight: 650; letter-spacing: .08em; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-focusbar-title { font-size: 15px; line-height: 1.25; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-focusbar-time { font-size: 25px; line-height: 1; font-weight: 650; letter-spacing: -.03em; font-variant-numeric: tabular-nums; margin-top: 2px; }
.fw-focusbar-sub { font-size: 11px; color: var(--dsw-alias-label-secondary, #746a5a); line-height: 1.35; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fw-focusbar-actions { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex: 0 0 auto; }
.fw-focusbar-row { display: flex; align-items: center; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
.fw-focusbar-confirm { font-size: 11px; color: var(--dsw-alias-label-secondary, #746a5a); max-width: 160px; line-height: 1.4; text-align: right; }

.fw-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid transparent;
  border-radius: 999px;
  cursor: pointer;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  transition: background .15s ease, border-color .15s ease, color .15s ease, transform .15s ease, filter .15s ease;
}
.fw-btn:hover:not(:disabled):not([aria-disabled="true"]) { filter: brightness(1.03); }
.fw-btn:active:not(:disabled):not([aria-disabled="true"]) { transform: translateY(1px); }
.fw-btn:disabled, .fw-btn[aria-disabled="true"] { opacity: .45; cursor: not-allowed; }
.fw-btn--sm { height: 28px; padding: 0 10px; font-size: 11.5px; }
.fw-btn--md { height: 34px; padding: 0 14px; font-size: 12.5px; }
.fw-btn--lg { height: 42px; padding: 0 18px; font-size: 13.5px; border-radius: 14px; }
.fw-btn--primary { background: var(--dsw-alias-brand-primary, #4d7a67); color: var(--dsw-alias-bg-base, #fff); box-shadow: 0 3px 8px rgba(41, 82, 63, .16); }
.fw-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-brand-primary, #4d7a67); filter: brightness(1.06); }
.fw-btn--secondary { background: var(--dsw-alias-bg-layer-1, #fffdf7); border-color: var(--dsw-alias-border-l1, rgba(80, 65, 45, .16)); color: var(--dsw-alias-label-primary, #2b2620); }
.fw-btn--secondary:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2, #f6f0e4); }
.fw-btn--ghost { background: transparent; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-btn--ghost:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2, rgba(128, 110, 84, .1)); color: var(--dsw-alias-label-primary, #2b2620); }
.fw-btn--quiet { background: transparent; color: var(--dsw-alias-label-secondary, #746a5a); padding-left: 6px; padding-right: 6px; }
.fw-btn--danger { background: transparent; color: var(--dsw-alias-state-error-primary, #b55242); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #b55242) 30%, transparent); }
.fw-btn--danger:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #b55242) 8%, transparent); }
.fw-btn--block { width: 100%; }
.fw-icon-btn {
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #746a5a);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.fw-icon-btn:hover { background: var(--dsw-alias-bg-layer-2, rgba(128, 110, 84, .1)); color: var(--dsw-alias-label-primary, #2b2620); }
/* This cream pill sits on the bright scene in both themes. Win over the later
   .fw-icon-btn colour (same specificity, declared after .fw-panel-close). */
.fw-icon-btn.fw-panel-close { color: #3e372c; background: rgba(255, 250, 240, .9); }
.fw-icon-btn.fw-panel-close:hover { color: #2b231a; background: #fff7e8; }

.fw-tabs { display: flex; gap: 3px; padding: 4px; margin: 13px 0 12px; border-radius: 12px; background: var(--dsw-alias-bg-layer-2, #f6f0e4); }
.fw-tab {
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 1px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #746a5a);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
}
/* Win over the reset .fw-root button { font: inherit } (same order/specificity trap). */
.fw-root .fw-tab { font-size: 11.5px; font-weight: 600; }
.fw-tab:hover { color: var(--dsw-alias-label-primary, #2b2620); }
.fw-tab.is-active { background: var(--dsw-alias-bg-overlay, #fffdf7); color: var(--dsw-alias-label-primary, #2b2620); box-shadow: 0 1px 4px rgba(38, 31, 22, .08); }

.fw-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin: 14px 2px 8px; }
.fw-section-title { font-size: 12px; font-weight: 650; letter-spacing: .04em; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-section-hint { font-size: 11px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-section-copy { margin: 0 2px 10px; font-size: 11.5px; line-height: 1.6; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-fields-growth { margin-top: -4px; }

.fw-plots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; }
.fw-plot {
  position: relative;
  height: 116px;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .14));
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-2, #f6f0e4);
  overflow: hidden;
  cursor: pointer;
  color: #fff;
  text-align: left;
  isolation: isolate;
}
.fw-plot:hover:not(:disabled) { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d7a67) 45%, var(--dsw-alias-border-l1, rgba(80, 65, 45, .14))); }
.fw-plot:disabled { cursor: default; }
.fw-plot-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; opacity: .95; }
.fw-plot-season { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; pointer-events: none; user-select: none; }
.fw-plot-art {
  position: absolute;
  left: 50%;
  top: 4px;
  width: 56px;
  height: 56px;
  transform: translateX(-50%);
  object-fit: contain;
  z-index: -1;
  filter: drop-shadow(0 2px 2px rgba(35, 30, 20, .25));
}
.fw-plot-info {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 18px 7px 8px;
  background: linear-gradient(to top, rgba(35, 30, 20, .76), rgba(35, 30, 20, .35) 70%, transparent);
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, .35);
}
.fw-plot-name { font-size: 11px; font-weight: 650; line-height: 1.15; white-space: normal; overflow: hidden; text-overflow: clip; }
.fw-plot-meta { font-size: 9.5px; line-height: 1.25; opacity: .88; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fw-plot-progress { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: rgba(255, 255, 255, .28); z-index: 2; }
.fw-plot-progress-fill { height: 100%; background: var(--dsw-alias-brand-primary, #5d9279); border-radius: 0 99px 99px 0; transition: width .35s linear; }
.fw-plot.is-empty .fw-plot-info { background: linear-gradient(to top, rgba(35, 30, 20, .5), transparent); }
.fw-plot.is-locked { color: rgba(255, 255, 255, .8); }
.fw-plot.is-locked .fw-plot-bg { filter: grayscale(.55) brightness(.72); }
.fw-plot-lock { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; color: #fff; font-size: 10px; font-weight: 600; text-align: center; padding: 0 4px; text-shadow: 0 1px 3px rgba(0,0,0,.35); background: rgba(38, 31, 22, .18); }
.fw-plot.is-board { color: #fff; background: radial-gradient(circle at 16% 22%, rgba(255, 255, 255, .16) 0 2px, transparent 3px), radial-gradient(circle at 84% 34%, rgba(255, 255, 255, .12) 0 2px, transparent 3px), linear-gradient(180deg, #9bbd7b 0%, #82a569 48%, #6d8f59 100%); border-color: rgba(70, 99, 55, .42); }
.fw-plot.is-board:hover:not(:disabled) { border-color: rgba(255, 255, 255, .62); }
.fw-plot.is-board:focus-visible { outline-color: var(--dsw-alias-brand-primary, #3b7b6a); }
.fw-plot.is-board:disabled { opacity: 1; }
.fw-plot-board { position: absolute; left: 50%; top: 9px; width: calc(100% - 12px); max-width: 68px; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; z-index: 1; pointer-events: none; }
.fw-plot-board-face { position: relative; display: flex; align-items: center; justify-content: center; gap: 3px; width: 100%; height: 36px; border: 2px solid #8a6545; border-radius: 6px; background: linear-gradient(180deg, #f3dcae 0%, #dfbd86 55%, #cda56f 100%); box-shadow: 0 2px 0 #6f5139, inset 0 1px 0 rgba(255, 255, 255, .35); color: #4a3522; font-size: 15px; font-weight: 700; line-height: 1; box-sizing: border-box; text-shadow: none; }
.fw-plot-board-face::before, .fw-plot-board-face::after { content: ''; position: absolute; top: 4px; width: 3px; height: 3px; border-radius: 50%; background: rgba(92, 63, 38, .55); }
.fw-plot-board-face::before { left: 4px; }
.fw-plot-board-face::after { right: 4px; }
.fw-plot-board-coin { width: 16px; height: 16px; flex: none; }
.fw-plot-board-cost { letter-spacing: .2px; font-variant-numeric: tabular-nums; }
.fw-plot-board-post { width: 8px; height: 14px; background: linear-gradient(90deg, #7a573b 0 25%, #a17a53 25% 70%, #6e4d33 70% 100%); border-radius: 0 0 2px 2px; box-shadow: 0 1px 2px rgba(35, 30, 20, .25); }
.fw-plot.is-board .fw-plot-info { background: linear-gradient(to top, rgba(35, 48, 28, .78), rgba(35, 48, 28, .38) 68%, transparent); }
.fw-plot.is-selected { border-color: var(--dsw-alias-brand-primary, #4d7a67); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary, #4d7a67) 22%, transparent); }

.fw-picker { margin-top: 9px; padding: 10px; border-radius: 13px; background: var(--dsw-alias-bg-layer-2, #f6f0e4); border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .12)); scroll-margin-top: 180px; scroll-margin-bottom: 12px; }
.fw-picker-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 7px; font-size: 11px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-picker-title { font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-picker-hint { margin: 0 0 7px; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-picker-rare { padding: 1px 5px; border-radius: 999px; background: var(--fw-pill-rare-bg); color: var(--fw-ink-rare, #7a3e00); font-size: 9.5px; font-weight: 650; }
.fw-picker-options { display: flex; flex-wrap: wrap; gap: 6px; }
.fw-picker-option { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px 0 6px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .15)); background: var(--dsw-alias-bg-overlay, #fffdf7); color: var(--dsw-alias-label-primary, #2b2620); font-size: 11.5px; font-weight: 600; cursor: pointer; }
.fw-picker-option:hover:not(:disabled):not([aria-disabled="true"]) { border-color: var(--dsw-alias-brand-primary, #4d7a67); }
.fw-picker-option:disabled { opacity: .45; cursor: not-allowed; }
.fw-picker-option.is-poor { border-style: dashed; background: transparent; color: var(--dsw-alias-label-secondary, #746a5a); cursor: not-allowed; }
.fw-picker-poor { color: var(--dsw-alias-state-error-primary, #b55242); font-size: 10px; font-weight: 650; }
.fw-picker-option img { width: 24px; height: 24px; object-fit: contain; display: block; }
.fw-picker-cost { font-weight: 500; color: var(--dsw-alias-label-secondary, #746a5a); }

.fw-upgrades { display: flex; flex-direction: column; gap: 7px; }
.fw-upgrade { display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 12px; border-radius: 14px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .12)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); }
.fw-upgrade.is-owned { background: transparent; border-style: dashed; }
.fw-upgrade-thumb { width: 34px; height: 34px; flex: 0 0 34px; object-fit: contain; display: block; }
.fw-upgrade-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.fw-upgrade-title { font-size: 12px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fw-upgrade-title .fw-owned-mark { display: inline-flex; align-items: center; gap: 3px; color: var(--fw-ink-success, #166534); font-size: 10.5px; font-weight: 600; }
.fw-upgrade-desc { font-size: 11px; line-height: 1.45; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-upgrade-meta { font-size: 10.5px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-upgrade-meta-extra { margin-top: 2px; }
.fw-upgrade-action { flex: 0 0 auto; }
.fw-upgrade-locked { font-size: 10.5px; color: var(--dsw-alias-label-secondary, #746a5a); text-align: right; max-width: 104px; line-height: 1.4; }
.fw-upgrade-focus-note { margin: -4px 2px 8px; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-upgrade-benefit { margin-top: 1px; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-upgrade-crop-meta { margin-top: 1px; }
.fw-crop-unlock-notice { padding: 9px 11px; border-radius: 14px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .12)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); font-size: 11px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-crop-unlock-text { color: var(--dsw-alias-label-primary, #2b2620); }
.fw-crop-unlock-rare { margin-top: 3px; }
.fw-crop-unlock-actions { display: flex; justify-content: flex-end; margin-top: 2px; }
.fw-subhead { margin-top: 16px; }

.fw-journal-group + .fw-journal-group { margin-top: 17px; }
.fw-journal-header { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin: 0 2px 8px; }
.fw-journal-title { font-size: 12px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-journal-count { font-size: 11px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-journal-open { margin-left: auto; }
.fw-journal-list { display: flex; flex-direction: column; gap: 7px; }
.fw-journal-keepsake { margin: 2px 0 10px; padding: 12px 14px 12px 16px; border-radius: 14px; border: 1px solid rgba(160, 130, 90, .2); background: linear-gradient(135deg, color-mix(in srgb, var(--dsw-alias-bg-layer-2, #f6f0e4) 82%, #f4e8cd 18%), var(--dsw-alias-bg-overlay, #fffdf7)); box-shadow: 0 2px 8px rgba(70, 54, 32, .06); }
.fw-journal-keepsake-eyebrow { margin-bottom: 4px; font-size: 10px; font-weight: 700; letter-spacing: .08em; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-journal-keepsake-body { margin: 0; font-size: 12px; line-height: 1.65; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-journal-keepsake-sign { margin-top: 6px; text-align: right; font-size: 11.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-discovery { padding: 10px 11px; border-radius: 13px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .13)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); }
.fw-discovery.is-rare { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #c49a62) 45%, var(--dsw-alias-border-l1, rgba(80, 65, 45, .13))); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #c49a62) 9%, var(--dsw-alias-bg-layer-2, #f6f0e4)); }
.fw-discovery-art { display: block; width: 100%; height: auto; aspect-ratio: 3 / 2; object-fit: contain; margin-bottom: 8px; border-radius: 11px; background: var(--dsw-alias-bg-layer-1, #f4efe3); }
.fw-discovery.is-report .fw-discovery-art { max-height: 220px; }
.fw-discovery-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.fw-discovery-title { font-size: 12px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0; overflow-wrap: anywhere; }
.fw-discovery-title img { width: 16px; height: 16px; object-fit: contain; display: block; }
.fw-discovery-text { margin-top: 5px; font-size: 11.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-journal-locked { padding: 14px 13px; border: 1px dashed var(--dsw-alias-border-l1, rgba(80, 65, 45, .18)); border-radius: 14px; display: flex; gap: 9px; align-items: flex-start; font-size: 11.5px; line-height: 1.6; color: var(--dsw-alias-label-secondary, #746a5a); }

.fw-region-stage { position: relative; margin-bottom: 12px; }
.fw-region-scene { display: block; width: 100%; height: auto; aspect-ratio: 560 / 260; object-fit: contain; border-radius: 14px; background: var(--dsw-alias-bg-layer-2, #f6f0e4); }
.fw-region-whale { position: absolute; right: 6%; top: 8%; width: min(26%, 110px); height: auto; pointer-events: none; filter: drop-shadow(0 2px 2px rgba(40, 33, 22, .18)); animation: fw-whale-arrival .9s cubic-bezier(.2, .7, .2, 1) both, fw-whale-bob 4.9s ease-in-out .9s infinite; }
.fw-region-unlock { margin-bottom: 10px; }
.fw-region-unlock-title { margin: 0 0 4px; font-size: 13px; line-height: 1.4; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-region-narrative { margin: 0; font-size: 12px; line-height: 1.7; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-region-keeper { margin: 8px 0 12px; font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-region-keepsake { margin: 0 0 10px; }
.fw-region-list { display: flex; flex-direction: column; gap: 7px; margin-top: 10px; }

.fw-stats-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
.fw-stat-card { padding: 9px 10px; border-radius: 12px; background: var(--dsw-alias-bg-layer-2, #f6f0e4); border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .10)); display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.fw-stat-label { font-size: 10px; color: var(--dsw-alias-label-secondary, #746a5a); letter-spacing: .02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fw-stat-value { font-size: 14px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fw-round-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 7px; }
.fw-round { padding: 10px 11px; border-radius: 13px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .12)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); display: flex; flex-direction: column; gap: 5px; }
.fw-round-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.fw-round-time { font-size: 11px; font-weight: 600; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-round-duration { font-size: 11.5px; font-weight: 650; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-primary, #2b2620); white-space: nowrap; }
.fw-round-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 10.5px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-round-label { font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-primary, #2b2620); word-break: break-word; }
.fw-round-summary { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 10.5px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-round-finds { font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-empty { padding: 18px 14px; border: 1px dashed var(--dsw-alias-border-l1, rgba(80, 65, 45, .2)); border-radius: 14px; text-align: center; }
.fw-empty-title { font-size: 12px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-empty-text { margin-top: 4px; font-size: 11px; line-height: 1.6; color: var(--dsw-alias-label-secondary, #746a5a); }

.fw-settings-tabs { display: flex; flex-wrap: wrap; gap: 6px; }
.fw-minute-chip { height: 30px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .15)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); color: var(--dsw-alias-label-primary, #2b2620); font-size: 11.5px; font-weight: 600; cursor: pointer; }
.fw-minute-chip.is-active { background: var(--dsw-alias-brand-primary, #4d7a67); border-color: transparent; color: var(--dsw-alias-bg-base, #fff); }
.fw-minute-chip:disabled { opacity: .5; cursor: not-allowed; }
.fw-settings-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 11px 0; border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .1)); }
.fw-settings-row:last-child { border-bottom: 0; }
.fw-setting-copy { flex: 1; min-width: 0; }
.fw-setting-label { font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-setting-hint { margin-top: 3px; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-notify-status { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 6px; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-notify-status.is-ok { color: var(--fw-ink-success, #166534); }
.fw-notify-status.is-blocked { color: var(--fw-ink-warn, #92400e); }
.fw-number { width: 64px; height: 30px; border-radius: 9px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16)); background: var(--dsw-alias-bg-layer-1, #fffdf7); color: var(--dsw-alias-label-primary, #2b2620); text-align: center; font-size: 12px; padding: 0 4px; }
.fw-number:focus { outline: 2px solid var(--dsw-alias-brand-primary, #4d7a67); outline-offset: 1px; }
.fw-toggle-inline { display: flex; align-items: center; gap: 6px; }
.fw-switch { width: 36px; height: 21px; border-radius: 999px; border: 0; padding: 2px; background: var(--dsw-alias-border-l2, rgba(92, 78, 58, .28)); cursor: pointer; display: inline-flex; align-items: center; transition: background .18s ease; flex: 0 0 auto; }
.fw-switch.is-on { background: var(--dsw-alias-brand-primary, #4d7a67); }
.fw-switch:disabled { opacity: .45; cursor: not-allowed; }
.fw-switch-knob { width: 17px; height: 17px; border-radius: 999px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.2); transition: transform .18s ease; }
.fw-switch.is-on .fw-switch-knob { transform: translateX(15px); background: var(--dsw-alias-bg-base, #fff); }
.fw-block { margin-top: 12px; padding: 12px; border-radius: 14px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .12)); background: var(--dsw-alias-bg-layer-2, rgba(128, 110, 84, .06)); }
.fw-block-title { font-size: 12px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); display: flex; align-items: center; gap: 6px; }
.fw-block-hint { margin-top: 3px; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-chip-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; align-items: center; }
.fw-ambient-row { display: flex; align-items: center; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
.fw-ambient-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 9px; }
.fw-range { flex: 1; min-width: 110px; accent-color: var(--dsw-alias-brand-primary, #4d7a67); }
.fw-range-value { min-width: 38px; text-align: right; font-size: 10.5px; color: var(--dsw-alias-label-secondary, #746a5a); font-variant-numeric: tabular-nums; }
.fw-ambient-status { display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: var(--dsw-alias-label-secondary, #746a5a); margin-top: 8px; line-height: 1.4; }
.fw-ambient-dot { width: 7px; height: 7px; border-radius: 99px; background: var(--dsw-alias-border-l2, rgba(92, 78, 58, .35)); flex: 0 0 auto; }
.fw-ambient-dot.is-playing { background: var(--dsw-alias-state-success-primary, #4f8562); }
.fw-ambient-dot.is-pending { background: var(--dsw-alias-state-warn-primary, #c49a62); }
.fw-music-group { margin-top: 8px; }
.fw-music-group-label { margin: 0 2px 4px; font-size: 10.5px; font-weight: 600; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-import-confirm { margin-top: 10px; padding: 10px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #b55242) 30%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #b55242) 5%, transparent); scroll-margin-top: 180px; scroll-margin-bottom: 12px; }
.fw-import-confirm:focus { outline: 2px solid var(--dsw-alias-brand-primary, #3b7b6a); outline-offset: 2px; }
.fw-import-confirm-title { font-size: 11.5px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-import-confirm-text { margin-top: 4px; font-size: 10.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-import-file { margin-top: 4px; font-size: 10.5px; color: var(--dsw-alias-label-secondary, #746a5a); word-break: break-all; }
.fw-import-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.fw-import-error { margin-top: 8px; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-state-error-primary, #b55242); }
.fw-file-input { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; opacity: 0; }
.fw-danger-zone { margin-top: 16px; padding: 12px; border-radius: 14px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #b55242) 25%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #b55242) 4%, transparent); }
.fw-danger-title { font-size: 12px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); margin-bottom: 4px; }
.fw-danger-copy { font-size: 10.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #746a5a); margin-bottom: 9px; }
.fw-danger-actions { display: flex; gap: 7px; align-items: center; flex-wrap: wrap; }
.fw-about { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .1)); font-size: 10.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-about strong { color: var(--dsw-alias-label-primary, #2b2620); font-weight: 600; }

.fw-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(31, 26, 19, .42);
  animation: fw-fade .16s ease-out both;
}
.fw-panel-backdrop {
  position: fixed;
  inset: 0;
  z-index: 79;
  pointer-events: auto;
  background: rgba(31, 26, 19, .30);
  animation: fw-fade .16s ease-out both;
}
.fw-modal {
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  max-height: min(86vh, 780px);
  overflow: hidden;
  padding: 19px 20px 18px;
  border-radius: 24px;
  background: var(--dsw-alias-bg-overlay, #fffdf7);
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16));
  box-shadow: 0 28px 80px rgba(20, 16, 10, .32), 0 3px 10px rgba(20, 16, 10, .1);
  color: var(--dsw-alias-label-primary, #2b2620);
  animation: fw-rise .2s ease-out both;
  position: relative;
  font-family: inherit;
}
.fw-modal-head { flex: 0 0 auto; display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.fw-modal-headtext { min-width: 0; }
.fw-eyebrow { font-size: 10.5px; font-weight: 650; letter-spacing: .09em; color: var(--dsw-alias-label-secondary, #746a5a); margin-bottom: 5px; }
.fw-modal-title { margin: 0; font-size: 19px; line-height: 1.3; font-weight: 650; letter-spacing: -.02em; color: var(--dsw-alias-label-primary, #2b2620); padding-right: 30px; }
.fw-modal-close { flex: 0 0 auto; margin: -4px -6px 0 0; }
.fw-modal-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin-top: 12px; padding-right: 2px; }
.fw-modal-body::-webkit-scrollbar { width: 8px; }
.fw-modal-body::-webkit-scrollbar-thumb { background: var(--dsw-alias-border-l1, rgba(80, 65, 45, .18)); border-radius: 99px; border: 2px solid transparent; background-clip: padding-box; }
.fw-modal-foot { flex: 0 0 auto; display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.fw-modal-foot .fw-grow { flex: 1; }
.fw-modal-foot-note { font-size: 10.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-plot-unlock-desc { margin: 0 0 12px; font-size: 12.5px; line-height: 1.65; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-plot-unlock-costs { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 14px; padding: 9px 11px; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .14)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); }
.fw-plot-unlock-cost { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-plot-unlock-coin { width: 18px; height: 18px; flex: none; }
.fw-plot-unlock-balance { font-size: 11px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-plot-unlock-status { margin: 10px 0 0; font-size: 11.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-seed-preview { display: flex; flex-direction: column; gap: 3px; margin-top: 12px; padding: 10px 11px; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .12)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); font-size: 11.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-seed-preview-title { font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-seed-preview-balance { color: var(--dsw-alias-label-primary, #2b2620); }

.fw-hero { position: relative; width: 100%; aspect-ratio: 560 / 260; border-radius: 17px; overflow: hidden; background: #c9dce3; margin-bottom: 14px; }
.fw-hero .fw-hero-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.fw-hero-helper { position: absolute; left: 18px; bottom: 10px; width: 68px; height: 68px; object-fit: contain; filter: drop-shadow(0 3px 3px rgba(40, 33, 22, .2)); animation: fw-bob 2.8s ease-in-out infinite; }
.fw-hero-whale {
  position: absolute;
  right: 8%;
  top: 6%;
  width: min(26%, 100px);
  height: auto;
  pointer-events: none;
  filter: drop-shadow(0 2px 2px rgba(40, 33, 22, .18));
  animation: fw-whale-bob 5.1s ease-in-out infinite;
}
.fw-intro { font-size: 13px; line-height: 1.7; color: var(--dsw-alias-label-primary, #2b2620); margin: 0 0 12px; }
.fw-intro strong { font-weight: 650; }
.fw-bullets { display: flex; flex-direction: column; gap: 7px; margin: 0 0 14px; }
.fw-bullet { display: flex; gap: 9px; align-items: flex-start; padding: 9px 11px; border-radius: 13px; background: var(--dsw-alias-bg-layer-2, #f6f0e4); border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .09)); }
.fw-bullet-icon { flex: 0 0 auto; width: 24px; height: 24px; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d7a67) 12%, transparent); color: var(--dsw-alias-brand-primary, #4d7a67); }
.fw-bullet-icon img { width: 17px; height: 17px; object-fit: contain; display: block; }
.fw-bullet-copy { font-size: 12px; line-height: 1.55; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-bullet-copy span { display: block; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); margin-top: 2px; }
.fw-private-note { display: flex; gap: 8px; align-items: flex-start; font-size: 11px; line-height: 1.6; color: var(--dsw-alias-label-secondary, #746a5a); margin: 4px 0 0; }
.fw-private-note .fw-dot { flex: 0 0 auto; width: 6px; height: 6px; margin-top: 6px; border-radius: 999px; background: var(--dsw-alias-state-success-primary, #4f8562); }

.fw-field { margin-bottom: 13px; }
.fw-field-label { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; font-size: 11.5px; font-weight: 600; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-field-label small { font-weight: 500; color: var(--dsw-alias-label-secondary, #746a5a); font-size: 10.5px; }
.fw-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.fw-choice { height: 34px; padding: 0 13px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .15)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); color: var(--dsw-alias-label-primary, #2b2620); font-size: 12px; font-weight: 600; cursor: pointer; }
.fw-choice:hover { border-color: var(--dsw-alias-brand-primary, #4d7a67); }
.fw-choice.is-active { background: var(--dsw-alias-brand-primary, #4d7a67); border-color: transparent; color: var(--dsw-alias-bg-base, #fff); }
.fw-mode-switch { display: inline-flex; gap: 4px; padding: 4px; border-radius: 13px; background: var(--dsw-alias-bg-layer-2, #f6f0e4); margin-bottom: 8px; }
.fw-mode-switch .fw-choice { border-color: transparent; background: transparent; height: 32px; }
.fw-mode-switch .fw-choice.is-active { background: var(--dsw-alias-brand-primary, #4d7a67); color: var(--dsw-alias-bg-base, #fff); }
.fw-mode-help { margin: 0 0 12px; padding: 9px 11px; border-radius: 12px; background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d7a67) 7%, transparent); font-size: 11px; line-height: 1.6; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-text-input, .fw-number-input { box-sizing: border-box; width: 100%; height: 36px; padding: 0 11px; border-radius: 11px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16)); background: var(--dsw-alias-bg-layer-1, #fffdf7); color: var(--dsw-alias-label-primary, #2b2620); font-size: 12.5px; }
.fw-text-input::placeholder { color: var(--dsw-alias-label-secondary, #746a5a); opacity: .7; }
.fw-text-input:focus, .fw-number-input:focus { outline: 2px solid var(--dsw-alias-brand-primary, #4d7a67); outline-offset: 1px; }
.fw-number-inline { display: flex; align-items: center; gap: 7px; margin-top: 7px; font-size: 11px; color: var(--dsw-alias-label-secondary, #746a5a); flex-wrap: wrap; }
.fw-number-inline .fw-number-input { width: 86px; height: 32px; }
.fw-destinations { display: flex; flex-direction: column; gap: 7px; }
.fw-destination { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 11px; border-radius: 13px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .14)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); color: var(--dsw-alias-label-primary, #2b2620); text-align: left; cursor: pointer; }
.fw-destination:hover:not(:disabled) { border-color: var(--dsw-alias-brand-primary, #4d7a67); }
.fw-destination.is-active { border-color: var(--dsw-alias-brand-primary, #4d7a67); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary, #4d7a67) 16%, transparent); }
.fw-destination:disabled { opacity: .55; cursor: not-allowed; }
.fw-destination-icon { width: 30px; height: 30px; border-radius: 10px; background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d7a67) 10%, transparent); display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-brand-primary, #4d7a67); flex: 0 0 auto; }
.fw-destination-icon img { width: 21px; height: 21px; object-fit: contain; display: block; }
.fw-destination-copy { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.fw-destination-name { font-size: 12px; font-weight: 650; }
.fw-destination-blurb { font-size: 10.5px; line-height: 1.45; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-plan-line { display: flex; align-items: flex-start; gap: 7px; padding: 10px 11px; margin-top: 4px; border-radius: 12px; background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d7a67) 7%, transparent); color: var(--dsw-alias-label-primary, #2b2620); font-size: 11.5px; line-height: 1.55; }
.fw-plan-line .fw-plan-icon { flex: 0 0 auto; margin-top: 1px; color: var(--dsw-alias-brand-primary, #4d7a67); }
.fw-plan-line strong { font-weight: 650; }
.fw-growth-help { margin-top: 8px; padding: 8px 11px; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .12)); background: var(--dsw-alias-bg-layer-2, #f6f0e4); font-size: 11px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-growth-help summary { cursor: pointer; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-growth-help-body { display: flex; flex-direction: column; gap: 4px; margin-top: 6px; }
.fw-growth-help-body p { margin: 0; }
.fw-dsh-picker { padding: 10px; border-radius: 13px; background: var(--dsw-alias-bg-layer-2, #f6f0e4); border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .12)); }
.fw-dsh-hint { margin: 0 0 7px; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-dsh-list { display: flex; flex-direction: column; gap: 7px; max-height: 170px; overflow-y: auto; padding-right: 2px; }
.fw-dsh-session { display: flex; flex-direction: column; gap: 4px; }
.fw-dsh-session-btn { display: block; width: 100%; text-align: left; padding: 6px 9px; border-radius: 9px; border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .14)); background: var(--dsw-alias-bg-overlay, #fffdf7); color: var(--dsw-alias-label-primary, #2b2620); font-size: 11px; font-weight: 600; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fw-dsh-session-btn:hover { border-color: var(--dsw-alias-brand-primary, #4d7a67); }
.fw-dsh-todos { display: flex; flex-direction: column; gap: 3px; padding-left: 8px; }
.fw-dsh-todos-title { font-size: 10px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-dsh-todo { display: block; width: 100%; text-align: left; padding: 4px 8px; border-radius: 7px; border: 1px dashed var(--dsw-alias-border-l1, rgba(80, 65, 45, .16)); background: transparent; color: var(--dsw-alias-label-secondary, #746a5a); font-size: 10.5px; line-height: 1.4; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fw-dsh-todo:hover { color: var(--dsw-alias-label-primary, #2b2620); border-color: var(--dsw-alias-brand-primary, #4d7a67); }

.fw-report-summary { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
.fw-report-total { flex-basis: 100%; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-report-rare-hint { margin: 0 0 10px; padding: 9px 11px; border-left: 3px solid var(--fw-ink-warn, #92400e); border-radius: 0 10px 10px 0; background: var(--dsw-alias-bg-layer-2, #f6f0e4); color: var(--dsw-alias-label-primary, #2b2620); font-size: 11.5px; line-height: 1.55; }
.fw-report-event + .fw-report-event { margin-top: 13px; padding-top: 13px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .12)); }
.fw-report-event-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
.fw-report-event-title { font-size: 13px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-report-meta { font-size: 11px; color: var(--dsw-alias-label-secondary, #746a5a); margin-bottom: 8px; }
.fw-report-quote { margin: 0 0 9px; padding: 8px 10px; border-left: 2px solid var(--dsw-alias-brand-primary, #4d7a67); background: var(--dsw-alias-bg-layer-2, #f6f0e4); border-radius: 0 10px 10px 0; font-size: 11.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-harvest { display: flex; flex-direction: column; gap: 5px; margin: 8px 0; padding: 10px 11px; border-radius: 12px; background: var(--dsw-alias-bg-layer-2, #f6f0e4); border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .08)); }
.fw-harvest-title { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 11px; font-weight: 650; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-harvest-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 11.5px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-harvest-row b { color: var(--dsw-alias-label-primary, #2b2620); font-weight: 600; }
.fw-report-finds { display: flex; flex-direction: column; gap: 7px; margin-top: 8px; }
.fw-report-dupe { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 10px; border-radius: 11px; background: var(--dsw-alias-bg-layer-2, #f6f0e4); font-size: 11.5px; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-report-dupe b { color: var(--dsw-alias-label-primary, #2b2620); font-weight: 600; }
.fw-break-note { display: flex; align-items: center; gap: 7px; font-size: 11.5px; color: var(--dsw-alias-label-secondary, #746a5a); margin-right: auto; }
.fw-break-note strong { color: var(--dsw-alias-label-primary, #2b2620); font-weight: 650; font-variant-numeric: tabular-nums; }

.fw-toast {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 120;
  max-width: min(90vw, 560px);
  padding: 10px 16px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay, #fffdf7);
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .18));
  box-shadow: 0 12px 32px rgba(31, 25, 18, .22);
  color: var(--dsw-alias-label-primary, #2b2620);
  font-size: 12px;
  line-height: 1.45;
  pointer-events: none;
  text-align: center;
  animation: fw-fade .16s ease-out both;
}
.fw-toast--success { border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #4f8562) 42%, var(--dsw-alias-border-l1, rgba(80, 65, 45, .18))); }
.fw-toast--error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #b55242) 48%, var(--dsw-alias-border-l1, rgba(80, 65, 45, .18))); }
.fw-toast.is-idle { opacity: 0; animation: none; }
.fw-error-pill {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay, #fffdf7);
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16));
  box-shadow: 0 10px 26px rgba(31, 25, 18, .16);
  color: var(--dsw-alias-label-primary, #2b2620);
  font-size: 12px;
  cursor: pointer;
}
.fw-pill { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 999px; font-size: 10px; font-weight: 650; letter-spacing: .02em; white-space: nowrap; }
.fw-pill--default { background: var(--dsw-alias-bg-layer-2, #f6f0e4); color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-pill--success { background: var(--fw-pill-success-bg); color: var(--fw-ink-success, #166534); }
.fw-pill--warm { background: var(--fw-pill-warm-bg); color: var(--fw-ink-warn, #92400e); }
.fw-pill--rare { background: var(--fw-pill-rare-bg); color: var(--fw-ink-rare, #7a3e00); }
.fw-pill--muted { background: var(--dsw-alias-bg-layer-2, #f6f0e4); color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-coin { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; }
.fw-coin-icon { width: 16px; height: 16px; object-fit: contain; display: block; }

/* ---------- 3B · mail / post office (Direction A — The Lamp-Lit Letter) ----------
   The letter sheet is ALWAYS cream paper in light and dark themes; chrome
   (tabs, buttons, focus ring) keeps the existing DSH aliases. No external fonts. */
.fw-mail { display: flex; flex-direction: column; gap: 10px; min-width: 0; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-mail-head {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  min-height: 62px;
  padding: 11px 14px 13px;
  border: 1px solid #2f4054;
  border-radius: 15px;
  overflow: hidden;
  color: #fff8e8;
  background: linear-gradient(180deg, #1b2a40 0 34%, #21354e 34% 58%, #29415b 58% 80%, #2f4861 80% 100%);
}
.fw-mail-head::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: #9d8581; }
.fw-mail-headtext { min-width: 0; }
.fw-mail-eyebrow { font-size: 9.5px; line-height: 1.3; font-weight: 650; letter-spacing: .13em; text-transform: uppercase; color: #c7d1d2; }
.fw-mail-title { margin: 3px 0 0; font-size: 16.5px; line-height: 1.25; font-weight: 650; letter-spacing: .01em; color: #fff8e8; overflow-wrap: anywhere; }
.fw-mail-lights { flex: 0 0 auto; display: flex; align-items: flex-end; gap: 3px; height: 15px; padding-bottom: 2px; }
.fw-mail-lights i { display: block; width: 3px; height: 11px; border-radius: 2px; background: #f4d88f; }
.fw-mail-lights i.is-extra { width: 4px; height: 4px; border-radius: 50%; background: #fbeab8; margin-left: 2px; }

/* session-local new-item dot in the Mail tab */
.fw-tab-dot {
  display: inline-block;
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #f2c36b;
  box-shadow: 0 0 0 1.5px #4a3f35;
}

/* the letter sheet */
.fw-mail-sheet {
  position: relative;
  min-width: 0;
  padding: 14px 16px 13px;
  border: 2px solid #4a3f35;
  border-radius: 15px;
  background: #fff8e8;
  color: #3a3129;
  box-shadow: 0 3px 0 rgba(74, 63, 53, .16), 0 10px 22px rgba(38, 31, 22, .10);
}
.fw-mail-sheet-top { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; min-height: 24px; padding-right: 42px; }
.fw-mail-sender { display: flex; align-items: center; gap: 7px; min-width: 0; }
.fw-mail-portrait { display: block; flex: none; object-fit: contain; }
.fw-mail-sender-portrait { width: 32px; height: 32px; }
.fw-mail-from { font-size: 12.5px; line-height: 1.4; font-weight: 650; letter-spacing: .01em; color: #3a3129; }
.fw-mail-postmark { position: absolute; top: -10px; right: 8px; width: 46px; height: 46px; transform: rotate(-7deg); pointer-events: none; }
.fw-mail-letter-title {
  margin: 6px 0 0;
  padding-right: 42px;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Songti SC", STSong, SimSun, serif;
  font-size: 15.5px;
  line-height: 1.4;
  font-weight: 650;
  color: #3a3129;
  overflow-wrap: anywhere;
}
.fw-mail-rule { height: 0; margin: 8px 0 10px; border-top: 1.5px dashed #cdbea6; }
.fw-mail-body {
  overflow-wrap: anywhere;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Songti SC", STSong, SimSun, serif;
  font-size: 14px;
  line-height: 1.82;
  color: #3a3129;
  letter-spacing: .005em;
}
.fw-mail-body:lang(en) { font-size: 13.6px; line-height: 1.66; letter-spacing: 0; }
.fw-mail-body p { margin: 0 0 9px; }
.fw-mail-body p:last-child { margin-bottom: 0; }
.fw-mail-body p.fw-mail-salute { margin-bottom: 7px; }
.fw-mail-sign {
  margin-top: 12px;
  text-align: right;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Songti SC", STSong, SimSun, serif;
  font-size: 13.5px;
  line-height: 1.5;
  font-weight: 600;
  color: #3a3129;
}

/* reply choice */
.fw-mail-reply { padding: 2px 1px 0; }
.fw-mail-reply-title { margin: 0 2px 2px; font-size: 12px; line-height: 1.5; font-weight: 650; letter-spacing: .03em; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-mail-reply-hint { margin: 0 2px 9px; font-size: 11px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-mail-options { display: flex; flex-direction: column; gap: 7px; min-width: 0; margin: 0; padding: 0; border: 0; }
.fw-mail-option {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-height: 46px;
  margin: 0;
  padding: 10px 12px;
  border: 1.5px solid #d8c9b0;
  border-radius: 12px;
  background: #fffdf7;
  color: #3a3129;
  font-size: 12.5px;
  line-height: 1.62;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  overflow-wrap: anywhere;
  transition: border-color .15s ease, background-color .15s ease, box-shadow .15s ease;
}
.fw-mail-option:hover { border-color: #9b8666; background: #fffaf0; }
.fw-mail-option input { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.fw-mail-radio {
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  margin-top: 3px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1.8px solid #4a3f35;
  border-radius: 50%;
  background: #fff8e8;
}
.fw-mail-radio::after { content: ''; width: 8px; height: 8px; border-radius: 50%; background: #e3b65a; transform: scale(0); transition: transform .12s ease; }
.fw-mail-option-text { min-width: 0; }
.fw-mail-option:has(input:checked) { border-color: #4a3f35; background: #fff8e8; box-shadow: 0 0 0 2px rgba(74, 63, 53, .14); }
.fw-mail-option:has(input:checked) .fw-mail-radio::after { transform: scale(1); }
.fw-mail-option:has(input:focus-visible) { outline: 2px solid var(--dsw-alias-brand-primary, #3b7b6a); outline-offset: 2px; }
.fw-mail-option input:focus-visible + .fw-mail-radio { outline: 2px solid var(--dsw-alias-brand-primary, #3b7b6a); outline-offset: 1px; }
.fw-mail-options[disabled] .fw-mail-option { opacity: .62; cursor: default; pointer-events: none; }
.fw-mail-send { width: 100%; min-height: 42px; margin-top: 10px; }
.fw-mail-error { margin: 7px 2px 0; font-size: 11px; line-height: 1.55; color: var(--dsw-alias-state-error-primary, #a44a3b); }

/* the player's reply, kept with the letter */
.fw-mail-slip {
  position: relative;
  margin: 0 0 0 16px;
  padding: 9px 12px 11px 13px;
  border: 1px solid #d8c9b0;
  border-left: 3px solid #d9795e;
  border-radius: 11px;
  background: #f6edda;
  color: #3a3129;
  box-shadow: 0 2px 0 rgba(74, 63, 53, .10);
}
.fw-mail-slip-from { margin-bottom: 3px; font-size: 10.5px; line-height: 1.45; font-weight: 650; color: #3a3129; }
.fw-mail-slip-label { margin-bottom: 3px; font-size: 10px; line-height: 1.4; font-weight: 650; letter-spacing: .08em; color: #7e5f44; }
.fw-mail-slip-text {
  margin: 0;
  overflow-wrap: anywhere;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Songti SC", STSong, SimSun, serif;
  font-size: 13px;
  line-height: 1.68;
  color: #3a3129;
}
.fw-mail-slip-text:lang(en) { line-height: 1.55; }

/* waiting: no countdown, no spinner */
.fw-mail-waiting {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  margin-top: 10px;
  padding: 11px 12px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16));
  border-radius: 13px;
  background: var(--dsw-alias-bg-layer-2, #f6f0e4);
}
.fw-mail-env { flex: 0 0 auto; width: 42px; height: 32px; display: block; }
.fw-mail-waiting-copy { min-width: 0; }
.fw-mail-waiting-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 2px;
  font-size: 12px;
  line-height: 1.5;
  font-weight: 650;
  color: var(--dsw-alias-label-primary, #2b2620);
}
.fw-mail-waiting-dot { flex: 0 0 auto; width: 6px; height: 6px; border-radius: 50%; background: #f2c36b; box-shadow: 0 0 0 1.5px #4a3f35; }
.fw-mail-waiting-text { margin: 0; font-size: 11px; line-height: 1.62; color: var(--dsw-alias-label-secondary, #746a5a); }
@media (prefers-reduced-motion: no-preference) {
  .fw-mail-waiting-dot { animation: fw-mail-glow 3.4s ease-in-out infinite; }
}
@keyframes fw-mail-glow {
  0%, 100% { opacity: 1; }
  50% { opacity: .45; }
}

/* archive link, archive list, back link */
.fw-mail-more {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(80, 65, 45, .16));
  border-radius: 12px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #2b2620);
  font-size: 12px;
  line-height: 1.5;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}
.fw-mail-more:hover { background: var(--dsw-alias-bg-layer-2, #f6f0e4); }
.fw-mail-more-copy { min-width: 0; }
.fw-mail-more-arrow { flex: 0 0 auto; font-size: 16px; line-height: 1; color: var(--dsw-alias-label-secondary, #746a5a); }
.fw-mail-back {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 34px;
  margin: 0 0 -2px -4px;
  padding: 4px 8px 4px 4px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #746a5a);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.fw-mail-back:hover { color: var(--dsw-alias-label-primary, #2b2620); background: var(--dsw-alias-bg-layer-2, #f6f0e4); }
.fw-mail-archive-label { margin: 2px 2px 0; font-size: 13px; line-height: 1.4; font-weight: 650; letter-spacing: .02em; color: var(--dsw-alias-label-primary, #2b2620); }
.fw-mail-archive { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
.fw-mail-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 56px;
  padding: 9px 11px;
  border: 1px solid #d8c9b0;
  border-radius: 13px;
  background: #fff8e8;
  color: #3a3129;
  text-align: left;
  cursor: pointer;
  box-shadow: 0 2px 0 rgba(74, 63, 53, .08);
}
.fw-mail-row:hover { border-color: #b8a486; background: #fffaf0; }
.fw-mail-row-mark { flex: 0 0 auto; width: 34px; height: 34px; }
.fw-mail-row-body { flex: 1 1 auto; min-width: 0; }
.fw-mail-row-title { display: block; font-size: 12px; line-height: 1.45; font-weight: 650; color: #3a3129; overflow-wrap: anywhere; }
.fw-mail-row-meta { flex: 0 0 auto; font-size: 10px; line-height: 1.4; color: #7a654b; white-space: nowrap; }
.fw-mail-row-arrow { flex: 0 0 auto; font-size: 16px; line-height: 1; color: #8a7658; }

/* final keepsake / friendship page */
.fw-mail-keep {
  position: relative;
  margin-top: 24px;
  padding: 28px 17px 15px;
  border: 2px solid #4a3f35;
  border-radius: 16px;
  background: #fff8e8;
  color: #3a3129;
  text-align: center;
  box-shadow: 0 3px 0 rgba(74, 63, 53, .16), 0 10px 24px rgba(38, 31, 22, .12);
}
.fw-mail-keep::before { content: ''; position: absolute; inset: 5px; border: 1.5px solid #e3b65a; border-radius: 11px; pointer-events: none; }
.fw-mail-keep-seal { position: absolute; left: 50%; top: -25px; width: 50px; height: 50px; transform: translateX(-50%); }
.fw-mail-keep-band { display: block; width: min(100%, 320px); height: auto; margin: 0 auto 4px; }
.fw-mail-keep-portrait { width: 56px; height: 56px; margin: 0 auto 2px; }
.fw-mail-keep-eyebrow { font-size: 10px; line-height: 1.4; font-weight: 650; letter-spacing: .13em; text-transform: uppercase; color: #8a6a3e; }
.fw-mail-keep-title {
  margin: 4px 0 10px;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Songti SC", STSong, SimSun, serif;
  font-size: 21px;
  line-height: 1.28;
  font-weight: 650;
  color: #3a3129;
  overflow-wrap: anywhere;
}
.fw-mail-keep-quote { margin: 0 0 12px; text-align: left; }
.fw-mail-keep-body {
  margin: 0;
  text-align: left;
  overflow-wrap: anywhere;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Songti SC", STSong, SimSun, serif;
  font-size: 13.6px;
  line-height: 1.82;
  color: #3a3129;
}
.fw-mail-keep-body:lang(en) { font-size: 13.2px; line-height: 1.64; }
.fw-mail-keep-body p { margin: 0 0 8px; }
.fw-mail-keep-body p:last-child { margin-bottom: 0; }
.fw-mail-keep-sign {
  margin-top: 12px;
  text-align: right;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Songti SC", STSong, SimSun, serif;
  font-size: 13px;
  line-height: 1.5;
  font-weight: 600;
  color: #3a3129;
}
.fw-mail-endnote { margin: 1px 4px 0; text-align: center; font-size: 10.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary, #746a5a); }

/* 5-tab fit at 320 (content 258): tighten gap / padding / label size, keep 30 px height */
@media (max-width: 360px) {
  .fw-tabs { gap: 2px; padding: 3px; }
  .fw-tab { min-width: 0; font-size: 11px; gap: 3px; letter-spacing: -.01em; }
  .fw-root .fw-tab { font-size: 11px; }
  .fw-season-chip { left: auto; right: 56px; top: 17px; transform: none; padding: 4px 7px; font-size: 10px; }
  .fw-helper-role { bottom: 42px; max-width: min(170px, calc(100% - 100px)); white-space: normal; line-height: 1.2; overflow: hidden; text-overflow: clip; }
}
@media (prefers-reduced-motion: reduce) {
  .fw-mail-option, .fw-mail-radio::after { transition: none; }
}
@media (forced-colors: active) {
  .fw-mail-sheet,
  .fw-mail-keep,
  .fw-mail-slip,
  .fw-mail-row,
  .fw-mail-option,
  .fw-mail-waiting { border-color: CanvasText; }
  .fw-mail-option:has(input:checked) { outline: 2px solid Highlight; }
  .fw-mail-radio::after { background: Highlight; }
  .fw-mail-lights i { background: CanvasText; }
}

@keyframes fw-bob { 0%, 100% { transform: translateY(0) rotate(-1deg); } 50% { transform: translateY(-3px) rotate(1.5deg); } }
@keyframes fw-rise { from { opacity: 0; transform: translateY(7px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes fw-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes fw-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes fw-sway { 0%, 100% { transform: rotate(-1.5deg); } 50% { transform: rotate(1.5deg); } }
@keyframes fw-swing { 0%, 100% { transform: rotate(-2.4deg); } 50% { transform: rotate(2.4deg); } }
@keyframes fw-whale-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes fw-whale-arrival { from { opacity: 0; transform: translate(28px, 10px); } to { opacity: 1; transform: translate(0, 0); } }
@keyframes fw-whale-drift { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(2px, -2px); } }
@keyframes fw-particle-fall { from { transform: translate3d(0, -16px, 0) rotate(0deg); } to { transform: translate3d(16px, 190px, 0) rotate(20deg); } }
@keyframes fw-particle-rise { from { transform: translate3d(0, 14px, 0); } to { transform: translate3d(-16px, -170px, 0); } }
@keyframes fw-particle-rain { from { transform: translate3d(0, -14px, 0); } to { transform: translate3d(5px, 110px, 0); } }
@media (max-width: 1024px) {
  .fw-root { right: 12px; bottom: 12px; }
  .fw-capsule { width: 294px; }
  .fw-panel { width: 404px; }
}
@media (max-width: 760px) {
  .fw-capsule { display: none; }
  .fw-panel { width: calc(100vw - 20px); max-height: calc(100vh - 20px); height: calc(100vh - 20px); height: calc(100dvh - 20px); border-radius: 20px; }
  .fw-scene { aspect-ratio: 16 / 8; }
  .fw-backdrop { padding: 10px; align-items: flex-end; }
  .fw-modal { max-height: 90vh; border-radius: 20px; padding: 16px; }
  .fw-season-chip { top: 8px; }
}
@media (max-width: 420px) {
  .fw-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fw-whale { left: 64%; top: 42%; width: clamp(46px, 20%, 72px); }
}
@media (prefers-reduced-motion: reduce) {
  .fw-root *, .fw-backdrop *, .fw-toast, .fw-toast *, .fw-backdrop, .fw-panel-backdrop { animation: none !important; transition: none !important; }
  .fw-capsule { animation: none !important; }
}
`


    // ------------------------------------------------------------------ small views
    function WelcomeModal({ snapshot, busy, onStart, onExplore, onDismiss, t }) {
      const state = snapshot.state
      const minutes = state.settings.defaultFocusMin
      if (!snapshot) return null
      return h(
        Modal,
        {
          title: t('welcomeTitle'),
          eyebrow: t('appName'),
          t,
          dataFw: 'onboarding',
          width: 500,
          onClose: onDismiss,
          className: 'fw-welcome',
        },
        h(
          'div',
          { className: 'fw-hero' },
          h(Art, { name: 'island.svg', alt: '', className: 'fw-hero-img' }),
          h(Art, { name: 'helper-idle.svg', alt: '', className: 'fw-hero-helper' }),
          h(Art, { name: WHALE_ASSETS.idle, alt: '', className: 'fw-hero-whale', 'data-fw': 'welcome-whale' }),
        ),
        h('p', { className: 'fw-intro' }, t('welcomeIntro')),
        h(
          'div',
          { className: 'fw-bullets' },
          h(
            'div',
            { className: 'fw-bullet' },
            h('span', { className: 'fw-bullet-icon' }, h(Art, { name: 'leaf.svg', alt: '' })),
            h(
              'div',
              { className: 'fw-bullet-copy' },
              t('welcomeBullet1'),
              h('span', null, t('welcomeBullet1Sub')),
            ),
          ),
          h(
            'div',
            { className: 'fw-bullet' },
            h('span', { className: 'fw-bullet-icon' }, h(Art, { name: 'compass.svg', alt: '' })),
            h(
              'div',
              { className: 'fw-bullet-copy' },
              t('welcomeBullet2'),
              h('span', null, t('welcomeBullet2Sub')),
            ),
          ),
          h(
            'div',
            { className: 'fw-bullet' },
            h('span', { className: 'fw-bullet-icon' }, h(Art, { name: 'spark.svg', alt: '' })),
            h(
              'div',
              { className: 'fw-bullet-copy' },
              t('welcomeBullet3'),
              h('span', null, t('welcomeBullet3Sub')),
            ),
          ),
        ),
        h(
          'p',
          { className: 'fw-private-note' },
          h('span', { className: 'fw-dot' }),
          h('span', null, t('welcomePrivacy')),
        ),
        h(
          'div',
          { className: 'fw-modal-foot' },
          h(Button, { variant: 'ghost', size: 'md', onClick: onExplore, disabled: busy, 'data-fw': 'onboarding-explore' }, t('welcomeExplore')),
          h(Button, { variant: 'primary', size: 'md', onClick: onStart, disabled: busy, 'data-autofocus': 'true', 'data-fw': 'onboarding-start' }, t('welcomeStart', { minutes })),
        ),
      )
    }

    // Rendered only while settings.linkDshSession is true, so no session data
    // is read (the hook never runs) when the setting is off. It is a manual
    // picker: nothing is injected into the label without a click.
    const DSH_PICKER_LIMITS = Object.freeze({ sessions: 8, todosPerSession: 4, todosTotal: 12 })

    /**
     * Privacy-minimized picker rows. The first pass inspects only non-content
     * metadata (id, updatedAt, origin, blank), sorts and slices to the displayed
     * sessions. Only those rows' titles and at most the displayed todo budget
     * are then read from the useSessions snapshot.
     */
    function pickDshSessions(sessionState) {
      const byId = sessionState?.byId && typeof sessionState.byId === 'object' ? sessionState.byId : {}
      const ids = Array.isArray(sessionState?.ids) ? sessionState.ids : Object.keys(byId)
      const candidates = []
      for (const id of ids) {
        const session = byId[id]
        if (!session || session.origin === 'subagent' || session.blank) continue
        candidates.push({ id, updatedAt: Number(session.updatedAt) || 0 })
      }
      candidates.sort((a, b) => b.updatedAt - a.updatedAt)

      const rows = []
      let todoBudget = DSH_PICKER_LIMITS.todosTotal
      for (const candidate of candidates.slice(0, DSH_PICKER_LIMITS.sessions)) {
        const session = byId[candidate.id]
        const title = String(session.displayTitle || session.title || '').trim()
        if (!title) continue
        const take = Math.max(0, Math.min(DSH_PICKER_LIMITS.todosPerSession, todoBudget))
        let todos = []
        if (take > 0) {
          const rawTodos = sessionState?.projectionsBySession?.[candidate.id]?.values?.todos
          if (Array.isArray(rawTodos)) {
            todos = rawTodos
              .filter(todo => todo && typeof todo.content === 'string' && todo.content.trim() !== '' && todo.status !== 'completed')
              .slice(0, take)
              .map(todo => todo.content.trim())
            todoBudget -= todos.length
          }
        }
        rows.push({ id: candidate.id, title, updatedAt: candidate.updatedAt, todos })
      }
      return rows
    }

    function DshSessionPicker({ t, useSessions, onPick }) {
      let sessionState = null
      try {
        sessionState = useSessions(snapshot => snapshot)
      } catch {
        sessionState = null
      }
      const rows = pickDshSessions(sessionState)
      return h(
        'div',
        { className: 'fw-field fw-dsh-picker', 'data-fw': 'dsh-picker' },
        h('div', { className: 'fw-field-label' }, h('span', null, t('dshPickerTitle')), h('small', null, t('dshPickerSessions'))),
        h('p', { className: 'fw-dsh-hint' }, t('dshPickerHint')),
        rows.length === 0
          ? h('div', { className: 'fw-setting-hint' }, t('dshPickerEmpty'))
          : h(
            'div',
            { className: 'fw-dsh-list', role: 'group', 'aria-label': t('dshPickerSessions') },
            rows.map(session => h(
              'div',
              { key: session.id, className: 'fw-dsh-session' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'fw-dsh-session-btn',
                  title: session.title,
                  'aria-label': t('dshPickerPickSession', { title: session.title }),
                  onClick: () => onPick(session.title),
                  'data-fw': 'dsh-session',
                },
                session.title,
              ),
              session.todos.length > 0
                ? h(
                  'div',
                  { className: 'fw-dsh-todos' },
                  h('div', { className: 'fw-dsh-todos-title' }, t('dshPickerTodos')),
                  session.todos.map((todo, index) => h(
                    'button',
                    {
                      key: `${session.id}-todo-${index}`,
                      type: 'button',
                      className: 'fw-dsh-todo',
                      title: todo,
                      'aria-label': t('dshPickerPickTodo', { todo }),
                      onClick: () => onPick(todo),
                      'data-fw': 'dsh-todo',
                    },
                    todo,
                  )),
                )
                : null,
            )),
          ),
      )
    }

    function StartSheet({ snapshot, busy, onStart, onClose, t, content, useSessions, lang }) {
      const state = snapshot.state
      const presets = content.focusPresets || [15, 25, 50]
      const defaultMinutes = state.settings.defaultFocusMin
      const initialCustom = !presets.includes(defaultMinutes)
      const [mode, setMode] = useState(() => lastFocusMode(state))
      const [duration, setDuration] = useState(initialCustom ? 'custom' : String(defaultMinutes))
      const [custom, setCustom] = useState(String(defaultMinutes))
      const [label, setLabel] = useState('')
      const destinationOrder = content.destinationOrder || []
      const [destinationId, setDestinationId] = useState(state.world.lastDestinationId || destinationOrder[0])
      const minutes = duration === 'custom' ? Number(custom) : Number(duration)
      const minutesValid = Number.isInteger(minutes) && minutes >= content.minFocusMinutes && minutes <= content.maxFocusMinutes
      const preview = snapshot.derived?.startPreview || { enabled: false, count: 0, plantings: [], skipped: [], rareFallbacks: [], costGold: 0 }
      const rareFallbackCount = Array.isArray(preview.rareFallbacks) ? preview.rareFallbacks.length : 0
      const seedCrops = preview.enabled && preview.count > 0
        ? formatSeedCrops(preview.plantings, content, t, lang)
        : ''
      const unlockedDest = new Set(state.world.unlockedDestinations || [])
      const linkEnabled = state.settings.linkDshSession === true

      useEffect(() => {
        if (!destinationOrder.includes(destinationId)) setDestinationId(destinationOrder[0])
      }, [])

      const submit = () => {
        if (busy) return
        if (mode === 'flow') {
          onStart({ mode: 'flow', label, destinationId })
          return
        }
        if (!minutesValid) return
        onStart({ mode: 'fixed', minutes, label, destinationId })
      }

      const submitLabel = busy
        ? t('startBusy')
        : mode === 'flow'
          ? t('startCtaFlow')
          : t('startCta', { minutes: minutesValid ? minutes : '–' })
      const submitDisabled = busy || (mode === 'fixed' && !minutesValid)

      return h(
        Modal,
        {
          title: t('startTitle'),
          eyebrow: t('appName'),
          t,
          dataFw: 'start-sheet',
          width: 480,
          onClose,
          footer: h(
            React.Fragment,
            null,
            h(
              'span',
              { className: 'fw-grow fw-modal-foot-note' },
              mode === 'flow' ? t('startFootFlow') : t('startFootFixed'),
            ),
            h(Button, { variant: 'ghost', size: 'md', onClick: onClose, disabled: busy }, t('startLater')),
            h(Button, { variant: 'primary', size: 'lg', onClick: submit, disabled: submitDisabled, 'data-fw': 'start-submit' }, submitLabel),
          ),
        },
        h(
          'div',
          { className: 'fw-field' },
          h('div', { className: 'fw-field-label' }, h('span', null, t('modeLabel'))),
          h(
            'div',
            { className: 'fw-mode-switch', role: 'group', 'aria-label': t('modeLabel') },
            h(
              'button',
              {
                type: 'button',
                className: cx('fw-choice', mode === 'fixed' && 'is-active'),
                'aria-pressed': mode === 'fixed' ? 'true' : 'false',
                onClick: () => setMode('fixed'),
                disabled: busy,
                'data-autofocus': mode === 'fixed' ? 'true' : undefined,
                'data-fw': 'mode-fixed',
              },
              t('modeFixed'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: cx('fw-choice', mode === 'flow' && 'is-active'),
                'aria-pressed': mode === 'flow' ? 'true' : 'false',
                onClick: () => setMode('flow'),
                disabled: busy,
                'data-autofocus': mode === 'flow' ? 'true' : undefined,
                'data-fw': 'mode-flow',
              },
              t('modeFlow'),
            ),
          ),
          mode === 'flow' ? h('p', { className: 'fw-mode-help', 'data-fw': 'flow-help' }, t('modeFlowHelp')) : null,
        ),
        mode === 'fixed'
          ? h(
            'div',
            { className: 'fw-field' },
            h('div', { className: 'fw-field-label' }, h('span', null, t('durationLabel')), h('small', null, t('durationRange', { min: content.minFocusMinutes, max: content.maxFocusMinutes }))),
            h(
              'div',
              { className: 'fw-chips' },
              presets.map(value => h('button', {
                key: value,
                type: 'button',
                className: cx('fw-choice', duration === String(value) && 'is-active'),
                'aria-pressed': duration === String(value) ? 'true' : 'false',
                onClick: () => setDuration(String(value)),
                'data-fw': `duration-${value}`,
              }, t('minutesN', { value }))),
              h('button', {
                type: 'button',
                className: cx('fw-choice', duration === 'custom' && 'is-active'),
                'aria-pressed': duration === 'custom' ? 'true' : 'false',
                onClick: () => setDuration('custom'),
                'data-fw': 'duration-custom',
              }, t('custom')),
            ),
            duration === 'custom'
              ? h(
                'div',
                { className: 'fw-number-inline' },
                h('span', null, t('minutesUnit')),
                h('input', {
                  type: 'number',
                  className: 'fw-number-input',
                  min: content.minFocusMinutes,
                  max: content.maxFocusMinutes,
                  step: 1,
                  value: custom,
                  onChange: event => setCustom(event.target.value),
                  'aria-label': t('customAria'),
                  'aria-invalid': minutesValid ? undefined : 'true',
                  'aria-describedby': 'fw-custom-minutes-help',
                  'data-fw': 'custom-minutes',
                }),
                minutesValid
                  ? h('span', { id: 'fw-custom-minutes-help', role: 'status' }, t('customPreview', { minutes }))
                  : h('span', { id: 'fw-custom-minutes-help', role: 'status' }, t('customInvalid', { min: content.minFocusMinutes, max: content.maxFocusMinutes })),
              )
              : null,
          )
          : null,
        h(
          'div',
          { className: 'fw-field' },
          h('div', { className: 'fw-field-label' }, h('span', null, t('labelTitle')), h('small', null, t('labelHint'))),
          h('input', {
            type: 'text',
            className: 'fw-text-input',
            value: label,
            maxLength: 40,
            placeholder: t('labelPlaceholder'),
            onChange: event => setLabel(event.target.value),
            'aria-label': t('labelAria'),
            'data-fw': 'focus-label',
          }),
        ),
        linkEnabled
          ? (typeof useSessions === 'function'
            ? h(DshSessionPicker, {
              t,
              useSessions,
              onPick: value => setLabel(String(value || '').slice(0, 40)),
            })
            : h(
              'div',
              { className: 'fw-field fw-dsh-picker', 'data-fw': 'dsh-picker' },
              h('div', { className: 'fw-field-label' }, h('span', null, t('dshPickerTitle'))),
              h('p', { className: 'fw-dsh-hint' }, t('dshPickerUnavailable')),
            ))
          : null,
        h(
          'div',
          { className: 'fw-field' },
          h('div', { className: 'fw-field-label' }, h('span', null, t('destTitle')), h('small', null, t('destHint'))),
          h(
            'div',
            { className: 'fw-destinations' },
            destinationOrder.map(id => {
              const destination = content.destinations[id] || { name: id, blurb: '' }
              const unlocked = unlockedDest.has(id)
              const active = destinationId === id
              return h(
                'button',
                {
                  key: id,
                  type: 'button',
                  className: cx('fw-destination', active && 'is-active'),
                  'aria-pressed': active ? 'true' : 'false',
                  disabled: !unlocked || busy,
                  onClick: () => setDestinationId(id),
                  'data-fw': `destination-${id}`,
                },
                h('span', { className: 'fw-destination-icon' }, h(Art, { name: unlocked ? 'compass.svg' : 'spark.svg', alt: '' })),
                h(
                  'span',
                  { className: 'fw-destination-copy' },
                  h('span', { className: 'fw-destination-name' }, destination.name, ' ', unlocked ? null : h(Pill, { tone: 'muted' }, t('destLocked'))),
                  h('span', { className: 'fw-destination-blurb' }, unlocked ? destination.blurb : t('destLockedBlurb')),
                ),
              )
            }),
          ),
        ),
        h(
          'div',
          { className: 'fw-plan-line' },
          h('span', { className: 'fw-plan-icon' }, h(Art, { name: 'leaf.svg', alt: '', className: 'fw-inline-icon' })),
          h(
            'span',
            null,
            preview.enabled
              ? preview.count > 0
                ? t('planSeeding', { crops: seedCrops, cost: preview.costGold })
                : (Array.isArray(preview.skipped) && preview.skipped.length > 0 ? t('planNonePoor') : t('planAllPlanted'))
              : t('planAutoOff'),
            preview.enabled && Array.isArray(preview.skipped) && preview.skipped.length > 0 && preview.count > 0
              ? h('span', { className: 'fw-setting-hint', style: { display: 'block', marginTop: 3 } }, t('planSkipped', { count: preview.skipped.length }))
              : null,
            preview.enabled && rareFallbackCount > 0
              ? h('span', { className: 'fw-setting-hint', style: { display: 'block', marginTop: 3 } }, t('planRareFallback'))
              : null,
          ),
        ),
        h(
          'details',
          { className: 'fw-growth-help', 'data-fw': 'growth-help' },
          h('summary', null, t('growthHelpTitle')),
          h(
            'div',
            { className: 'fw-growth-help-body' },
            h('p', null, t('growthHelpTime')),
            h('p', null, t('growthHelpHarvest')),
            h('p', null, t('growthHelpFlow')),
          ),
        ),
      )
    }

    function HarvestBlock({ harvest, totalGold, title, content, t }) {
      if (!harvest || harvest.length === 0) return null
      return h(
        'div',
        { className: 'fw-harvest' },
        h(
          'div',
          { className: 'fw-harvest-title' },
          h('span', null, title || t('harvestTitle')),
          h(Coin, null, `+${totalGold}`),
        ),
        harvest.map(item => h(
          'div',
          { key: item.cropId || item.name, className: 'fw-harvest-row' },
          h('span', null, `${localizedCropName(content, item.cropId, item.name)} ×${item.count}`),
          h('b', null, `+${item.gold}`),
        )),
      )
    }

    function DiscoveryCard({ discovery, variant = 'journal', t }) {
      if (!discovery) return null
      const rare = discovery.rarity === 'rare'
      // 3A: only definitions that carry a valid art file get an illustration.
      // Old 24 cards (no art) keep the exact markup they had before.
      const art = validArtName(discovery.art)
      return h(
        'div',
        { className: cx('fw-discovery', rare && 'is-rare', variant === 'report' && 'is-report') },
        art
          ? h(Art, {
            name: art,
            alt: '',
            className: 'fw-discovery-art',
            loading: 'lazy',
            decoding: 'async',
            'data-fw': 'discovery-art',
          })
          : null,
        h(
          'div',
          { className: 'fw-discovery-head' },
          h('div', { className: 'fw-discovery-title' }, h(Art, { name: 'spark.svg', alt: '' }), discovery.title),
          h(Pill, { tone: rare ? 'rare' : 'default' }, rare ? t('rarityRare') : t('rarityCommon')),
        ),
        h('div', { className: 'fw-discovery-text' }, discovery.text),
      )
    }

    function ReportEventView({ event, content, destinationName: fallbackDestination, t }) {
      if (!event) return null
      if (event.type === 'harvest') {
        return h(
          'section',
          { className: 'fw-report-event' },
          h(
            'div',
            { className: 'fw-report-event-head' },
            h('span', { className: 'fw-report-event-title' }, t('reportHarvestTitle')),
            h(Pill, { tone: 'warm' }, t('reportHarvestPill')),
          ),
          h(HarvestBlock, { harvest: event.harvest, totalGold: event.harvestGold, title: t('harvestTitle'), content, t }),
        )
      }
      if (event.type !== 'focus') return null
      const completed = event.status === 'completed'
      const flow = isFlowEvent(event)
      const destination = destinationName(content, event.destinationId, fallbackDestination || event.destinationName, t)
      const finds = Array.isArray(event.discoveries) ? event.discoveries.map(item => localizedDiscovery(content, item)).filter(Boolean) : []
      const newFinds = finds.filter(item => item.isNew)
      const dupes = finds.filter(item => !item.isNew)
      const focusedMs = Number.isFinite(Number(event.focusedMs)) ? Number(event.focusedMs) : 0
      const shortEarly = !completed && focusedMs < 5 * 60 * 1000
      const eventTitle = flow
        ? (completed ? t('reportEventFlowDone') : t('reportEventFlowEarly'))
        : (completed ? t('reportEventDone') : t('reportEventEarly'))
      const pillText = flow
        ? (completed ? t('reportPillFlowDone') : t('reportPillFlowEarly'))
        : (completed ? t('reportPillDone') : t('reportPillEarly'))
      const meta = flow
        ? t('reportMetaFlow', { duration: fmtDuration(focusedMs, t), destination })
        : t('reportMeta', { duration: fmtDuration(focusedMs, t), destination })
      return h(
        'section',
        { className: 'fw-report-event' },
        h(
          'div',
          { className: 'fw-report-event-head' },
          h('span', { className: 'fw-report-event-title' }, eventTitle),
          h(Pill, { tone: completed ? 'success' : 'warm' }, pillText),
        ),
        h('div', { className: 'fw-report-meta' }, meta),
        event.label ? h('p', { className: 'fw-report-quote' }, `“${event.label}”`) : null,
        h(HarvestBlock, { harvest: event.harvest, totalGold: event.harvestGold, title: t('harvestTitle'), content, t }),
        h(
          'div',
          { className: 'fw-report-finds' },
          newFinds.map(item => h(DiscoveryCard, { key: item.id, discovery: item, variant: 'report', t })),
          dupes.map(item => h(
            'div',
            { key: item.id, className: 'fw-report-dupe' },
            h('span', null, t('reportDupe', { title: item.title })),
            h('b', null, t('reportDupeGold', { gold: item.convertedGold || 0 })),
          )),
          shortEarly
            ? h('div', { className: 'fw-report-dupe' }, h('span', null, t('reportTooShort')), h('b', null, t('reportTooShortNext')))
            : null,
        ),
      )
    }

    function RegionPageModal({ destinationId, content, state, t, onClose }) {
      // Local-only arrival-whale failure state. If the image fails we remove the
      // overlay for this destination; never fall back to another whale asset.
      const [whaleFailedFor, setWhaleFailedFor] = useState(null)
      const destination = destinationId && content?.destinations ? content.destinations[destinationId] : null
      const region = Object.prototype.hasOwnProperty.call(REGION_KEYS, destinationId)
        ? REGION_KEYS[destinationId]
        : null
      if (!destination || !region || !regionPageAvailable(destination)) return null
      const allDiscoveries = Array.isArray(content.discoveries) ? content.discoveries : []
      const items = allDiscoveries.filter(item => item && item.destinationId === destinationId)
      const foundMap = (state && state.world && state.world.discoveries) || {}
      const foundItems = items.filter(item => Boolean(foundMap[item.id]))
      const completeKey = items.length > 0 && foundItems.length >= items.length ? journalCompletionKey(destinationId) : null
      const completeSignKey = completeKey ? journalCompletionSignKey(destinationId) : null
      const arrivalWhale = regionArrivalWhale(destinationId)
      const arrivalWhalePose = arrivalWhale ? arrivalWhale.replace(/^whale-/, '').replace(/\.svg$/, '') : null
      const showArrivalWhale = Boolean(arrivalWhale) && whaleFailedFor !== destinationId
      const keeperKey = regionKeeperKey(state, destinationId)
      return h(
        Modal,
        {
          title: destination.name,
          eyebrow: t('regionPageEyebrow'),
          t,
          dataFw: 'region-page',
          labelledBy: 'fw-region-title',
          width: 460,
          onClose,
          footer: h(
            Button,
            {
              variant: 'secondary',
              size: 'md',
              onClick: onClose,
              'data-autofocus': 'true',
              'data-fw': 'region-close',
            },
            t('regionPageClose'),
          ),
        },
        h(
          'div',
          { className: 'fw-region-stage', 'data-fw': 'region-stage' },
          h(Art, {
            name: destination.art,
            alt: t(region.sceneAlt),
            className: 'fw-region-scene',
            'data-fw': 'region-scene',
          }),
          showArrivalWhale
            ? h(Art, {
              name: arrivalWhale,
              alt: t(region.arrivalWhaleAlt),
              className: 'fw-region-whale',
              'data-fw': 'region-whale',
              'data-whale-pose': arrivalWhalePose,
              onError: event => {
                if (event?.currentTarget?.style) event.currentTarget.style.visibility = 'hidden'
                setWhaleFailedFor(destinationId)
              },
            })
            : null,
        ),
        h(
          'div',
          { className: 'fw-region-unlock' },
          h('h3', { className: 'fw-region-unlock-title' }, t(region.unlockTitle)),
          h('p', { className: 'fw-region-narrative' }, t(region.unlockNarrative)),
        ),
        keeperKey
          ? h('p', { className: 'fw-region-keeper', 'data-fw': 'region-keeper' }, t(keeperKey))
          : null,
        completeKey
          ? h(
            'div',
            { className: 'fw-journal-keepsake fw-region-keepsake', 'data-fw': 'region-complete' },
            h('div', { className: 'fw-journal-keepsake-eyebrow' }, t(journalCompletionEyebrowKey(destinationId))),
            h('p', { className: 'fw-journal-keepsake-body' }, t(completeKey)),
            completeSignKey
              ? h('div', { className: 'fw-journal-keepsake-sign' }, t(completeSignKey))
              : null,
          )
          : null,
        foundItems.length === 0
          ? h(
            'div',
            { className: 'fw-journal-locked', 'data-fw': 'region-empty' },
            h(Icon, { name: 'compass', size: 17 }),
            h('span', null, t('journalEmptyUnlocked')),
          )
          : h(
            'div',
            { className: 'fw-region-list', 'data-fw': 'region-list' },
            foundItems.map(item => h(DiscoveryCard, { key: item.id, discovery: item, t })),
          ),
      )
    }

    /** 本轮回报只从当前报告事件聚合；累计手记数单独展示，不混成本轮所得。 */
    function reportRoundSummary(events) {
      let newDiscoveries = 0
      let harvestGold = 0
      let duplicateGold = 0
      for (const event of Array.isArray(events) ? events : []) {
        if (!event || typeof event !== 'object') continue
        if (Array.isArray(event.discoveries)) {
          newDiscoveries += event.discoveries.filter(item => item && item.isNew === true).length
        }
        const harvest = Number(event.harvestGold)
        if (Number.isFinite(harvest) && harvest > 0) harvestGold += harvest
        const duplicate = Number(event.duplicateGold)
        if (Number.isFinite(duplicate) && duplicate > 0) duplicateGold += duplicate
      }
      return {
        newDiscoveries,
        harvestGold,
        duplicateGold,
        coins: harvestGold + duplicateGold,
      }
    }

    /** 只在本轮报告首次带回稀有作物时提示一次（按历史判断，不新增存档字段）。 */
    function reportIsFirstRareHarvest(snapshot, events, content) {
      const rareIds = new Set(
        Object.entries(content?.crops || {})
          .filter(([, crop]) => crop && crop.rarity === 'rare')
          .map(([id]) => id),
      )
      if (rareIds.size === 0) return false
      const hasRareHarvest = (harvest) => Array.isArray(harvest)
        && harvest.some(item => item && rareIds.has(item.cropId))
      const eventList = Array.isArray(events) ? events : []
      if (!eventList.some(event => event && hasRareHarvest(event.harvest))) return false
      const currentSessionIds = new Set(
        eventList
          .filter(event => event && event.type === 'focus' && event.sessionId)
          .map(event => event.sessionId),
      )
      const history = Array.isArray(snapshot?.state?.history) ? snapshot.state.history : []
      return !history.some(record => record
        && !currentSessionIds.has(record.id)
        && hasRareHarvest(record.harvest))
    }

    /** 购买前种子预览的纯文案；输入是 engine 的紧凑 upgradeSeedPreviews 条目。 */
    function seedPreviewCopy(preview, t) {
      if (!preview || typeof preview !== 'object') return []
      if (!preview.enabled) return [t('upgradeSeedAfterOff')]
      const planted = Math.max(0, Number(preview.count) || 0)
      const skipped = Math.max(0, Number(preview.skippedCount
        ?? (Array.isArray(preview.skipped) ? preview.skipped.length : 0)))
      if (planted === 0 && skipped === 0) return [t('upgradeSeedAfterNone')]
      const lines = [t('upgradeSeedAfterPlan', { cost: Number(preview.costGold) || 0, planted })]
      if (skipped > 0) lines.push(t('upgradeSeedAfterEmpty', { count: skipped }))
      return lines
    }

    function needsSeedPurchaseConfirm(preview) {
      return Boolean(preview && preview.enabled && Math.max(0, Number(preview.skippedCount) || 0) > 0)
    }

    function notificationPermissionState(notification) {
      const api = notification === undefined
        ? (typeof Notification !== 'undefined' ? Notification : undefined)
        : notification
      if (!api) return 'unsupported'
      if (api.permission === 'granted' || api.permission === 'denied' || api.permission === 'default') {
        return api.permission
      }
      return 'unsupported'
    }

    function ReportModal({ snapshot, now, busy, onAccept, onContinue, t, content }) {
      const state = snapshot.state
      const report = state.pendingReport
      const session = state.session
      if (!report) return null
      const events = Array.isArray(report.events) ? report.events : []
      const isBreak = session?.kind === 'break'
      const isFocus = session?.kind === 'focus'
      const breakRemaining = isBreak ? remainingOf(session, now, state.lastSettledAt) : 0
      const canContinue = !isFocus
      const roundSummary = reportRoundSummary(events)
      const firstRareHarvest = reportIsFirstRareHarvest(snapshot, events, content)
      const hasRoundGain = roundSummary.newDiscoveries > 0 || roundSummary.coins > 0
      return h(
        Modal,
        {
          title: reportTitle(events, t),
          eyebrow: t('appName'),
          t,
          dataFw: 'report',
          width: 500,
          onClose: onAccept,
          footer: h(
            React.Fragment,
            null,
            isBreak
              ? h(
                'div',
                { className: 'fw-break-note' },
                h(Icon, { name: 'clock', size: 15 }),
                h('span', null, `${t('reportBreakNote')} `, h('strong', null, fmtClock(breakRemaining))),
              )
              : null,
            canContinue
              ? h(Button, { variant: 'secondary', size: 'md', onClick: onContinue, disabled: busy, 'data-fw': 'report-continue' }, isBreak ? t('reportContinueBreak') : t('reportContinue'))
              : null,
            h(Button, { variant: 'primary', size: 'md', onClick: onAccept, disabled: busy, 'data-autofocus': 'true', 'data-fw': 'report-accept' }, isBreak ? t('reportAcceptRest') : t('reportAccept')),
          ),
        },
        h(
          'div',
          { className: 'fw-report-summary', 'data-fw': 'report-summary' },
          roundSummary.newDiscoveries > 0
            ? h(Pill, { tone: 'success' }, t('reportSummaryNew', { count: roundSummary.newDiscoveries }))
            : null,
          roundSummary.coins > 0
            ? h(Pill, { tone: 'warm' }, t('reportSummaryCoins', { gold: roundSummary.coins }))
            : null,
          !hasRoundGain
            ? h(Pill, { tone: 'default' }, t('reportSummaryNone'))
            : null,
          h(
            'div',
            { className: 'fw-report-total', 'data-fw': 'report-journal-total' },
            t('reportJournalTotal', { found: snapshot.derived?.uniqueDiscoveries ?? 0 }),
          ),
        ),
        firstRareHarvest
          ? h('div', { className: 'fw-report-rare-hint', 'data-fw': 'report-rare-hint' }, t('reportRareRenewHint'))
          : null,
        events.map((event, index) => h(ReportEventView, {
          key: `${report.id || 'report'}-${index}`,
          event,
          content,
          destinationName: event?.destinationName,
          t,
        })),
      )
    }

    function SeedAfterPurchase({ preview, t }) {
      if (!preview) return null
      const lines = seedPreviewCopy(preview, t)
      return h(
        'div',
        { className: 'fw-seed-preview', 'data-fw': 'seed-preview' },
        h('div', { className: 'fw-seed-preview-title' }, t('upgradeSeedAfterTitle')),
        h('div', { className: 'fw-seed-preview-balance' }, t('upgradeBalanceAfter', { coins: Number(preview.coinsAfter) || 0 })),
        lines.map((line, index) => h('div', { key: index, className: 'fw-seed-preview-line' }, line)),
      )
    }

    function UpgradeSeedConfirmModal({ upgrade, preview, busy, onConfirm, onClose, t }) {
      if (!upgrade || !preview) return null
      return h(
        Modal,
        {
          title: t('upgradeSeedConfirmTitle', { name: upgrade.name }),
          eyebrow: t('appName'),
          t,
          dataFw: 'upgrade-seed-confirm',
          width: 460,
          onClose: busy ? undefined : onClose,
          footer: h(
            React.Fragment,
            null,
            h(Button, {
              variant: 'ghost',
              size: 'md',
              onClick: onClose,
              disabled: busy,
              'data-autofocus': 'true',
              'data-fw': 'upgrade-seed-cancel',
            }, t('cancel')),
            h(Button, {
              variant: 'primary',
              size: 'md',
              onClick: onConfirm,
              disabled: busy,
              'data-fw': 'upgrade-seed-confirm-buy',
            }, t('upgradeSeedConfirmContinue')),
          ),
        },
        h('p', { className: 'fw-plot-unlock-desc' }, upgrade.desc || ''),
        h(SeedAfterPurchase, { preview, t }),
      )
    }

    function PlotUnlockModal({ upgrade, plotIndex, coins, mode, busy, onConfirm, onClose, prerequisiteName, returnFocus, t, seedPreview }) {
      const availability = plotUnlockAvailability(upgrade, mode, prerequisiteName)
      const cost = Number.isFinite(Number(upgrade?.costGold)) ? Number(upgrade.costGold) : 0
      const balance = Number.isFinite(Number(coins)) ? Number(coins) : 0
      const wasBusyRef = useRef(false)
      const index = Number.isInteger(Number(plotIndex))
        ? Number(plotIndex) + 1
        : (Number(upgrade?.plotCount) || 1)
      const statusText = availability.statusKey
        ? t(availability.statusKey, availability.statusParams)
        : ''
      // Disabling the focused button while a purchase is in flight can drop
      // focus to <body>, including in browsers that keep the dialog open on
      // failure. Once the request settles, bring keyboard focus back inside.
      useEffect(() => {
        if (busy) {
          wasBusyRef.current = true
          return
        }
        if (!wasBusyRef.current) return
        wasBusyRef.current = false
        const dialog = document.querySelector('[data-fw="plot-unlock"]')
        if (!dialog || dialog.contains(document.activeElement)) return
        const target = dialog.querySelector('[data-fw="plot-unlock-cancel"]:not([disabled])')
          || dialog.querySelector('[data-fw="plot-unlock-confirm"]:not([disabled])')
          || dialog.querySelector('button:not([disabled])')
        if (target instanceof HTMLElement) target.focus({ preventScroll: true })
      }, [busy])
      return h(
        Modal,
        {
          title: t('plotUnlockTitle', { index }),
          eyebrow: t('plotBoardEyebrow'),
          t,
          labelledBy: 'fw-plot-unlock-title',
          dataFw: 'plot-unlock',
          width: 440,
          // While the purchase is in flight, don't let Escape/backdrop/X hide
          // the dialog: footer buttons stay disabled and a failure must remain
          // visible in the dialog as well as in the toast.
          onClose: busy ? undefined : onClose,
          returnFocus,
          footer: h(
            React.Fragment,
            null,
            h(Button, {
              variant: 'ghost',
              size: 'md',
              onClick: onClose,
              disabled: busy,
              'data-autofocus': 'true',
              'data-fw': 'plot-unlock-cancel',
            }, t('cancel')),
            h(Button, {
              variant: 'primary',
              size: 'md',
              onClick: onConfirm,
              disabled: busy || !availability.confirmable,
              'data-fw': 'plot-unlock-confirm',
            }, t('plotUnlockConfirm', { cost })),
          ),
        },
        h('p', { className: 'fw-plot-unlock-desc' }, upgrade?.desc || ''),
        h(
          'div',
          { className: 'fw-plot-unlock-costs' },
          h(
            'div',
            { className: 'fw-plot-unlock-cost' },
            h(Art, { name: 'coin.svg', alt: '', className: 'fw-plot-unlock-coin' }),
            h('span', null, t('upgradeCost', { n: cost })),
          ),
          h('div', { className: 'fw-plot-unlock-balance' }, t('plotUnlockCoins', { coins: balance })),
        ),
        statusText
          ? h('p', { className: 'fw-plot-unlock-status' }, statusText)
          : null,
        availability.confirmable && seedPreview
          ? h(SeedAfterPurchase, { preview: seedPreview, t })
          : null,
      )
    }


    // ------------------------------------------------------------------ 3B mail panel
    // Small, decorative inline envelope glyph (not an asset).
    function MailEnvelopeGlyph() {
      return h(
        'svg',
        { className: 'fw-mail-env', viewBox: '0 0 48 36', 'aria-hidden': 'true', focusable: 'false' },
        h('rect', { x: 1.5, y: 3.5, width: 45, height: 29, rx: 5, fill: '#fff8e8', stroke: '#4a3f35', strokeWidth: 2 }),
        h('path', { d: 'M2.5 7 L24 21 L45.5 7', fill: 'none', stroke: '#4a3f35', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('circle', { cx: 38.5, cy: 24, r: 4.2, fill: '#e3b65a', stroke: '#4a3f35', strokeWidth: 1.4 }),
      )
    }

    function MailLights() {
      return h(
        'span',
        { className: 'fw-mail-lights', 'aria-hidden': 'true' },
        h('i', null),
        h('i', null),
        h('i', null),
        h('i', { className: 'is-extra' }),
      )
    }

    function MailHead({ t, titleRef }) {
      return h(
        'div',
        { className: 'fw-mail-head' },
        h(
          'div',
          { className: 'fw-mail-headtext' },
          h('div', { className: 'fw-mail-eyebrow' }, t('mailEyebrow')),
          h('h2', { className: 'fw-mail-title', tabIndex: -1, ref: titleRef, 'data-fw': 'mail-page-title' }, t('mailTitle')),
        ),
        h(MailLights),
      )
    }

    function MailLetterSheet({ letter, opener, t, lang, titleRef, focusTitle }) {
      const portrait = MAIL_ART[letter.id] ? MAIL_ART[letter.id].portrait : null
      return h(
        'article',
        {
          className: 'fw-mail-sheet',
          'data-fw': 'mail-letter',
          'data-letter-id': letter.id,
          'aria-labelledby': 'fw-mail-letter-title',
        },
        h(Art, { name: MAIL_POSTMARK_ASSET, alt: '', className: 'fw-mail-postmark', width: 46, height: 46, 'aria-hidden': 'true' }),
        h(
          'div',
          { className: 'fw-mail-sheet-top' },
          h(
            'div',
            { className: 'fw-mail-sender' },
            portrait
              ? h(Art, {
                name: portrait,
                alt: '',
                className: 'fw-mail-portrait fw-mail-sender-portrait',
                width: 32,
                height: 32,
                'aria-hidden': 'true',
                'data-fw': 'mail-portrait-sender',
              })
              : null,
            h('div', { className: 'fw-mail-from', 'data-fw': 'mail-from' }, t('mailFromAxi')),
          ),
        ),
        h(
          'h3',
          {
            id: 'fw-mail-letter-title',
            className: 'fw-mail-letter-title',
            tabIndex: focusTitle ? -1 : undefined,
            ref: focusTitle ? titleRef : undefined,
          },
          letter.title,
        ),
        h('div', { className: 'fw-mail-rule', 'aria-hidden': 'true' }),
        h(
          'div',
          { className: 'fw-mail-body', lang: localeTag(lang) },
          letter.salutation ? h('p', { className: 'fw-mail-salute' }, letter.salutation) : null,
          opener ? h('p', { className: 'fw-mail-opener' }, opener) : null,
          (letter.body || []).map((paragraph, index) => h('p', { key: `p-${index}` }, paragraph)),
        ),
        letter.signOff ? h('div', { className: 'fw-mail-sign' }, letter.signOff) : null,
      )
    }

    function MailSlip({ t, lang, text, showFrom }) {
      return h(
        'section',
        { className: 'fw-mail-slip', 'data-fw': 'mail-slip' },
        showFrom ? h('div', { className: 'fw-mail-slip-from', 'data-fw': 'mail-from-islander' }, t('mailFromIslander')) : null,
        h('div', { className: 'fw-mail-slip-label' }, t('mailYourReplyLabel')),
        h('p', { className: 'fw-mail-slip-text', lang: localeTag(lang) }, text),
      )
    }

    function MailReplyForm({ t, letter, selectedReplyId, onSelectReply, onSend, sending, disabled, error, errorRef }) {
      const locked = Boolean(sending || disabled)
      const canSend = Boolean(selectedReplyId)
        && (letter.replies || []).some(reply => reply && reply.id === selectedReplyId)
        && !locked
      return h(
        'section',
        { className: 'fw-mail-reply', 'aria-labelledby': 'fw-mail-reply-title', 'data-fw': 'mail-reply' },
        h('h3', { id: 'fw-mail-reply-title', className: 'fw-mail-reply-title' }, t('mailReplyPrompt')),
        h('p', { className: 'fw-mail-reply-hint' }, t('mailReplyHint')),
        h(
          'fieldset',
          {
            className: 'fw-mail-options',
            disabled: locked,
            'aria-busy': sending ? 'true' : undefined,
            'data-fw': 'mail-options',
          },
          h('legend', { className: 'fw-sr-only' }, t('mailReplyGroupAria')),
          (letter.replies || []).map(reply => h(
            'label',
            {
              key: reply.id,
              className: cx('fw-mail-option', selectedReplyId === reply.id && 'is-selected'),
              'data-fw': 'mail-option',
            },
            h('input', {
              type: 'radio',
              name: `fw-mail-reply-${letter.id}`,
              value: reply.id,
              checked: selectedReplyId === reply.id,
              onChange: () => { if (!locked) onSelectReply(reply.id) },
              disabled: locked,
            }),
            h('span', { className: 'fw-mail-radio', 'aria-hidden': 'true' }),
            h('span', { className: 'fw-mail-option-text' }, reply.text),
          )),
        ),
        error
          ? h(
            'p',
            { className: 'fw-mail-error', role: 'alert', tabIndex: -1, ref: errorRef, 'data-fw': 'mail-error' },
            t('mailReplyFailed'),
          )
          : null,
        h(
          Button,
          {
            variant: 'primary',
            size: 'md',
            className: 'fw-mail-send fw-btn--block',
            onClick: onSend,
            disabled: !canSend,
            'aria-busy': sending ? 'true' : undefined,
            'data-fw': 'mail-send',
          },
          sending ? t('mailSendBusy') : t('mailSendReply'),
        ),
      )
    }

    // Pure mail view: given a derived mail view + the localized content and
    // local subview state it renders the whole panel (no hooks, testable).
    function MailPanelView({
      t,
      lang,
      mail,
      mailView,
      replies,
      view = 'current',
      threadId = null,
      selectedReplyId = null,
      sending = false,
      busy = false,
      error = false,
      onSelectReply = () => {},
      onSend = () => {},
      onOpenArchive = () => {},
      onOpenThread = () => {},
      onBackMail = () => {},
      onBackArchive = () => {},
      rootRef,
      headingRef,
      waitingRef,
      errorRef,
    }) {
      const items = mailViewItems(mail, mailView, replies)
      if (!items.unlocked || !mail) return null
      const archiveIds = items.archive.map(entry => entry.letter.id)
      const safeView = view === 'thread' && archiveIds.indexOf(threadId) < 0
        ? (archiveIds.length > 0 ? 'archive' : 'current')
        : (view === 'archive' && archiveIds.length === 0 ? 'current' : view)
      const threadEntry = safeView === 'thread'
        ? items.archive.find(entry => entry.letter.id === threadId) || null
        : null
      const backButton = (label, onClick) => h(
        'button',
        { type: 'button', className: 'fw-mail-back', onClick, 'data-fw': 'mail-back' },
        h('span', { 'aria-hidden': 'true' }, '‹'),
        h('span', null, label),
      )
      const archiveButton = items.archive.length > 0 && items.kind
        ? h(
          'button',
          { type: 'button', className: 'fw-mail-more', onClick: onOpenArchive, 'data-fw': 'mail-archive-open' },
          h('span', { className: 'fw-mail-more-copy' }, t('mailArchiveLabel')),
          h('span', { className: 'fw-mail-more-arrow', 'aria-hidden': 'true' }, '→'),
        )
        : null
      let body
      if (safeView === 'archive') {
        body = h(
          React.Fragment,
          null,
          h('h3', { className: 'fw-mail-archive-label', tabIndex: -1, ref: headingRef, 'data-fw': 'mail-archive-label' }, t('mailArchiveLabel')),
          h(
            'ul',
            { className: 'fw-mail-archive', 'data-fw': 'mail-archive' },
            items.archive.map(entry => h(
              'li',
              { key: entry.letter.id },
              h(
                'button',
                {
                  type: 'button',
                  className: 'fw-mail-row',
                  onClick: () => onOpenThread(entry.letter.id),
                  'data-fw': 'mail-archive-row',
                  'data-letter-id': entry.letter.id,
                },
                h(Art, { name: MAIL_POSTMARK_ASSET, alt: '', className: 'fw-mail-row-mark', width: 34, height: 34, 'aria-hidden': 'true' }),
                h('span', { className: 'fw-mail-row-body' }, h('span', { className: 'fw-mail-row-title' }, entry.letter.title)),
                h('span', { className: 'fw-mail-row-meta' }, t('mailReplied')),
                h('span', { className: 'fw-mail-row-arrow', 'aria-hidden': 'true' }, '→'),
              ),
            )),
          ),
        )
      } else if (safeView === 'thread' && threadEntry) {
        body = h(
          React.Fragment,
          null,
          h(MailLetterSheet, {
            letter: threadEntry.letter,
            opener: threadEntry.opener,
            t,
            lang,
            titleRef: headingRef,
            focusTitle: true,
          }),
          h(MailSlip, { t, lang, text: threadEntry.replyText, showFrom: true }),
        )
      } else if (items.kind === 'keepsake') {
        const keepsake = items.keepsake || mail.keepsake
        const keepsakeArt = MAIL_ART[MAIL_KEEPSAKE_ID] || {}
        body = h(
          React.Fragment,
          null,
          h(
            'article',
            { className: 'fw-mail-keep', 'data-fw': 'mail-keepsake', 'aria-labelledby': 'fw-mail-keep-title' },
            h(Art, { name: MAIL_SEAL_ASSET, alt: '', className: 'fw-mail-keep-seal', width: 50, height: 50, 'aria-hidden': 'true' }),
            keepsakeArt.band
              ? h(Art, {
                name: keepsakeArt.band,
                alt: '',
                className: 'fw-mail-keep-band',
                width: 320,
                height: 48,
                'aria-hidden': 'true',
                'data-fw': 'mail-keep-band',
              })
              : null,
            keepsakeArt.portrait
              ? h(Art, {
                name: keepsakeArt.portrait,
                alt: '',
                className: 'fw-mail-portrait fw-mail-keep-portrait',
                width: 56,
                height: 56,
                'aria-hidden': 'true',
                'data-fw': 'mail-portrait-keepsake',
              })
              : null,
            h('div', { className: 'fw-mail-keep-eyebrow' }, keepsake.eyebrow),
            h('h3', { id: 'fw-mail-keep-title', className: 'fw-mail-keep-title' }, keepsake.title),
            items.replyText
              ? h(
                'div',
                { className: 'fw-mail-slip fw-mail-keep-quote', 'data-fw': 'mail-keep-quote' },
                h('div', { className: 'fw-mail-slip-label' }, t('mailYourReplyLabel')),
                h('p', { className: 'fw-mail-slip-text', lang: localeTag(lang) }, items.replyText),
              )
              : null,
            h(
              'div',
              { className: 'fw-mail-keep-body', lang: localeTag(lang) },
              items.opener ? h('p', { className: 'fw-mail-keep-opener' }, items.opener) : null,
              (keepsake.body || []).map((paragraph, index) => h('p', { key: `kp-${index}` }, paragraph)),
            ),
            h('div', { className: 'fw-mail-keep-sign' }, keepsake.signature),
          ),
          h('p', { className: 'fw-mail-endnote', 'data-fw': 'mail-finished-note' }, t('mailFinishedNote')),
          archiveButton,
        )
      } else if (items.kind === 'letter' && items.letter) {
        body = h(
          React.Fragment,
          null,
          h(MailLetterSheet, { letter: items.letter, opener: items.opener, t, lang }),
          h(MailReplyForm, {
            t,
            letter: items.letter,
            selectedReplyId,
            onSelectReply,
            onSend,
            sending,
            disabled: busy,
            error,
            errorRef,
          }),
          archiveButton,
        )
      } else if (items.kind === 'waiting' && items.letter) {
        body = h(
          React.Fragment,
          null,
          h(MailLetterSheet, { letter: items.letter, opener: items.opener, t, lang }),
          h(MailSlip, { t, lang, text: items.replyText, showFrom: true }),
          h(
            'div',
            { className: 'fw-mail-waiting', role: 'status', 'data-fw': 'mail-waiting' },
            h(MailEnvelopeGlyph),
            h(
              'div',
              { className: 'fw-mail-waiting-copy' },
              h(
                'h3',
                { className: 'fw-mail-waiting-title', tabIndex: -1, ref: waitingRef, 'data-fw': 'mail-waiting-title' },
                h('span', { className: 'fw-mail-waiting-dot', 'aria-hidden': 'true' }),
                t('mailWaitingTitle'),
              ),
              h('p', { className: 'fw-mail-waiting-text' }, t('mailWaitingBody')),
            ),
          ),
          archiveButton,
        )
      } else {
        body = archiveButton
      }
      return h(
        'div',
        {
          className: cx('fw-mail', lang === 'en' && 'fw-mail--en'),
          'data-fw': 'mail',
          'data-mail-view': safeView,
          ref: rootRef,
        },
        safeView === 'archive'
          ? backButton(t('mailBackMail'), onBackMail)
          : safeView === 'thread'
            ? backButton(t('mailBackArchive'), onBackArchive)
            : null,
        h(MailHead, { t, titleRef: safeView === 'current' ? headingRef : undefined }),
        body,
      )
    }

    function MailPanel({ mail, mailView, replies, busy, act, t, lang }) {
      const [view, setView] = useState('current')
      const [threadId, setThreadId] = useState(null)
      const [selectedReplyId, setSelectedReplyId] = useState(null)
      const [sending, setSending] = useState(false)
      const [error, setError] = useState(false)
      const rootRef = useRef(null)
      const headingRef = useRef(null)
      const waitingRef = useRef(null)
      const errorRef = useRef(null)
      const archiveScrollRef = useRef(0)
      const pendingFocusRef = useRef(null)
      const pendingScrollRef = useRef(null)
      const sendingRef = useRef(false)
      const previousItemRef = useRef(null)
      const items = mailViewItems(mail, mailView, replies)
      const itemKey = mailCurrentItemKey(mailView)
      const archiveKey = items.archive.map(entry => entry.letter.id).join(',')

      // A new current item is a different letter/keepsake: never carry the
      // previous selection or error into it. The subview itself is left alone
      // during polling; current view simply re-renders with the new item.
      useEffect(() => {
        if (previousItemRef.current === itemKey) return
        previousItemRef.current = itemKey
        setSelectedReplyId(null)
        setError(false)
        // A newly due letter/keepsake may arrive while the reader is in the
        // archive or a thread. Return to the current item so it is visibly
        // shown (and never marked seen while hidden).
        setView('current')
        setThreadId(null)
      }, [itemKey])

      // Import/reset may remove replies while a subview is open. Never leave
      // the reader on an empty archive or a thread that no longer exists.
      useEffect(() => {
        if (view === 'archive' && archiveKey === '') setView('current')
        else if (view === 'thread' && archiveKey.split(',').indexOf(String(threadId)) < 0) {
          setView(archiveKey ? 'archive' : 'current')
        }
      }, [view, threadId, archiveKey])

      // Consume the one-shot focus/scroll intent after the target has rendered.
      // Focus uses preventScroll so the panel's own scrollTop is the only scroll.
      useEffect(() => {
        const intent = pendingFocusRef.current
        if (!intent) return
        const node = intent === 'waiting' ? waitingRef.current : (intent === 'error' ? errorRef.current : headingRef.current)
        if (!node || typeof node.focus !== 'function') return
        pendingFocusRef.current = null
        node.focus({ preventScroll: true })
        const scrollIntent = pendingScrollRef.current
        pendingScrollRef.current = null
        if (scrollIntent === 'top' || typeof scrollIntent === 'number') {
          const root = rootRef.current
          const scroller = root && typeof root.closest === 'function' ? root.closest('.fw-panel-scroll') : null
          if (scroller) scroller.scrollTop = scrollIntent === 'top' ? 0 : scrollIntent
        }
      })

      const scrollRoot = () => {
        const root = rootRef.current
        return root && typeof root.closest === 'function' ? root.closest('.fw-panel-scroll') : null
      }
      const goToView = nextView => {
        pendingFocusRef.current = 'view'
        setThreadId(null)
        setView(nextView)
      }
      const openArchive = () => {
        archiveScrollRef.current = 0
        pendingScrollRef.current = 'top'
        goToView('archive')
      }
      const openThread = letterId => {
        const scroller = scrollRoot()
        archiveScrollRef.current = scroller ? Number(scroller.scrollTop) || 0 : 0
        pendingScrollRef.current = 'top'
        pendingFocusRef.current = 'view'
        setThreadId(letterId)
        setView('thread')
      }
      const backToMail = () => {
        pendingScrollRef.current = 'top'
        goToView('current')
      }
      const backToArchive = () => {
        pendingScrollRef.current = Number(archiveScrollRef.current) || 0
        goToView('archive')
      }

      const selectReply = replyId => {
        if (sendingRef.current || busy) return
        setSelectedReplyId(replyId)
      }
      const sendReply = async () => {
        if (sendingRef.current || busy) return
        if (!selectedReplyId || items.kind !== 'letter' || !items.letter) return
        const letterId = items.letter.id
        sendingRef.current = true
        setSending(true)
        setError(false)
        let result = null
        try {
          result = await act('replyMail', { letterId, replyId: selectedReplyId })
        } finally {
          sendingRef.current = false
          setSending(false)
        }
        if (result && result.ok) {
          pendingFocusRef.current = 'waiting'
          setSelectedReplyId(null)
        } else {
          pendingFocusRef.current = 'error'
          setError(true)
        }
      }

      return h(MailPanelView, {
        t,
        lang,
        mail,
        mailView,
        replies,
        view,
        threadId,
        selectedReplyId,
        sending,
        busy,
        error,
        onSelectReply: selectReply,
        onSend: sendReply,
        onOpenArchive: openArchive,
        onOpenThread: openThread,
        onBackMail: backToMail,
        onBackArchive: backToArchive,
        rootRef,
        headingRef,
        waitingRef,
        errorRef,
      })
    }


    // ------------------------------------------------------------------ panel
    function Panel({
      snapshot,
      now,
      busy,
      act,
      onClose,
      onOpenStart,
      requestNotifyPermission,
      showError,
      t,
      content,
      lang,
      ambient,
      music,
      seasonInfo,
      timeOfDay,
      seasonEffects,
      viewport,
      capsuleCorner,
      onCapsulePreset,
      onResetCapsule,
      onImport,
      onExport,
      onOpenPlotUnlock,
      onOpenRegion,
      onUpgradePurchased,
      onOpenUpgradeConfirm,
      cropUnlockNotice,
      onDismissCropUnlock,
      useSessions,
    }) {
      const state = snapshot.state
      const derived = snapshot.derived || {}
      const musicPlayer = music || SILENT_LOOP_AUDIO
      const mailView = derived.mail || null
      const mailUnlocked = Boolean(mailView && mailView.unlocked)
      const [tab, setTab] = useState('island')
      const [seenMailKey, setSeenMailKey] = useState(null)
      const [pickerPlot, setPickerPlot] = useState(null)
      const [confirmEnd, setConfirmEnd] = useState(false)
      const [confirmReset, setConfirmReset] = useState(false)
      const [defaultDraft, setDefaultDraft] = useState(String(state.settings.defaultFocusMin))
      const [volumeDraft, setVolumeDraft] = useState(() => {
        const raw = Number(state.settings.ambientVolume)
        return Number.isFinite(raw) ? clamp(raw, 0, 1) : 0.35
      })
      const [musicVolumeDraft, setMusicVolumeDraft] = useState(() => resolveMusicVolume(state.settings))
      const [importCandidate, setImportCandidate] = useState(null)
      const [importErrorKey, setImportErrorKey] = useState(null)
      const [importing, setImporting] = useState(false)
      const [exportBusy, setExportBusy] = useState(false)
      const [, bumpNotifyPermission] = useState(0)
      const tabOrder = visibleTabOrder(mailUnlocked)
      const effectiveTab = effectiveTabFor(tab, mailUnlocked)
      const mailIndicator = mailTabIndicator(mailView, effectiveTab, seenMailKey)
      const panelRef = useRef(null)
      const scrollRef = useRef(null)
      const pickerRef = useRef(null)
      const importConfirmRef = useRef(null)
      const lastPanelControlRef = useRef(null)
      const wasBusyRef = useRef(false)
      const volumeTimerRef = useRef(null)
      const sentVolumeRef = useRef(0.35)
      const musicVolumeTimerRef = useRef(null)
      const sentMusicVolumeRef = useRef(MUSIC_DEFAULT_VOLUME)
      const fileInputRef = useRef(null)
      const exportingBusyRef = useRef(false)
      const session = state.session
      const mode = session?.kind || 'idle'
      const flow = isFlowSession(session)
      const remaining = remainingOf(session, now, state.lastSettledAt)
      const snapshotNow = Number.isFinite(Number(snapshot.now)) ? Number(snapshot.now) : now
      const elapsedSince = Math.max(0, now - snapshotNow)
      const liveElapsed = liveElapsedOf(session, now, snapshotNow)
      const focusedLive = focusedOf(session, now, snapshotNow)
      const rate = rateFor(snapshot)
      const earlyDiscoveryMs = Number(content.rules?.minEarlyDiscoveryMs) || 5 * 60 * 1000
      const copy = modeCopy(state, t)
      const presetMinutes = content.focusPresets || [15, 25, 50]
      const destinationOrder = content.destinationOrder || []
      const unlockedDestinations = Array.isArray(state.world.unlockedDestinations) ? state.world.unlockedDestinations : []
      const settings = state.settings || {}
      const notifyPermission = notificationPermissionState()
      const notifyStatusKey = notifyPermission === 'granted'
        ? 'notifyStatusAllowed'
        : notifyPermission === 'denied'
          ? 'notifyStatusBlocked'
          : notifyPermission === 'default'
            ? 'notifyStatusNeeded'
            : 'notifyStatusUnsupported'
      const ambientTrack = AMBIENT_TRACKS.includes(settings.ambientTrack) ? settings.ambientTrack : 'off'
      const ambientVolume = clamp(Number.isFinite(Number(settings.ambientVolume)) ? Number(settings.ambientVolume) : 0.35, 0, 1)
      const musicTrack = resolveMusicTrack(settings)
      const musicVolume = resolveMusicVolume(settings)
      const linkDsh = settings.linkDshSession === true
      sentVolumeRef.current = ambientVolume
      sentMusicVolumeRef.current = musicVolume

      // Mail is the conditional fifth tab: a state import/reset can withdraw it
      // while it is active. Fall back to the island (render already uses
      // effectiveTab) and normalise the stored tab.
      useEffect(() => {
        if (tab !== effectiveTab) setTab(effectiveTab)
      }, [tab, effectiveTab])

      // Session-local "seen" marker: only the current item (letter/keepsake)
      // counts. Being on the Mail tab marks it shown; closing the panel forgets
      // it (no persisted unread/seen state).
      useEffect(() => {
        setSeenMailKey(prev => {
          const next = mailSeenKeyAfter(prev, effectiveTab, mailView)
          return next === prev ? prev : next
        })
      }, [effectiveTab, mailView])

      useEffect(() => {
        if (!mailUnlocked) setSeenMailKey(prev => (prev === null ? prev : null))
      }, [mailUnlocked])

      useEffect(() => {
        setDefaultDraft(String(state.settings.defaultFocusMin))
      }, [state.settings.defaultFocusMin])

      // Keep the volume draft in sync when the persisted value changes, unless
      // a local drag is in flight (the timer commits it shortly after).
      useEffect(() => {
        if (volumeTimerRef.current) return
        setVolumeDraft(ambientVolume)
      }, [ambientVolume])

      useEffect(() => {
        if (musicVolumeTimerRef.current) return
        setMusicVolumeDraft(musicVolume)
      }, [musicVolume])

      useEffect(() => () => {
        if (volumeTimerRef.current) {
          clearTimeout(volumeTimerRef.current)
          volumeTimerRef.current = null
        }
        if (musicVolumeTimerRef.current) {
          clearTimeout(musicVolumeTimerRef.current)
          musicVolumeTimerRef.current = null
        }
      }, [])

      useEffect(() => {
        const node = panelRef.current
        if (!node) return undefined
        const hasModalAbove = () => Boolean(document.querySelector('.fw-backdrop'))
        const focusables = () => Array.from(node.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )).filter(element => element.getClientRects().length > 0)
        const focusPanel = () => {
          // If a modal (start sheet, report, onboarding) is layered on top, its
          // own focus management wins. Otherwise put focus into the panel.
          if (!node.isConnected || hasModalAbove()) return
          if (!node.contains(document.activeElement)) node.focus({ preventScroll: true })
        }
        const frame = requestAnimationFrame(focusPanel)
        const onFocusIn = event => {
          if (hasModalAbove() || node.contains(event.target)) return
          focusPanel()
        }
        const onKeyDown = event => {
          if (event.key !== 'Tab' || hasModalAbove()) return
          const items = focusables()
          if (items.length === 0) {
            event.preventDefault()
            node.focus({ preventScroll: true })
            return
          }
          const first = items[0]
          const last = items[items.length - 1]
          const current = document.activeElement
          if (current === node) {
            if (event.shiftKey) {
              event.preventDefault()
              last.focus()
            }
            return
          }
          if (!node.contains(current)) {
            event.preventDefault()
            ;(event.shiftKey ? last : first).focus()
          } else if (event.shiftKey && current === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && current === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('focusin', onFocusIn)
        node.addEventListener('keydown', onKeyDown)
        return () => {
          cancelAnimationFrame(frame)
          document.removeEventListener('focusin', onFocusIn)
          node.removeEventListener('keydown', onKeyDown)
        }
      }, [])

      useEffect(() => {
        if (session?.kind === 'focus' && session.pausedAt == null) setConfirmEnd(false)
      }, [session?.id, session?.pausedAt])

      // Native `disabled` on the control being activated moves focus to
      // <body> while the request is in flight. Once the request settles, put
      // focus back on that control (or the panel) so a keyboard user does not
      // lose their place after pause / resume / toggling a setting.
      useEffect(() => {
        const wasBusy = wasBusyRef.current
        wasBusyRef.current = busy
        if (!wasBusy || busy) return
        const node = panelRef.current
        if (!node || !node.isConnected || document.querySelector('.fw-backdrop')) return
        const active = document.activeElement
        if (active instanceof HTMLElement && active !== document.body && node.contains(active)) return
        const previous = lastPanelControlRef.current
        if (previous instanceof HTMLElement && previous.isConnected && !previous.disabled && node.contains(previous)) {
          previous.focus({ preventScroll: true })
          return
        }
        node.focus({ preventScroll: true })
      }, [busy])

      // The crop picker renders after the whole plot grid. When it opens for a
      // plot far above, bring it into view and move focus into its first usable
      // control so keyboard users do not have to hunt for it.
      useEffect(() => {
        if (pickerPlot == null) return undefined
        const node = pickerRef.current
        if (!node) return undefined
        let cancelled = false
        const frame = requestAnimationFrame(() => {
          if (cancelled || !node.isConnected) return
          if (typeof node.scrollIntoView === 'function') node.scrollIntoView({ block: 'nearest' })
          const target = node.querySelector('.fw-picker-option:not([disabled]):not([aria-disabled="true"])')
            || node.querySelector('.fw-picker-head button:not([disabled])')
            || node
          if (target && typeof target.focus === 'function') target.focus({ preventScroll: true })
        })
        return () => {
          cancelled = true
          cancelAnimationFrame(frame)
        }
      }, [pickerPlot])

      // Import confirmation appears inline after the file picker closes. Treat
      // it like an alert dialog: scroll it into view and move focus to it.
      useEffect(() => {
        if (!importCandidate) return undefined
        const node = importConfirmRef.current
        if (!node) return undefined
        const frame = requestAnimationFrame(() => {
          if (!node.isConnected) return
          if (typeof node.scrollIntoView === 'function') node.scrollIntoView({ block: 'nearest' })
          if (typeof node.focus === 'function') node.focus({ preventScroll: true })
        })
        return () => cancelAnimationFrame(frame)
      }, [importCandidate])

      // ---- derived data for the panel
      const plotTotal = Math.max(Number(content?.maxPlotCount) || 16, Array.isArray(state.world.plots) ? state.world.plots.length : 0, Number(state.world.plotCount) || 0)
      const plots = []
      for (let index = 0; index < plotTotal; index += 1) {
        const unlocked = index < (Number(state.world.plotCount) || 0)
        const plot = state.world.plots[index] || { cropId: null, growthMs: 0 }
        const crop = plot.cropId ? content.crops[plot.cropId] : null
        let progress = 0
        let stage = 'seed'
        let displayed = 0
        if (crop) {
          displayed = Math.min(crop.growMs, (Number(plot.growthMs) || 0) + elapsedSince * rate)
          progress = clamp(displayed / crop.growMs, 0, 1)
          stage = cropStage(plot.cropId, displayed, crop)
        }
        plots.push({
          index,
          unlocked,
          plot,
          crop,
          progress,
          stage,
          mature: crop ? progress >= 1 : false,
          emptyFocus: unlocked && !plot.crop && mode === 'focus',
        })
      }

      const upgradeSource = Array.isArray(derived.upgrades) && derived.upgrades.length > 0
        ? derived.upgrades
        : (content.upgradeOrder || []).map(id => {
          const def = content.upgrades[id] || { id, name: id, desc: '' }
          const owned = Array.isArray(state.world.purchasedUpgrades) && state.world.purchasedUpgrades.includes(id)
          return { ...def, id, owned, available: false, reason: owned ? null : 'prerequisite' }
        })
      const upgrades = upgradeSource.map(upgrade => localizedUpgradeView(content, upgrade))
      const growthUpgrades = growthUpgradeList(upgrades)
      const decoUpgrades = upgrades.filter(upgrade => upgrade.kind === 'decoration')
      const ownedGrowthUpgrades = growthUpgrades.filter(upgrade => upgrade.owned).length
      const ownedDecos = decoUpgrades.filter(upgrade => upgrade.owned).length
      const focusUpgradeBlocked = mode === 'focus' && growthUpgrades.some(upgrade => upgrade.available)
      const decorations = decorationList(upgrades)

      const focusMinutesChip = Math.round(((Number(state.world.stats?.totalFocusMs) || 0) + focusedLive) / 60000)

      // ---- history (local only; never sent anywhere)
      const historySource = Array.isArray(state.history) ? state.history : []
      const rounds = historySource
        .filter(item => item && typeof item === 'object' && (item.kind === undefined || item.kind === 'focus'))
        .slice(0, HISTORY_VIEW_LIMIT)
      const completedRounds = rounds.filter(item => item.status === 'completed').length
      const earlyRounds = rounds.length - completedRounds
      const totalFocusedMs = rounds.reduce((sum, item) => {
        const value = Number(item.focusedMs)
        return sum + (Number.isFinite(value) && value > 0 ? value : 0)
      }, 0)
      const averageMs = rounds.length ? totalFocusedMs / rounds.length : 0
      const completionRate = rounds.length ? Math.round((completedRounds / rounds.length) * 100) : 0

      // ---- handlers
      const closePicker = plotIndex => {
        setPickerPlot(null)
        requestAnimationFrame(() => {
          const panel = panelRef.current
          if (!panel || !panel.isConnected) return
          const plotButton = plotIndex != null
            ? panel.querySelector(`[data-fw="plot"][data-plot-index="${plotIndex}"]`)
            : null
          if (plotButton && !plotButton.disabled && typeof plotButton.focus === 'function') {
            plotButton.focus({ preventScroll: true })
          } else if (typeof panel.focus === 'function') {
            panel.focus({ preventScroll: true })
          }
        })
      }

      const handlePlant = async cropId => {
        if (pickerPlot == null) return
        const result = await act('plant', { plotIndex: pickerPlot, cropId })
        if (result && result.ok) closePicker(pickerPlot)
      }

      const handlePlantEmptyCrop = async cropId => {
        if (busy || mode === 'focus') return
        const plan = cropPlantingPlan(state, cropId, content)
        if (plan.affordableIndexes.length === 0) return
        for (const plotIndex of plan.affordableIndexes) {
          const result = await act('plant', { plotIndex, cropId })
          if (!result || !result.ok) break
        }
        if (typeof onDismissCropUnlock === 'function') onDismissCropUnlock()
      }

      const handleSetting = (key, value) => act('updateSettings', { patch: { [key]: value } })

      const handleNotifyChange = async next => {
        if (next) {
          const allowed = await requestNotifyPermission()
          bumpNotifyPermission(value => value + 1)
          if (!allowed) return
        }
        handleSetting('notify', next)
      }

      const handleAllowNotify = async () => {
        const allowed = await requestNotifyPermission()
        bumpNotifyPermission(value => value + 1)
        if (allowed && settings.notify !== true) handleSetting('notify', true)
      }

      const handleRecheckNotify = () => {
        bumpNotifyPermission(value => value + 1)
        if (notificationPermissionState() !== 'granted') showError({ key: 'errNotifyDenied' })
      }

      const commitDefaultDraft = () => {
        const value = Number(defaultDraft)
        if (!Number.isInteger(value) || value < content.minFocusMinutes || value > content.maxFocusMinutes) {
          showError({ key: 'defaultDurationError', params: { min: content.minFocusMinutes, max: content.maxFocusMinutes } })
          setDefaultDraft(String(state.settings.defaultFocusMin))
          return
        }
        if (value !== state.settings.defaultFocusMin) handleSetting('defaultFocusMin', value)
      }

      const handleTrack = async nextTrack => {
        if (!AMBIENT_TRACKS.includes(nextTrack) || nextTrack === ambientTrack) return
        if (nextTrack === 'off') ambient.stop()
        else if (ambient.playing || ambient.pending) ambient.play(nextTrack)
        const result = await handleSetting('ambientTrack', nextTrack)
        if (result && result.ok === false) ambient.stop()
      }

      const commitVolume = nextValue => {
        if (volumeTimerRef.current) {
          clearTimeout(volumeTimerRef.current)
          volumeTimerRef.current = null
        }
        const rounded = Math.round(clamp(nextValue, 0, 1) * 100) / 100
        if (Math.abs(rounded - sentVolumeRef.current) < 0.0001) return
        sentVolumeRef.current = rounded
        handleSetting('ambientVolume', rounded)
      }

      const handleVolumeChange = event => {
        const next = clamp(Number(event.target.value), 0, 1)
        setVolumeDraft(next)
        ambient.setVolume(next)
        if (volumeTimerRef.current) clearTimeout(volumeTimerRef.current)
        volumeTimerRef.current = setTimeout(() => {
          volumeTimerRef.current = null
          commitVolume(next)
        }, 350)
      }

      const flushVolume = () => {
        if (volumeTimerRef.current) commitVolume(volumeDraft)
      }

      const handleMusicTrack = async nextTrack => {
        if (!MUSIC_TRACKS.includes(nextTrack) || nextTrack === musicTrack) return
        if (nextTrack === 'off') musicPlayer.stop()
        else if (musicPlayer.playing || musicPlayer.pending) musicPlayer.play(nextTrack)
        const result = await handleSetting('musicTrack', nextTrack)
        if (result && result.ok === false) musicPlayer.stop()
      }

      const commitMusicVolume = nextValue => {
        if (musicVolumeTimerRef.current) {
          clearTimeout(musicVolumeTimerRef.current)
          musicVolumeTimerRef.current = null
        }
        const rounded = Math.round(clamp(nextValue, 0, 1) * 100) / 100
        if (Math.abs(rounded - sentMusicVolumeRef.current) < 0.0001) return
        sentMusicVolumeRef.current = rounded
        handleSetting('musicVolume', rounded)
      }

      const handleMusicVolumeChange = event => {
        const next = clamp(Number(event.target.value), 0, 1)
        setMusicVolumeDraft(next)
        musicPlayer.setVolume(next)
        if (musicVolumeTimerRef.current) clearTimeout(musicVolumeTimerRef.current)
        musicVolumeTimerRef.current = setTimeout(() => {
          musicVolumeTimerRef.current = null
          commitMusicVolume(next)
        }, 350)
      }

      const flushMusicVolume = () => {
        if (musicVolumeTimerRef.current) commitMusicVolume(musicVolumeDraft)
      }

      const openFilePicker = () => {
        setImportErrorKey(null)
        const input = fileInputRef.current
        if (!input) return
        try { input.value = '' } catch { /* ignore */ }
        input.click()
      }

      const handleFileChosen = async event => {
        const input = event.target
        const file = input && input.files ? input.files[0] : null
        if (input) {
          try { input.value = '' } catch { /* ignore */ }
        }
        setImportErrorKey(null)
        if (!file) return
        if (Number(file.size) > MAX_IMPORT_BYTES) {
          setImportCandidate(null)
          setImportErrorKey('importTooLarge')
          return
        }
        if (Number(file.size) === 0) {
          setImportCandidate(null)
          setImportErrorKey('importEmpty')
          return
        }
        try {
          const text = await readFileText(file)
          const parsed = validateImportText(text)
          if (!parsed.ok) {
            setImportCandidate(null)
            setImportErrorKey(parsed.key)
            return
          }
          setImportCandidate({ fileName: String(file.name || 'focus-world-save.json'), envelope: parsed.envelope })
        } catch {
          setImportCandidate(null)
          setImportErrorKey('importReadError')
        }
      }

      const confirmImport = async () => {
        if (!importCandidate || importing) return
        setImporting(true)
        const result = await onImport(importCandidate.envelope)
        // On success the parent closes the panel and shows the success toast.
        if (!result || !result.ok) setImporting(false)
      }

      const cancelImport = () => {
        if (importing) return
        setImportCandidate(null)
        setImportErrorKey(null)
        requestAnimationFrame(() => {
          const trigger = panelRef.current && panelRef.current.querySelector('[data-fw="import-open"]')
          if (trigger && trigger.isConnected && typeof trigger.focus === 'function') {
            trigger.focus({ preventScroll: true })
          }
        })
      }

      // Escape cancels this inline confirmation (and is swallowed while the
      // import is running) before the panel-level close handler can fire.
      useEffect(() => {
        if (!importCandidate) return undefined
        const onKeyDown = event => {
          if (event.key !== 'Escape') return
          const box = importConfirmRef.current
          const owner = box && box.closest('.fw-backdrop')
          // A higher-layer modal (report/start sheet) gets Escape first.
          if (!owner || owner !== Array.from(document.querySelectorAll('.fw-backdrop')).pop()) return
          event.preventDefault()
          event.stopPropagation()
          if (!importing) cancelImport()
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
      }, [importCandidate, importing, cancelImport])

      const handleExportClick = async () => {
        if (exportBusy || exportingBusyRef.current) return
        exportingBusyRef.current = true
        setExportBusy(true)
        try {
          await onExport()
        } finally {
          exportingBusyRef.current = false
          setExportBusy(false)
        }
      }

      const resetPanelScroll = () => {
        const node = scrollRef.current
        if (node) node.scrollTop = 0
      }

      const moveTab = (nextId, focus) => {
        if (tabOrder.indexOf(nextId) < 0) return
        setTab(nextId)
        resetPanelScroll()
        requestAnimationFrame(() => {
          resetPanelScroll()
          if (focus) {
            const element = document.getElementById(`fw-tab-${nextId}`)
            if (element instanceof HTMLElement) element.focus({ preventScroll: true })
          }
        })
      }

      const tabLabels = {
        island: t('tabIsland'),
        journal: t('tabJournal'),
        mail: t('tabMail'),
        stats: t('tabStats'),
        settings: t('tabSettings'),
      }
      const onTabKeyDown = (event, id) => {
        const nextId = nextTabId(tabOrder, id, event.key)
        if (!nextId) return
        event.preventDefault()
        moveTab(nextId, true)
      }

      // A successful route purchase reveals the new region page. Only a
      // destination upgrade whose destination definition carries a valid art
      // opens a page; old routes, failed purchases and plot unlocks never do.
      // It only runs from this click handler, never from load/import/reset.
      // N1-A: if this purchase would leave next round's auto-seeding short,
      // ask the Overlay to show the seed-money preview before buying. The rules
      // and the Host action are unchanged; direct purchases stay one click.
      const buyUpgrade = async (upgrade, trigger) => {
        if (!upgrade) return
        const seedPreview = derived.upgradeSeedPreviews?.[upgrade.id]
        if (needsSeedPurchaseConfirm(seedPreview) && typeof onOpenUpgradeConfirm === 'function') {
          onOpenUpgradeConfirm(upgrade.id, trigger)
          return
        }
        const result = await act('buyUpgrade', { upgradeId: upgrade.id })
        if (!result || result.ok !== true) return
        if (typeof onUpgradePurchased === 'function') {
          onUpgradePurchased(upgrade)
          return
        }
        const destinationId = regionUpgradeTarget(upgrade, content)
        if (destinationId && typeof onOpenRegion === 'function') onOpenRegion(destinationId)
      }

      const renderUpgrade = upgrade => {
        const isDeco = upgrade.kind === 'decoration'
        const isCrop = upgrade.kind === 'crop'
        const thumb = isDeco ? decorationAsset(upgrade.id) : null
        const { meta, extraMeta, lockedText } = upgradeRequirementCopy(upgrade, state, t, content)
        const focusBlocked = upgrade.available && mode === 'focus'
        const benefit = !upgrade.owned && isCrop ? upgradeBenefitCopy(upgrade, t, content) : ''
        const cropPlan = upgrade.owned && isCrop ? cropPlantingPlan(state, upgrade.cropId, content) : null
        const showPlant = Boolean(cropPlan && cropPlan.emptyCount > 0)
        const plantBlocked = busy || mode === 'focus' || !cropPlan?.affordable
        const ownedCropMeta = cropPlan && cropPlan.emptyCount > 0
          ? (cropPlan.affordable
            ? t('plantToEmptyMeta', { count: cropPlan.count, cost: cropPlan.cost })
            : t('plantToEmptyPoor'))
          : null
        const hasUnlockNotice = Boolean(
          upgrade.owned
          && isCrop
          && cropUnlockNotice
          && cropUnlockNotice.upgradeId === upgrade.id,
        )
        const cropName = content.crops?.[upgrade.cropId]?.name || upgrade.name
        const row = h(
          'div',
          { key: upgrade.id, className: cx('fw-upgrade', upgrade.owned && 'is-owned'), 'data-fw': `upgrade-row-${upgrade.id}` },
          thumb ? h(Art, { name: thumb, alt: '', className: 'fw-upgrade-thumb' }) : null,
          h(
            'div',
            { className: 'fw-upgrade-copy' },
            h(
              'div',
              { className: 'fw-upgrade-title' },
              upgrade.name,
              upgrade.owned
                ? h('span', { className: 'fw-owned-mark' }, h(Icon, { name: 'check', size: 12 }), isDeco ? t('decoOwned') : t('upgradeOwned'))
                : null,
            ),
            h('div', { className: 'fw-upgrade-desc' }, upgrade.desc),
            benefit ? h('div', { className: 'fw-upgrade-benefit', 'data-fw': `upgrade-benefit-${upgrade.id}` }, benefit) : null,
            !upgrade.owned ? h('div', { className: 'fw-upgrade-meta' }, meta) : null,
            !upgrade.owned && extraMeta ? h('div', { className: 'fw-upgrade-meta fw-upgrade-meta-extra' }, extraMeta) : null,
            upgrade.owned && isCrop && ownedCropMeta
              ? h('div', { className: 'fw-upgrade-meta fw-upgrade-crop-meta', 'data-fw': `upgrade-crop-meta-${upgrade.id}` }, ownedCropMeta)
              : null,
          ),
          h(
            'div',
            { className: 'fw-upgrade-action' },
            upgrade.owned
              ? (showPlant
                ? h(Button, {
                  variant: 'secondary',
                  size: 'sm',
                  onClick: () => handlePlantEmptyCrop(upgrade.cropId),
                  disabled: plantBlocked,
                  title: mode === 'focus'
                    ? t('plotTapHintFocus')
                    : (cropPlan.affordable
                      ? t('plantToEmptyAria', { count: cropPlan.count, crop: cropName, cost: cropPlan.cost })
                      : t('plantToEmptyPoor')),
                  'aria-label': mode === 'focus'
                    ? t('plotTapHintFocus')
                    : (cropPlan.affordable
                      ? t('plantToEmptyAria', { count: cropPlan.count, crop: cropName, cost: cropPlan.cost })
                      : t('plantToEmptyPoor')),
                  'data-fw': `plant-crop-${upgrade.cropId}`,
                }, t('plantToEmpty'))
                : h(Icon, { name: 'check', size: 18 }))
              : upgrade.available
                ? h(Button, {
                  variant: 'secondary',
                  size: 'sm',
                  onClick: event => buyUpgrade(upgrade, event && event.currentTarget),
                  disabled: busy || focusBlocked,
                  title: focusBlocked ? t('upgradeFocusNote') : undefined,
                  'aria-describedby': focusBlocked ? 'fw-upgrade-focus-note' : undefined,
                  'data-fw': `upgrade-${upgrade.id}`,
                }, isDeco ? t('placeCost', { cost: upgrade.costGold }) : t('unlockCost', { cost: upgrade.costGold }))
                : h('span', { className: 'fw-upgrade-locked' }, lockedText),
          ),
        )
        if (!hasUnlockNotice) return row
        return h(
          React.Fragment,
          { key: upgrade.id },
          row,
          h(
            'div',
            { className: 'fw-crop-unlock-notice', 'data-fw': 'crop-unlock-notice', 'data-crop-id': upgrade.cropId },
            h(
              'div',
              { className: 'fw-crop-unlock-text', role: 'status', 'aria-live': 'polite' },
              t('cropUnlockNotice', { name: cropName }),
            ),
            content.crops?.[upgrade.cropId]?.rarity === 'rare'
              ? h('div', { className: 'fw-crop-unlock-rare' }, t('cropUnlockNoticeRare'))
              : null,
            h(
              'div',
              { className: 'fw-crop-unlock-actions' },
              h(Button, {
                variant: 'quiet',
                size: 'sm',
                onClick: typeof onDismissCropUnlock === 'function' ? onDismissCropUnlock : undefined,
                'data-fw': 'crop-unlock-dismiss',
              }, t('cropUnlockNoticeDismiss')),
            ),
          ),
        )
      }

      const statCard = (key, label, value) => h(
        'div',
        { key, className: 'fw-stat-card', 'data-fw': `stat-${key}` },
        h('div', { className: 'fw-stat-label' }, label),
        h('div', { className: 'fw-stat-value' }, value),
      )

      const renderRound = (record, index) => {
        const flowRound = isFlowRecord(record)
        const completed = record.status === 'completed'
        const actualMs = Number(record.focusedMs)
        const hasDuration = Number.isFinite(actualMs) && actualMs >= 0
        const destination = destinationName(content, record.destinationId, typeof record.destinationName === 'string' ? record.destinationName : '', t)
        const statusLabel = completed ? t('roundStatusCompleted') : (flowRound ? t('roundStatusFlowEarly') : t('roundStatusEarly'))
        const modeLabel = flowRound ? t('roundModeFlow') : t('roundModeFixed')
        const label = typeof record.label === 'string' ? record.label.trim() : ''
        const finds = Array.isArray(record.discoveries)
          ? record.discoveries.map(item => localizedDiscovery(content, item)).filter(Boolean)
          : []
        const newTitles = finds.filter(item => item.isNew).map(item => item.title).filter(Boolean)
        const repeatTitles = finds.filter(item => !item.isNew).map(item => item.title).filter(Boolean)
        const harvestGold = Number(record.harvestGold) || (Array.isArray(record.harvest)
          ? record.harvest.reduce((sum, part) => sum + (Number(part?.gold) || 0), 0)
          : 0)
        const separator = lang === 'zh' ? '、' : ', '
        const summary = []
        if (harvestGold > 0) summary.push(h(Pill, { key: 'harvest', tone: 'warm' }, t('statsHarvestGold', { gold: harvestGold })))
        if (newTitles.length > 0) summary.push(h(Pill, { key: 'new', tone: 'success' }, t('statsNewFinds', { n: newTitles.length })))
        if (repeatTitles.length > 0) summary.push(h(Pill, { key: 'repeat', tone: 'default' }, t('statsDupeFinds', { n: repeatTitles.length })))
        const endedAt = Number(record.endedAt)
        const startedAt = Number(record.startedAt)
        const when = Number.isFinite(endedAt) && endedAt > 0 ? endedAt : startedAt
        return h(
          'li',
          { key: record.id || `round-${index}`, className: 'fw-round', 'data-fw': 'stats-round' },
          h(
            'div',
            { className: 'fw-round-head' },
            h('span', { className: 'fw-round-time' }, formatDateTime(when, lang)),
            h('span', { className: 'fw-round-duration' }, hasDuration ? fmtDuration(actualMs, t) : '—'),
          ),
          h(
            'div',
            { className: 'fw-round-meta' },
            h(Pill, { tone: completed ? 'success' : 'warm' }, statusLabel),
            h(Pill, { tone: 'default' }, modeLabel),
            h('span', { className: 'fw-round-dest' }, destination),
          ),
          label ? h('div', { className: 'fw-round-label' }, t('statsLabel', { label })) : null,
          summary.length > 0
            ? h('div', { className: 'fw-round-summary' }, summary)
            : h('div', { className: 'fw-round-summary' }, t('statsNoRewards')),
          newTitles.length > 0 ? h('div', { className: 'fw-round-finds' }, t('statsNewList', { titles: newTitles.join(separator) })) : null,
          repeatTitles.length > 0 ? h('div', { className: 'fw-round-finds' }, t('statsRepeatList', { titles: repeatTitles.join(separator) })) : null,
        )
      }

      const ambientTrackLabel = track => t(AMBIENT_LABEL_KEYS[track] || 'ambientOff')
      let ambientStatus = t('ambientOffState')
      let ambientDotClass = ''
      if (ambient.pending) {
        ambientStatus = t('ambientStarting', { track: ambientTrackLabel(ambient.pending) })
        ambientDotClass = 'is-pending'
      } else if (ambient.playing) {
        ambientStatus = t('ambientPlaying', { track: ambientTrackLabel(ambient.playing) })
        ambientDotClass = 'is-playing'
      } else if (ambientTrack !== 'off') {
        ambientStatus = t('ambientStopped', { track: ambientTrackLabel(ambientTrack) })
      }
      const playUnavailable = ambientTrack === 'off'
        || ambient.pending === ambientTrack
        || ambient.playing === ambientTrack
      const stopUnavailable = !ambient.playing && !ambient.pending

      const musicTrackLabel = track => t(MUSIC_LABEL_KEYS[track] || 'musicOff')
      let musicStatus = t('musicOffState')
      let musicDotClass = ''
      if (musicPlayer.pending) {
        musicStatus = t('musicStarting', { track: musicTrackLabel(musicPlayer.pending) })
        musicDotClass = 'is-pending'
      } else if (musicPlayer.playing) {
        musicStatus = t('musicPlaying', { track: musicTrackLabel(musicPlayer.playing) })
        musicDotClass = 'is-playing'
      } else if (musicTrack !== 'off') {
        musicStatus = t('musicStopped', { track: musicTrackLabel(musicTrack) })
      }
      const musicPlayUnavailable = musicTrack === 'off'
        || musicPlayer.pending === musicTrack
        || musicPlayer.playing === musicTrack
      const musicStopUnavailable = !musicPlayer.playing && !musicPlayer.pending

      const capsuleCorners = [
        { id: 'br', labelKey: 'capsuleCornerBR' },
        { id: 'bl', labelKey: 'capsuleCornerBL' },
      ]


      const helperAsset = mode === 'focus' && session?.pausedAt == null
        ? 'helper-work.svg'
        : mode === 'break' || (mode === 'focus' && session?.pausedAt != null)
          ? 'helper-rest.svg'
          : 'helper-idle.svg'
      const whalePose = whaleScenePose(session, {
        season: seasonInfo?.season,
        weather: seasonInfo?.weather,
        time: timeOfDay,
        enabled: seasonEffects,
      })
      const whaleAsset = WHALE_ASSETS[whalePose]
      const statusLabel = mode === 'focus'
        ? (session?.pausedAt != null ? t('statusPaused') : t('statusFocusing'))
        : mode === 'break'
          ? t('statusBreak')
          : t('statusIdle')
      const startPreview = derived.startPreview || { enabled: false, count: 0, plantings: [], skipped: [], rareFallbacks: [], costGold: 0 }
      const skippedPreviewCount = Array.isArray(startPreview.skipped) ? startPreview.skipped.length : 0
      const rareFallbackCount = Array.isArray(startPreview.rareFallbacks) ? startPreview.rareFallbacks.length : 0
      const seedCropsText = startPreview.enabled && startPreview.count > 0
        ? formatSeedCrops(startPreview.plantings, content, t, lang)
        : ''
      const fieldsCopy = startPreview.enabled
        ? startPreview.count > 0
          ? [
              t('fieldsAuto', { crops: seedCropsText, cost: startPreview.costGold }),
              ...(skippedPreviewCount > 0 ? [t('planSkipped', { count: skippedPreviewCount })] : []),
              ...(rareFallbackCount > 0 ? [t('fieldsRareFallback')] : []),
            ].join(' ')
          : (skippedPreviewCount > 0 ? t('fieldsPartial') : (rareFallbackCount > 0 ? t('fieldsRareFallback') : t('fieldsAllPlanted')))
        : t('fieldsOff')
      const destinationNow = mode === 'focus' ? destinationName(content, session.destinationId, '', t) : ''
      const seasonLabel = t(SEASON_LABEL_KEYS[seasonInfo?.season] || 'seasonSpring')
      const weatherLabel = t(WEATHER_LABEL_KEYS[seasonInfo?.weather] || 'weatherClear')
      const tabItems = tabAriaState(effectiveTab, mailUnlocked, mailIndicator)
      const scenePlan = sceneLayerPlan({
        season: seasonInfo?.season,
        weather: seasonInfo?.weather,
        time: timeOfDay,
        enabled: seasonEffects,
        lanternOwned: decorations.some(deco => deco.id === 'deco-lantern'),
      })
      const plotSeasonName = plotSeasonDecal(seasonInfo?.season, seasonEffects)

      return h(
        'section',
        {
          ref: panelRef,
          tabIndex: -1,
          className: 'fw-panel',
          role: 'dialog',
          'aria-modal': 'true',
          'data-fw': 'panel',
          'aria-label': t('appName'),
          onClickCapture: event => {
            const target = event.target instanceof Element
              ? event.target.closest('button, [role="switch"], input, select, textarea')
              : null
            if (target) lastPanelControlRef.current = target
          },
        },
        h(
          'div',
          { className: 'fw-panel-top' },
          h(
            'div',
            { className: 'fw-scene', 'data-fw': 'scene' },
            scenePlan.mode === 'layered'
              ? h(SeasonLayer, { plan: scenePlan, seasonInfo, timeOfDay, t })
              : h(Art, { name: 'island.svg', alt: '', className: 'fw-scene-img' }),
            decorations.map(deco => h(Art, {
              key: deco.id,
              name: deco.asset,
              alt: '',
              className: cx('fw-deco', `fw-deco--${deco.id.replace(/^deco-/, '')}`),
              'data-fw': deco.id,
            })),
            h(Art, {
              name: whaleAsset,
              alt: t(whaleAltKey(whalePose)),
              className: cx('fw-whale', `is-${whalePose}`),
              'data-fw': 'whale',
              'data-whale-pose': whalePose,
            }),
            h(Art, { name: helperAsset, alt: '', className: 'fw-helper' }),
            h('div', { className: 'fw-helper-role', 'data-fw': 'helper-role', title: t('helperRoleLabel') }, t('helperRoleLabel')),
            h(
              'div',
              { className: 'fw-scene-title' },
              h(Art, { name: 'leaf.svg', alt: '', className: 'fw-scene-title-icon' }),
              t('appName'),
            ),
            seasonEffects
              ? h('div', { className: 'fw-season-chip', 'data-fw': 'season-label', 'aria-hidden': 'true' }, t('seasonWeather', { season: seasonLabel, weather: weatherLabel }))
              : null,
            h('div', { className: 'fw-scene-status', 'data-fw': 'scene-status' }, statusLabel),
            h(IconButton, { icon: 'close', label: t('closePanelAria'), className: 'fw-panel-close', onClick: onClose }),
          ),
          h(
            'div',
            { className: 'fw-resource-row' },
            h('span', { className: 'fw-chip', 'data-fw': 'chip-coins' }, h(Art, { name: 'coin.svg', alt: '' }), t('chipCoins', { coins: state.world.coins })),
            h('span', { className: 'fw-chip', 'data-fw': 'chip-focus' }, h(Art, { name: 'leaf.svg', alt: '' }), t('chipFocusMin', { minutes: Math.max(0, focusMinutesChip) })),
            h('span', { className: 'fw-chip', role: 'img', 'data-fw': 'chip-found', 'aria-label': t('chipFoundAria', { found: derived.uniqueDiscoveries ?? 0 }) }, h(Art, { name: 'compass.svg', alt: '' }), t('chipFound', { found: derived.uniqueDiscoveries ?? 0 })),
            h('span', { className: 'fw-chip fw-chip--mode', 'data-fw': 'chip-mode' }, copy.short),
          ),
        ),
        h(
          'div',
          { className: 'fw-panel-scroll', ref: scrollRef },
          h(
            'div',
            { className: 'fw-panel-sticky', 'data-fw': 'panel-sticky' },
          h(
            'div',
            { className: 'fw-focusbar', 'data-fw': 'focusbar' },
            h(
              'div',
              { className: 'fw-focusbar-main' },
              h('div', { className: 'fw-focusbar-kicker', 'data-fw': 'focusbar-kicker' }, copy.kicker),
              mode === 'idle'
                ? h('div', { className: 'fw-focusbar-title' }, copy.title)
                : h(
                  React.Fragment,
                  null,
                  h(
                    'div',
                    {
                      className: 'fw-focusbar-time',
                      'data-fw': 'focusbar-time',
                      'aria-label': mode === 'focus'
                        ? (flow ? t('elapsedAria', { time: fmtElapsed(liveElapsed) }) : t('remainingAria', { time: fmtClock(remaining) }))
                        : t('remainingAria', { time: fmtClock(remaining) }),
                    },
                    mode === 'focus' ? (flow ? fmtElapsed(liveElapsed) : fmtClock(remaining)) : fmtClock(remaining),
                  ),
                  h(
                    'div',
                    { className: 'fw-focusbar-sub' },
                    mode === 'focus'
                      ? `${session.label ? `${session.label} · ` : ''}${destinationNow}`
                      : t('breakSub'),
                  ),
                ),
            ),
            h(
              'div',
              { className: 'fw-focusbar-actions' },
              mode === 'idle'
                ? h(Button, { variant: 'primary', size: 'md', onClick: onOpenStart, disabled: busy, 'data-fw': 'open-start' }, t('startFocus'))
                : mode === 'focus'
                  ? h(
                    React.Fragment,
                    null,
                    h(
                      'div',
                      { className: 'fw-focusbar-row' },
                      session.pausedAt != null
                        ? h(Button, { variant: 'secondary', size: 'sm', onClick: () => act('resumeFocus'), disabled: busy, 'data-fw': 'resume-focus' }, t('resumeButton'))
                        : h(Button, { variant: 'secondary', size: 'sm', onClick: () => act('pauseFocus'), disabled: busy, 'data-fw': 'pause-focus' }, t('pauseButton')),
                      h(
                        Button,
                        {
                          variant: 'ghost',
                          size: 'sm',
                          onClick: () => setConfirmEnd(value => !value),
                          disabled: busy,
                          'aria-expanded': confirmEnd ? 'true' : 'false',
                          'data-fw': 'end-focus-open',
                        },
                        confirmEnd ? t('cancelEnd') : (flow ? t('endFlow') : t('endEarly')),
                      ),
                    ),
                    confirmEnd
                      ? h(
                        'div',
                        { className: 'fw-focusbar-row' },
                        h(
                          'span',
                          { className: 'fw-focusbar-confirm', 'data-fw': 'end-focus-copy' },
                          focusedLive < earlyDiscoveryMs
                            ? t('confirmEndUnderFive', { duration: fmtDuration(focusedLive, t) })
                            : t('confirmEndDuration', { duration: fmtDuration(focusedLive, t) }),
                        ),
                        h(
                          Button,
                          {
                            variant: 'danger',
                            size: 'sm',
                            onClick: () => { setConfirmEnd(false); act('endFocusEarly') },
                            disabled: busy,
                            'aria-label': flow ? t('endFlowConfirmAria') : t('endConfirmAria'),
                            'data-fw': 'end-focus-confirm',
                          },
                          flow ? t('endFlowConfirmButton') : t('endConfirmButton'),
                        ),
                      )
                      : null,
                  )
                  : h(Button, { variant: 'ghost', size: 'sm', onClick: () => act('skipBreak'), disabled: busy, 'data-fw': 'skip-break' }, t('skipBreak')),
            ),
          ),
          h(
            'div',
            { className: 'fw-tabs', role: 'tablist', 'aria-label': t('panelTabsAria') },
            tabItems.map(item => h(
              'button',
              {
                key: item.id,
                id: `fw-tab-${item.id}`,
                type: 'button',
                role: 'tab',
                'aria-selected': item.active,
                'aria-controls': item.controls || undefined,
                'aria-label': item.ariaKey ? t(item.ariaKey) : undefined,
                tabIndex: item.tabIndex,
                className: cx('fw-tab', item.active && 'is-active'),
                onClick: () => moveTab(item.id, false),
                onKeyDown: event => onTabKeyDown(event, item.id),
                'data-fw': `tab-${item.id}`,
              },
              tabLabels[item.id],
              item.dot ? h('span', { className: 'fw-tab-dot', 'aria-hidden': 'true', 'data-fw': 'mail-tab-dot' }) : null,
            )),
          ),
          ),
          h(
            'div',
            {
              id: `fw-tabpanel-${effectiveTab}`,
              role: 'tabpanel',
              'aria-labelledby': `fw-tab-${effectiveTab}`,
              className: 'fw-tabpanel',
              tabIndex: 0,
              'data-fw': `tabpanel-${effectiveTab}`,
            },
            effectiveTab === 'island'
              ? h(
                React.Fragment,
                null,
                h(
                  'div',
                  { className: 'fw-section-head' },
                  h('div', { className: 'fw-section-title' }, t('fieldsTitle')),
                  h('div', { className: 'fw-section-hint' }, session?.kind === 'focus' ? (session?.pausedAt != null ? t('fieldsHintPaused') : t('fieldsHintFocus')) : t('fieldsHintIdle')),
                ),
                h('p', { className: 'fw-section-copy' }, fieldsCopy),
                h('p', { className: 'fw-section-copy fw-fields-growth', 'data-fw': 'fields-growth-hint' }, t('fieldsGrowthHint')),
                h(
                  'div',
                  { className: 'fw-plots', 'data-season': plotSeasonName ? seasonInfo?.season : undefined },
                  plots.map(plot => {
                    const locked = !plot.unlocked
                    const boardUpgrade = locked ? plotUpgradeForIndex(upgrades, plot.index) : null
                    const boardCopy = locked ? plotBoardCopy(boardUpgrade, plot.index, t) : null
                    const board = Boolean(locked && boardUpgrade)
                    return h(
                      'button',
                      {
                        key: plot.index,
                        type: 'button',
                        className: cx(
                          'fw-plot',
                          locked && 'is-locked',
                          board && 'is-board',
                          plot.crop && 'is-planted',
                          !plot.crop && plot.unlocked && 'is-empty',
                          pickerPlot === plot.index && 'is-selected',
                        ),
                        disabled: locked ? (busy || !boardUpgrade) : (busy || Boolean(plot.crop) || mode === 'focus'),
                        onClick: event => {
                          if (locked) {
                            if (!boardUpgrade || busy) return
                            setPickerPlot(null)
                            if (typeof onOpenPlotUnlock === 'function') {
                              onOpenPlotUnlock(boardUpgrade.id, plot.index, event.currentTarget)
                            }
                            return
                          }
                          setPickerPlot(pickerPlot === plot.index ? null : plot.index)
                        },
                        title: locked
                          ? boardCopy.title
                          : plot.crop
                            ? plot.crop.name
                            : plot.emptyFocus ? t('plotTapHintFocus') : t('plotTapTitle'),
                        'aria-label': locked
                          ? boardCopy.aria
                          : plot.crop
                            ? t('plotAriaCrop', { index: plot.index + 1, crop: plot.crop.name, percent: Math.round(plot.progress * 100) })
                            : plot.emptyFocus
                              ? t('plotAriaEmptyFocus', { index: plot.index + 1 })
                              : t('plotAriaEmpty', { index: plot.index + 1 }),
                        'data-fw': 'plot',
                        'data-plot-index': plot.index,
                        'data-locked': locked ? 'true' : undefined,
                      },
                      locked && board
                        ? null
                        : h(Art, { name: 'plot-empty.svg', alt: '', className: 'fw-plot-bg' }),
                      h(PlotSeasonDecal, { season: seasonInfo?.season, enabled: seasonEffects, locked }),
                      plot.crop ? h(Art, { name: cropArt(plot.plot.cropId, plot.stage), alt: '', className: 'fw-plot-art' }) : null,
                      locked && board
                        ? h(
                          React.Fragment,
                          null,
                          h(
                            'span',
                            { className: 'fw-plot-board', 'data-fw': 'plot-board', 'aria-hidden': 'true' },
                            h(
                              'span',
                              { className: 'fw-plot-board-face' },
                              h(Art, { name: 'coin.svg', alt: '', className: 'fw-plot-board-coin' }),
                              h('span', { className: 'fw-plot-board-cost' }, String(Number.isFinite(Number(boardUpgrade.costGold)) ? Number(boardUpgrade.costGold) : 0)),
                            ),
                            h('span', { className: 'fw-plot-board-post' }),
                          ),
                          h(
                            'div',
                            { className: 'fw-plot-info' },
                            h('div', { className: 'fw-plot-name' }, boardCopy.label),
                            h('div', { className: 'fw-plot-meta' }, boardCopy.hint),
                          ),
                        )
                        : locked
                          ? h('div', { className: 'fw-plot-lock' }, h(Icon, { name: 'lock', size: 18 }), t('plotLocked'))
                          : h(
                            React.Fragment,
                            null,
                            h(
                              'div',
                              { className: 'fw-plot-info' },
                              h('div', { className: 'fw-plot-name' }, plot.crop ? plot.crop.name : t('plotEmpty')),
                              h('div', { className: 'fw-plot-meta' }, plot.crop
                                ? plot.mature
                                  ? t('plotMature')
                                  : t('plotGrowing', { percent: Math.round(plot.progress * 100) })
                                : plot.emptyFocus ? t('plotTapHintFocus') : t('plotTapHint')),
                            ),
                            plot.crop
                              ? h('div', { className: 'fw-plot-progress' }, h('div', { className: 'fw-plot-progress-fill', style: { width: `${Math.round(plot.progress * 100)}%` } }))
                              : null,
                          ),
                    )
                  }),
                ),
                pickerPlot != null
                  ? h(
                    'div',
                    {
                      ref: pickerRef,
                      className: 'fw-picker',
                      role: 'group',
                      tabIndex: -1,
                      'aria-label': t('pickerTitle', { index: pickerPlot + 1 }),
                      'data-fw': 'picker',
                    },
                    h(
                      'div',
                      { className: 'fw-picker-head' },
                      h('span', { className: 'fw-picker-title' }, t('pickerTitle', { index: pickerPlot + 1 })),
                      h(Button, { variant: 'quiet', size: 'sm', onClick: () => closePicker(pickerPlot) }, t('cancel')),
                    ),
                    (() => {
                      const unlockedCropIds = Array.isArray(state.world.unlockedCrops) ? state.world.unlockedCrops : []
                      const hasRareUnlocked = unlockedCropIds.some(id => content.crops?.[id]?.rarity === 'rare')
                      return hasRareUnlocked && state.settings.autoSeedRare !== true
                        ? h('div', { className: 'fw-picker-hint', 'data-fw': 'picker-rare-hint' }, t('pickerRareHint'))
                        : null
                    })(),
                    h(
                      'div',
                      { className: 'fw-picker-options' },
                      (content.cropOrder || []).filter(cropId => Array.isArray(state.world.unlockedCrops) && state.world.unlockedCrops.includes(cropId)).map(cropId => {
                        const crop = content.crops[cropId]
                        if (!crop) return null
                        const affordable = state.world.coins >= crop.seedCost
                        const poor = !affordable
                        return h(
                          'button',
                          {
                            key: cropId,
                            type: 'button',
                            className: cx('fw-picker-option', poor && 'is-poor'),
                            disabled: busy,
                            'aria-disabled': poor ? 'true' : undefined,
                            onClick: () => { if (!poor && !busy) handlePlant(cropId) },
                            title: affordable ? t('pickTitle', { cost: crop.seedCost, name: crop.name }) : t('pickTitlePoor', { cost: crop.seedCost }),
                            'data-fw': `pick-${cropId}`,
                          },
                          h(Art, { name: cropArt(cropId, 'young'), alt: '' }),
                          crop.name,
                          crop.rarity === 'rare' ? h('span', { className: 'fw-picker-rare' }, t('rarityRare')) : null,
                          h('span', { className: 'fw-picker-cost' }, t('coinsAmount', { coins: crop.seedCost })),
                          poor ? h('span', { className: 'fw-picker-poor' }, t('pickPoorTag')) : null,
                        )
                      }),
                    ),
                  )
                  : null,
                h(
                  'div',
                  { className: 'fw-section-head' },
                  h('div', { className: 'fw-section-title' }, t('upgradesTitle')),
                  h('div', { className: 'fw-section-hint' }, t('upgradesOwned', { owned: ownedGrowthUpgrades, total: growthUpgrades.length })),
                ),
                focusUpgradeBlocked
                  ? h(
                    'div',
                    {
                      id: 'fw-upgrade-focus-note',
                      className: 'fw-upgrade-focus-note',
                      'data-fw': 'upgrade-focus-note',
                    },
                    t('upgradeFocusNote'),
                  )
                  : null,
                h(
                  'div',
                  { className: 'fw-upgrades', 'data-fw': 'growth-upgrades' },
                  growthUpgrades.map(renderUpgrade),
                ),
                decoUpgrades.length > 0
                  ? h(
                    React.Fragment,
                    null,
                    h(
                      'div',
                      { className: 'fw-section-head fw-subhead' },
                      h('div', { className: 'fw-section-title' }, t('decoTitle')),
                      h('div', { className: 'fw-section-hint' }, t('decoOwnedCount', { owned: ownedDecos, total: decoUpgrades.length })),
                    ),
                    h(
                      'div',
                      { className: 'fw-upgrades', 'data-fw': 'deco-upgrades' },
                      decoUpgrades.map(renderUpgrade),
                    ),
                  )
                  : null,
              )
              : null,
            effectiveTab === 'journal'
              ? h(
                React.Fragment,
                null,
                h('p', { className: 'fw-section-copy' }, t('journalIntro')),
                destinationOrder.map(destinationId => {
                  const destination = content.destinations[destinationId] || { name: destinationId, blurb: '' }
                  const unlocked = unlockedDestinations.includes(destinationId)
                  const items = content.discoveries.filter(item => item.destinationId === destinationId)
                  const found = journalFoundCount(state, destinationId, content.discoveries)
                  const foundItems = items.filter(item => state.world.discoveries && state.world.discoveries[item.id])
                  const completeKey = unlocked && items.length > 0 && found >= items.length ? journalCompletionKey(destinationId) : null
                  return h(
                    'section',
                    { key: destinationId, className: 'fw-journal-group', 'data-fw': 'journal-group' },
                    h(
                      'div',
                      { className: 'fw-journal-header' },
                      h('span', { className: 'fw-journal-title' }, destination.name),
                      unlocked ? null : h(Icon, { name: 'lock', size: 13 }),
                      unlocked && regionPageAvailable(destination)
                        ? h(Button, {
                          variant: 'quiet',
                          size: 'sm',
                          className: 'fw-journal-open',
                          onClick: () => {
                            if (typeof onOpenRegion === 'function') onOpenRegion(destinationId)
                          },
                          'aria-label': t('regionOpenAria', { destination: destination.name }),
                          'data-fw': 'open-region',
                        }, t('regionOpen'))
                        : null,
                    ),
                    !unlocked
                      ? h(
                        'div',
                        { className: 'fw-journal-locked' },
                        h(Icon, { name: 'compass', size: 17 }),
                        h('span', null, `${t('journalLockedTitle', { destination: destination.name })} ${t('journalLockedNote')}`),
                      )
                      : foundItems.length === 0
                        ? h(
                          'div',
                          { className: 'fw-journal-locked', 'data-fw': 'journal-empty' },
                          h(Icon, { name: 'compass', size: 17 }),
                          h('span', null, t('journalEmptyUnlocked')),
                        )
                        : h(
                        'div',
                        { className: 'fw-journal-list' },
                        completeKey
                          ? h(
                            'div',
                            { className: 'fw-journal-keepsake', 'data-fw': 'journal-complete', 'data-destination': destinationId },
                            h('div', { className: 'fw-journal-keepsake-eyebrow' }, t(journalCompletionEyebrowKey(destinationId))),
                            h('p', { className: 'fw-journal-keepsake-body' }, t(completeKey)),
                            journalCompletionSignKey(destinationId)
                              ? h('div', { className: 'fw-journal-keepsake-sign' }, t(journalCompletionSignKey(destinationId)))
                              : null,
                          )
                          : null,
                        foundItems.map(item => {
                            const discovered = state.world.discoveries[item.id]
                            return h(
                              'div',
                              { key: item.id },
                              h(DiscoveryCard, { discovery: item, t }),
                              Number(discovered.count) > 1
                                ? h('div', { className: 'fw-journal-count', style: { marginTop: 4, paddingLeft: 2 } }, t('journalSeenAgain'))
                                : null,
                            )
                          }),
                      ),
                  )
                }),
              )
              : null,
            effectiveTab === 'mail' && mailUnlocked
              ? h(MailPanel, {
                mail: content.mail || null,
                mailView,
                replies: Array.isArray(state.mail?.replies) ? state.mail.replies : [],
                busy,
                act,
                t,
                lang,
              })
              : null,
            effectiveTab === 'stats'
              ? h(
                React.Fragment,
                null,
                h('p', { className: 'fw-section-copy' }, t('statsIntro', { count: HISTORY_VIEW_LIMIT })),
                rounds.length === 0
                  ? h(
                    'div',
                    { className: 'fw-empty', 'data-fw': 'stats-empty' },
                    h('div', { className: 'fw-empty-title' }, t('statsEmptyTitle')),
                    h('div', { className: 'fw-empty-text' }, t('statsEmptyText')),
                  )
                  : h(
                    React.Fragment,
                    null,
                    h(
                      'div',
                      { className: 'fw-stats-grid', 'data-fw': 'stats-summary' },
                      statCard('rounds', t('statsRounds'), String(rounds.length)),
                      statCard('completed', t('statsCompleted'), String(completedRounds)),
                      statCard('early', t('statsEarly'), String(earlyRounds)),
                      statCard('total', t('statsTotalFocus'), fmtDuration(totalFocusedMs, t)),
                      statCard('average', t('statsAverage'), fmtDuration(averageMs, t)),
                      statCard('rate', t('statsCompletionRate'), `${completionRate}%`),
                    ),
                    h(
                      'div',
                      { className: 'fw-section-head' },
                      h('div', { className: 'fw-section-title' }, t('statsListTitle')),
                      h('div', { className: 'fw-section-hint' }, `${rounds.length}/${HISTORY_VIEW_LIMIT}`),
                    ),
                    h('ul', { className: 'fw-round-list', 'data-fw': 'stats-list' }, rounds.map(renderRound)),
                  ),
              )
              : null,
            effectiveTab === 'settings'
              ? h(
                React.Fragment,
                null,
                h('p', { className: 'fw-section-copy' }, t('settingsIntro')),
                h(
                  'div',
                  { className: 'fw-settings-row' },
                  h(
                    'div',
                    { className: 'fw-setting-copy' },
                    h('div', { className: 'fw-setting-label' }, t('settingDefaultLabel')),
                    h('div', { className: 'fw-setting-hint' }, t('settingDefaultHint')),
                  ),
                  h(
                    'div',
                    { className: 'fw-toggle-inline', style: { flexWrap: 'wrap', justifyContent: 'flex-end' } },
                    presetMinutes.map(value => h('button', {
                      key: value,
                      type: 'button',
                      className: cx('fw-minute-chip', state.settings.defaultFocusMin === value && 'is-active'),
                      'aria-pressed': state.settings.defaultFocusMin === value ? 'true' : 'false',
                      'aria-label': t('settingDefaultAria', { value }),
                      onClick: () => handleSetting('defaultFocusMin', value),
                      disabled: busy,
                      'data-fw': `setting-default-${value}`,
                    }, `${value}`)),
                  ),
                ),
                h(
                  'div',
                  { className: 'fw-settings-row' },
                  h(
                    'div',
                    { className: 'fw-setting-copy' },
                    h('div', { className: 'fw-setting-label' }, t('settingCustomLabel')),
                    h('div', { className: 'fw-setting-hint' }, t('settingCustomHint', { min: content.minFocusMinutes, max: content.maxFocusMinutes })),
                  ),
                  h('input', {
                    type: 'number',
                    className: 'fw-number',
                    min: content.minFocusMinutes,
                    max: content.maxFocusMinutes,
                    step: 1,
                    value: defaultDraft,
                    onChange: event => setDefaultDraft(event.target.value),
                    onBlur: commitDefaultDraft,
                    onKeyDown: event => { if (event.key === 'Enter') commitDefaultDraft() },
                    'aria-label': t('settingCustomAria'),
                    'data-fw': 'setting-default-custom',
                  }),
                ),
                h(Switch, {
                  checked: state.settings.autoBreak !== false,
                  onChange: next => handleSetting('autoBreak', next),
                  label: t('autoBreakLabel'),
                  hint: t('autoBreakHint'),
                  disabled: busy,
                  dataFw: 'setting-auto-break',
                }),
                h(Switch, {
                  checked: state.settings.autoReplant !== false,
                  onChange: next => handleSetting('autoReplant', next),
                  label: t('autoReplantLabel'),
                  hint: t('autoReplantHint'),
                  disabled: busy,
                  dataFw: 'setting-auto-replant',
                }),
                h(Switch, {
                  checked: state.settings.autoSeedRare === true,
                  onChange: next => handleSetting('autoSeedRare', next),
                  label: t('autoSeedRareLabel'),
                  hint: t('autoSeedRareHint'),
                  disabled: busy,
                  dataFw: 'setting-auto-seed-rare',
                }),
                h(Switch, {
                  checked: state.settings.sound !== false,
                  onChange: next => handleSetting('sound', next),
                  label: t('soundLabel'),
                  hint: t('soundHint'),
                  disabled: busy,
                  dataFw: 'setting-sound',
                }),
                h(Switch, {
                  checked: state.settings.notify === true,
                  onChange: handleNotifyChange,
                  label: t('notifyLabel'),
                  hint: t('notifyHint'),
                  disabled: busy,
                  dataFw: 'setting-notify',
                  extra: state.settings.notify === true
                    ? h(
                      'div',
                      {
                        className: cx(
                          'fw-notify-status',
                          notifyPermission === 'granted' && 'is-ok',
                          notifyPermission === 'denied' && 'is-blocked',
                        ),
                        'data-fw': 'notify-status',
                        'data-permission': notifyPermission,
                      },
                      h('span', { role: 'status' }, t(notifyStatusKey)),
                      notifyPermission === 'default'
                        ? h(Button, {
                          variant: 'secondary',
                          size: 'sm',
                          onClick: handleAllowNotify,
                          disabled: busy,
                          'data-fw': 'notify-allow',
                        }, t('notifyAllow'))
                        : null,
                      notifyPermission === 'denied'
                        ? h(Button, {
                          variant: 'quiet',
                          size: 'sm',
                          onClick: handleRecheckNotify,
                          disabled: busy,
                          'data-fw': 'notify-recheck',
                        }, t('notifyRecheck'))
                        : null,
                    )
                    : null,
                }),
                h(Switch, {
                  checked: state.settings.showCapsule !== false,
                  onChange: next => handleSetting('showCapsule', next),
                  label: t('showCapsuleLabel'),
                  hint: t('showCapsuleHint'),
                  disabled: busy,
                  dataFw: 'setting-show-capsule',
                }),
                h(
                  'div',
                  { className: 'fw-block', 'data-fw': 'ambient-block' },
                  h('div', { className: 'fw-block-title' }, h(Icon, { name: 'sound', size: 15 }), t('ambientTitle')),
                  h('div', { className: 'fw-block-hint' }, t('ambientHint')),
                  h(
                    'div',
                    { className: 'fw-chip-row', role: 'group', 'aria-label': t('ambientGroupAria') },
                    AMBIENT_TRACKS.map(track => h(
                      'button',
                      {
                        key: track,
                        type: 'button',
                        className: cx('fw-minute-chip', ambientTrack === track && 'is-active'),
                        'aria-pressed': ambientTrack === track ? 'true' : 'false',
                        onClick: () => handleTrack(track),
                        disabled: busy,
                        'data-fw': `ambient-track-${track}`,
                      },
                      t(AMBIENT_LABEL_KEYS[track]),
                    )),
                  ),
                  h(
                    'div',
                    { className: 'fw-ambient-row' },
                    h('span', { className: 'fw-setting-label', style: { flex: '0 0 auto' } }, t('ambientVolumeLabel')),
                    h('input', {
                      type: 'range',
                      className: 'fw-range',
                      min: 0,
                      max: 1,
                      step: 0.05,
                      value: volumeDraft,
                      onChange: handleVolumeChange,
                      onPointerUp: flushVolume,
                      onTouchEnd: flushVolume,
                      onKeyUp: flushVolume,
                      onBlur: flushVolume,
                      'aria-label': t('ambientVolumeLabel'),
                      'aria-valuetext': `${Math.round(volumeDraft * 100)}%`,
                      'data-fw': 'ambient-volume',
                    }),
                    h('span', { className: 'fw-range-value' }, `${Math.round(volumeDraft * 100)}%`),
                  ),
                  h(
                    'div',
                    { className: 'fw-ambient-actions' },
                    h(
                      Button,
                      {
                        variant: 'secondary',
                        size: 'sm',
                        onClick: () => { if (!playUnavailable) ambient.play(ambientTrack) },
                        'aria-disabled': playUnavailable ? 'true' : undefined,
                        'aria-label': t('ambientPlayAria'),
                        'data-fw': 'ambient-play',
                      },
                      h(Icon, { name: 'play', size: 12 }),
                      t('ambientPlay'),
                    ),
                    h(
                      Button,
                      {
                        variant: 'ghost',
                        size: 'sm',
                        onClick: () => { if (!stopUnavailable) ambient.stop() },
                        'aria-disabled': stopUnavailable ? 'true' : undefined,
                        'aria-label': t('ambientStopAria'),
                        'data-fw': 'ambient-stop',
                      },
                      h(Icon, { name: 'stop', size: 11 }),
                      t('ambientStop'),
                    ),
                    h(
                      'span',
                      { className: 'fw-ambient-status', role: 'status', 'aria-live': 'polite', 'data-fw': 'ambient-status', style: { marginTop: 0 } },
                      h('span', { className: cx('fw-ambient-dot', ambientDotClass) }),
                      ambientStatus,
                    ),
                  ),
                ),
                h(
                  'div',
                  { className: 'fw-block', 'data-fw': 'music-block' },
                  h('div', { className: 'fw-block-title' }, h(Icon, { name: 'sound', size: 15 }), t('musicTitle')),
                  h('div', { className: 'fw-block-hint' }, t('musicHint')),
                  h(
                    'div',
                    { className: 'fw-chip-row', role: 'group', 'aria-label': t('musicTracksAria') },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: cx('fw-minute-chip', musicTrack === 'off' && 'is-active'),
                        'aria-pressed': musicTrack === 'off' ? 'true' : 'false',
                        onClick: () => handleMusicTrack('off'),
                        disabled: busy,
                        'data-fw': 'music-track-off',
                      },
                      t('musicOff'),
                    ),
                  ),
                  MUSIC_GROUPS.map(group => h(
                    'div',
                    {
                      key: group.id,
                      className: 'fw-music-group',
                      'data-fw': `music-group-${group.id}`,
                      role: 'group',
                      'aria-label': t(group.labelKey),
                    },
                    h('div', { className: 'fw-music-group-label' }, t(group.labelKey)),
                    h(
                      'div',
                      { className: 'fw-chip-row' },
                      group.tracks.map(track => h(
                        'button',
                        {
                          key: track,
                          type: 'button',
                          className: cx('fw-minute-chip', musicTrack === track && 'is-active'),
                          'aria-pressed': musicTrack === track ? 'true' : 'false',
                          onClick: () => handleMusicTrack(track),
                          disabled: busy,
                          'data-fw': `music-track-${track}`,
                        },
                        t(MUSIC_LABEL_KEYS[track]),
                      )),
                    ),
                  )),
                  h(
                    'div',
                    { className: 'fw-ambient-row' },
                    h('span', { className: 'fw-setting-label', style: { flex: '0 0 auto' } }, t('musicVolumeLabel')),
                    h('input', {
                      type: 'range',
                      className: 'fw-range',
                      min: 0,
                      max: 1,
                      step: 0.05,
                      value: musicVolumeDraft,
                      onChange: handleMusicVolumeChange,
                      onPointerUp: flushMusicVolume,
                      onTouchEnd: flushMusicVolume,
                      onKeyUp: flushMusicVolume,
                      onBlur: flushMusicVolume,
                      'aria-label': t('musicVolumeLabel'),
                      'aria-valuetext': `${Math.round(musicVolumeDraft * 100)}%`,
                      'data-fw': 'music-volume',
                    }),
                    h('span', { className: 'fw-range-value' }, `${Math.round(musicVolumeDraft * 100)}%`),
                  ),
                  h(
                    'div',
                    { className: 'fw-ambient-actions' },
                    h(
                      Button,
                      {
                        variant: 'secondary',
                        size: 'sm',
                        onClick: () => { if (!musicPlayUnavailable) musicPlayer.play(musicTrack) },
                        'aria-disabled': musicPlayUnavailable ? 'true' : undefined,
                        'aria-label': t('musicPlayAria'),
                        'data-fw': 'music-play',
                      },
                      h(Icon, { name: 'play', size: 12 }),
                      t('musicPlay'),
                    ),
                    h(
                      Button,
                      {
                        variant: 'ghost',
                        size: 'sm',
                        onClick: () => { if (!musicStopUnavailable) musicPlayer.stop() },
                        'aria-disabled': musicStopUnavailable ? 'true' : undefined,
                        'aria-label': t('musicStopAria'),
                        'data-fw': 'music-stop',
                      },
                      h(Icon, { name: 'stop', size: 11 }),
                      t('musicStop'),
                    ),
                    h(
                      'span',
                      { className: 'fw-ambient-status', role: 'status', 'aria-live': 'polite', 'data-fw': 'music-status', style: { marginTop: 0 } },
                      h('span', { className: cx('fw-ambient-dot', musicDotClass) }),
                      musicStatus,
                    ),
                  ),
                ),
                h(Switch, {
                  checked: settings.seasonEffects !== false,
                  onChange: next => handleSetting('seasonEffects', next),
                  label: t('seasonEffectsLabel'),
                  hint: t('seasonEffectsHint'),
                  disabled: busy,
                  dataFw: 'setting-season-effects',
                }),
                h(
                  'div',
                  { className: 'fw-block', 'data-fw': 'capsule-position' },
                  h('div', { className: 'fw-block-title' }, t('capsuleLabel')),
                  h('div', { className: 'fw-block-hint' }, t('capsuleHint')),
                  h(
                    'div',
                    { className: 'fw-chip-row', role: 'group', 'aria-label': t('capsuleLabel') },
                    capsuleCorners.map(corner => h(
                      'button',
                      {
                        key: corner.id,
                        type: 'button',
                        className: cx('fw-minute-chip', capsuleCorner === corner.id && 'is-active'),
                        'aria-pressed': capsuleCorner === corner.id ? 'true' : 'false',
                        'aria-label': t('capsuleMoveTo', { corner: t(corner.labelKey) }),
                        title: t('capsuleMoveTo', { corner: t(corner.labelKey) }),
                        disabled: busy,
                        onClick: () => onCapsulePreset(corner.id),
                        'data-fw': `capsule-preset-${corner.id}`,
                      },
                      t(corner.labelKey),
                    )),
                  ),
                  h(
                    'div',
                    { className: 'fw-import-actions' },
                    h(
                      Button,
                      {
                        variant: 'secondary',
                        size: 'sm',
                        onClick: onResetCapsule,
                        disabled: busy || (settings.capsulePos == null && validCapsuleDock(settings.capsuleDock) == null),
                        'data-fw': 'capsule-reset',
                      },
                      h(Icon, { name: 'refresh', size: 14 }),
                      t('capsuleReset'),
                    ),
                  ),
                ),
                h(Switch, {
                  checked: linkDsh,
                  onChange: next => handleSetting('linkDshSession', next),
                  label: t('linkLabel'),
                  hint: t('linkHint'),
                  disabled: busy,
                  dataFw: 'setting-link-dsh',
                }),
                h(
                  'div',
                  { className: 'fw-block', 'data-fw': 'data-block' },
                  h('div', { className: 'fw-block-title' }, h(Icon, { name: 'download', size: 15 }), t('dataTitle')),
                  h('div', { className: 'fw-block-hint' }, t('dataCopy')),
                  h(
                    'div',
                    { className: 'fw-import-actions' },
                    h(
                      Button,
                      {
                        variant: 'secondary',
                        size: 'sm',
                        onClick: handleExportClick,
                        disabled: exportBusy || importing,
                        'data-fw': 'export-save',
                      },
                      h(Icon, { name: 'download', size: 14 }),
                      exportBusy ? t('exporting') : t('exportButton'),
                    ),
                    h(
                      Button,
                      {
                        variant: 'secondary',
                        size: 'sm',
                        onClick: openFilePicker,
                        disabled: importing,
                        'data-fw': 'import-open',
                      },
                      h(Icon, { name: 'upload', size: 14 }),
                      t('importButton'),
                    ),
                    h('input', {
                      ref: fileInputRef,
                      type: 'file',
                      accept: '.json,application/json',
                      className: 'fw-file-input',
                      tabIndex: -1,
                      'aria-hidden': 'true',
                      onChange: handleFileChosen,
                      'data-fw': 'import-file',
                    }),
                  ),
                  importErrorKey
                    ? h('div', { className: 'fw-import-error', role: 'alert', 'data-fw': 'import-error' }, t(importErrorKey))
                    : null,
                  importCandidate
                    ? h(
                      'div',
                      {
                        ref: importConfirmRef,
                        tabIndex: -1,
                        className: 'fw-import-confirm',
                        role: 'alertdialog',
                        'aria-labelledby': 'fw-import-confirm-title',
                        'aria-describedby': 'fw-import-confirm-file fw-import-confirm-text',
                        'data-fw': 'import-confirm-box',
                      },
                      h('div', { id: 'fw-import-confirm-title', className: 'fw-import-confirm-title' }, t('importConfirmTitle')),
                      h('div', { id: 'fw-import-confirm-file', className: 'fw-import-file' }, t('importFile', { name: importCandidate.fileName })),
                      h('div', { id: 'fw-import-confirm-text', className: 'fw-import-confirm-text' }, t('importConfirmWarning')),
                      h(
                        'div',
                        { className: 'fw-import-actions' },
                        h(
                          Button,
                          {
                            variant: 'danger',
                            size: 'sm',
                            onClick: confirmImport,
                            disabled: importing,
                            'data-fw': 'import-confirm',
                          },
                          importing ? t('importing') : t('importConfirmButton'),
                        ),
                        h(
                          Button,
                          {
                            variant: 'ghost',
                            size: 'sm',
                            onClick: cancelImport,
                            disabled: importing,
                            'data-fw': 'import-cancel',
                          },
                          t('cancel'),
                        ),
                      ),
                    )
                    : null,
                ),
                h(
                  'div',
                  { className: 'fw-danger-zone' },
                  h('div', { className: 'fw-danger-title' }, t('dangerTitle')),
                  h('div', { className: 'fw-danger-copy' }, t('dangerCopy')),
                  h(
                    'div',
                    { className: 'fw-danger-actions' },
                    confirmReset
                      ? h(
                        React.Fragment,
                        null,
                        h(Button, { variant: 'danger', size: 'sm', onClick: () => { setConfirmReset(false); act('resetSave') }, disabled: busy, 'data-fw': 'reset-confirm' }, t('resetConfirm')),
                        h(Button, { variant: 'ghost', size: 'sm', onClick: () => setConfirmReset(false) }, t('cancel')),
                      )
                      : h(Button, { variant: 'danger', size: 'sm', onClick: () => setConfirmReset(true), disabled: busy, 'data-fw': 'reset-open' }, t('resetOpen')),
                  ),
                ),
                h(
                  'div',
                  { className: 'fw-about' },
                  h('div', null, h('strong', null, t('appName')), ` ${t('aboutLine', { version: VERSION })}`),
                  h('div', null, t('aboutPrivacy')),
                  h('div', null, t('aboutPrivacyLink')),
                ),
              )
              : null,
          ),
        ),
      )
    }


    // ------------------------------------------------------------------ season overlay
    // Few small transparent sprites (existing 16×16 art) fall/rise only in the
    // lower story area, leaving the top label band and whale lane calm. Reduced
    // motion stops the transform animations but keeps the static sprites.
    function SceneParticles({ season, weather }) {
      const seasonAsset = SEASON_ASSETS[season] || SEASON_ASSETS.spring
      const particleDots = (count, minSize, maxSize, seed) => {
        const dots = []
        for (let index = 0; index < count; index += 1) {
          const hash = Math.imul((seed + index * 977) >>> 0, 2654435761) >>> 0
          dots.push({
            x: 4 + ((hash >>> 8) % 88),
            y: 4 + ((hash >>> 17) % 82),
            size: minSize + ((hash >>> 26) % (maxSize - minSize + 1)),
            delay: (((hash >>> 4) % 200) / 10).toFixed(1),
          })
        }
        return dots
      }
      const seasonConfig = {
        spring: { count: 8, min: 11, max: 15, duration: 18, seed: 3 },
        summer: { count: 7, min: 8, max: 11, duration: 22, seed: 5 },
        autumn: { count: 8, min: 11, max: 15, duration: 15, seed: 7 },
        winter: { count: 9, min: 10, max: 14, duration: 26, seed: 11 },
      }[season] || { count: 8, min: 11, max: 15, duration: 18, seed: 3 }
      // Winter snow is the seasonal particle itself; for other seasons clear
      // skies carry a light seasonal drift (petals/fireflies/leaves). C3:
      // rain hides those flying seasonal particles and keeps only the rain
      // particle sprites; winter snow never adds a second snow set.
      const showSeasonParticles = weather !== 'rain' && (season !== 'winter' || weather === 'snow')
      const weatherAsset = weather === 'rain' ? WEATHER_ASSETS.rain : null
      return h(
        React.Fragment,
        null,
        showSeasonParticles
          ? h('div', {
            className: cx('fw-particles fw-particles--season', `is-${season}`),
            'aria-hidden': 'true',
            'data-fw': 'season-overlay',
            style: {
              '--fw-particle-sprite': `url("${ASSET(seasonAsset)}")`,
              '--fw-particle-duration': `${seasonConfig.duration}s`,
            },
          }, particleDots(seasonConfig.count, seasonConfig.min, seasonConfig.max, seasonConfig.seed).map((dot, index) => h('span', {
            key: index,
            className: 'fw-particle',
            'aria-hidden': 'true',
            style: {
              left: `${dot.x}%`,
              top: `${dot.y}%`,
              width: `${dot.size}px`,
              height: `${dot.size}px`,
              animationDelay: `-${dot.delay}s`,
            },
          })))
          : null,
        weatherAsset
          ? h('div', {
            className: cx('fw-particles fw-particles--weather', `is-${weather}`),
            'aria-hidden': 'true',
            'data-fw': 'weather-overlay',
            style: {
              '--fw-particle-sprite': `url("${ASSET(weatherAsset)}")`,
              '--fw-particle-duration': '1.05s',
            },
          }, particleDots(9, 8, 12, 13).map((dot, index) => h('span', {
            key: index,
            className: 'fw-particle',
            'aria-hidden': 'true',
            style: {
              left: `${dot.x}%`,
              top: `${dot.y}%`,
              width: `${dot.size}px`,
              height: `${dot.size}px`,
              animationDelay: `-${dot.delay}s`,
            },
          })))
          : null,
      )
    }

    // ------------------------------------------------------------------ season overlay (3C-03 layered stage)
    // .fw-art-stack is one isolated blend group: seasonal base -> feature ->
    // light veil -> conditional glows -> conditional weather -> particles.
    // Legacy island.svg + CSS tints are only the atomic fallback.
    function SeasonLayer({ plan, seasonInfo, timeOfDay, t }) {
      const effectivePlan = plan || sceneLayerPlan({
        season: seasonInfo?.season,
        weather: seasonInfo?.weather,
        time: timeOfDay,
        enabled: true,
        lanternOwned: false,
      })
      const attemptKey = [
        effectivePlan.mode,
        effectivePlan.season,
        effectivePlan.weather,
        effectivePlan.time,
        effectivePlan.base || '',
        effectivePlan.feature || '',
        effectivePlan.light || '',
        effectivePlan.weatherOverlay || '',
        effectivePlan.glowLights || '',
        effectivePlan.glowLantern || '',
      ].join('|')
      const [failedKey, setFailedKey] = useState(null)
      if (effectivePlan.mode !== 'layered') return null
      const season = effectivePlan.season
      const weather = effectivePlan.weather
      const time = effectivePlan.time
      const failed = failedKey === attemptKey
      const seasonTint = h('div', {
        className: cx('fw-season-tint', `is-${season}`, weather === 'rain' && 'is-rain', weather === 'snow' && 'is-snow'),
        'aria-hidden': 'true',
        'data-fw': 'season-tint',
      })

      if (failed) {
        return h(
          React.Fragment,
          null,
          h(Art, { name: 'island.svg', alt: '', className: 'fw-scene-img' }),
          seasonTint,
          h('div', {
            className: cx('fw-time-tint', `is-${time}`),
            'aria-hidden': 'true',
            'data-fw': 'time-tint',
          }),
          h(SceneParticles, { season, weather }),
        )
      }

      return h(
        'div',
        { className: 'fw-art-stack', 'data-fw': 'art-stack', 'aria-hidden': 'true' },
        h(Art, {
          name: effectivePlan.base,
          alt: '',
          className: 'fw-scene-img fw-art-base',
          'data-fw': 'art-base',
          onError: () => setFailedKey(attemptKey),
        }),
        h(Art, {
          key: `feature:${attemptKey}`,
          name: effectivePlan.feature,
          alt: '',
          className: 'fw-art-layer fw-art-feature',
          'data-fw': 'art-feature',
        }),
        h(Art, {
          name: effectivePlan.light,
          alt: '',
          className: cx('fw-art-layer fw-art-light', `is-${time}`),
          'data-fw': 'art-light',
          'data-time': time,
          onError: () => setFailedKey(attemptKey),
        }),
        effectivePlan.glowLights
          ? h(Art, {
            key: `glow-lights:${attemptKey}`,
            name: effectivePlan.glowLights,
            alt: '',
            className: 'fw-art-layer fw-art-glow fw-art-glow--lights',
            'data-fw': 'art-glow-lights',
          })
          : null,
        effectivePlan.glowLantern
          ? h(Art, {
            key: `glow-lantern:${attemptKey}`,
            name: effectivePlan.glowLantern,
            alt: '',
            className: 'fw-art-layer fw-art-glow fw-art-glow--lantern',
            'data-fw': 'art-glow-lantern',
          })
          : null,
        effectivePlan.weatherOverlay
          ? h(Art, {
            key: `weather:${attemptKey}`,
            name: effectivePlan.weatherOverlay,
            alt: '',
            className: cx('fw-art-layer fw-art-weather', `is-${weather}`),
            'data-fw': 'art-weather',
            'data-weather': weather,
          })
          : null,
        h(SceneParticles, { season, weather }),
      )
    }

    // ------------------------------------------------------------------ overlay root
    function Overlay(props) {
      const t = typeof props.t === 'function' ? props.t : activeT
      const getActiveLocale = props.getActiveLocale
      const subscribeLocale = props.subscribeLocale
      const useSessions = props.useSessions
      const activeLocale = useActiveLocale(getActiveLocale, subscribeLocale)
      const lang = langOf(activeLocale)
      const world = useFocusWorld()
      const {
        snapshot,
        now,
        loaded,
        loadFailed,
        toast,
        busy,
        act,
        refresh,
        showError,
        showToast,
        importSave,
        exportSave,
      } = world
      const [panelOpen, setPanelOpen] = useState(false)
      const [startOpen, setStartOpen] = useState(false)
      const [reportDismissedId, setReportDismissedId] = useState(null)
      const [plotUnlockTarget, setPlotUnlockTarget] = useState(null)
      const [upgradeConfirmTarget, setUpgradeConfirmTarget] = useState(null)
      const [cropUnlockNotice, setCropUnlockNotice] = useState(null)
      const [regionTarget, setRegionTarget] = useState(null)
      const [posOverride, setPosOverride] = useState(null)
      const [dockOverride, setDockOverride] = useState(undefined)
      const [dragPreview, setDragPreview] = useState(null)
      const [bubbleDismissedKey, setBubbleDismissedKey] = useState(null)
      const [bubbleInteracting, setBubbleInteracting] = useState(false)
      const [bubbleLeavingKey, setBubbleLeavingKey] = useState(null)
      const [liveReportKey, setLiveReportKey] = useState(null)
      const [pageVisible, setPageVisible] = useState(() => (typeof document === 'undefined' || document.visibilityState !== 'hidden'))
      const narrow = useMediaQuery('(max-width: 760px)')
      const viewport = useViewportSize()
      const lastReportRef = useRef(null)
      const firstReportRef = useRef(true)
      const plotUnlockReturnFocusRef = useRef(null)
      const notifiedRef = useRef(new Set())
      const snapshotRef = useRef(snapshot)
      const wasPanelOpenRef = useRef(false)
      const capsuleRef = useRef(null)
      const capsuleDragRef = useRef(null)
      const suppressClickRef = useRef(false)
      const posOverrideTimerRef = useRef(null)
      const bubbleRemainingRef = useRef(REPORT_BUBBLE_MS)
      const ambientAudioRef = useRef(null)
      const ambient = useAmbientAudio(showError, ambientAudioRef)
      const musicAudioRef = useRef(null)
      const music = useMusicAudio(showError, musicAudioRef)

      useEffect(() => {
        snapshotRef.current = snapshot
      }, [snapshot])

      // ---- settings derived values (all optional / defaulted for old hosts)
      const state = snapshot?.state
      const derived = snapshot?.derived
      const session = state?.session
      const mode = derived?.mode || 'idle'
      const quickMode = lastFocusMode(state)
      const pendingReport = state?.pendingReport || null
      const settings = state?.settings || {}
      const selectedTrack = AMBIENT_TRACKS.includes(settings.ambientTrack) ? settings.ambientTrack : 'off'
      const ambientVolume = clamp(Number.isFinite(Number(settings.ambientVolume)) ? Number(settings.ambientVolume) : 0.35, 0, 1)
      const selectedMusicTrack = resolveMusicTrack(settings)
      const musicVolume = resolveMusicVolume(settings)
      const seasonEffects = settings.seasonEffects !== false
      const seasonInfo = deriveSeasonWeather(new Date(now))
      const timeOfDay = deriveTimeOfDay(new Date(now))
      const content = (snapshot ? localizedContent(snapshot, lang) : null) || {
        crops: {},
        cropOrder: [],
        destinations: {},
        destinationOrder: [],
        companions: {},
        upgrades: {},
        upgradeOrder: [],
        maxPlotCount: 16,
        discoveries: [],
        discoveryById: {},
        focusPresets: [15, 25, 50],
        minFocusMinutes: 5,
        maxFocusMinutes: 120,
        rules: { growthRates: { idle: 0.25, focus: 1, break: 0.25 } },
      }

      // ---- ambient playback: explicit gesture only, stops when turned off,
      // when the plugin unmounts, or when the page is left.
      useEffect(() => {
        ambient.setVolume(ambientVolume)
      }, [ambientVolume, ambient.setVolume])

      useEffect(() => {
        if (selectedTrack === 'off') ambient.stop()
      }, [selectedTrack, ambient.stop])

      useEffect(() => {
        const onPageHide = () => ambient.stop()
        window.addEventListener('pagehide', onPageHide)
        return () => {
          window.removeEventListener('pagehide', onPageHide)
          ambient.release()
        }
      }, [ambient.stop, ambient.release])

      // ---- music playback: independent of ambient; explicit gesture only,
      // stops when turned off, when the plugin unmounts, or when the page is left.
      useEffect(() => {
        music.setVolume(musicVolume)
      }, [musicVolume, music.setVolume])

      useEffect(() => {
        if (selectedMusicTrack === 'off') music.stop()
      }, [selectedMusicTrack, music.stop])

      useEffect(() => {
        const onPageHide = () => music.stop()
        window.addEventListener('pagehide', onPageHide)
        return () => {
          window.removeEventListener('pagehide', onPageHide)
          music.release()
        }
      }, [music.stop, music.release])

      // ---- capsule position override reconciles once the Host snapshot agrees
      useEffect(() => {
        if (!posOverride) return
        const saved = state?.settings?.capsulePos
        if (validCapsulePos(saved) && Math.abs(saved.x - posOverride.x) < 0.003 && Math.abs(saved.y - posOverride.y) < 0.003) {
          setPosOverride(null)
          // Keep the shared fallback timer alive while the dock override is
          // still waiting for its own acknowledgement from the Host.
          if (dockOverride === undefined && posOverrideTimerRef.current) {
            clearTimeout(posOverrideTimerRef.current)
            posOverrideTimerRef.current = null
          }
        }
      }, [posOverride, state?.settings?.capsulePos, dockOverride])

      // ---- capsule dock override reconciles once the Host snapshot agrees
      useEffect(() => {
        if (dockOverride === undefined) return
        const saved = validCapsuleDock(state?.settings?.capsuleDock)
        if (saved === dockOverride) {
          setDockOverride(undefined)
          if (!posOverride && posOverrideTimerRef.current) {
            clearTimeout(posOverrideTimerRef.current)
            posOverrideTimerRef.current = null
          }
        }
      }, [dockOverride, state?.settings?.capsuleDock, posOverride])

      useEffect(() => () => {
        if (capsuleDragRef.current && typeof capsuleDragRef.current.cleanup === 'function') {
          capsuleDragRef.current.cleanup()
        }
        capsuleDragRef.current = null
        if (posOverrideTimerRef.current) {
          clearTimeout(posOverrideTimerRef.current)
          posOverrideTimerRef.current = null
        }
      }, [])

      // When the panel closes, return focus to the capsule / mini entry that
      // launched it, as long as no modal is layered above the page.
      useEffect(() => {
        const wasOpen = wasPanelOpenRef.current
        wasPanelOpenRef.current = panelOpen
        if (!wasOpen || panelOpen) return undefined
        const frame = requestAnimationFrame(() => {
          if (document.querySelector('.fw-backdrop')) return
          const target = document.querySelector('[data-fw="open-panel"], [data-fw="open-panel-mini"], [data-fw="dock-handle"]')
          if (target instanceof HTMLElement && !target.disabled) target.focus({ preventScroll: true })
        })
        return () => cancelAnimationFrame(frame)
      }, [panelOpen])

      useEffect(() => {
        if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return undefined
        const onVisibility = () => setPageVisible(document.visibilityState !== 'hidden')
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
      }, [])

      const requestNotifyPermission = useCallback(async () => {
        if (typeof Notification === 'undefined') {
          showError({ key: 'errNotifyUnsupported' })
          return false
        }
        if (Notification.permission === 'granted') return true
        if (Notification.permission === 'denied') {
          showError({ key: 'errNotifyDenied' })
          return false
        }
        try {
          const permission = await Notification.requestPermission()
          if (permission !== 'granted') {
            showError({ key: 'errNotifyNotGranted' })
            return false
          }
          return true
        } catch {
          showError({ key: 'errNotifyNotGranted' })
          return false
        }
      }, [showError])

      const quickStart = useCallback(async (minutes, destinationId) => {
        const current = snapshotRef.current
        if (!current) return
        unlockAudio()
        // The capsule and other one-click entries recall the last focus mode.
        // An explicit minutes argument (the first-run welcome) stays fixed.
        const nextMode = minutes == null ? lastFocusMode(current.state) : 'fixed'
        const nextDestination = destinationId ?? current.state.world.lastDestinationId ?? 'near-forest'
        const params = nextMode === 'flow'
          ? { mode: 'flow', destinationId: nextDestination, label: '' }
          : {
              mode: 'fixed',
              minutes: minutes ?? current.state.settings.defaultFocusMin,
              destinationId: nextDestination,
              label: '',
            }
        const result = await act('startFocus', params)
        if (result && result.ok) {
          setStartOpen(false)
          setPanelOpen(false)
        }
      }, [act])

      const openPanel = useCallback(() => {
        setPanelOpen(true)
        refresh({ quiet: true })
      }, [refresh])

      const openStart = useCallback(() => {
        setStartOpen(true)
        openPanel()
      }, [openPanel])

      const dismissOnboarding = useCallback(async () => {
        await act('dismissOnboarding')
      }, [act])

      const explore = useCallback(async () => {
        await act('dismissOnboarding')
        setPanelOpen(true)
        setStartOpen(false)
      }, [act])

      const handleStart = useCallback(async params => {
        unlockAudio()
        const result = await act('startFocus', params)
        if (result && result.ok) {
          setStartOpen(false)
          setPanelOpen(false)
        }
      }, [act])

      const acceptReport = useCallback(async () => {
        if (!pendingReport) return
        const accepted = await act('markReportSeen')
        if (accepted && accepted.ok) setReportDismissedId(pendingReport.id)
      }, [act, pendingReport])

      const continueFromReport = useCallback(async () => {
        if (!pendingReport) return
        const accepted = await act('markReportSeen')
        if (!accepted || !accepted.ok) return
        setReportDismissedId(pendingReport.id)
        // Do not skip the break until the next round actually starts. If the
        // user closes the start sheet, the break they were on is still theirs.
        setStartOpen(true)
      }, [act, pendingReport])

      const handleExport = useCallback(async () => {
        const result = await exportSave()
        if (!result || !result.ok) return { ok: false }
        try {
          const blob = new Blob([result.text], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = result.filename
          anchor.style.display = 'none'
          document.body.appendChild(anchor)
          anchor.click()
          anchor.remove()
          window.setTimeout(() => {
            try { URL.revokeObjectURL(url) } catch { /* ignore */ }
          }, 4000)
        } catch {
          showError({ key: 'exportFailed' })
          return { ok: false }
        }
        showToast({ key: 'exportSuccess', tone: 'success' })
        return { ok: true }
      }, [exportSave, showError, showToast])

      const handleImport = useCallback(async envelope => {
        const result = await importSave(envelope)
        if (!result || !result.ok) return { ok: false }
        // The imported snapshot takes over: silence the chime for any report it
        // carries, stop ambient and music playback, and let onboarding/report follow it.
        lastReportRef.current = result.snapshot?.state?.pendingReport?.id ?? null
        firstReportRef.current = false
        ambient.stop()
        music.stop()
        setPosOverride(null)
        setDockOverride(undefined)
        if (posOverrideTimerRef.current) {
          clearTimeout(posOverrideTimerRef.current)
          posOverrideTimerRef.current = null
        }
        setPanelOpen(false)
        setStartOpen(false)
        setReportDismissedId(null)
        setUpgradeConfirmTarget(null)
        setCropUnlockNotice(null)
        setRegionTarget(null)
        setBubbleDismissedKey(null)
        setBubbleInteracting(false)
        setLiveReportKey(null)
        showToast({ key: 'importSuccess', tone: 'success' })
        return { ok: true }
      }, [ambient.stop, music.stop, importSave, showToast])

      // ---- completion notification (fixed sessions only; Flowtime has no end)
      useEffect(() => {
        if (!session || session.kind !== 'focus' || session.pausedAt != null) return undefined
        if (isFlowSession(session)) return undefined
        if (!snapshot?.state?.settings?.notify) return undefined
        const endsAt = Number(session.endsAt)
        if (!Number.isFinite(endsAt)) return undefined
        const key = `${session.id}:${endsAt}`
        if (notifiedRef.current.has(key)) return undefined
        const delay = Math.max(0, endsAt - Date.now()) + 200
        const timer = setTimeout(() => {
          if (notifiedRef.current.has(key)) return
          notifiedRef.current.add(key)
          const foreground = document.visibilityState === 'visible' && (typeof document.hasFocus === 'function' ? document.hasFocus() : true)
          if (foreground) return
          try {
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              const notification = new Notification(activeT('notifyTitle'), {
                body: activeT('notifyBody'),
                tag: `focus-world-complete-${session.id}`,
              })
              notification.onclick = () => {
                try { window.focus() } catch { /* focus is best-effort */ }
                notification.close()
              }
            }
          } catch {
            // Notification is a nice-to-have; the in-app report still appears.
          }
        }, delay)
        return () => clearTimeout(timer)
      }, [session?.id, session?.endsAt, session?.pausedAt, session?.flow, snapshot?.state?.settings?.notify])

      // ---- chime when a new report appears (not on first load, not on import)
      const reportId = snapshot?.state?.pendingReport?.id
      useEffect(() => {
        if (!snapshot) return
        if (firstReportRef.current) {
          firstReportRef.current = false
          lastReportRef.current = reportId
          return
        }
        if (!reportId || reportId === lastReportRef.current) return
        lastReportRef.current = reportId
        if (snapshotRef.current?.state?.settings?.sound) playChime()
      }, [reportId])

      // ---- report visibility / quiet-mode completion bubble
      // A report is a modal only while the panel is already open. With the
      // panel closed, it becomes a non-focus-stealing bubble anchored to the
      // current entry (capsule, dock handle, or mini leaf).
      const onboardingVisible = Boolean(snapshot && !snapshot.state.onboardingDone)
      const pendingReportVisible = Boolean(snapshot && pendingReport && pendingReport.id !== reportDismissedId)
      const pendingReportKey = pendingReport ? reportNoticeKey(pendingReport) : ''
      const reportVisible = Boolean(!onboardingVisible && pendingReportVisible && (panelOpen || startOpen))
      const bubbleEligible = Boolean(snapshot && !onboardingVisible && pendingReportVisible && !panelOpen && !startOpen)
      const bubbleReportKey = bubbleEligible ? pendingReportKey : null
      const bubbleVisible = Boolean(bubbleEligible && bubbleReportKey && bubbleReportKey !== bubbleDismissedKey)
      const bubbleLeaving = Boolean(bubbleVisible && bubbleReportKey && bubbleLeavingKey === bubbleReportKey)
      const bubbleInteractingNow = Boolean(bubbleVisible && bubbleInteracting)
      const bubbleCopy = pendingReport ? reportBubbleCopy(pendingReport, t) : null
      const liveAnnouncement = pendingReportVisible && !onboardingVisible && pendingReportKey && liveReportKey === pendingReportKey && bubbleCopy
        ? `${bubbleCopy.title} ${bubbleCopy.body}`
        : ''

      // ---- plot unlock confirmation (part of the Overlay modal stack)
      const localUpgradeViews = Array.isArray(derived?.upgrades) && derived.upgrades.length > 0
        ? derived.upgrades.map(upgrade => localizedUpgradeView(content, upgrade))
        : (content.upgradeOrder || []).map(id => {
          const def = content.upgrades?.[id] || { id, name: id, desc: '' }
          const owned = Array.isArray(state?.world?.purchasedUpgrades) && state.world.purchasedUpgrades.includes(id)
          return localizedUpgradeView(content, { ...def, id, owned, available: false, reason: owned ? null : 'prerequisite' })
        })
      const plotUnlockUpgrade = plotUnlockTarget
        ? localUpgradeViews.find(upgrade => upgrade.id === plotUnlockTarget.upgradeId) || null
        : null
      const plotUnlockPrerequisiteName = (() => {
        const requiredId = plotUnlockUpgrade?.requires?.[0]
        if (!requiredId) return ''
        return localUpgradeViews.find(upgrade => upgrade.id === requiredId)?.name || ''
      })()
      const plotUnlockVisible = Boolean(
        plotUnlockTarget
        && plotUnlockUpgrade
        && !plotUnlockUpgrade.owned
        && panelOpen
        && !onboardingVisible
        && !reportVisible
        && !startOpen,
      )
      const upgradeConfirmUpgrade = upgradeConfirmTarget
        ? localUpgradeViews.find(upgrade => upgrade.id === upgradeConfirmTarget.upgradeId) || null
        : null
      const upgradeConfirmSeedPreview = upgradeConfirmUpgrade
        ? derived?.upgradeSeedPreviews?.[upgradeConfirmUpgrade.id] || null
        : null
      const upgradeConfirmVisible = Boolean(
        upgradeConfirmTarget
        && upgradeConfirmUpgrade
        && upgradeConfirmSeedPreview
        && needsSeedPurchaseConfirm(upgradeConfirmSeedPreview)
        && panelOpen
        && !onboardingVisible
        && !reportVisible
        && !startOpen
        && !plotUnlockVisible,
      )
      const openPlotUnlock = useCallback((upgradeId, plotIndex, trigger) => {
        plotUnlockReturnFocusRef.current = trigger instanceof HTMLElement ? trigger : null
        setPlotUnlockTarget({ upgradeId, plotIndex })
      }, [])
      const closePlotUnlock = useCallback(() => {
        if (busy) return
        setPlotUnlockTarget(null)
      }, [busy])
      const confirmPlotUnlock = useCallback(async () => {
        if (!plotUnlockTarget || !plotUnlockUpgrade) return
        if (!plotUnlockUpgrade.available || session?.kind === 'focus' || busy) return
        const result = await act('buyUpgrade', { upgradeId: plotUnlockTarget.upgradeId })
        if (result && result.ok) setPlotUnlockTarget(null)
      }, [act, busy, plotUnlockTarget, plotUnlockUpgrade, session?.kind])
      const openUpgradeConfirm = useCallback(upgradeId => {
        if (!upgradeId) return
        setUpgradeConfirmTarget({ upgradeId })
      }, [])
      const closeUpgradeConfirm = useCallback(() => {
        if (busy) return
        setUpgradeConfirmTarget(null)
      }, [busy])

      // Close the notice dialog whenever it is no longer the right layer: the
      // panel closed, a higher-priority modal appeared, the upgrade vanished or
      // another entry point already unlocked it. It must not pop back later.
      useEffect(() => {
        if (!plotUnlockTarget) return
        if (
          !panelOpen
          || onboardingVisible
          || reportVisible
          || startOpen
          || !plotUnlockUpgrade
          || plotUnlockUpgrade.owned
        ) {
          setPlotUnlockTarget(null)
        }
      }, [plotUnlockTarget, panelOpen, onboardingVisible, reportVisible, startOpen, plotUnlockUpgrade])

      // A pending seed-money confirmation must not resurface after its layer
      // closed, the state changed, or another modal took over.
      useEffect(() => {
        if (!upgradeConfirmTarget) return
        if (
          !panelOpen
          || onboardingVisible
          || reportVisible
          || startOpen
          || plotUnlockVisible
          || !upgradeConfirmUpgrade
          || upgradeConfirmUpgrade.owned
          || !needsSeedPurchaseConfirm(upgradeConfirmSeedPreview)
        ) {
          setUpgradeConfirmTarget(null)
        }
      }, [
        upgradeConfirmTarget,
        panelOpen,
        onboardingVisible,
        reportVisible,
        startOpen,
        plotUnlockVisible,
        upgradeConfirmUpgrade,
        upgradeConfirmSeedPreview,
      ])

      // ---- region page (part of the Overlay modal stack, below plot unlock)
      // Opens only when a route purchase succeeds or from the journal button.
      // A higher-priority modal wins the render slot while the target waits.
      const regionDestination = regionTarget && content.destinations ? content.destinations[regionTarget] : null
      const regionArt = regionDestination ? validArtName(regionDestination.art) : null
      const regionUnlocked = Boolean(
        regionTarget
        && Array.isArray(state?.world?.unlockedDestinations)
        && state.world.unlockedDestinations.includes(regionTarget),
      )
      const regionVisible = regionPageVisible({
        regionTarget,
        content,
        state,
        panelOpen,
        onboardingVisible,
        reportVisible,
        startOpen,
        plotUnlockVisible,
      })
      const openRegion = useCallback(destinationId => {
        if (typeof destinationId === 'string' && destinationId) setRegionTarget(destinationId)
      }, [])
      const closeRegion = useCallback(() => setRegionTarget(null), [])
      const rememberCropUnlocked = useCallback(upgrade => {
        if (!upgrade || upgrade.kind !== 'crop' || !upgrade.cropId) return
        setCropUnlockNotice({ upgradeId: upgrade.id, cropId: upgrade.cropId })
      }, [])
      const handleUpgradePurchased = useCallback(upgrade => {
        if (!upgrade) return
        rememberCropUnlocked(upgrade)
        const destinationId = regionUpgradeTarget(upgrade, content)
        if (destinationId) setRegionTarget(destinationId)
      }, [content, rememberCropUnlocked])
      const dismissCropUnlock = useCallback(() => setCropUnlockNotice(null), [])
      const confirmUpgradePurchase = useCallback(async () => {
        if (!upgradeConfirmTarget || !upgradeConfirmUpgrade) return
        if (!upgradeConfirmUpgrade.available || session?.kind === 'focus' || busy) return
        const upgrade = upgradeConfirmUpgrade
        const result = await act('buyUpgrade', { upgradeId: upgrade.id })
        if (!result || !result.ok) return
        setUpgradeConfirmTarget(null)
        handleUpgradePurchased(upgrade)
      }, [act, busy, upgradeConfirmTarget, upgradeConfirmUpgrade, session?.kind, handleUpgradePurchased])
      // Clear a stale target when the panel closes (including after an import),
      // when the destination is gone or no longer has a page, or when a reset
      // removes its unlock. Other modals above the region leave the target
      // intact so the page can return once they close.
      useEffect(() => {
        if (regionTarget && (!panelOpen || !regionArt || !regionUnlocked)) setRegionTarget(null)
      }, [regionTarget, panelOpen, regionArt, regionUnlocked])

      // Once the host has accepted/cleared a report, forget local notice state
      // so the next report behaves normally.
      useEffect(() => {
        if (!pendingReport && reportDismissedId) setReportDismissedId(null)
        if (!pendingReport && bubbleDismissedKey) setBubbleDismissedKey(null)
        if (!pendingReport && liveReportKey) setLiveReportKey(null)
      }, [pendingReport, reportDismissedId, bubbleDismissedKey, liveReportKey])

      // A fresh notice gets a fresh auto-hide budget. A new event appended to
      // the same pending report produces a new notice key and re-opens it.
      useEffect(() => {
        bubbleRemainingRef.current = REPORT_BUBBLE_MS
        setBubbleLeavingKey(null)
      }, [bubbleReportKey])

      // Announce a newly arrived quiet-mode report once via the live region.
      // Waiting for the page to be visible avoids a missed/duplicate message
      // when the report arrives in a background tab.
      useEffect(() => {
        if (!bubbleEligible || !pendingReport || !pageVisible) return
        if (liveReportKey !== pendingReportKey) setLiveReportKey(pendingReportKey)
      }, [bubbleEligible, pendingReportKey, liveReportKey, pageVisible])

      // Auto-hide the bubble after a quiet interval. Hover/focus and a hidden
      // page pause the remaining budget (rather than restarting it); pausing
      // only affects the bubble, never the report.
      useEffect(() => {
        if (!bubbleVisible || bubbleLeaving || bubbleInteractingNow || !pageVisible || !bubbleReportKey) return undefined
        const remaining = Math.max(0, bubbleRemainingRef.current)
        if (remaining <= 0) {
          setBubbleLeavingKey(bubbleReportKey)
          return undefined
        }
        const startedAt = Date.now()
        const hideTimer = setTimeout(() => {
          bubbleRemainingRef.current = 0
          setBubbleLeavingKey(bubbleReportKey)
        }, remaining)
        return () => {
          clearTimeout(hideTimer)
          bubbleRemainingRef.current = Math.max(0, remaining - (Date.now() - startedAt))
        }
      }, [bubbleVisible, bubbleLeaving, bubbleInteractingNow, pageVisible, bubbleReportKey])

      // After the short fade-out, hide the bubble for this notice. A new event
      // appended to the same report uses a new key, so it starts fresh.
      useEffect(() => {
        if (!bubbleLeaving || !bubbleReportKey) return undefined
        const leaveTimer = setTimeout(() => {
          setBubbleDismissedKey(bubbleReportKey)
          setBubbleLeavingKey(null)
          setBubbleInteracting(false)
        }, BUBBLE_LEAVE_MS)
        return () => clearTimeout(leaveTimer)
      }, [bubbleLeaving, bubbleReportKey])

      // Drop a stale leaving marker if the bubble is hidden for another reason.
      useEffect(() => {
        if (!bubbleVisible && bubbleLeavingKey) setBubbleLeavingKey(null)
      }, [bubbleVisible, bubbleLeavingKey])

      // Clear a stale hover/focus pause when the bubble is no longer shown.
      useEffect(() => {
        if (!bubbleVisible && bubbleInteracting) setBubbleInteracting(false)
      }, [bubbleVisible, bubbleInteracting])

      // ---- keyboard close: close the topmost layer
      useEffect(() => {
        const onKeyDown = event => {
          if (event.key !== 'Escape') return
          if (onboardingVisible) {
            event.preventDefault()
            dismissOnboarding()
          } else if (reportVisible) {
            event.preventDefault()
            acceptReport()
          } else if (startOpen) {
            event.preventDefault()
            setStartOpen(false)
          } else if (upgradeConfirmVisible) {
            event.preventDefault()
            closeUpgradeConfirm()
          } else if (plotUnlockVisible) {
            event.preventDefault()
            closePlotUnlock()
          } else if (regionVisible) {
            event.preventDefault()
            closeRegion()
          } else if (panelOpen) {
            event.preventDefault()
            setPanelOpen(false)
          }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [onboardingVisible, reportVisible, startOpen, upgradeConfirmVisible, plotUnlockVisible, regionVisible, panelOpen, dismissOnboarding, acceptReport, closeUpgradeConfirm, closePlotUnlock, closeRegion])

      // ---- capsule placement / dragging
      const savedCapsulePos = validCapsulePos(settings.capsulePos) ? settings.capsulePos : null
      const effectivePos = posOverride || savedCapsulePos
      const placedCenter = effectivePos
        ? clampCapsuleCenter({ x: effectivePos.x * viewport.width, y: effectivePos.y * viewport.height }, viewport)
        : null
      const capsuleCorner = validCapsuleDock(settings.capsuleDock) ? null : activeCapsuleCorner(savedCapsulePos, viewport)
      const capsuleCenterNow = dragPreview || placedCenter || defaultCapsuleCenter(viewport)
      const capsuleStyle = dragPreview
        ? { left: `${dragPreview.x}px`, top: `${dragPreview.y}px`, transform: 'translate(-50%, -50%)' }
        : placedCenter
          ? { left: `${placedCenter.x}px`, top: `${placedCenter.y}px`, transform: 'translate(-50%, -50%)' }
          : undefined
      const capsulePlaced = Boolean(dragPreview || placedCenter)

      const onCapsulePointerDown = useCallback(event => {
        if (event.button != null && event.button !== 0) return
        if (capsuleDragRef.current) return
        if (posOverrideTimerRef.current) {
          clearTimeout(posOverrideTimerRef.current)
          posOverrideTimerRef.current = null
        }
        const drag = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          originX: capsuleCenterNow.x,
          originY: capsuleCenterNow.y,
          dragging: false,
          last: null,
          cleanup: () => {},
        }
        const onMove = moveEvent => {
          if (!capsuleDragRef.current || moveEvent.pointerId !== drag.pointerId) return
          const dx = moveEvent.clientX - drag.startX
          const dy = moveEvent.clientY - drag.startY
          if (!drag.dragging) {
            if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
            drag.dragging = true
          }
          if (moveEvent.cancelable) moveEvent.preventDefault()
          const next = clampCapsuleCenter({ x: drag.originX + dx, y: drag.originY + dy }, viewport)
          drag.last = next
          setDragPreview(next)
        }
        const finish = (endEvent, cancelled) => {
          if (!capsuleDragRef.current) return
          if (endEvent && Number.isFinite(endEvent.pointerId) && endEvent.pointerId !== drag.pointerId) return
          drag.cleanup()
          capsuleDragRef.current = null
          if (cancelled || !drag.dragging) {
            setDragPreview(null)
            return
          }
          suppressClickRef.current = true
          window.setTimeout(() => { suppressClickRef.current = false }, 120)
          const endX = endEvent && Number.isFinite(endEvent.clientX) ? endEvent.clientX : drag.startX
          const endY = endEvent && Number.isFinite(endEvent.clientY) ? endEvent.clientY : drag.startY
          const center = drag.last || clampCapsuleCenter({
            x: drag.originX + (endX - drag.startX),
            y: drag.originY + (endY - drag.startY),
          }, viewport)
          setDragPreview(null)
          if (!(viewport.width > 0) || !(viewport.height > 0)) return
          const normalized = {
            x: Math.round(clamp(center.x / viewport.width, 0, 1) * 100000) / 100000,
            y: Math.round(clamp(center.y / viewport.height, 0, 1) * 100000) / 100000,
          }
          const nextDock = capsuleDockSide(center, viewport)
          setPosOverride(normalized)
          setDockOverride(nextDock)
          if (posOverrideTimerRef.current) clearTimeout(posOverrideTimerRef.current)
          posOverrideTimerRef.current = setTimeout(() => {
            posOverrideTimerRef.current = null
            setPosOverride(null)
            setDockOverride(undefined)
          }, 1600)
          act('updateSettings', { patch: { capsulePos: normalized, capsuleDock: nextDock } }).then(result => {
            if (!result || result.ok !== true) {
              if (posOverrideTimerRef.current) {
                clearTimeout(posOverrideTimerRef.current)
                posOverrideTimerRef.current = null
              }
              setPosOverride(null)
              setDockOverride(undefined)
            }
          })
        }
        const onUp = upEvent => finish(upEvent, false)
        const onCancel = cancelEvent => finish(cancelEvent, true)
        drag.cleanup = () => {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          window.removeEventListener('pointercancel', onCancel)
          window.removeEventListener('blur', onCancel)
        }
        capsuleDragRef.current = drag
        window.addEventListener('pointermove', onMove, { passive: false })
        window.addEventListener('pointerup', onUp)
        window.addEventListener('pointercancel', onCancel)
        window.addEventListener('blur', onCancel)
      }, [act, capsuleCenterNow.x, capsuleCenterNow.y, viewport.width, viewport.height])

      const onCapsuleClickCapture = useCallback(event => {
        if (!suppressClickRef.current) return
        suppressClickRef.current = false
        event.preventDefault()
        event.stopPropagation()
      }, [])

      const setCapsuleCorner = useCallback(async corner => {
        const preset = corner !== 'br' ? capsulePresetPosition(corner, viewport) : null
        if (corner !== 'br' && !preset) return
        if (posOverrideTimerRef.current) {
          clearTimeout(posOverrideTimerRef.current)
          posOverrideTimerRef.current = null
        }
        setPosOverride(null)
        setDockOverride(undefined)
        await act('updateSettings', { patch: { capsulePos: preset, capsuleDock: null } })
      }, [act, viewport])

      const resetCapsule = useCallback(async () => {
        setPosOverride(null)
        setDockOverride(undefined)
        if (posOverrideTimerRef.current) {
          clearTimeout(posOverrideTimerRef.current)
          posOverrideTimerRef.current = null
        }
        await act('updateSettings', { patch: { capsulePos: null, capsuleDock: null } })
      }, [act])

      const expandDock = useCallback(() => {
        setDockOverride(null)
        act('updateSettings', { patch: { capsuleDock: null } }).then(result => {
          if (!result || result.ok !== true) setDockOverride(undefined)
        })
        // Let React swap the handle for the capsule, then continue keyboard
        // focus on the capsule's main button (expanding does not open the panel).
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const target = document.querySelector('[data-fw="capsule"] [data-fw="open-panel"]')
            if (target instanceof HTMLElement) target.focus({ preventScroll: true })
          })
        })
      }, [act])

      if (!snapshot) {
        if (!loaded) return null
        return h(
          React.Fragment,
          null,
          h('style', null, CSS),
          h(
            'div',
            { className: 'fw-root' },
            h(
              'button',
              {
                type: 'button',
                className: 'fw-error-pill',
                onClick: () => refresh({ quiet: false }),
                'data-fw': 'retry',
              },
              h(Icon, { name: 'refresh', size: 15 }),
              loadFailed ? t('errorPillRetry') : t('errorPillLoading'),
            ),
          ),
        )
      }

      const copy = modeCopy(state, t)
      const remaining = remainingOf(session, now, state.lastSettledAt)
      const flow = isFlowSession(session)
      const liveElapsed = liveElapsedOf(session, now, snapshot.now)
      const capsuleTime = mode === 'focus'
        ? (flow ? fmtElapsed(liveElapsed) : fmtClock(remaining))
        : fmtClock(remaining)
      const capsuleWorld = capsuleWorldText(snapshot, content, now, t)
      const capsuleDetail = mode === 'idle'
        ? (quickMode === 'flow'
          ? t('capsuleQuickStartFlow')
          : t('capsuleQuickStart', { minutes: state.settings.defaultFocusMin }))
        : (mode === 'focus' && flow
          ? t('elapsedAria', { time: fmtElapsed(liveElapsed) })
          : t('remainingAria', { time: fmtClock(remaining) }))
      const unreadSuffix = pendingReportVisible ? ` ${t('capsuleUnreadReport')}` : ''
      const capsuleAria = `${t('capsuleOpenAria', { kicker: copy.kicker, detail: capsuleDetail, world: capsuleWorld })}${unreadSuffix}`
      const dockAria = `${t('capsuleExpandAria', { kicker: copy.kicker, detail: capsuleDetail, world: capsuleWorld })}${unreadSuffix}`
      const leafAria = `${t('openPanelAria')}${unreadSuffix}`
      const persistedDock = validCapsuleDock(settings.capsuleDock)
      const effectiveDock = dragPreview ? null : (dockOverride !== undefined ? dockOverride : persistedDock)
      const dockedNow = Boolean(effectiveDock)
      const showCapsuleEntry = !panelOpen && settings.showCapsule !== false && !narrow
      const handleCenterY = (() => {
        const min = CAPSULE_DOCK_HANDLE_HEIGHT / 2 + CAPSULE_EDGE
        const max = Number(viewport.height) - CAPSULE_DOCK_HANDLE_HEIGHT / 2 - CAPSULE_EDGE
        if (max < min) return Number(viewport.height) / 2
        return clamp(capsuleCenterNow.y, min, max)
      })()
      const bubbleStyle = (() => {
        if (!bubbleVisible) return undefined
        const W = Number(viewport.width) || 0
        const H = Number(viewport.height) || 0
        if (showCapsuleEntry) {
          if (dockedNow) {
            const top = clamp(handleCenterY - 36, 8, Math.max(8, H - 84))
            return effectiveDock === 'left'
              ? { left: `${CAPSULE_DOCK_HANDLE_WIDTH + 8}px`, top: `${top}px` }
              : { right: `${CAPSULE_DOCK_HANDLE_WIDTH + 8}px`, top: `${top}px` }
          }
          const { width, height } = capsuleLayout(viewport)
          const center = capsuleCenterNow
          const bubbleWidth = 236
          const left = clamp(center.x - bubbleWidth / 2, 12, Math.max(12, W - bubbleWidth - 12))
          const capsuleTop = center.y - height / 2
          if (capsuleTop > 110) {
            return { left: `${left}px`, bottom: `${Math.max(12, H - capsuleTop + 8)}px` }
          }
          return { left: `${left}px`, top: `${center.y + height / 2 + 8}px` }
        }
        return { right: '18px', bottom: '62px' }
      })()
      const overlayModalOpen = Boolean(onboardingVisible || reportVisible || startOpen || upgradeConfirmVisible || plotUnlockVisible || regionVisible)

      return h(
        React.Fragment,
        null,
        h('style', null, CSS),
        h('audio', {
          ref: ambientAudioRef,
          'data-fw': 'ambient-audio',
          preload: 'none',
          loop: true,
          'aria-hidden': 'true',
          style: { display: 'none' },
        }),
        h('audio', {
          ref: musicAudioRef,
          'data-fw': 'music-audio',
          preload: 'none',
          loop: true,
          'aria-hidden': 'true',
          style: { display: 'none' },
        }),
        panelOpen && !startOpen && !onboardingVisible && !reportVisible && !upgradeConfirmVisible && !plotUnlockVisible && !regionVisible
          ? h('div', {
            className: 'fw-panel-backdrop',
            'aria-hidden': 'true',
            onMouseDown: event => {
              if (event.target === event.currentTarget) setPanelOpen(false)
            },
          })
          : null,
        h(
          'div',
          {
            className: 'fw-root',
            'data-fw': 'root',
            // While a report/start/onboarding dialog is on top, the capsule,
            // leaf entry and panel are background UI: hide them from AT and
            // make them inert so only the topmost modal is exposed.
            'aria-hidden': overlayModalOpen ? 'true' : undefined,
            inert: overlayModalOpen || undefined,
          },
          !panelOpen && settings.showCapsule !== false && !narrow
            ? (dockedNow
              ? h(
                'div',
                {
                  ref: capsuleRef,
                  className: cx('fw-dock', effectiveDock === 'left' ? 'is-left' : 'is-right'),
                  style: { top: `${handleCenterY}px`, transform: 'translateY(-50%)' },
                  'data-fw': 'dock',
                  onPointerDown: onCapsulePointerDown,
                  onClickCapture: onCapsuleClickCapture,
                },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'fw-dock-main',
                    onClick: expandDock,
                    'aria-label': dockAria,
                    title: dockAria,
                    'data-fw': 'dock-handle',
                  },
                  h('span', { className: 'fw-dock-art' }, h(Art, { name: WHALE_ASSETS.icon, alt: '' })),
                  h('span', { className: cx('fw-dock-live', mode === 'break' && 'is-break', mode === 'focus' && session?.pausedAt != null && 'is-paused'), 'aria-hidden': 'true' }),
                  pendingReportVisible ? h('span', { className: 'fw-unread-dot', 'data-fw': 'unread-dot', 'aria-hidden': 'true' }) : null,
                ),
              )
              : h(
                'div',
                {
                  ref: capsuleRef,
                  className: cx('fw-capsule', capsulePlaced && 'is-placed', dragPreview && 'is-dragging'),
                  style: capsuleStyle,
                  'data-fw': 'capsule',
                  onPointerDown: onCapsulePointerDown,
                  onClickCapture: onCapsuleClickCapture,
                },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'fw-capsule-main',
                    onClick: openPanel,
                    'aria-label': capsuleAria,
                    title: capsuleWorld,
                    'data-fw': 'open-panel',
                  },
                  h(
                    'span',
                    { className: cx('fw-capsule-art', seasonEffects && `is-${timeOfDay}`) },
                    h(Art, { name: 'island.svg', alt: '' }),
                    h(
                      'span',
                      { className: 'fw-capsule-whale', 'aria-hidden': 'true', 'data-fw': 'capsule-whale' },
                      h(Art, { name: WHALE_ASSETS.icon, alt: '' }),
                    ),
                  ),
                  h(
                    'span',
                    { className: 'fw-capsule-body' },
                    h(
                      'span',
                      { className: 'fw-capsule-kicker' },
                      h('span', { className: cx('fw-live-dot', mode === 'break' && 'is-break', mode === 'focus' && session?.pausedAt != null && 'is-paused') }),
                      copy.kicker,
                      pendingReportVisible ? h('span', { className: 'fw-unread-dot', 'data-fw': 'unread-dot', 'aria-hidden': 'true' }) : null,
                    ),
                    mode === 'idle'
                      ? h(
                        'span',
                        { className: 'fw-capsule-desc', style: { fontSize: 12.5, color: 'var(--dsw-alias-label-primary, #2b2620)', fontWeight: 600 } },
                        quickMode === 'flow'
                          ? t('capsuleQuickStartFlow')
                          : t('capsuleQuickStart', { minutes: state.settings.defaultFocusMin }),
                      )
                      : h('span', { className: 'fw-capsule-time', 'data-fw': 'capsule-time' }, capsuleTime),
                    mode === 'idle'
                      ? null
                      : h('span', { className: 'fw-capsule-desc' }, mode === 'focus' ? (session.label || destinationName(content, session.destinationId, '', t)) : t('capsuleBreakDesc')),
                    h('span', { className: 'fw-capsule-desc fw-capsule-world', 'data-fw': 'capsule-world', title: capsuleWorld }, capsuleWorld),
                  ),
                ),
                h(
                  'span',
                  { className: 'fw-capsule-action' },
                  mode === 'idle'
                    ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'fw-capsule-play',
                        onClick: () => quickStart(),
                        disabled: busy,
                        'aria-label': quickMode === 'flow'
                          ? t('quickStartFlowAria')
                          : t('quickStartAria', { minutes: state.settings.defaultFocusMin }),
                        title: quickMode === 'flow'
                          ? t('quickStartFlowAria')
                          : t('quickStartAria', { minutes: state.settings.defaultFocusMin }),
                        'data-fw': 'quick-start',
                      },
                      h(Icon, { name: 'play', size: 19 }),
                    )
                    : h(IconButton, { icon: 'chevron', label: t('openPanelFullAria'), className: 'fw-capsule-chevron', onClick: openPanel }),
                ),
              ))
            : null,
          !panelOpen && (settings.showCapsule === false || narrow)
            ? h(
              'button',
              {
                type: 'button',
                className: 'fw-mini',
                onClick: openPanel,
                'aria-label': leafAria,
                title: t('appName'),
                'data-fw': 'open-panel-mini',
              },
              h(Icon, { name: 'leaf', size: 18 }),
              pendingReportVisible ? h('span', { className: 'fw-unread-dot', 'data-fw': 'unread-dot', 'aria-hidden': 'true' }) : null,
            )
            : null,
          bubbleVisible && bubbleCopy
            ? h(
              'button',
              {
                type: 'button',
                className: cx('fw-report-bubble', bubbleLeaving && 'is-leaving'),
                style: bubbleStyle,
                onClick: () => {
                  if (bubbleLeaving) return
                  setBubbleInteracting(false)
                  openPanel()
                },
                onMouseEnter: () => setBubbleInteracting(true),
                onMouseLeave: () => setBubbleInteracting(false),
                onFocus: () => setBubbleInteracting(true),
                onBlur: () => setBubbleInteracting(false),
                'data-fw': 'report-bubble',
              },
              h('span', { className: 'fw-report-bubble-title' }, bubbleCopy.title),
              h('span', { className: 'fw-report-bubble-body' }, bubbleCopy.body),
            )
            : null,
          h('span', { className: 'fw-sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', 'data-fw': 'report-bubble-live' }, liveAnnouncement),
          panelOpen
            ? h(Panel, {
              snapshot,
              now,
              busy,
              act,
              onClose: () => setPanelOpen(false),
              onOpenStart: openStart,
              requestNotifyPermission,
              showError,
              t,
              content,
              lang,
              ambient,
              music,
              seasonInfo,
              timeOfDay,
              seasonEffects,
              viewport,
              capsuleCorner,
              onCapsulePreset: setCapsuleCorner,
              onResetCapsule: resetCapsule,
              onImport: handleImport,
              onExport: handleExport,
              onOpenPlotUnlock: openPlotUnlock,
              onOpenRegion: openRegion,
              onUpgradePurchased: handleUpgradePurchased,
              onOpenUpgradeConfirm: openUpgradeConfirm,
              cropUnlockNotice,
              onDismissCropUnlock: dismissCropUnlock,
              useSessions,
            })
            : null,
        ),
        onboardingVisible
          ? h(WelcomeModal, {
            snapshot,
            busy,
            onStart: () => quickStart(snapshot.state.settings.defaultFocusMin, snapshot.state.world.lastDestinationId || 'near-forest'),
            onExplore: explore,
            onDismiss: dismissOnboarding,
            t,
          })
          : reportVisible
            ? h(ReportModal, {
              snapshot,
              now,
              busy,
              onAccept: acceptReport,
              onContinue: continueFromReport,
              t,
              content,
            })
              : startOpen
                ? h(StartSheet, {
                  snapshot,
                  busy,
                  onClose: () => setStartOpen(false),
                  onStart: handleStart,
                  t,
                  content,
                  useSessions,
                  lang,
                })
                : upgradeConfirmVisible && upgradeConfirmUpgrade
                  ? h(UpgradeSeedConfirmModal, {
                    upgrade: upgradeConfirmUpgrade,
                    preview: upgradeConfirmSeedPreview,
                    busy,
                    onConfirm: confirmUpgradePurchase,
                    onClose: closeUpgradeConfirm,
                    t,
                  })
                : plotUnlockVisible && plotUnlockUpgrade
                  ? h(PlotUnlockModal, {
                    upgrade: plotUnlockUpgrade,
                    plotIndex: plotUnlockTarget?.plotIndex,
                    coins: Number(state?.world?.coins) || 0,
                    mode: session?.kind || 'idle',
                    busy,
                    onConfirm: confirmPlotUnlock,
                    onClose: closePlotUnlock,
                    prerequisiteName: plotUnlockPrerequisiteName,
                    returnFocus: plotUnlockReturnFocusRef.current,
                    t,
                    seedPreview: derived?.upgradeSeedPreviews?.[plotUnlockUpgrade.id] || null,
                  })
                  : regionVisible && regionDestination
                    ? h(RegionPageModal, {
                      destinationId: regionTarget,
                      content,
                      state,
                      t,
                      onClose: closeRegion,
                    })
                    : null,
        h(Toast, { tone: toast?.tone, visible: Boolean(toast) }, toast ? toastText(toast, t) : ''),
      )
    }

    // ------------------------------------------------------------------ entry
    /**
     * @param {object} ctx - Client context (slots + locale).
     */
    function apply(ctx) {
      const locale = ctx.locale
      if (locale && typeof locale.register === 'function') {
        ctx.effect(() => {
          try {
            return locale.register(NS, { zh: DICT_ZH, en: DICT_EN })
          } catch (error) {
            // Never let a dictionary clash take the whole overlay down; the
            // fallback translator still renders Chinese.
            console.warn('[focus-world] locale registration failed:', error)
            return undefined
          }
        }, 'focus-world: dictionaries')
        if (typeof locale.bind === 'function') {
          try {
            const bound = locale.bind(NS)
            if (typeof bound === 'function') activeT = bound
          } catch {
            // keep the built-in fallback translator
          }
        }
      }
      const getActiveLocale = () => {
        try {
          const snap = locale && typeof locale.getLocale === 'function' ? locale.getLocale() : null
          return snap && typeof snap.active === 'string' && snap.active ? snap.active : 'zh'
        } catch {
          return 'zh'
        }
      }
      const subscribeLocale = fn => {
        if (locale && typeof locale.subscribe === 'function') return locale.subscribe(fn)
        return () => {}
      }
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'focus-world.overlay',
        order: 72,
        locale: NS,
        inject: () => ({ getActiveLocale, subscribeLocale }),
      }, Overlay))
    }

    return {
      inject: ['slots', 'locale'],
      apply,
      // Read-only handles for offline checks (dictionary parity, pure helpers).
      __testing: {
        NS,
        VERSION,
        zh: DICT_ZH,
        en: DICT_EN,
        errorKeys: ERROR_KEYS,
        ambientAssets: AMBIENT_ASSETS,
        musicTracks: MUSIC_TRACKS,
        musicLabelKeys: MUSIC_LABEL_KEYS,
        musicAssets: MUSIC_ASSETS,
        musicGroups: MUSIC_GROUPS,
        musicDefaultVolume: MUSIC_DEFAULT_VOLUME,
        resolveMusicTrack,
        resolveMusicVolume,
        seasonAssets: SEASON_ASSETS,
        weatherAssets: WEATHER_ASSETS,
        sceneLightAssets: SCENE_LIGHT_ASSETS,
        sceneGlowAssets: SCENE_GLOW_ASSETS,
        sceneBaseAssets: SCENE_BASE_ASSETS,
        sceneFeatureAssets: SCENE_FEATURE_ASSETS,
        sceneWeatherAssets: SCENE_WEATHER_ASSETS,
        plotSeasonAssets: PLOT_SEASON_ASSETS,
        plotSeasonDecal,
        WHALE_ASSETS,
        REGION_KEYS,
        REGION_ARRIVAL_WHALE,
        regionArrivalWhale,
        whalePoseForSession,
        whaleSceneAsset,
        whaleIdlePose,
        whaleScenePose,
        whaleAltKey,
        deriveSeasonWeather,
        deriveTimeOfDay,
        sceneLayerPlan,
        validCapsuleDock,
        capsuleDockSide,
        capsuleWorldText,
        reportBubbleCopy,
        reportNoticeKey,
        journalCompletionKey,
        journalCompletionEyebrowKey,
        journalCompletionSignKey,
        validArtName,
        regionPageAvailable,
        regionUpgradeTarget,
        regionPageVisible,
        regionKeeperKey,
        fmtClock,
        fmtElapsed,
        fmtDuration,
        formatDateTime,
        stampForFile,
        validateImportText,
        validateImportEnvelopeShape: validateImportText,
        cropStage,
        cropArt,
        reportTitle,
        isFlowSession,
        isFlowEvent,
        lastFocusMode,
        formatSeedCrops,
        localizedContent,
        localizedMail,
        mailOpener,
        mailViewItems,
        mailCurrentItemKey,
        mailTabIndicator,
        mailSeenKeyAfter,
        visibleTabOrder,
        effectiveTabFor,
        nextTabId,
        tabAriaState,
        mailAssets: MAIL_ASSETS,
        mailArt: MAIL_ART,
        mailArtAssets: MAIL_ART_ASSETS,
        MAIL_KEEPSAKE_ID,
        pickDshSessions,
        destinationName,
        localizedDiscovery,
        growthUpgradeList,
        upgradePrerequisiteNames,
        upgradeRequirementCopy,
        upgradeBenefitCopy,
        cropPlantingPlan,
        reportRoundSummary,
        reportIsFirstRareHarvest,
        seedPreviewCopy,
        needsSeedPurchaseConfirm,
        notificationPermissionState,
        plotUpgradeForIndex,
        plotBoardCopy,
        plotUnlockAvailability,
        decorationAsset,
        decorationList,
        capsuleLayout,
        defaultCapsuleCenter,
        clampCapsuleCenter,
        capsulePresetPosition,
        activeCapsuleCorner,
        toastText,
        components: { Overlay, Panel, StartSheet, ReportModal, ReportEventView, SeedAfterPurchase, UpgradeSeedConfirmModal, PlotUnlockModal, RegionPageModal, WelcomeModal, DshSessionPicker, SeasonLayer, PlotSeasonDecal, Modal, Toast, HarvestBlock, DiscoveryCard, MailPanel, MailPanelView, MailHead, MailLights, MailLetterSheet, MailSlip, MailReplyForm, MailEnvelopeGlyph },
        hooks: { useFocusWorld, useAmbientAudio, useMusicAudio, useActiveLocale },
      },
    }
  },
})
