# AI Usage Monitor
by KEFEN · [English](README.md)

## 最新 Beta：Codex 内嵌 Sidebar 回归

[0.16.19-beta.7 测试版：Windows x64、Mac Apple Silicon 和 Intel](https://github.com/kefen/AI-Usage-Monitor/releases/tag/v0.16.19-beta.7)。**这是预发布版，与稳定更新通道分开。**

窄侧栏回到 **Codex 窗口内部**，在聊天导航旁查看真实周余和 Token，与工作台共用读数。它与吸附在屏幕四边的「桌面侧栏」是两个不同功能。

### Sidebar 实际截图

| Windows 内嵌侧栏 | Mac 内嵌侧栏 |
| --- | --- |
| <img src="docs/screenshots/codex-sidebar-windows-beta1.png" alt="Windows 内嵌侧栏实际读数截图" width="90"> | <img src="docs/screenshots/codex-sidebar-macos-user.png" alt="用户实测 Mac 内嵌侧栏，周余 58%，累计 Token 9.9B" width="170"> |

以上是此前 Beta 的真实局部截图：左图来自 Windows 集成测试，右图由用户在 Mac 显示成功后提供。不是桌面浮窗，也不是设计示意图；两张图拍摄时间不同，数值不是实时数据，不代表 beta.7 已完成全部视觉验收。未公开聊天内容。

### Sidebar 功能与开启方法

- **额度随时可见**：套餐、周余进度条、重置日期、可用重置次数、额度余额，以数据源实际提供的字段为准。
- **Token 快速查看**：最近用量、日均、本周、本月和累计 Token；缺失值保留未提供状态，不编造为零。
- **共用真实读数**：内嵌侧栏、桌面侧栏与工作台使用同一套采集结果。
- **记住开关选择**：首次使用默认尝试连接；手动关闭后，下次启动保持关闭。
- **直接在工具内管理**：启用/关闭、检测内嵌连接、配置显示内容，不再依赖单独的桌面启动入口。

下图为此前 Windows beta.1 集成测试的产品入口；用于说明操作位置，不是本轮新增验收截图。

![平台与连接中的 Codex 内嵌侧栏入口，显示已连接](docs/screenshots/codex-sidebar-connections-beta1.png)

- 入口：「平台与连接 > Codex > Codex 内嵌侧栏」。首次启动默认尝试连接；用户手动关闭后，下次启动不会重新开启。
- 沿用日用 Codex 配置。需要重启时确认一次，再以 **127.0.0.1:9229** 本机调试连接启动并接回侧栏；不抢占其他程序的端口。
- 属于非官方集成，不是 Codex 官方插件，Codex 更新可能影响兼容性。本机调试连接可选择不开启，不应暴露到外网。
- **Claude Code 是官方状态行回调接入**，不是注入 Claude 桌面窗口的侧栏；已有自定义状态行不覆盖，收到真实回调才显示已连接，缺失额度显示未提供。
- beta.5 及之后通过「设置 > 检查更新」使用独立签名 Beta 通道；更早 Beta 需原位安装一次，请勿先卸载。

beta.7 新增有大小上限的本地投递回执，区分旧检测快照与实际未同步。Windows 日用测试超过一小时，246 条源读数与渲染回执一致。**完整视觉验收仍未完成**：四边灰块/瞬间闪空、全部缩放和切聊天场景、输入框遮挡仍待验收；本版未新增 Mac UI 实测。Mac 包为 ad-hoc 签名，未作 Apple Developer ID 公证。[发布说明与限制](desktop-beta/RELEASE.md)

![Windows beta.6 日用工作台，用于 beta.7 同步诊断回归；数值为截图时读数](docs/screenshots/workbench-beta6-sync-20261207.png)

## 稳定版本：工作台、桌面侧栏与网页插件

想看趋势，打开工作台；只想随时看周余，把桌面侧栏拖到屏幕任意一边。移开鼠标后侧栏收起，悬停再展开。也可以固定位置、保持置顶。两个界面共用玻璃透明度。

| 平台 | 下载 | 安装 |
| --- | --- | --- |
| Windows x64 | [0.16.18 安装程序](https://github.com/kefen/AI-Usage-Monitor/releases/tag/windows%2Fv0.16.18) | 0.16.17 可在应用内更新 |
| macOS | [0.16.18 DMG](https://github.com/kefen/AI-Usage-Monitor/releases/tag/macos%2Fv0.16.18) | M 系列选 Apple Silicon，Intel 选 Intel |
| Chrome | [0.6.0 ZIP](https://github.com/kefen/AI-Usage-Monitor/releases/tag/chrome%2Fv0.6.0) | 解压后加载；升级请覆盖原目录并重新加载 |

0.16.18 的本地活动默认显示最近 7 个 UTC 日期，跨月可查；本月筛选与 CSV 导出保持一致。Windows 和两种架构的 Mac 已验证从 0.16.17 应用内更新并保留设置；Mac 新版启动失败时会恢复上一份可用应用。[原生验收记录](https://github.com/kefen/AI-Usage-Monitor/actions/runs/46619126368)

桌面端分开显示 Codex 和 Claude Code 的数据。Claude Code 通过状态行回调接入；配置存在不等于已经收到回调，未返回的额度不当作零。Chrome 插件独立运行，只读取当前 ChatGPT 网页给出的用量，折叠时仍显示周余。

![Windows 0.16.13 工作台：按平台对照额度和 Token 趋势](docs/screenshots/workbench-0.16.13.png)

Chrome 0.6.0：同一面板展开与收起。截图是拍摄时的读数，并非实时数据。

![展开的网页读数面板](docs/screenshots/live-0.6.0-expanded.jpg)
![收起后保留周余](docs/screenshots/live-0.6.0-folded.jpg)

## 往期版本：工具内显示

旧版的窄栏在 **Codex 窗口内部**，不是当前的桌面贴边栏。公开记录中的 Codex 内嵌系列包括 Windows **0.13.6、0.13.7、0.13.8、0.14.0、0.14.1**，macOS **0.5.4-alpha.4、0.5.4-alpha.5、0.6.0-alpha.1**。历史兼容性不代表能适配今天的 Codex。

**Claude Code：本地桌面版 0.15.2** 的安装包中包含终端状态行输出。它在 Claude Code 终端内显示，不是 Claude 桌面窗口里的独立侧栏。未找到 0.15.2 对应的公开 Release；上面列举的 Codex 标签不代表同期也支持 Claude。

[旧版完整说明与截图](README.legacy.zh-CN.md) · [历史下载](https://github.com/kefen/AI-Usage-Monitor/releases) · [安全与隐私](SECURITY.md)

非官方工具。Token 统计不等同于 API 账单。
