# Status and roadmap

`admob-tauri` is a community port of `@capacitor-community/admob` to Tauri 2 (iOS and Android). It is not an official
Tauri plugin.

## Plan: publish to crates.io and npm

The plan is to publish the crate and the npm package, both named `admob-tauri`, and to announce it to the Tauri
community. Publishing is a deliberate step taken by the maintainer, not by CI: the tags (`v0.1.x`) exist, the registries
are not published to yet. **It is published only after the plugin has been used in an actual app (not just the example
app) on real devices, and what that turns up is fixed.**

## Before publishing

- [x] Run the example app on Android (Pixel 6a, Android 17): banner, interstitial, rewarded, app open, native ads, the UMP consent form (EEA test).
- [x] Run it on iOS (iPhone 17, iOS 27): banner, interstitial, rewarded, app open, native ads, the ATT dialog (declining gives `denied`,
  allowing gives `authorized`; an upstream Capacitor 8.5.0 app on the same device also gives `authorized` when allowed). Note: `devicectl` screenshots do not
  capture system dialogs, so the dialog is seen on the device itself.
- [x] iOS: the UMP consent form with the EEA test geography on the iPhone 17 (`REQUIRED`, then `OBTAINED` after accepting; no test device ID was needed).
- [ ] Use it in an actual app (the maintainer's own app, not the example app) on real iOS and Android devices, and fix what turns up.
  **This gates publishing.**
- [ ] Decide what to do about Xcode 26 (today the iOS build needs Xcode 27 or later).
- [ ] Check the first automatic upstream-tracking PR (see [UPSTREAM.md](UPSTREAM.md)) works end to end.

## Done

- All 32 methods and the events of upstream 8.5.0; `apiParity` guards the surface.
- Verified on real devices with Google's test ads (iPhone 17, Pixel 6a); the example app's checks pass on both.
- Daily upstream tracking (`track-upstream.yml`).
