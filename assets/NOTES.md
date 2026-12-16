# 专注小世界 · 美术与声音资源

美术全部为原创 SVG，无外链、无脚本、无事件处理器、无字体文件；透明背景的小图由界面容器裁切/衬底。环境音为原创离线程序合成的 WAV 循环，不含外部录音或音乐。可以在浅色与深色主题下使用。

## 文件

| 文件 | 画布 | 用途 |
|---|---|---|
| `island.svg` | 560×260 | 小岛面板顶部场景：太阳、云海、草地、三棵树、小屋、踏脚石、花与石头 |
| `helper-idle.svg` / `helper-work.svg` / `helper-rest.svg` | 48×48 | 帮手「小苔」的待机 / 专注照料 / 休息姿势 |
| `crop-{sprout,gold,star}-{seed,young,ripe}.svg` | 48×48 | 三种作物各三个阶段；田地卡片中放大显示 |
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
| `../icon.svg` | 36×36 | DSH 插件图标（无底块） |
| `../docs/preview.svg` | 640×300 | 插件详情页的单图预览（无文字） |
| `../scripts/make-ambient.py` | — | 环境音生成脚本（Python 标准库 + numpy，可重现） |

## 配色

- 鼠尾草绿：`#8FAF7C`、`#A9C58F`、`#B4CC9A`、`#6F9465`，描边 `#3E4F3A`
- 陶土/木色：`#C88E6B`、`#A97155`、`#D9A57E`，描边 `#4A3F35`
- 奶油/纸色：`#F8F0DC`、`#FFF9EC`、`#F4F1E8`
- 天空/水：`#C9DCE3`、`#D5E7EE`、`#F4FBFA`
- 暖光/风铃金：`#E3B65A`、`#F4D88F`

## 说明

- 美术为本项目原创，未使用任何现有游戏或插件的 IP 素材。
- 环境音为程序合成（种子固定，可重现），不含外部采样；生成方式与校验见 `scripts/make-ambient.py`。
- 场景与图标由界面内引用，文件名需要在 `client.js` / `index.js` 的 `assets` 与 `icon.svg` 位置保持不变。
- 图标与预览图没有嵌入栅格图；全部是自包含矢量。装饰与季节粒子仅通过 `<img>`/CSS 引用，不执行任何内嵌代码。
