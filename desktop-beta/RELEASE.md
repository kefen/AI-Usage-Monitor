# 0.16.19-beta.6 - Independent Beta updates

This is a prerelease. It does not replace the stable release or stable update feed.

## Changes
- Independent signed Beta channel for Windows x64, macOS Apple Silicon and Intel.
- In-app download and integrity checks, followed by confirmation to restart and install. No website download detour.
- Settings and monitoring preferences use the existing profile. Mac retains the previous application until the new workspace acknowledges startup; failed startup restores the previous application.
- Keeps the embedded Codex sidebar and genuine readings. An explicit sidebar opt-out remains off on the next launch. Existing Claude status lines are not overwritten.

## Upgrade
Beta.5 can receive this version directly through Settings > Check updates. Beta.4 and earlier require the one-time Beta.5 channel migration installation, or an in-place installation of this version. Do not uninstall first.

## Pending acceptance
- The user's manual in-app update on the daily Windows installation.
- Mac daily-account update and real-reading acceptance by the user.
- Full Codex sidebar zoom, chat-switching, no-blank and input-occlusion acceptance on both platforms.
- Claude account quota acceptance where the upstream callback does not supply quota data. Missing values are not simulated.
- Mac packages are ad-hoc signed and not Developer ID notarized.
