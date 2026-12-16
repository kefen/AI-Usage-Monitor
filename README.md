# AI Usage Monitor

by KEFEN · [简体中文](README.zh-CN.md)

Check remaining Codex quota, reset times and local token activity on Windows and macOS. The desktop app also accepts Claude Code status-line readings. A separate Chrome extension shows usage reported by the current ChatGPT web account.

**Feature development is paused as of December 16, 2026.** Existing downloads and source code remain available. No new release is scheduled.

## Downloads

| Edition | Release | Choose |
| --- | --- | --- |
| Windows | [0.16.18 stable](https://github.com/kefen/AI-Usage-Monitor/releases/tag/windows/v0.16.18) | x64 installer |
| macOS | [0.16.18 stable](https://github.com/kefen/AI-Usage-Monitor/releases/tag/macos/v0.16.18) | Apple Silicon or Intel DMG |
| Chrome | [0.6.0](https://github.com/kefen/AI-Usage-Monitor/releases/tag/chrome/v0.6.0) | Unpack the extension ZIP and load the folder in Chrome |
| Desktop Beta | [0.16.19-beta.8](https://github.com/kefen/AI-Usage-Monitor/releases/tag/v0.16.19-beta.8) | Windows x64 installer or Mac ZIP for your chip |

**Beta.8 removed the sidebar inside Codex on both desktop platforms.** The independent desktop sidebar remains available. The monitor no longer starts or restarts Codex to embed a panel, or connects to port 9229 for that purpose.

Desktop Beta and stable updates are separate. From beta.5 or later, use **Settings → Check updates**. Earlier Betas need one in-place upgrade. Windows Beta is unsigned; Mac Beta uses an ad-hoc signature and is not notarized. [Beta.8 source code](https://github.com/kefen/AI-Usage-Monitor/tree/v0.16.19-beta.8/desktop-beta) · [Release notes and verification limits](https://github.com/kefen/AI-Usage-Monitor/releases/tag/v0.16.19-beta.8)

## What you can see

- **Workbench:** review quota and reset details when provided, token trends and recent local activity. Local token counts are not a complete account history or an API bill.
- **Desktop sidebar:** dock it to any edge of your screen, hover to expand it or pin it in place. It shares readings and the glass appearance setting with the workbench.
- **Claude Code:** connection requires a real status-line callback. Existing custom status lines are preserved. Missing quota is shown as unavailable, not zero.
- **Chrome:** the extension runs without the desktop app. Collapse it to keep weekly remaining in view. To upgrade, replace files in the original folder, reload the extension and refresh ChatGPT.

<a id="sidebar-features-and-setup"></a>

## Historical integrations

The in-Codex sidebar appeared in [beta.7](https://github.com/kefen/AI-Usage-Monitor/releases/tag/v0.16.19-beta.7) and older builds, including Windows 0.13.6–0.13.8, 0.14.0–0.14.1 and macOS 0.5.4-alpha.4, 0.5.4-alpha.5 and 0.6.0-alpha.1. Older setup instructions do not apply to beta.8. Compatibility with current Codex versions is not guaranteed. Claude Code's terminal status line is a separate integration.

[Archived guide](README.legacy.md) · [All releases](https://github.com/kefen/AI-Usage-Monitor/releases) · [Security](SECURITY.md)

Unofficial companion by KEFEN.
