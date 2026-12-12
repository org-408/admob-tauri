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
- [ ] Run the example app on the real iPhone and Pixel again on 9.0.0 (Android now uses the GMA Next-Gen SDK): banner,
  interstitial, rewarded, rewarded interstitial, app open, native ads, the UMP consent form. The device results below were
  taken on 8.5.1. Also build a real Tauri Android app to check the AGP 9 / androidx minimums (#20). Then bump to 0.3.0.
- [ ] Decide what to do about Xcode 26 (today the iOS build needs Xcode 27 or later).
- [ ] Check the first automatic upstream-tracking PR (see [UPSTREAM.md](UPSTREAM.md)) works end to end.

## Done

- All 32 methods and the events of upstream 9.0.0 (iOS on Google Mobile Ads 13.13.0, Android on the GMA Next-Gen SDK 1.2.1); `apiParity` guards the surface.
- Verified on real devices with Google's test ads (iPhone 17, Pixel 6a) on 8.5.1 (legacy Android SDK); the example app's checks pass on both. To be repeated on 9.0.0 (above).
- Daily upstream tracking (`track-upstream.yml`).
