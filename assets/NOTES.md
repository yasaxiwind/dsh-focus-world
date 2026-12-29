# 专注小世界 · 美术与声音资源

美术全部为原创 SVG，无外链、无脚本、无事件处理器、无字体文件；透明背景的小图由界面容器裁切/衬底。环境音为原创离线程序合成的 WAV 循环，音乐为 4 首原创离线合成的 OGG Vorbis 循环；均不含外部录音或采样。可以在浅色与深色主题下使用。

> 评审与测量记录保存在维护者的发布归档中，不随 npm 包发布；下文中的 `release-archive/` 是该归档的占位标记。

## 文件

| 文件 | 画布 | 用途 |
|---|---|---|
| `island.svg` | 560×260 | 小岛面板顶部场景：太阳、云海、草地、三棵树、小屋、踏脚石、花与石头 |
| `helper-idle.svg` / `helper-work.svg` / `helper-rest.svg` | 48×48 | 帮手「小苔」的待机 / 专注照料 / 休息姿势 |
| `whale-idle.svg` / `whale-away.svg` / `whale-back.svg` | 160×96 | 鲸鱼伙伴「云舟 / Yunzhou」的场景姿态：待机（平飞睁眼）/ 出门探险（专注与暂停共用；鼻尖抬约 7°、云翼后掠、灯笼后摆、尾迹云絮）/ 休息归来（鼻尖低约 4°、闭眼、云翼收拢、云枕、灯笼安放微暗）；透明背景、同一站位面向右，共用同一色板与主体轮廓 |
| `whale-icon.svg` | 64×64 | 「云舟」专用简化图标：胶囊徽章（24px，28px 奶油圆底）与贴边把手 dock（32px）；独立绘制的简化造型（非场景姿态缩小），保留暮青鲸身、奶油脸腹、陶土颈带、金色星波徽记与星光灯笼 |
| `region-wickholm-cape.svg` | 560×260 | 阶段 3A 区域页场景「潮灯岬」：深蓝暮色海雾、奶油石灯塔（单道珊瑚带、深青灯帽、金色灯室）、亮灯小屋、潮痕石阶与靠墙朝海的邮筒；不含阿汐、云舟或飞舞信件；右上天区留给鲸鱼叠层 |
| `discovery-wickholm-01.svg` … `-08.svg` | 240×160 | 阶段 3A 潮灯岬 8 条发现插画（6 普通 + 2 稀有）：普通为雾纸底 + 墨线框，06/08 稀有为暮蓝底 + 金线/角星；08 为阿汐首次出现（手提普通黄铜灯，无信件/邮袋/长杖） |
| `whale-hail.svg` | 160×96 | 云舟第 5 姿态「候灯 / Hail the Lamp」：鼻尖轻抬、灯笼前举、云翼轻扬；仅用于区域页叠加与入场演出，不改变 idle/away/back 的会话姿态映射 |
| `region-ember-spring.svg` | 560×260 | 3C-11 暖泉坳区域页场景：背风石坳、圆石池、平直奶油白气、池沿薄霜、石缝暖色、平石旧木勺；上右鲸鱼 lane 留空，无人物/建筑/灯塔/文字 |
| `discovery-ember-01.svg` … `-08.svg` | 240×160 | 3C-11 暖泉坳 8 条发现插画（01–06 普通、07–08 稀有）：01 白气先到、02 不结冰的小池、03 石缝里的暖、04 旧木勺、05 水汽写的字、06 地底的雨声、07 暖处的花（rare）、08 烘暖的翅膀（rare）；普通为蒸汽奶油纸、rare 为窑褐金线纸；无字无 Axi/Mail/旧区母题 |
| `whale-ember.svg` | 160×96 | 3C-11 暖泉坳到达姿态：云舟鼻尖向下、云翼松收、灯笼低垂，只用于 Ember Spring 区域页（`REGION_ARRIVAL_WHALE`）；不在 `WHALE_ASSETS` 8 键/会话姿态内，不回落 `whale-hail` |
| `region-saltmirror-flats.svg` | 560×260 | 3D 盐镜原区域页场景：雨后浅盐湖、盐壳、浅水与旧木耙；上右鲸鱼 lane 留空，无人物/文字；10,840 B |
| `region-highmoor.svg` | 560×260 | 3D 云上坪区域页场景：高坪草甸、云瀑、云海裂口与远处小岛灯；上右鲸鱼 lane 留空，无人物/文字；13,653 B |
| `discovery-saltmirror-01.svg` … `-12.svg` | 240×160 | 3D 盐镜原 12 条发现插画（9 普通 + 3 稀有：10–12 稀有）；12 卡合计 105,042 B |
| `discovery-highmoor-01.svg` … `-12.svg` | 240×160 | 3D 云上坪 12 条发现插画（9 普通 + 3 稀有：10–12 稀有）；12 卡合计 118,851 B |
| `whale-saltmirror.svg` | 160×96 | 3D 盐镜原到达姿态，仅用于区域页（`REGION_ARRIVAL_WHALE`）；不属 `WHALE_ASSETS` 8 键，失败关闭不回落 hail；5,839 B |
| `whale-highmoor.svg` | 160×96 | 3D 云上坪到达姿态，仅用于区域页（`REGION_ARRIVAL_WHALE`）；不属 `WHALE_ASSETS` 8 键，失败关闭不回落 hail；6,355 B |
| `mail-seal.svg` | 64×64 | 阶段 3B 邮局文具：珊瑚色蜡封，奶油四角星落在第二只杯子上；仅用于友谊留页（50px），不是普通信件的徽章 |
| `mail-postmark.svg` | 72×72 | 阶段 3B 邮局文具：可可色外环与海青内环的邮戳，3+1 灯刻度与潮线；普通信纸 46px、往来列表 34px；纯装饰、无文字无日期 |
| `crop-{sprout,rainbud,gold,star,radish,berry,glowgrass}-{seed,young,ripe}.svg` | 48×48 | 七种作物各三个阶段（晨芽、雨前笋、金穗、星蓝花、白露萝、山莓、夜光草）；田地卡片中放大显示；共用同一土垄，识别特征位于上半部 |
| `plot-empty.svg` | 96×72 | 空闲/占用田地的木土底图 |
| `coin.svg` | 24×24 | 金币资源图标 |
| `compass.svg` | 24×24 | 发现/路线图标 |
| `leaf.svg` | 24×24 | 专注时长/叶子图标 |
| `spark.svg` | 24×24 | 发现提示、稀有标记 |
| `deco-lantern.svg` | 64×64 | 已购装饰：檐下暖灯 |
| `deco-birdhouse.svg` | 64×64 | 已购装饰：树梢鸟屋 |
| `deco-swing.svg` | 64×64 | 已购装饰：树下秋千 |
| `deco-mailbox.svg` | 64×64 | 已购装饰：路口邮筒 |
| `season-petal.svg` / `season-firefly.svg` / `season-leaf.svg` / `season-snow.svg` | 16×16 | 季节粒子的单粒子精灵；由界面重复渲染与动画 |
| `weather-rain.svg` | 16×16 | 天气雨滴粒子精灵 |
| `ambient-rain.wav` / `ambient-breeze.wav` / `ambient-stream.wav` | 10.0 秒，22050 Hz，单声道，16-bit PCM | 雨声、林风、溪流的离线环境音循环（每条约 431 KiB） |
| `music-saltmirror.ogg` / `music-highmoor.ogg` / `music-between-pages.ogg` / `music-evening-lamp.ogg` | OGG Vorbis，44.1 kHz 立体声，72 / 80 / 72 / 75 秒 | 4 首原创离线音乐循环（2 首环境音乐 + 2 首轻音乐），合计 3,204,520 B；详见下文 3D-03 |
| `../icon.svg` | 36×36 | DSH 插件图标（无底块） |
| `../docs/preview.svg` | 640×300 | 插件详情页的单图预览（无文字） |
| `../scripts/make-ambient.py` | — | 环境音生成脚本（Python 标准库 + numpy，可重现） |

