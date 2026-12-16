# dsh-focus-world

[English](README.md) | [中文](README.zh.md)

[![npm version](https://img.shields.io/npm/v/dsh-focus-world)](https://www.npmjs.com/package/dsh-focus-world)
[![license](https://img.shields.io/github/license/yasaxiwind/dsh-focus-world)](LICENSE)
[![CI](https://github.com/yasaxiwind/dsh-focus-world/actions/workflows/ci.yml/badge.svg)](https://github.com/yasaxiwind/dsh-focus-world/actions/workflows/ci.yml)

> **早期测试版本。** 当前为早期测试版本，近期将进行大量更新，功能和细节可能会频繁变化，欢迎试用并反馈。

专注小世界（Focus World）是 [DeepSeek Harness](https://github.com/deepseek-ai) 的安静专注陪伴插件。从悬浮的小岛胶囊开始一段专注，一座小岛会陪你慢慢生长：照料作物、派旅者出门短途探索、收集发现，并在本机统计里看到自己的专注积累。

![专注小世界面板](docs/screenshots/panel.png)

## 界面截图

![专注小世界统计页](docs/screenshots/stats.png)

截图使用合成的示例标签与进度，不包含个人数据。

## 功能

- **两种专注模式。** 固定专注支持 5–120 分钟（提供 15、25、50 分钟快捷预设）；Flowtime 为正计时。支持开始、暂停、继续，以及按自己的节奏结束并结算。快捷开始与开始面板会记住最近一次专注模式；固定专注开始后会记住所选的分钟数。
- **自动休息。** 完成一轮后可进入 5 分钟短休；专注超过 25 分钟时进入 10 分钟长休。休息可以直接跳过。结算卡上的「跳过休息，开始下一轮」会打开开始面板；只有真正开始下一轮时才会跳过剩余休息。
- **会生长的小岛。** 最多 8 块田地，可种 3 种作物。作物随专注生长，成熟后可收获金币，也可以开启自动补种。开始前，开始面板与田地提示会列出将自动补种的作物、生长分钟、所需金币，以及金币不足时留空的地块数。
- **发现规则。** Flowtime 专注满 5 分钟计为完成一轮；不足 5 分钟结束会按提前结束记录且不带回发现。固定专注提前结束但已专注满 5 分钟会带回一条发现，不足 5 分钟则没有发现。前两次完整完成专注会保证至少一条新发现，重复发现会折算成金币，同一次结算不会重复抽到同一条发现。
- **短途探索。** 派旅者前往近郊林径、风铃谷或萤火湿地，每条路线各有 8 条本机发现，三条路线共 24 条；手记记录已收集的发现，并显示每条路线还有多少条未发现。
- **小岛升级。** 用金币扩建剩余田地、解锁星蓝花、开启新路线，并为小岛添置檐下暖灯、树梢鸟屋、树下秋千和路口邮筒。专注中暂不可用的田地和升级会说明原因。
- **轮次统计。** 查看最近 50 轮的汇总与记录，包括总专注时长、平均每轮、完成与提前结束次数、每轮模式与目的地、发现与收获。
- **存档管理。** 在设置中导出 JSON 存档、导入存档或重置小岛；开始、暂停、种植、导入、重置等操作会先保存再应用，计时中的进度会约每 30 秒自动保存一次。保存时旧主档会作为原子备份保留；自动保存失败时，当前进度仍可读取和导出。
- **环境音。** 可选择雨声、林风或溪流的本地循环，并调节音量。音轨不会自动播放，点击播放按钮后才会响起。
- **季节与天气。** 小岛场景会随本机日期呈现春、夏、秋、冬的细节点缀，以及装饰性的雨或雪；这些效果可以关闭。
- **贴合格局的胶囊。** 拖动小岛胶囊到舒适的位置，使用左下或右下预设，或在设置中重置位置；隐藏胶囊时仍可通过小叶片入口打开面板。
- **中文与英文。** 界面与插件内容跟随 DSH 的语言设置。
- **可选的 DSH 会话标签。** 开启 DSH 会话关联后，可以在开始面板里选择最近的会话标题或未完成待办，作为本轮专注的标签。插件不会读取会话正文，也不会保存会话 ID。
- **只读 agent 工具。** DSH 中的 agent 可以调用 `focus_world_status` 查看当前专注状态、金币、田地、手记进度和目的地。该工具不会返回轮次标签、历史、设置或文件路径。
- **键盘与读屏友好。** 计时条与标签栏在滚动时保持可见，切换标签会回到顶部；选择面板会把焦点带入可视区，不可用选项会说明原因；Toast 与导入确认可被读屏播报，系统开启减少动态效果时 Toast 也会随之减弱。
- **本地优先。** 进度保存在 DSH 的本机数据目录。插件没有遥测、不会发起网络请求，也不调用模型。

## 安装

### 从 npm 安装

```sh
dsh plugin --profile <profile> add dsh-focus-world
```

在 DSH Desktop 中，打开 **设置 → 插件 → + 添加插件**，输入 `dsh-focus-world`。

### 从 GitHub Release 安装

从 [v0.2.1 Release](https://github.com/yasaxiwind/dsh-focus-world/releases/tag/v0.2.1) 下载 `dsh-focus-world-0.2.1.tgz`，然后本地安装：

```sh
dsh plugin --profile <profile> add ./dsh-focus-world-0.2.1.tgz
```

需要 DSH `^0.3.0-rc.2`（已用 `0.3.0-rc.2` 验证）以及 Node.js 20 或更新版本。

## 许可证

[MIT](LICENSE)

- GitHub：[yasaxiwind/dsh-focus-world](https://github.com/yasaxiwind/dsh-focus-world)
- npm：[dsh-focus-world](https://www.npmjs.com/package/dsh-focus-world)
- 问题反馈：[github.com/yasaxiwind/dsh-focus-world/issues](https://github.com/yasaxiwind/dsh-focus-world/issues)
