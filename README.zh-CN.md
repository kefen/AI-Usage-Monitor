# AI Usage Monitor

by KEFEN · [English](README.md)

在 Windows 和 macOS 上查看 Codex 剩余额度、重置时间和本机 Token 用量。桌面端也能接收 Claude Code 状态行读数。独立的 Chrome 插件用于查看当前 ChatGPT 网页账户提供的用量。

**自 2026 年 12 月 16 日起，项目暂停功能迭代。** 已有版本和源码保留下载，暂无新版计划。

## 版本与下载

| 版本 | 下载 | 如何选择 |
| --- | --- | --- |
| Windows 稳定版 | [0.16.18](https://github.com/kefen/AI-Usage-Monitor/releases/tag/windows/v0.16.18) | x64 安装程序 |
| macOS 稳定版 | [0.16.18](https://github.com/kefen/AI-Usage-Monitor/releases/tag/macos/v0.16.18) | M 系列选 Apple Silicon，Intel 芯片选 Intel |
| Chrome 插件 | [0.6.0](https://github.com/kefen/AI-Usage-Monitor/releases/tag/chrome/v0.6.0) | 解压插件 ZIP，在扩展程序页面加载解压后的文件夹 |
| 桌面预发布版 | [0.16.19-beta.8](https://github.com/kefen/AI-Usage-Monitor/releases/tag/v0.16.19-beta.8) | Windows 选 x64 安装程序，Mac 按芯片选择 ZIP，解压后打开 DMG |

**beta.8 已在 Windows 和 macOS 上移除 Codex 窗口内的侧栏，保留独立桌面侧栏。** 监控器不再为了内嵌而启动、重启 Codex 或连接 9229 端口。

桌面稳定版和 Beta 使用独立更新通道。beta.5 及之后可通过「设置 → 检查更新」升级，更早的 Beta 需先原位覆盖升级一次。Windows 测试包未做发布者签名，Mac 测试包采用 ad-hoc 签名，未经 Apple 公证。[beta.8 对应源码](https://github.com/kefen/AI-Usage-Monitor/tree/v0.16.19-beta.8/desktop-beta) · [发布说明与验收范围](https://github.com/kefen/AI-Usage-Monitor/releases/tag/v0.16.19-beta.8)

## 主要功能

- **工作台**：查看数据源提供的额度、重置时间、Token 趋势和近期本地活动。本机 Token 统计不等于完整账户用量或 API 账单。
- **独立桌面侧栏**：可吸附在屏幕四边，悬停展开或固定显示。它与工作台共用读数和玻璃透明度设置。
- **Claude Code**：收到真实状态行回调才显示已连接，不覆盖已有自定义状态行。缺失的额度显示「未提供」，不按零处理。
- **Chrome 插件**：无需运行桌面端。收起面板仍可查看周余；升级时覆盖原目录，重新加载扩展，再刷新 ChatGPT 网页。

<a id="sidebar-功能与开启方法"></a>

## 往期内嵌功能

[beta.7](https://github.com/kefen/AI-Usage-Monitor/releases/tag/v0.16.19-beta.7) 和部分早期版本曾在 Codex 窗口内部显示侧栏，包括 Windows 0.13.6、0.13.7、0.13.8、0.14.0、0.14.1，以及 macOS 0.5.4-alpha.4、0.5.4-alpha.5、0.6.0-alpha.1。旧版开启方法不适用于 beta.8，也不保证兼容目前的 Codex。Claude Code 的终端状态行是另一项独立功能。

[旧版说明](README.legacy.zh-CN.md) · [历史版本](https://github.com/kefen/AI-Usage-Monitor/releases) · [安全与隐私](SECURITY.md)

由 KEFEN 开发的非官方工具。