## 2B 鲸鱼伙伴「云舟 / Yunzhou」

- 方向：**C — Lantern glider（提灯滑翔者）**；原名只存在于文案与 `alt`，**不写进任何画面**（无字母/数字/水印/签名）。
- 造型/身份锁：圆胖短身（约 2.5:1，含云帽约 2:1）面向右；**暮青色云帽/鲸背/云翼与云朵背峰** + **燕麦奶油色脸与小腹** + **陶土/珊瑚色颈带**（带尾向后）+ **垂挂的星光灯笼**（暖金、无光束/射线）+ 鲸背 **金色星波徽记**（四角星 + 阶梯波纹）与 3 颗星点；尾部为两条奶油色云带 + 暮青云尖；云翼后缘为陶土色云朵。**不带挎包**；无喷水/海浪/海洋/牙齿；不做官方 DSH/DeepSeek 式蓝白鲸或 logo 轮廓。
- 三姿态同画布、同站位/枢轴、同色板：`whale-idle` 平飞睁眼、灯笼轻垂；`whale-away` 鼻尖抬约 7°、云翼后掠、颈带尾/带尾后摆、灯笼后摆、身后 3 缕云絮与 2 颗金色小星点；`whale-back` 鼻尖低约 4°、闭眼微笑、云翼收拢、云枕托身、灯笼安放且金调变暗（`#E3B65A`/`#F4D88F`/`#C9963F`）。
- 画布与留白：场景 160×96（透明），可见内容约在 x 25–153、y 12–93（idle 为 x 29–152、y 16–91；away/back 因后摆与云枕略宽/略低）；左侧透明内缩与尾迹内收使 `.fw-whale` 的可见鲸身避开顶部居中季节 chip。图标 64×64（透明）。
- 场景色板：暮青 `#6D7F96` / `#93A6B8` / `#52637A`；奶油/燕麦 `#F3ECDC` / `#FFF9EC` / `#F1DFC0`；陶土/珊瑚 `#C88E6B` / `#DDA98C` / `#A97155`；灯笼金 `#F4D88F` / `#FBEAB8` / `#E3B65A` / `#C9963F`；描边暖可可 `#4A3F35`；云絮/云枕 `#FAF4E6` / `#FFFBF2` / `#DCE6E2` / `#D5E1DE` / `#AFC4C9`；眼/眉/微笑仅用暖可可。不用品牌蓝、纯黑、渐变或滤镜。
- 线条与画法：像素阶梯 + 圆角混合、平涂与硬边阶梯高光；场景主轮廓 2.6、云朵/云翼/带子 2.6（圆角并合）、内部细节 1.4–2.2；图标为独立简化绘制，主轮廓 3.2、细节 1.8–2.6，24px 下保留鲸形、金灯笼/星与奶油脸三个可辨元素。
- 体积：`whale-idle.svg` 4,808 B、`whale-away.svg` 5,599 B、`whale-back.svg` 5,484 B、`whale-icon.svg` 1,971 B，合计 **17,862 B**（各自 ≤6 KB，图标 ≤2 KB，合计 ≤20 KB）。
- 原创性：四个文件均为手写原创 SVG，仅借鉴「鲸鱼」这一自然意象（圆胖鲸身、云状背峰、尾鳍与灯笼），**不使用 DeepSeek/DSH 官方 logo、品牌蓝白鲸鱼轮廓、喷水/海浪图形，也不使用任何其他插件、游戏或第三方素材**；星波徽记是本项目自定的四角星 + 阶梯波纹，不是文字或品牌标记。
- 静态安全：无 `<text>`/`<tspan>`/`<image>`/`<script>`/`<foreignObject>`/`<style>`/动画（SMIL 或 CSS）/滤镜/渐变/蒙版/位图/外部 URL/事件属性/外部字体；仅用内部 `#id` 的 `<use>` 复用同一形状。

## 配色

- 鼠尾草绿：`#8FAF7C`、`#A9C58F`、`#B4CC9A`、`#6F9465`，描边 `#3E4F3A`
- 陶土/木色：`#C88E6B`、`#A97155`、`#D9A57E`，描边 `#4A3F35`
- 奶油/纸色：`#F8F0DC`、`#FFF9EC`、`#F4F1E8`
- 天空/水：`#C9DCE3`、`#D5E7EE`、`#F4FBFA`
- 暖光/风铃金：`#E3B65A`、`#F4D88F`
- 白露萝：象牙白根 `#F3ECDC`、高光 `#FFF9EC`、淡紫 `#CDBBDD`、折痕 `#9E86B5`，根描边 `#5B4A5F`；叶沿用鼠尾草绿
- 山莓：珊瑚红果 `#D98070`、高光 `#F4B7A6`、暗部 `#A85456`，果描边 `#4A3F35`；花 `#FFF9EC` + 花心 `#F3D68A`；丛叶 `#5F8660`、`#8FAF7C`、`#B4CC9A`
- 夜光草：深青叶 `#24423D`、`#2F5A52`、`#4E7F6F`、`#6E9C8A`，描边 `#1F3833`；光荚 `#F2E9A8` / `#FFF8D9` / `#D9C97C`，描边 `#6A6636`；星屑 `#F3D68A`、`#F7E3A6`

## 说明

- 美术为本项目原创，未使用任何现有游戏或插件的 IP 素材。
- 环境音为程序合成（种子固定，可重现），不含外部采样；生成方式与校验见 `scripts/make-ambient.py`。
- 场景与图标由界面内引用，文件名需要在 `client.js` / `index.js` 的 `assets` 与 `icon.svg` 位置保持不变；2B 鲸鱼四文件名由 `client.js` 的 `WHALE_ASSETS` / `whaleSceneAsset` 引用（`whale-idle.svg`、`whale-away.svg`、`whale-back.svg`、`whale-icon.svg`），不得改名。
- 作物 SVG 只用平涂填色与深色描边（主轮廓 2px、种子小元素 1.6px），无渐变、滤镜、透明度、脚本或外链；白露萝、山莓、夜光草三组新增素材延续同一土垄路径，并分别以「圆白根 + 淡紫肩 + 露珠」「珊瑚红果簇 + 奶白五瓣花」「深青弯草 + 暖金光荚 + 星屑」区分轮廓与色系，不用蓝紫与大面积金色。
- 图标与预览图没有嵌入栅格图；全部是自包含矢量。装饰与季节粒子仅通过 `<img>`/CSS 引用，不执行任何内嵌代码。
- 2B 鲸鱼伙伴「云舟」4 个文件已通过真实尺寸（场景 380–404px 宽、16:8 窄屏、中文与 English 季节 chip、24/32px 图标）渲染检查；透明留白与尾迹位置按「季节 chip 居中」的最终界面校正。

## 3A 潮灯岬 / Wickholm Cape

