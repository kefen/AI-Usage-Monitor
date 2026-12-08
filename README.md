# AI Usage Monitor

by KEFEN · [简体中文](README.zh-CN.md)

## Beta: Codex Embedded Sidebar

[0.16.19-beta.7 for Windows x64, Mac Apple Silicon and Intel](https://github.com/kefen/AI-Usage-Monitor/releases/tag/v0.16.19-beta.7) is a **prerelease**, separate from the stable channel.

The compact sidebar is back **inside the Codex window**, alongside host navigation. It shares genuine weekly quota and token readings with the workbench. It is distinct from the desktop panel that docks to screen edges.

### Sidebar Illustration / 内嵌侧栏示意

**Codex 内嵌侧栏已回归 Windows 和 Mac Beta：在 Codex 内查看周余、重置时间、额度余额和 Token，无需切回工作台。** [中文功能与开启方法](README.zh-CN.md#sidebar-功能与开启方法)

<img src="docs/screenshots/codex-sidebar-component-example.png" alt="Actual sidebar component rendered with fictional usage values in a sample navigation layout" width="680">

Rendered from the existing sidebar component, preserving its 36px width, typography and metric spacing; shown at 125% scale. All readings and navigation labels are fictional. The surrounding navigation is a layout example, not a live Codex screenshot. This image does not establish visual acceptance or official integration.

### Sidebar Features and Setup

- **Quota at a glance:** plan, weekly remaining with a progress bar, reset date/count and credit balance when provided by the source.
- **Token counters:** recent/day-average, week, month and cumulative usage when available. Missing readings stay unavailable, not fabricated zeros.
- **One reading source:** workbench, desktop panel and embedded sidebar reuse the monitor's collected readings.
- **Persistent choice:** automatically attempts connection on first use; explicitly turning it off keeps it off next launch.
- **Product controls:** enable/disable, connection detection and display-field configuration live in the monitor, not a separate desktop shortcut.

- Entry: **Connections > Codex > Codex embedded sidebar**. First launch defaults to connecting; a manual disable is remembered on subsequent launches.
- Reuses the daily Codex profile. If a restart is needed, the monitor asks once, starts Codex with a loopback debugging connection on **127.0.0.1:9229**, then reconnects the sidebar. A port owned by another application is not taken over.
- Unofficial integration, not an official Codex extension. Host updates may affect compatibility. Local debugging is optional and must not be exposed to the network.
- Claude Code uses **status-line callbacks**, not a sidebar in the Claude desktop app. Existing custom status lines are preserved; connected requires a genuine callback. Missing quotas remain unavailable.
- Beta.5 and later use **Settings > Check updates** on the independent signed Beta channel. Earlier Betas require one in-place installation. Do not uninstall first.

Beta.7 adds bounded local delivery receipts to distinguish stale accessibility snapshots from actual meter state. Windows source/render receipts matched across 246 samples over more than one hour. Full four-edge visual, zoom/chat-switching and input-occlusion acceptance remains pending. No new Mac UI acceptance is claimed; Mac packages are ad-hoc signed, not Developer ID notarized. [Release notes](desktop-beta/RELEASE.md)

## Stable: desktop and web

Desktop 0.16.18 shows the last seven UTC dates in Local Activity, including across month boundaries. Update directly from 0.16.17 in Settings. On macOS a failed launch rolls back to the previous app. [Windows and Mac native acceptance](https://github.com/kefen/AI-Usage-Monitor/actions/runs/46619126368)

Open the workbench to see Codex and Claude Code usage over time, or dock the compact desktop panel on any screen edge. Hover to expand it, pin it in place, or keep it on top. Both views share the glass appearance setting. Claude Code readings come from its status line; missing quota is not zero.

[Windows 0.16.18 (x64)](https://github.com/kefen/AI-Usage-Monitor/releases/tag/windows%2Fv0.16.18) · [macOS 0.16.18 (Apple Silicon and Intel)](https://github.com/kefen/AI-Usage-Monitor/releases/tag/macos%2Fv0.16.18) · [Chrome 0.6.0](https://github.com/kefen/AI-Usage-Monitor/releases/tag/chrome%2Fv0.6.0)

Chrome runs independently and shows only what the current ChatGPT web account provides. Collapse the panel to keep weekly remaining in view. To upgrade the unpacked extension, replace files in its original folder, reload the extension, then refresh ChatGPT.

## Earlier: in-tool display

The old **in-Codex sidebar** was inside the host window, unlike the current desktop panel. Published versions in that line include Windows **0.13.6, 0.13.7, 0.13.8, 0.14.0 and 0.14.1**, and macOS **0.5.4-alpha.4, 0.5.4-alpha.5 and 0.6.0-alpha.1**. Compatibility with current host versions is not guaranteed.

**Claude Code: local desktop build 0.15.2** includes terminal status-line output, not an embedded sidebar in the Claude desktop app. No corresponding public 0.15.2 release was found; the Codex tags above do not establish Claude support.

[Archived guide and screenshots](README.legacy.md) · [Past releases](https://github.com/kefen/AI-Usage-Monitor/releases) · [Security](SECURITY.md)

Unofficial companion. Token usage is not an API bill.
