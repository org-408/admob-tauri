# Status and roadmap

`admob-tauri` is a community port of `@capacitor-community/admob` to Tauri 2 (iOS and Android). It is not an official
Tauri plugin.

## Plan: publish to crates.io and npm

The plan is to publish the crate and the npm package, both named `admob-tauri`, and to announce it to the Tauri
community. Publishing is a deliberate step taken by the maintainer, not by CI: the tags (`v0.1.x`) exist, the registries
are not published to yet.

## Before publishing

- [x] Run the example app on Android (Pixel 6a, Android 17): banner, interstitial, rewarded, app open, native ads, the UMP consent form (EEA test).
- [x] Run it on iOS (iPhone 17, iOS 27): banner, interstitial, rewarded, app open, native ads.
- [ ] iOS: the UMP consent form (needs the device's hashed test ID).
- [ ] iOS: see the ATT dialog itself. On the test iPhone (iPhone 17) `requestTrackingAuthorization` ran and the status moved from
  `notDetermined` to `denied` with no dialog, as when "Allow Apps to Request to Track" is off in Settings; turn it on and rerun.
- [ ] Decide what to do about Xcode 26 (today the iOS build needs Xcode 27 or later).
- [ ] Check the first automatic upstream-tracking PR (see [UPSTREAM.md](UPSTREAM.md)) works end to end.

## Done

- All 32 methods and the events of upstream 8.5.0; `apiParity` guards the surface.
- Verified on real devices with Google's test ads (iPhone 17, Pixel 6a); the example app's checks pass on both.
- Daily upstream tracking (`track-upstream.yml`).