- 方向：**A — Dusk Tide & Lamp（深蓝暮潮 + 暖灯）**；海雾、暮色海面、一座被照看的灯塔和守灯人的整洁小屋。场景使用 560×260 全幅画面；阿汐不在场景中，云舟作为区域页叠层出现；没有飞舞的信封或信件。整体沿用 2B 的暖可可描边、平涂与像素阶梯语言。
- 场景色板：深暮天空 `#1B2A40` / `#21354E` / `#29415B` / `#324E67` / `#3D5C73` / `#4A6B7F` / `#5C7C8A`，余晖 `#9D8581` / `#C59C84`；海面 `#3B5D76` / `#35566E` / `#2E4D65` / `#28445B` / `#223C53`，浪脊与泡沫 `#4F7590` / `#5E849B` / `#6F92A6` / `#557C93` / `#DDE4DA` / `#E7E7DA`；岬角草与岩 `#2E4E4D` / `#3B5E58` / `#557C6F` / `#7A9A87` / `#263A4F` / `#33495F` / `#1D2636`；灯塔奶油石 `#EFE5CF` / `#FFF8E8` / `#CFC0A7`，珊瑚带 `#D9795E` / `#F09C7E` / `#B35A47`，深青灯帽 `#25515A` / `#3A6F77` / `#163840`，灯室 `#FFE08C` / `#FFF4CE` / `#FFFCEB`；小屋一处亮窗 `#FFEDBB` / `#FFF8DC` / `#F8D283`；邮筒珊瑚 `#D47C66` / `#EEA189` / `#A95847`，黄铜 `#F2C36B` / `#C9963F`；描边 `#4A3F35`。
- 场景构图：水平海平线 y=146；中央灯塔为唯一强竖向，灯室与一处小屋窗是仅有的暖光；石阶从屋前斜向水边；靠墙铸铁邮筒面向海（与岛上 `deco-mailbox.svg` 轮廓/色系不同）；右上天空安全区（源坐标 x 364–476、y 13–80.2）只保留天空色带，用于 `.fw-region-whale` 叠层。场景里没有阿汐、云舟、飞舞信件、可读文字/数字、红白条纹灯塔、船、锚或海鸥；也没有 DSH/DeepSeek 标志或第三方 IP。
- 发现插画：8 张 240×160 的「雾中信片」；普通卡（01–05、07）为雾纸底 `#EEF1E6` + 墨线框，稀有卡（06、08）为暮蓝底 `#2C4058` + 墨线/金线双框 + 暖晕 + 四角星。08 是阿汐唯一出现的画面：赭黄油布雨帽/侧雨翼、深色短鬓发、暖褐肤色、平静直眉平视与浅笑、风暴靛油布外套、奶油领口/袖口与盘扣、珊瑚领巾、海玻璃贴袋、奶油潮汐簿，手持**普通黄铜手提灯**（橙色小火，不是云舟的星灯，无星波/魔法）；没有信封、邮袋、邮戳或长钩杖。01–07 没有阿汐。所有“字迹”都只是抽象墨划/点，不是可读文字或数字。
- 云舟「候灯」：与 idle/away/back 共用 160×96 画布、朝向、身体/腹部/星波路径与色板；鼻尖 `rotate(-3 84 50)`、云翼 `rotate(5 96 63)`、灯笼前摆 `rotate(-12 121 70.5)`，保留星光灯笼、四角暖晕、星波徽记、尾迹云絮与两颗小星点；透明背景、无挎包/信件/文字；既有 4 个鲸鱼文件逐字节冻结。
- 体积：`region-wickholm-cape.svg` 41,223 B（≤50 KiB）、`whale-hail.svg` 6,301 B（≤6.5 KiB）、8 张发现插画合计 82,827 B（单张 7,180–16,218 B，均 ≤16 KiB；08 为 16,218 B，余量 166 B）；3A 新文件合计 **130,351 B**。场景/插画/鲸鱼均通过静态安全扫描（扁平填色/描边，无渐变/滤镜/蒙版/文字/脚本/图片/动画/外链/事件），旧资产哈希不变。
- 原创性：场景、阿汐、发现插画与鲸鱼为项目原创矢量绘制；只使用自然意象（灯塔、海雾、潮痕、鲸鱼、灯笼、纸张）并沿用本项目既定角色/配色；不借用任何 DSH/DeepSeek 官方图形、品牌蓝白鲸、既有游戏/插画 IP 或笔迹。阿汐只作为 3A 的相遇人物出现；3A 不含邮局/写信 UI。

## 3B 邮局与来信 / Post Office

- 方向 **A — 灯下信笺 / The Lamp-Lit Letter**：信纸是画面主角，不是收件箱。暮色条页头（3+1 灯刻度）用深暮靛 `#1B2A40` / `#21354E` / `#29415B` / `#2F4861` 与余晖线 `#9D8581`；信纸在浅色与深色主题下都保持奶油纸 `#FFF8E8` / `#F6EDDA`；暖可可描边 `#4A3F35`，墨色正文 `#3A3129`、次要文字 `#6B5B45`、纸边 `#D8C9B0` / `#CDBEA6`；珊瑚 `#D9795E` / `#F0A083` / `#C86952`（回信条左边、蜡封）；灯金 `#E3B65A` / `#F4D88F` / `#FBEAB8`（灯刻度、选中单选、留页内金线）。信纸用局部衬线栈，界面外壳继续使用 DSH token。
- 3B 只新增 2 个原创 SVG：`mail-seal.svg`（64×64，1,334 B，SHA-256 `589ac978f78bbc8a126c5032fed0b5f4a344bb466ef9b85837d35993a4ce3ade`）是蜡封：十二瓣珊瑚色圆印、可可线、奶油四角星与第二只杯子；只用在最终友谊留页，绝不用作普通信件徽章或奖励徽章。`mail-postmark.svg`（72×72，1,350 B，SHA-256 `70f8b8ad594a0fd3eb910af99607b1376efbd082d935434261b6eafed4b7399a`）是邮戳：可可外环、海青内环、三枚金灯加一枚小亮光（3+1）与两道潮线；用于信纸 46px、往来信件列表 34px，旋转 −7°。合计 **2,684 B**（每枚 ≤2.5 KB、合计 ≤5 KB），均以 `alt=""` 作纯装饰引用，不烘焙文字、数字、日期或品牌标志。
- 无 3B 角色立绘、信件插画、头像或额外信封资产：等待/占位用组件内联的简化信封图形（`aria-hidden`），不进入资产表。留页金线、页头刻度、回信条左边线与信封折叠均用 CSS/内联 SVG；无渐变、滤镜、蒙版、动画或外链。更新过的 `assets/NOTES.md` 3A 资产（10 件）与 2B 鲸鱼 4 件保持不变。

## 3C-01 光影与灯火 / Light, veil & owned lantern（Wave 0 lite）

- 方向 **A — 岁时灯册 / The Lantern Almanac** 的 Wave 0：在现有 `island.svg` 上叠 4 张时段光幕与 2 张光晕，全部 560×260、原创扁平静态 SVG；不改旧资产。透明度/混合只在宿主 CSS：晨/午 `normal`（.24 / .15），昏/夜 `multiply`（.82 / .94），两张 glow 均为 `screen`（.86）。
- `island-light-morning.svg`（560×260，683 B）：暖玫瑰奶油全幅罩染、左上阶梯光带/顶边高光、玫瑰地平绶带与底部冷色云缘；`normal` .24。
- `island-light-afternoon.svg`（560×260，496 B）：近中性顶边奶白光、左侧日光条与下后方凉青楔形；`normal` .15，最轻一层。
- `island-light-dusk.svg`（560×260，1,344 B）：薰衣草天顶 / 杏色地平线 / 玫瑰中景 / 紫罗兰前景与两侧角，原有太阳加杏色阶梯光晕；`multiply` .82。
- `island-light-night.svg`（560×260，1,968 B）：靛蓝天顶与侧带、阶梯月光环围住小岛、深靛前景，原有太阳变安静的阶梯月盘；`multiply` .94，轮廓/色块仍可辨。
- `island-glow-lights.svg`（560×260，1,677 B）：公共灯火——暖窗（叠框/热窗格/窗棂/窗台）、五颗踏脚石路光短条、12 颗稀疏小星 + 2 颗四角星；不含檐灯；黄昏/夜晚 `screen` .86。
- `island-glow-lantern.svg`（560×260，921 B）：只画已购「檐下暖灯」的层叠灯晕、亮芯与椭圆地面光池（中心 374,133，对应 `.fw-deco--lantern` left 64% / top 45% / width 5.6%）；无窗光无星；仅黄昏/夜晚且拥有 `deco-lantern` 时 `screen` .86 挂载。
- 合计 **7,089 B**（≤18 KiB；各文件 683 / 496 / 1,344 / 1,968 / 1,677 / 921 B）。6 张均通过 `host.test.mjs` 的 `assertSafeFlatSvg`（无透明度/渐变/滤镜/蒙版/文字/脚本/外链）；星点与光晕避开标题带、鲸鱼位、帮手与状态块。字节表与哈希见 `release-archive/3c-01-art-report.md`，预览板在 `release-archive/3c-01-art/`。

## 3C-02 近郊林径 8 张旧发现邮片 / Edgewood Trail postcards

