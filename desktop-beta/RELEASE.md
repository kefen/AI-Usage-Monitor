# 0.16.19-beta.5 - Beta channel migration

This is a prerelease. The stable channel is unchanged.

## Changes
- Beta builds use an independent, signed Beta feed on the `beta-updates` branch. Stable builds keep their existing feed.
- Windows x64, macOS Apple Silicon and Intel support in-app download, checksum verification, restart and installation.
- Cross-channel manifests and downgrades are rejected. A Beta feed failure does not fall back to stable.
- Retains the embedded Codex sidebar, first-launch opt-in default, remembered manual opt-out, real readings and existing Claude status-line preservation.

## Migration
Beta.4 and earlier only read the stable feed. Install this package once over the existing monitor, without uninstalling. Preferences remain in the same profile. Then use Settings > Check updates to receive the next Beta inside the app.

## Acceptance boundaries
- This is a migration candidate, not a stable release.
- Daily Windows native update acceptance by the user and Mac daily-account acceptance remain pending.
- Codex sidebar zoom, chat switching, no-blank and input-occlusion coverage is not fully accepted on both platforms. Claude quota fields without real callbacks remain unavailable.
- Mac packages are ad-hoc signed, not Developer ID notarized. This release does not claim macOS Gatekeeper notarization.
