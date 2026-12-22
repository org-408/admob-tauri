# Status and roadmap

`admob-tauri` is a community port of `@capacitor-community/admob` to Tauri 2 (iOS and Android). It is not an official
Tauri plugin.

## Plan: publish to crates.io and npm

The plan is to publish the crate and the npm package, both named `admob-tauri`, and to announce it to the Tauri
community. Publishing is a deliberate step taken by the maintainer, not by CI. It ships as an early 0.x release
checked with the example app on real devices; use in a production app comes after publishing (decided 2026-12-13,
[#29](https://github.com/org-408/admob-tauri/issues/29)).

## Before publishing

- [x] Run the example app on Android (Pixel 6a, Android 17): banner, interstitial, rewarded, app open, native ads, the UMP consent form (EEA test).
- [x] Run it on iOS (iPhone 17, iOS 27): banner, interstitial, rewarded, app open, native ads, the ATT dialog (declining gives `denied`,
  allowing gives `authorized`; an upstream Capacitor 8.5.0 app on the same device also gives `authorized` when allowed). Note: `devicectl` screenshots do not
  capture system dialogs, so the dialog is seen on the device itself.
- [x] iOS: the UMP consent form with the EEA test geography on the iPhone 17 (`REQUIRED`, then `OBTAINED`). The device has
  to be registered with `testDeviceIdentifiers`; without it the status stays `NOT_REQUIRED` and `showConsentForm`
  rejects with "Consent Form not available".
- [x] 0.3.0: run the example app on the real iPhone 17 and Pixel 6a on 9.0.0 (banner, interstitial, rewarded, rewarded
  interstitial, app open, native ads, the UMP consent form), and build a real Tauri Android app (AGP 9.3.1, compileSdk 37,
  minSdk 24) (#20). The results above were first taken on 8.5.1.
- [x] README and LICENSE ship in both packages; a fresh app builds from the packaged artifacts (#29).

## After publishing

- [ ] Use it in an actual app (the maintainer's own app) on real iOS and Android devices, and fix what turns up.
- [ ] Decide what to do about Xcode 26 (today the iOS build needs Xcode 27 or later).
- [ ] Check the first automatic upstream-tracking PR (see [UPSTREAM.md](UPSTREAM.md)) works end to end.

## Done

- All 32 methods and the events of upstream 9.0.0 (iOS on Google Mobile Ads 13.13.0, Android on the GMA Next-Gen SDK 1.2.1); `apiParity` guards the surface.
- Verified on real devices with Google's test ads (iPhone 17, Pixel 6a) on 8.5.1 (legacy Android SDK) and again on 9.0.0 (#20).
- Daily upstream tracking (`scripts/follow-upstream.sh`, run by writer-server every day; `track-upstream.yml` until 2026-12-16).