- 方向 **A — 蕨纸墨线 / Fern paper & warm ink**：为旧 24 条中的近郊林径这一批补 8 张原创 240×160 扁平静态 SVG（**普通 01–06，稀有 07–08**）；只新增 `art` 文件，不改旧标题、正文、稀有度、顺序，其余 16 条旧发现仍为纯文字。全部 `alt=""` 装饰引用，根元素带 `role="img"` 与非空中文 `aria-label`；画面无文字、无人物（旅者/阿汐/云舟等）、无动物角色、无可读字形/数字/logo。
- 普通版式：底 `#EEF0E3` 蕨纸 + 雾条 `#D8E1D1` / `#F7F5EA` + 暖可可墨线框 `#4A3F35` 2.6（inset 5.5，rx 12）；主色鼠尾草 `#7FA072`、橡果赭 `#C9963F`、陶土 `#C88E6B`、珊瑚 `#D9795E`；每张 2–4 处安静的页边记号（金四角星 + 小点/小橡叶）。稀有版式：暮蓝 `#2C4050` + 深带 `#243646`/`#1F3242` + 墨线框、内金线 `#EFC06A`（inset 11，2.0）+ 四角金星 + 暖色叠晕，主体为奶油/珊瑚/金受光，高光 `#DDE6C7`。
- 题材锁：01 一枚卷起的蕨芽螺旋 + 苔藓岸 + 单枚橡叶（1 螺旋）；02 一枚侧躺空橡果壳、带齿印的浅色内缘 + 干卷叶 + 小叶与 2–3 条沙沙短弧（1 壳）；03 腐木上恰好 5 朵灰褐菇、浅柄、歪斜如伞的一朵、伞缘水珠 + 一小汪水光（5 伞）；04 溪中圆石厚苔 + 恰好 3 株小蕨芽同向点头 + 单圈涟漪（3 蕨）；05 歪斜旧木路牌（木纹/钉子/藤蔓让到一旁/抽象绿漆刷痕，绝不画字）；06 一串三趾小脚印斜向上游，末枚在清浅溪边化淡消失（每枚 3 趾）；07 老橡树皮近景：浅月牙 + 2 簇顺树轮拉长的抽象划痕 + 深秋暖光带（2 簇、1 月）；08 暮色溪湾：金/奶油碎光与涟漪、细星屑旋涡、涡心小片平静凉水（无手/无萤火虫/无星片）。
- 体积（全部通过 host `assertSafeFlatSvg`；8 张合计 **74,145 B** ≤ 120 KiB；普通各 ≤12 KiB、稀有各 ≤16 KiB）：`discovery-near-forest-01.svg` 8,571 B · `-02` 7,403 B · `-03` 10,452 B · `-04` 9,368 B · `-05` 8,883 B · `-06` 8,156 B · `-07` 10,586 B（稀有）· `-08` 10,726 B（稀有）。字节表、SHA-256、G1/G2 自评与题材映射见 `release-archive/3c-02-art-report.md`，预览板与校验脚本在 `release-archive/3c-02-art/`。

## 3C-03 四季与天气 / Four seasons, features & weather（16 张场景家族）

- 方向 **A — 岁时灯册 / The Lantern Almanac** 的 Wave 1：4 张 opaque 季节底图 + 4 张透明季节特征 decal + 4 张既有光幕 + 2 张透明静态天气叠层 + 2 张既有光晕 = **16 张 560×260** 场景 SVG。`island.svg`（39,203 B，旧版含渐变）保持原样，仅作为原子降级底图；3A/3B/3C-01/3C-02 资产不改。
- **季节底图**（各 ≤28 KiB，4 张共 92,966 B）：`island-base-spring.svg`（25,508 B，樱粉花信：薄荷天空/暖绿草地/鲜叶树冠）、`island-base-summer.svg`（20,926 B，浓荫：青蓝天/祖母绿草地/浓密树冠）、`island-base-autumn.svg`（25,752 B，金信：薄暖天空/赭金草地/琥珀树冠）、`island-base-winter.svg`（20,780 B，雪眠：蓝白天空/霜草/蓝灰树冠；**不烘焙雪毯/雪帽/冰凌**）。四张同岛同锚点（树/小屋/路/浮土），flat static（无渐变/滤镜/透明度/文字/脚本/外链/位图）。
- **季节特征**（透明 decal，各 ≤4 KiB，4 张共 16,003 B）：`island-feature-spring.svg`（3,942 B，左树+小树粉花团、三叶草、落瓣 10 片）、`island-feature-summer.svg`（4,012 B，绿/金三叶草、亮枝、6 只奶油金蝶）、`island-feature-autumn.svg`（3,987 B，10 处叶团、14 片飘叶、7 处叶堆、金点）、`island-feature-winter.svg`（4,062 B，8 段雪毯+屋顶雪+檐边/三树雪帽+石径/大石雪+6 冰凌+草尖；透明孔洞）。特征只加装饰，不重复底图同一物；safe band 内为透明。
- **天气叠层**（透明，各 ≤3 KiB，共 4,534 B）：`island-weather-rain.svg`（1,575 B，34 道冷雨斜线 + 树冠水花/水面环）、`island-weather-snow.svg`（2,959 B，3 个大阶梯雪团 + 39 个圆/菱/十字雪片；只做空中飘雪，不含地面积雪）。冬季雪天 = `island-feature-winter` 地面积雪 + `island-weather-snow` 静态飘雪 + 既有 `season-snow` 粒子（只有一套雪粒子）；冬晴只有 feature 积雪；雨天隐藏飞行的季节粒子（只保留雨粒子）。
- 宿主机合成：base z0 normal 1 → feature z1 normal 1 → light z2（晨 .24/午 .15 normal；昏 .82/夜 .94 multiply）→ glow z3 .86 screen → weather z4（雨 .66 / 雪 .86 normal）→ particles z5；`.fw-art-stack` isolate；decoration z3/whale+helper z4/labels z5/close z6 不变。`seasonEffects=false` 只有原版 `island.svg`；base/light 失败原子降级 `island.svg` + 旧色 tint；feature/weather/glow 失败只丢该层；reduced motion 只停动画/转场，粒子仍可见。未加可访问性 summary（保留 alt="" + aria-hidden，404 字典键不变）。
- 合计：16 张 **120,592 B**（≤152 KiB hard，≤120 KiB target）；最大活动路径（冬夜+雪+拥灯 6 张）32,367 B（≤44 KiB）。字节与 SHA-256 详见 `release-archive/3c-03-art-report.md`、`3c-03-art/base/base-report.md`、`3c-03-art/overlays/report.md`；预览板在 `release-archive/3c-03-art/`。

## 3C-04 风铃谷 8 张旧发现邮片 / Windbell Valley postcards（旧 24 第二批）

