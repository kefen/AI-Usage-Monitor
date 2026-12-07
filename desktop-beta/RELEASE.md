# 0.16.19-beta.7 - Embedded sidebar delivery diagnostics

This is a prerelease. It does not replace the stable release or stable update feed.

## Codex Sidebar / 内嵌侧栏

Windows 和 Mac 均保留 **Codex 窗口内部**的窄侧栏：查看周余进度、重置日期/次数、额度余额与 Token 统计。入口是「平台与连接 > Codex > Codex 内嵌侧栏」，可启用/关闭、检测连接、配置显示内容。与工作台共用采集结果；首次使用默认尝试连接，手动关闭后记住选择。Claude Code 仍是状态行回调接入，不是 Claude 桌面内嵌侧栏。

| Windows | Mac |
| --- | --- |
| <img src="https://raw.githubusercontent.com/kefen/AI-Usage-Monitor/main/docs/screenshots/codex-sidebar-windows-beta1.png" alt="Windows embedded sidebar" width="90"> | <img src="https://raw.githubusercontent.com/kefen/AI-Usage-Monitor/main/docs/screenshots/codex-sidebar-macos-user.png" alt="Mac embedded sidebar confirmed by user" width="170"> |

Earlier-Beta real screenshots / 此前 Beta 实图：Windows 集成测试、用户提供的 Mac 显示成功截图。数值为各自拍摄时读数，不是 beta.7 全部视觉验收通过的证明。仅展示侧栏局部，不公开聊天内容。

![Embedded sidebar controls in the Windows beta.1 Connections page](https://raw.githubusercontent.com/kefen/AI-Usage-Monitor/main/docs/screenshots/codex-sidebar-connections-beta1.png)

[完整中文功能介绍](https://github.com/kefen/AI-Usage-Monitor/blob/main/README.zh-CN.md#sidebar-功能与开启方法) · [English guide](https://github.com/kefen/AI-Usage-Monitor#sidebar-features-and-setup)

## Changes
- Keeps the in-Codex sidebar integrated into Connections. First launch attempts to connect; manual opt-out persists. A necessary restart asks for confirmation and uses loopback-only 127.0.0.1:9229. This is an unofficial integration, not a Codex extension.
- Adds bounded local delivery receipts (about 256 KiB per rotated file), recording source timestamps, quota/token readings and renderer receipt timestamps/text/visibility. No conversation titles, text or page URLs are logged; logs are not uploaded.
- Distinguishes stale accessibility snapshots from actual delivery state. This investigation did not establish permanent data loss, so the release does not claim to fix proven missing transport updates.
- Windows daily beta.6 with these diagnostics: 246 source/render receipts matched over more than an hour, including hidden-window observations. Live remaining quota advanced from 27% to 24%; these values are not bundled sample data.
- Four-edge native lifecycle checks exercised three expand/collapse cycles per edge. This does not establish compositor/visual correctness. Both Mac packages use the same application payload; no new Mac daily-use or UI acceptance is claimed.
- Independent signed Beta channel for Windows x64, macOS Apple Silicon and Intel.
- In-app download and integrity checks, followed by confirmation to restart and install. No website download detour.
- Settings and monitoring preferences use the existing profile. Mac retains the previous application until the new workspace acknowledges startup; failed startup restores the previous application.
- Keeps the embedded Codex sidebar and genuine readings. An explicit sidebar opt-out remains off on the next launch. Existing Claude status lines are not overwritten.

## Upgrade
Beta.5 and Beta.6 can receive this version through Settings > Check updates. Beta.4 and earlier require one in-place installation. Do not uninstall first. Publishing does not replace the user's daily beta.6 installation automatically.

## 中文摘要
Codex 内嵌 sidebar 保留在正式产品入口中，与工作台共用真实读数；新增本地投递回执帮助区分检测旧状态与实际不同步。Claude Code 已有自定义状态行不覆盖，真实回调后才显示已连接，未返回的额度不模拟。Windows 和两个架构的 Mac 安装包均为 Beta，稳定通道不变。

本版仍未完成四边灰块/闪空、全部缩放/切聊天/输入框遮挡的完整视觉验收；Mac 本版没有新增 UI 实测。beta.6 的原生升级及回退证据见其历史发布说明，不代表 beta.7 已完成新的端到端升级验收。

## Package Verification
- Windows: all 80 desktop module regressions passed. The new EXE was installed into an isolated test directory; version and hashes of all four changed production modules matched the staged payload. The installed beta.7 passed the native four-edge lifecycle checks and exited without an error.
- [Native Mac build run 47784571987](https://github.com/kefen/AI-Usage-Monitor/actions/runs/47784571987): Apple Silicon and Intel each passed 80 module tests, native DMG creation/mounting, architecture checks, strict ad-hoc signature verification, application payload comparison and application/volume Logo checks. This is packaging validation, not UI acceptance.
- Mac ZIP assets preserve the downloadable DMG file's Finder custom-icon metadata. The mounted disk and installed application also use the product Logo.
- User-facing workbench screenshots are point-in-time beta.6 diagnostic-test captures, not simulated beta.7 readings. No private conversation screenshots or daily-profile files are included in the release.

## Pending acceptance
- The user's beta.7 in-app update on the daily Windows installation.
- Four-edge frame-by-frame no-blank and compositor acceptance. Transparent-window automated captures can show underlying windows and are not passing evidence.
- Mac daily-account update and real-reading acceptance by the user.
- Full Codex sidebar zoom, chat-switching, no-blank and input-occlusion acceptance on both platforms.
- Claude account quota acceptance where the upstream callback does not supply quota data. Missing values are not simulated.
- Mac packages are ad-hoc signed and not Developer ID notarized.
