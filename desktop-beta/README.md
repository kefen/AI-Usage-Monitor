# Desktop embedded sidebar beta

`app/` contains the exact shared application payload staged for the Windows,
Apple Silicon and Intel installers of 0.16.19-beta.4, plus module regression
tests. No Electron executable, user profile, authentication data, or live
readings are included here. The existing stable distribution and update feed
are unchanged.

Run the module regressions with Node.js:

```sh
node --test desktop-beta/app/desktop/demo8/*.test.mjs
```

The `app` tree is an Electron resources/app payload, not a standalone native
installer. Native packaging additionally requires the matching Electron
distribution, platform packaging tools and icons. Do not use this snapshot to
overwrite a running application.

See [release notes](RELEASE.md) for first-launch behavior, local-debugging
requirements and validation limitations.