- 方向 **A — 岁时灯册 / The Lantern Almanac** 的 D2 批次：8 张 240×160 原创扁平静态 SVG（6 普通 + 2 稀有），共 **66,075 B**（≤120 KiB 预算；普通 42,827 B，稀有 23,248 B）。**仅** `windbell-valley-01..08` 有 `art`；加上 3C-02 的 `near-forest-01..08`，旧 24 中 **16 条已有插画，`firefly-marsh-01..08` 仍纯文字**；命名沿用规范 `discovery-${discovery.id}.svg`（`discovery-windbell-valley-0N.svg`，不设短名别名）。
- 风铃谷纸色/气质：燕麦风纸底 `#F4EFE1` + 雾条 `#DFE9E7`/`#FBF5E7` + 墨线框 `#4A3F35`（2.6, inset 5.5, r12）；点缀空气蓝 `#83B3C1`、石板青 `#4F7A86`、风铃金 `#E7B65C`、珊瑚 `#D9795E`、鼠尾草 `#9BB79A`。稀有（07/08）暮蓝底 `#31465B` + 深带 `#283B50` + 金线 `#EFC06A`（2.0, inset 11）+ 四角星 + 冷高光 `#E3EAF0`/堆叠光晕。无人物/旅者/手/鲸鱼/阿汐/小苔/云舟/可读文字/logo/UI。
- `discovery-windbell-valley-01.svg`（common，10,067 B；G1 锚点字节冻结）：谷口第一户屋檐（板瓦/檐口/梁/墙+小圆窗）+ **一条**风铃串（四管、一颗溪石铃舌）+ 低宽闷声弧飘向打哈欠的远山；无招牌/多串/闪星/店面。
- `discovery-windbell-valley-02.svg`（common，11,573 B）：石墙+蓝藤蔓（薄透光叶）+ 摊开空白横线笔记本（**无字**），一页只有**一枚蓝叶印**与角落**一枚小薄荷叶**；无手/发光藤/品牌蓝。预算余 715 B。
- `discovery-windbell-valley-03.svg`（common，7,198 B）：半坡石木旧风车，四片布帆，2–3 道淡淡转动弧，一片帆带微粒；宽缓天空、两朵普通云；无现代风机/粮袋/忙碌农庄/村庄。
- `discovery-windbell-valley-04.svg`（common，3,162 B）：地形天然浅凹谷（**不是手/脸/嘴**），恰两组柔环（共四椭圆：近处一组大/深，返回一组小/浅，含在谷湾）；无对话框/文字/漫画声波。
- `discovery-windbell-valley-05.svg`（common，4,807 B）：田边一只晒白的**纸风车** + 地上清晰的**第二只影子风车**（同叶片几何、压扁旋转、自己的影柄）+ 一小道风线；浅纸色、无塑料高光/儿童/手。
- `discovery-windbell-valley-06.svg`（common，6,020 B）：草坡上一大片 4 段柔和云影（阴处 7 丛向右弯腰草尖，亮处 4 丛直立草尖，亮暗分明），上方一朵普通软云；无鲸形云/雨/旅者/硬边黑影。
- `discovery-windbell-valley-07.svg`（**rare**，15,654 B；G1 锚点字节冻结）：夜晚砾石溪岸，12 块冷亮石围着浅凹暗环，5 粒极小绿金种子带微弱平光晕（仅环内），一小角折起的口袋布沾 8 点淡淡亮屑；`#31465B` 暮蓝 + 金线 + 四角星；无大手电/大光球/成熟夜光草/手/过亮。预算余 730 B。
- `discovery-windbell-valley-08.svg`（**rare**，7,594 B）：**12 级**渐窄石阶爬升入淡雾（4 层雾带遮住顶端，非 900 级），坡顶低石上**一只小铜铃**（非风铃串），**恰三圈**金色声环荡过山谷，远处松影；无寺/山门/塔/人群/铭文。稀有暮蓝 + 金线 + 四角星。
- 与既有 3A 潮灯岬/3C-02 近郊林径卡并排不混：无灯塔/信/邮筒/海雾邮戳，无蕨/橡果/蘑菇/树皮刻痕/脚印；3A/3C-02/3C-01/3C-03 与旧 `island.svg` 全部未改。字节与 SHA-256 详见 `release-archive/3c-04-art/3c-04-art-report.md`，预览在 `release-archive/3c-04-art/`。

## 3C-05 萤火湿地 8 张旧发现邮片 / Firefly Marsh postcards（旧 24 收尾，全部有图）

- 方向 **A — 岁时灯册 / The Lantern Almanac** 的 D3 批次、旧 24 第三批：8 张 240×160 原创扁平静态 SVG（6 普通 + 2 稀有），共 **88,510 B**（≤120 KiB；普通 64,363 B，稀有 24,147 B）。**仅** `firefly-marsh-01..08` 补 `art`；3C-02 近郊 8、3C-04 风铃谷 8 未改。至此旧 24 **24/24 有插画**，加上 3A 潮灯岬 8 张，**全部 32/32 发现均有合法 art 与文件**。命名沿用规范 `discovery-${discovery.id}.svg`（`discovery-firefly-marsh-0N.svg`，不设短名别名）。
- 萤火湿地纸色/气质：芦苇雾纸底 `#E8EFE5` + 雾条 `#D2E1DA`/`#F4F6E9` + 墨线框 `#4A3F35`（2.6, inset 5.5, r12）；芦苇绿 `#6F8E79`、暮青 `#375A68`、灯金 `#F2D184`、暖光奶油 `#F7E7B6`；稀有（07/08）暮蓝底 `#1F3344` + 深带 `#182A39` + 金线 `#EFC06A`（2.0, inset 11）+ 四角星 + 湿地高光 `#BFD7CD`。**普通 01/03/05/06 = 浅纸内嵌一个圆角暮色水塘窗**（窗内 `#203B47`/`#2D4E5A`），**02/04 = 整幅浅纸场景**（无窗）；稀有 07/08 = 整幅暮蓝金线（不是只换边框）。无人物/旅者/手/鲸鱼/阿汐/小苔/云舟/可读文字/logo/UI/音乐符号/地图箭头。
- `discovery-firefly-marsh-01.svg`（common，11,666 B；G1 锚点字节冻结）：暮色塘窗内，断断续续的**水面金色灯带**从芦苇根蜿蜒到远处，倒影金点、涟漪和一处手若探水会留下的漩涡；金点只在水面（无飞萤、无实心霓虹条、无手、无明亮白日水）。G0/G1。
- `discovery-firefly-marsh-02.svg`（common，10,153 B）：整幅浅纸无窗：两侧高芦苇墙随风相倾，前方一小片浅色开阔水洼 + 低低一丛带穗芦苇记号，一条窄窄的去路；无迷宫图标/箭头/地图/人物/巨迷宫/大湖。
- `discovery-firefly-marsh-03.svg`（common，11,607 B）：暮色塘窗内 **4 只**岸蛙、圆形喉囊，一只张口正在鸣叫、一只转头像察觉你来晚；5 道柔和起伏的鸣声弧与 2 片睡莲叶；无乐器/音符/人物/青蛙乐队/拟人衣服。
- `discovery-firefly-marsh-04.svg`（common，11,681 B）：整幅浅纸无窗：一截旧浮木横在窄水道，**恰好三块**磨圆木板钉在木上、中间一块略沉（4.2px 处带小水洼/弯月面）；周围水圈像在呼吸；低平安静的水，无栏杆/绳索/人/深急水。
- `discovery-firefly-marsh-05.svg`（common，8,878 B）：暮色塘窗内，一轮完整奶油色水中月被 4 条深色水草切成数瓣而仍拼成整圆；右上角一弯更细小的天上月；一圈断开的椭圆涟漪，15 枚浮萍被拨到月盘之外；无月中脸/第二个圆月/3A 灯塔月亮。
- `discovery-firefly-marsh-06.svg`（common，10,378 B）：暮色塘窗内，一丛 9 朵绽放小小白花 + 2 枚花苞，花瓣边缘微乳白、4 层淡光晕；花心上方 7 道极小沙沙细划；背后暗水边；无香迹/人脸眼睛/巨型莲花/强魔法光/白日花。
- `discovery-firefly-marsh-07.svg`（**rare**，9,464 B）：整幅暮蓝 + 金线 + 四角星；**一只**萤火虫停在芦苇叶尖，灯金小灯 + 最后一粒亮星；身后 **3 道**柔和金色光圈表示绕了三圈；叶基处一根褪色红绳（缠带 + 小结 + 两细尾，均暗红）系着；7 层冷暖光环。无萤群/手/鲜红新缎带/纸条契约文字/谁系的解释。
- `discovery-firefly-marsh-08.svg`（**rare**，14,683 B；G1 锚点字节冻结）：整幅暮蓝金线；浅滩泥地近景，**一块**半嵌玻璃碎片，干净一侧里是整片完好夜空：99 颗小星点 + 6 枚闪星（105 点）、3 条银河带、3 道擦净弧线；四周朴素暗泥、两处小水光、金框角星呼应；恰好一块、无流星/海星/天洞/灯塔/阿汐/整幅风景。
- 与既有批次不混：无灯塔/信/邮筒/海雾，无蕨/橡果/蘑菇/树皮刻痕/脚印，无屋檐风铃/蓝藤/风车/纸风车/石阶/夜光种子场景；3A/3C-02/3C-04 原 24 张旧邮片、3A 8 张、3C-01/3C-03 场景与旧 `island.svg` 全部未改。字节/SHA-256 全表见 `release-archive/3c-05-art/3c-05-art-report.md`；预览在 `release-archive/3c-05-art/`。

