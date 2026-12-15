# 0.16.19-beta.8 · 保留桌面侧栏，移除 Codex 内嵌侧栏

Windows x64 / macOS Apple Silicon / macOS Intel · **预发布版**。稳定版和稳定更新通道不变。

- 取消依赖 Codex 窗口布局的内嵌侧栏，移除启用、检测、自动接入和为接入而重启 Codex 的流程。监控器不再为此打开或连接 9229 端口。
- 保留工作台、独立桌面侧栏、四边收起展开，以及 Codex 额度与 Token 只读采集。两处共用读数，不再维护单独的内嵌投递缓存。
- 保留 Claude Code 状态行接入，不替换已有自定义命令。未返回的额度不模拟。Antigravity 与新版首页仍在实验阶段，不包含在本版中。
- 沿用原监控器配置目录。旧内嵌偏好不再生效，不删除旧文件，不会主动退出已运行的 Codex。若此前已通过调试模式启动 Codex，升级监控器不会关闭已打开的端口，可在任务完成后自行正常退出并重新打开 Codex。

## 安装与验证

使用 Beta 通道的版本（beta.5 起）可在签名清单同步后从「设置 → 检查更新」升级。更早的 Beta 请直接覆盖安装，无需先卸载。Windows 选 Setup.exe；Mac 按芯片选择对应 ZIP，解压后打开 DMG。ZIP 保留磁盘映像的 Finder 图标。Source.zip 仅供开发者使用。

本版未完成日用配置下的全链路升级、Mac 实机真实账户、四边收起逐帧灰块与闪空验收。Claude 未提供额度的账号仍无法验证额度。Windows 未做 Authenticode 发布者签名，Mac 为 ad-hoc 签名，未经 Apple 公证。

## English

This prerelease retires the in-app Codex sidebar on Windows and macOS. The monitor no longer starts, restarts or attaches to Codex for embedding. The independent desktop sidebar, workbench, read-only usage collection and Claude Code status-line integration remain. Existing profiles are reused. A previously opened debug port is not closed by the monitor. Antigravity and the new dashboard are not part of this release.

The stable feed is unchanged. Daily-profile upgrades, native Mac account readings and frame-by-frame edge transitions remain unverified for this build. Windows is unsigned; Mac is ad-hoc signed and not notarized.