## 3C-06 阿汐小像 + 留页饰带 / Axi portrait + keepsake band（邮局第二版美术，核心收尾）

- 方向 **A — 灯下信笺 / The Lamp-Lit Letter, second printing**：仅 2 张核心美术 + 客户端侧 `MAIL_ART` 接入；**可选杯印按 G0 默认排除**（无 `letter-stamp-cup.svg` / `mail-stamp-cup.svg`、无集邮奖励）。新增资产生效于 2026-12-26 开发副本，未发布。
- `portrait-axi.svg`（**96×96，3,883 B ≤4 KiB**，SHA-256 `58f123ef2463f080fcd346b909168dd3762e3ea5e5587f39871498358573d6f9`）：3A 08 同一位成年阿汐的胸像——奶油印章圆场 `#FFF8E8` + 暖可可 2.4 外圈 + 内细环；赭色油布帽 `#E6AE55`（**短冠 + 窄而下垂的檐**，珊瑚帽带 + 金扣，非宽檐草帽/碟帽）、短深发 + 右侧浅色鬓发束、暖褐肤色、微收下颌、平眉、平视眼、闭嘴浅笑；珊瑚领巾、风暴靛外套、奶油领口、海玻璃别针。**无手灯/提灯、无信封/信纸道具、无波纹/鲸尾、无爱心腮红眨眼、无儿童比例、无文字/数字/签名/logo/UI。** 在奶油纸与深色壳 32/40/56 px 均可辨；发件人槽 **32×32**（`fw-mail-sender-portrait`），留页头部 **56×56**（`fw-mail-keep-portrait`），装饰性 `alt=""`+`aria-hidden=true`，紧邻 `From Axi / 阿汐` 活文字。
- `letter-keepsake-band.svg`（**320×48，2,399 B ≤3.5 KiB**，SHA-256 `2da79666d6b3d8e291c5ab19999064000f06059e43f865133890712e5f8bfbdc`）：透明底横向潮线绣饰带——两行镜像波纹 + 中央 **恰 3 盏金灯芯 + 1 枚更小更淡的微光**（3+1 信号）+ 两端各一奶油小杯（珊瑚点）；无文字/数字/日期、不是第二枚火漆、不是横幅。CSS `display:block;width:min(100%,320px);height:auto`；430 视口 320×48，320 视口约 220×33（实际留页内容宽，仍清晰可读），只在留页顶部用一次。装饰性 `alt=""`+`aria-hidden=true`。
- **两枚新资产不用 `mail-*` 前缀**：`mail-seal.svg`（1,334 B、64×64）与 `mail-postmark.svg`（1,350 B、72×72）仍是唯一的 `mail-*` 文件且字节未改；`MAIL_ASSETS` 仍为这两枚。新增独立客户端常量：`MAIL_ART_ASSETS = ['portrait-axi.svg','letter-keepsake-band.svg']`；`MAIL_ART`（冻结）按 letterId / 留页 id 映射：`axi-1..4 → { portrait: 'portrait-axi.svg' }`，`axi-keepsake → { portrait: 'portrait-axi.svg', band: 'letter-keepsake-band.svg' }`。未改 `MAIL_LETTERS` / `MAIL_KEEPSAKE` 对象与全部文案/回信/等待/留页规则；`mailAssets` 导出不变，新增 `mailArt` / `mailArtAssets`。
- 接入：`MailLetterSheet` 的 `.fw-mail-sheet-top` 内新增 `.fw-mail-sender`，先 32px 小像、后原 `.fw-mail-from` 文案；原 46px 邮戳与 `padding-right:42px` 未动。留页 `.fw-mail-keep` 在原封蜡之后依次新增饰带、56px 小像，然后才是原 eyebrow → title → quote → body → signature；原封蜡 50px/CSS（64×64 本质）与金内线、无回复表单、归档按钮/收束语不变。归档列表仍只有邮戳行标，无小像；thread 完整信纸有发件人小像。奶油纸 `#fff8e8` 在两个主题都保持不变；无新动画/文案键/live region/声音/焦点改动，共享深色 muted 色未动。
- 测试：新增 host test 41（2 张资产尺寸/预算/静态安全/独立清单/路由 200+404、别名与杯印拒绝、旧 mail-* 字节 hash 未改）；client 新增 3C-06 测试（MAIL_ART 映射冻结、四封发件人槽 32px 小像、thread/archive/keep 顺序、封蜡保留、CSS 合同）；旧 3B 的 Mail 美术全名单断言按新独立名单独更新，不削弱 `MAIL_ASSETS` 两枚不变。全量 **148/148**（engine 60、host 43、client 45）。旧 `discovery-wickholm-08.svg` 未改；`mail-seal.svg`/`mail-postmark.svg` 字节未改。
- 证据与预览：`release-archive/3c-06-art/3c-06-art-report.md`、`g1-self-review.md`、`validation.txt`、`metrics.json`、`release-archive/3c-06-dev-report.md`。预览包含 portrait 32/40/56/96/192 on cream/dark、band 320/248、3A08 vs 新像对照、430/320 sender-row & keepsake 静态模拟。

## 3C-07 田地的季节 / Field Season Decals

- 方向 **A — 岁时灯册 / The Lantern Almanac** 的 3C-07（可选后续，G0/G1 已锁）：4 张 **96×72** 透明底扁平静态 decal，叠在既有 `plot-empty.svg` 之上、作物之下（`.fw-plot-season`，z −2，同层后绘；DOM 顺序 soil → decal → crop → info），只在**已解锁格**出现（空/已种都可），锁定告示牌与锁定格无 decal；只复用 3C-03 `seasonInfo.season`，`seasonEffects=false` 时无 decal、无 `data-season`；不叠加天气/时段、不加动画/设置/存档/文案。合计 **5,311 B ≤6,144 B**（余 833 B）：`plot-season-spring.svg`（苔绿嫩枝+奶油花瓣，1,250 B，SHA-256 `fd2fe42cb08fa48f7ca6198a03be4e34eac0cf13b60ec47db4e832f97fbb909b`）、`plot-season-summer.svg`（暖赭草簇+金点，1,423 B，`cfb8524d1ded8965bfe0273e3b88bc91880a3ea5e530d55b1b6958af0c33aefa`）、`plot-season-autumn.svg`（琥珀锈叶+麦金穗束，1,506 B，`549735b28a442c8af997e321f8255733f048e9a5501db112018a653dcc50f977`）、`plot-season-winter.svg`（蓝白雪帽+霜条+雪点，1,132 B，`1cd08b3ff40f45ef3c82728a85e55fdf28beb77180a8aef681918400852408dc`）。四张着墨只在 y≤41.8、x21–75.1，信息渐层下方 y≥42 为 0 像素；430/380/320 用 `object-fit:cover` 真裁切安全带，320 已种格主要剩作物下缘窄带（lead G1 已认可）。新增 `PLOT_SEASON_ASSETS` + `plotSeasonDecal(season, enabled)`（strict true + own key，否则 null）与无钩 `PlotSeasonDecal`；`__testing` 导出。测试 host 42 / client helper + 2 个 Panel SSR 测试（总计 **154/154**：engine 60、host 45、client 49）。证据：`release-archive/3c-07-art/3c-07-art-report.md`、`3c-07-art/`、G0 `3c-07-g0-brief.md`、dev/QA/review 报告。

## 3C-08 云舟的季节姿态 / Yunzhou Seasonal Idle Poses

- 方向 **A — 岁时灯册 / The Lantern Almanac** 的 3C-08（可选后续，G0/G1 已锁）：3 张 **160×96** 透明底扁平静态 SVG 待机姿态，与旧 5 枚同一鲸鱼身份/锚点/画布/调色板，合计 **17,836 B ≤19,968 B**（余 2,132 B）：`whale-rain.svg`（大叶替星灯挡雨，6,142 B，SHA-256 `b1795b1ad4308d4f17215df0becd217b53ff158a39d86772dee6ea7b4721352e`）、`whale-snow.svg`（雪帽+肩头薄雪，6,044 B，`627601810a70c51f0f3a421699ad165f7afc0aa62b483799efcd4bf4f260a0d1`）、`whale-hush.svg`（晴夜收拢翅膀/半闭眼/灯略低，5,650 B，`758ebbbde15473a68031ea7c66b321ad32125bcf10f011b62b240c6b1275e27d`）。旧 `whale-idle.svg`（4,808 B）、`whale-away.svg`（5,599 B）、`whale-back.svg`（5,484 B）、`whale-hail.svg`（6,301 B）、`whale-icon.svg`（1,971 B）字节完全不动；无 `whale-wind.svg`/第四枚。
- 规则：`WHALE_ASSETS` 扩为 8 键（旧 5 + rain/snow/hush）；`whalePoseForSession`/`whaleSceneAsset` 保持旧合同；新增纯 `whaleIdlePose({season,weather,time,enabled})` — `enabled!==true`→idle；`weather==='rain'`→rain；`season==='winter' && weather==='snow'`→snow；`weather==='clear' && time==='night'`→hush；其余 idle（非冬雪/黄昏不触发）。`whaleScenePose(session, context)` 仅当基础姿态是 idle 才替换，专注/暂停/Flowtime→away、break→back 永不覆盖；hail 只属区域页 `WHALE_ASSETS.hail`，不入 idle 选择。主面板 `.fw-whale` 改用该姿态与 `WHALE_ASSETS[pose]`、`data-whale-pose` 如实显示 rain/snow/hush；新局部 alt keys：`whaleAltRain`、`whaleAltSnow`、`whaleAltHush`（中英逐字见 G0/报告）经 `whaleAltKey(pose)` 仅用于主面板，旧 `whaleAlt` 文案未改，区域/胶囊/欢迎/报告不变；无 live announce/新动画/声音/持久化。
- 测试：host 43 确认 3 张 160×96 预算/静态安全/透明底/路由 200+404、旧 5 鲸鱼 SHA-256 冻结与恰 8 枚；client 更新 8 键 `WHALE_ASSETS` 精确 map 并保留旧 cases，新增优先级/`enabled`/枚举矩阵、`whaleScenePose` 保旧/`hail` 不可达、`whaleAltKey` 与逐字 alt。全量 **154/154**（engine 60、host 45、client 49；含 2 个 Panel SSR）。证据：`release-archive/3c-08-art/3c-08-art-report.md`、`g1-pose-sheet.png`、G0 `3c-08-g0-brief.md`、dev/QA/review 报告。

## 3C-09 雨前笋 / Rainbud Shoot（新标准作物，schema v6，dev only）

- 3 张 **48×48** 透明底扁平静态阶段 SVG（`crop-rainbud-{seed,young,ripe}.svg`），暖可可轮廓、奶油/鼠尾草绿/暖金；种子=两枚奶油尖笋芽，幼苗=两枝直立青绿笋鞘 + 卷叶，成熟=一株三层金乳色饱满春笋 + 卷叶、露点。新芽/笋鞘/分层笋身与晨芽、白露萝、金穗、山莓、星蓝花、夜光草在 24/56px 下可区分；不烘焙文字、无云/雨丝/光晕/天气机制。共用既有土垄 path（18/18 旧作物一致）；识别特征 y≤34。
- 三枚字节：`crop-rainbud-seed.svg` **2,166 B** SHA `b73541f5673bf97188ed45881f806060bb72cca117868d2815104fa44fc12133`；`crop-rainbud-young.svg` **2,924 B** `6b621c1d17b587ed04ebf628bcd6c1252ba51d1475f4fa331e4b6c15bc0a9a99`；`crop-rainbud-ripe.svg` **3,390 B** `b20f8bfba2bcbb2aa03d2e0fff0f823363212044be7a030431bc12a4f2e3bbf0`。合计 **8,480 B ≤15,360 B**（单张 ≤5,120 B）。真实 `assertSafeFlatSvg` 3/3，透明；旧 18 枚 crop SHA 未改。G1 board / 1:1 24–56 表 / 430 田地 mock 见 `release-archive/3c-09-art/`，报告 `3c-09-art-report.md`。
- 数据：`CROPS.rainbud` 15 生长分钟、种子 10、收获 34（净 24）、非稀有、初始未解锁；`CROP_ORDER = [sprout, rainbud, radish, gold, berry, star, glowgrass]`；crop 升级 `rainbud` 100 金币、`requires:['star']`、无发现门槛，位于 `glowgrass` 后；合计 7 作物 / 24 升级 / “慢慢长大” 8 行 / 全部升级 16,360 金币。中英文案逐字按 G0；升级 desc 明示“15 生长分钟成熟，适合 15 分钟专注；更长专注每轮只收一茬”。未改旧六作物数值/顺序/图与所有旧资产。测试 **165/165**（engine 65、host 47、client 53；host 44 资产合同、45 host 集成）；`3c-09` 报告/SHA/经济例外见 G0、dev report。
- 3C-09 是 15 分钟专精的有限 override（原独立经济模拟按私有预声明门槛为 NO-GO；同次独立复核与 lead 接受 15 分钟专精例外，保留原始记录，不称 clean pass）；schema v6 冻结 v5 内容字面量，v1–v5 自动迁移，旧 0.3.0/schema ≤5 不能读 v6。仅开发副本；未发布、未同步。


## 3C-10 / 3C-11 / 3C-12 · 暖泉坳 / Ember Spring（第五区，dev only）

- **3C-10 内容锁**：选择暖泉坳 / Ember Spring；目的地 `ember-spring`，8 条鲸鱼视角发现 `ember-spring-01..08`（01–06 common，07 `discovery-ember-07.svg` 暖处的花 / The Warm-Place Flower、08 `discovery-ember-08.svg` 烘暖的翅膀 / Warm Wings 为 rare；无 companionId），路线 `ember-spring` **28 独特发现 + 440 金币**、requires `wickholm-cape`、no rare gate；`rareChance 0.56`。新增 7 个 zh/en keys（`regionUnlockEmberSpringTitle`、`regionUnlockEmberSpring`、`regionSceneAltEmberSpring`、`whaleAltEmber`、`journalCompleteEmberSpringEyebrow`、`journalCompleteEmberSpring`、`journalCompleteEmberSpringSign`）；Ember 无 keeper 行/无替代行。内容审阅 PASS WITH MINOR，F1–F5 已修；全部文案见 `3c-10-ember-spring-content.md` / G0。
- **3C-11 资产 10 张**：560×260 `region-ember-spring.svg` **25,050 B**；240×160 8 卡 01–08 = **48,838 B**（common 01–06，rare 07 12,865 / 08 6,919；单张均 ≤12/16 KiB，batch ≤128 KiB）；160×96 `whale-ember.svg` **5,748 B**；总计 **79,636 / 195,584 B（191 KiB，40.7%）**。全部真实 `assertSafeFlatSvg` PASS、role=img + 中文 aria-label、透明/alpha 边界、无文字/渐变/滤镜/动画/外链；旧 3A 16 个相关资产 SHA 未改。G1 anchors（scene、whale、02、08）lead 批准；G2 独立评审 **PASS WITH MINOR**（仅缺顶层索引，已补 `3c-11-art-report.md`；10 资产 accepted/frozen，无改图）。预览 `3c-11-art/`。普通纸 `#F4E9D6`、rare 窑褐 `#372B28` + 金线 `#F0C879`；白气是平直奶油色块，不是蓝雾。
- **3C-12 实装**：**schema v7**（3C-09 已占 v6；v6 内容集冻结为字面量 4/24/32/7，v7 5/25/40/7；`SCHEMA_VERSION`=7；`isValidStateV6` pinned、`isValidStateV7`/current；v1–v6 全链→v7，v6→v7 仅克隆+版本号；v6 也写 `state.v6-*` 安全副本；导入 1–7 拒 8；0.3.0/schema≤5 与 3C-09 v6 不能读 v7）。数据：5 目的地/40 发现/25 升级（4 路线）/**9** 成长行/全升级 **16,800**、7 作物、16 地、4 装饰、13设置/形状不变、初始不送 Ember。UI：`REGION_KEYS`（Wickholm+Ember，Ember keeperDiscoveryId null）、fail-closed page、无 keeper 行、scene alt/unlock/completion keys、7 新字典键（407→414）；`REGION_ARRIVAL_WHALE` = wickholm-cape→whale-hail.svg / ember-spring→whale-ember.svg，`WHALE_ASSETS` 仍 8 键（无 ember）；到达鲸鱼 alt `whaleAltEmber`、`data-whale-pose=ember`，失败/缺失不回落 hail。旧 Wickholm DOM/keys/旧三区/旧 24/3A/3B/Mail/3C-01…09 冻结。自动测试 **177/177**（engine 67、host 51、client 59；全量 3× + host 5× 通过）；报告/评审/QA 见 `3c-12-dev-report.md`、`3c-12-code-review.md`、`3c-12-qa-report.md`、`3c-12-phase-a-review.md`；本段在 3C-12 交付时为 dev-only；随后随 0.3.1 发布（包版本与公开仓 0.3.1/schema v7）。

## 3D-02 盐镜原 / 云上坪美术（28 SVG，G2 已通过并关闭）

- 3D-02 是 3D 阶段的新两区美术批：两区各 14 件 = 560×260 场景 1 + 240×160 信片 12（9 普通 + 3 稀有：10–12）+ 160×96 到达姿态 1；共 **28 件**（2 场景 + 24 信片 + 2 到达姿态）。G2 独立评审 **PASS WITH MINOR**（仅 lead 的 `g2-manifest.json` UTF-8 BOM，已修为无 BOM；28 件 SVG 未改）；共享 checker 28/28 PASS；旧 114 件 SVG 字节未改，目录合计 **142 SVG**。
- 预算与字节：盐镜原 14 件 **121,721 B**（场景 10,840、到达姿态 5,839、12 卡 105,042），云上坪 14 件 **138,859 B**（场景 13,653、到达姿态 6,355、12 卡 118,851）；合计 **260,580 B ≤ 447,488 B（437 KiB）**，每区上限 223,744 B。单件预算：场景 ≤56 KiB、普通卡 ≤12 KiB、稀有卡 ≤16 KiB、到达姿态 ≤6.5 KiB；全部通过。
- 场景：`region-saltmirror-flats.svg`（560×260，10,840 B，SHA-256 `7fe43a6405bca587fd2351f2a8060b9fd87c248a5ca54390600a040d18117a99`）：雨后浅盐湖把天空放在脚下，盐壳、浅水、盐花与旧木耙；无第二鲸鱼/第二提灯/人物/可读文字，右上云舟 lane 留空。`region-highmoor.svg`（560×260，13,653 B，SHA-256 `ba3dab6813bbbac5ae19c9aac79c62345d1ca9e6d3c257f32a5707d20e074560`）：高坪草甸、云瀑、云海裂口与远处小岛灯；右上 lane 留空，无人物/文字。
- 到达姿态：`whale-saltmirror.svg`（160×96，5,839 B，SHA-256 `a8980f57bf236e589ea4f8a8a71c9dae291532bc516f5c889f8d5d6d89884c42`）与 `whale-highmoor.svg`（160×96，6,355 B，SHA-256 `1e37da6f9fcf6725763b0f81ccbf64e9ce552c74294c54a4acf3d3af9e4c7d04`）；仅用于各自区域页的到达姿态（`REGION_ARRIVAL_WHALE`），不属于 `WHALE_ASSETS` 8 键，失败关闭不回落 `whale-hail.svg`。旧 8 枚 `whale-*.svg` 字节未改，目录现 11 枚 `whale-*.svg`。
- 12 卡文件名：`discovery-saltmirror-01.svg` … `discovery-saltmirror-12.svg`（逐卡字节 9,619 / 6,937 / 9,512 / 6,441 / 10,543 / 11,738 / 6,792 / 7,041 / 10,758 / 7,197 / 8,182 / 10,282 B）与 `discovery-highmoor-01.svg` … `discovery-highmoor-12.svg`（逐卡字节 9,020 / 10,168 / 11,071 / 9,731 / 8,335 / 6,718 / 10,838 / 9,464 / 10,026 / 7,710 / 10,359 / 15,411 B）；每区 01–09 普通、10–12 稀有（Salt 10 镜里的灯 / The Lantern in the Mirror、11 一整片天 / The Whole Sky、12 盐做的星 / A Star of Salt；High 10 岛在下面 / The Island Below、11 回望 / Looking Back、12 云海开花 / The Cloud Sea Blooms）。
- 全部 28 件字节数与 SHA-256 见 `release-archive/3d-02-art/g2-manifest.json`（`g2-report.md` §1 同）；G1 锚点 8 件与 G2 28 件冻结；G2 独立评审、批准与边界见 `g2-art-review.md`、`g2-approval.md`。
- 3D-07 打包：公开 `package.json files` 含 `assets/*.svg` 与 `assets/*.ogg`，并在 `scripts/verify-package.mjs` 逐项要求上述 28 个 SVG；`assets/NOTES.md` 不属于 svg/wav/ogg glob，不随 npm 包发布。

## 3D-03 音乐（4 OGG，G2 已通过并关闭）

- 4 首原创离线器乐循环（OGG Vorbis、44.1 kHz 立体声、60–90 秒、无削波、DC 0.0），由本项目程序化 compose/render；无外部采样/人声/歌词/网络素材。G1/G2 客观测试与独立音频评审通过（**G1/G2 closure PASS**）；人类听审在当前环境不可用，听感/循环接缝仍待真人（记录于 G2 approval）。
- 文件：`music-saltmirror.ogg`（环境音乐，**875,957 B**，72.0 s，I −20.0 LUFS，TP −7.4 dBFS，SHA-256 `5a818633ad79ec8973eb55105f57bc1c39b4d98adfd8f80fbfd1208bc69e8a50`）；`music-highmoor.ogg`（环境音乐，**989,538 B**，80.0 s，I −20.0 LUFS，TP −8.5 dBFS，SHA-256 `87252fe73615983041feaca8513491e545cba89b489d342423f24ff8f7aa047c`）；`music-between-pages.ogg`（轻音乐，**624,876 B**，72.0 s，I −20.1 LUFS，TP −7.6 dBFS，SHA-256 `4b614ca4aba4397c460e6f40b7b8db368a91b7eaf82037714ead799d0a8969a0`）；`music-evening-lamp.ogg`（轻音乐，**714,149 B**，75.0 s，I −20.0 LUFS，TP −8.0 dBFS，SHA-256 `133f1b921edcd70640ba7bf7fa2541e424705b61d20dab01eb48e93ef90f9a0c`）。
- 合计 **3,204,520 B ≤ 3,355,443 B（3.2 MiB）**，余 150,923 B。原有 3 条环境音 WAV 字节未改。测量结果见 `3d-03-audio/measure-results.json` / `measure-ambient-final-all4.json`；源/母带/乐谱与复现说明在 `3d-03-audio/src/` 与 `g2-report.md`。
- 3D-05 接入：`MUSIC_TRACKS = ['off','saltmirror','highmoor','between-pages','evening-lamp']`；设置新增 `musicTrack`（默认 `off`）、`musicVolume`（默认 0.25，0–1），与旧环境音并存；界面在设置中新增“音乐”块（环境音乐/轻音乐分组、关闭 + 4 曲目、独立音量、播放/停止、无 autoplay/autoFocus）。3D-07 打包：`package.json files` 与 `scripts/verify-package.mjs` 已包含 `assets/*.ogg` 及上述 4 个 OGG；`assets/NOTES.md` 不随包。
