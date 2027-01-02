# Technical notes

Decisions of the port and what differs from the Capacitor plugin.

## Bridge

- **Commands.** Each method of upstream's plugin (the 32 `@PluginMethod`s, including the Android-only native ad
  snapshot ones) is a Tauri command of the same name in snake_case. Rust (`src/commands.rs`) passes the arguments as
  the page sent them to the Swift / Kotlin method of the same name and returns the result.
- **Listeners.** Capacitor's `notifyListeners(event, data)` is Tauri's `Plugin.trigger(event, data)`; the page's
  `addListener(event, fn)` is `addPluginListener('admob-tauri', event, fn)` (commands `register_listener` /
  `remove_listener`, which Tauri's native `Plugin` class implements). `index.ts` wraps the result as
  `{ remove }`, Capacitor's `PluginListenerHandle`.
- **Rejections.** Tauri keeps only a rejection's `code` and `message` between native code and Rust (and iOS spreads
  `data` over the result). The Swift and Kotlin `PluginCall` shims therefore resolve a marked object
  (`__admobTauriRejection`) instead, and `src/error.rs` turns it back into `{ code, message, data }`; `bridge.ts` throws
  that as an `Error` with `code` and `data`.
- **Channels in arguments.** Tauri hands a plugin without a Rust command nothing to open a page's `Channel`; here the
  Rust command opens any channel id in its arguments (`mobile.rs`) so the native plugin could send on it.
- **Platform.** `init()` injects `window.__ADMOB_TAURI__.platform`; `index.ts` uses the native plugin on `ios` and
  `android`, `desktop.ts` on `desktop`, and upstream's web stand-in (`web.ts`) in a plain browser. `getPlatform()`
  still says `web` on a PC, as the ported code expects one of Capacitor's three names.
- **On a PC** there are no ads. Upstream's stand-in says the opposite (`canRequestAds: true`, `prepare*` resolves) and
  drops listeners, so an app waiting for `Dismissed` would wait forever. `web.ts` stays a copy of upstream's;
  `AdMobDesktop extends AdMobWeb` overrides the answers on top of it: consent says ads cannot be requested, preparing or
  showing a full-screen ad sends `FailedToLoad` / `FailedToShow` (`code: -1`, as upstream sends for failures outside the
  SDK) and rejects with `UNAVAILABLE`, and a banner sends `FailedToLoad` and resolves. The event is sent in a task of its
  own, so an app that loads again from `FailedToLoad` does not freeze the page. `apiParity` sorts every upstream method
  into overridden or inherited and fails on one that is in neither list.

## Differences from Capacitor

- iOS: `bridge.webView` is the web view Tauri passes to `Plugin.load(webview:)`. The banner is added to the root view
  controller's view as upstream does.
- Android: the banner is added to `android.R.id.content` (a `FrameLayout`) with `FrameLayout.LayoutParams`. Upstream
  adds it to the content view's first child, which with Capacitor is a `CoordinatorLayout`; with Tauri the first child
  is the WebView itself. Capacitor's `bridge.getConfig()` (allowed origin rules) is replaced by `*` for the native ad
  placement message channel.
- Android: the native ad UI channel (`NativeUIProjection.install`) must be installed on the main thread before the
  WebView's first navigation, with the origin the page is served from (upstream: the bridge's server URL). Tauri calls
  `Plugin.load(webView)` when the WebView is created, when `getUrl()` is still `null`, so the Rust side
  (`src/origins.rs`) works the origin out from the configuration the way Tauri resolves a window URL (`devUrl`,
  `frontendDist` URL, `tauri.localhost` and `useHttpsScheme`, `androidTauriProtocolHostname`, external window URLs)
  and sends it to the plugin (`setAppOrigins`, not a page command); `InstallWhenReady` installs once both it and the
  WebView are there. A window created at run time with a different URL gets no channel (native tracking remains).
  iOS has no such channel (no script message handler, no origin rule), so there is nothing to port.
- Types that Capacitor's native layer exposes (`CAPPluginCall`, `JSObject`, `JSArray`) are shimmed
  (`ios/.../PluginCall.swift`, `android/.../PluginCall.kt`) with the part upstream's code uses.
- Android Java and Kotlin keep upstream's package (`com.getcapacitor.community.admob`) so diffs against upstream stay
  small; the Tauri plugin class is `com.org408.admob.tauri.AdmobPlugin`.

## Android: the GMA Next-Gen SDK (upstream 9.0.0)

- The code is upstream's, merged file by file (`git merge-file` of upstream 8.5.1 -> 9.0.0 into ours); only the imports of
  the Capacitor shim differ. `minSdk` stays 24, which the Next-Gen SDK supports; upstream's 26 is Capacitor 9's minimum.
- `initialize()` reads the AdMob app ID from the manifest meta-data and initializes the SDK on a background thread
  (Google's guidance); without the meta-data it rejects.
- Loading before `initialize()`: the SDK throws `IllegalStateException`. Checked on a Pixel 6a (9.0.0, SDK 1.2.1,
  Issue #25). In a Capacitor app, upstream crashes on the native ad, `prepareInterstitial`, `loadAppOpen` and
  `showBanner` (`prepareRewardVideoAd` rejects). Under Tauri the same calls reject and the app keeps running, so nothing
  is added to upstream's code. The one quiet case is the native ad: `load_native_ad` rejects, but `NativeAdFeed`
  (upstream's JavaScript) marks the slot failed without emitting `nativeAdFailedToLoad`.
- Upstream 9.0.1 to 9.1.2 (SDK 1.7.0, engine 1.2.3 or later, and `coarseLocationCollectionEnabled`) are ported as the
  `git diff v9.0.0..v9.1.2 -- src android` patch; upstream's iOS code did not change. The Swift plugin ignores
  `coarseLocationCollectionEnabled` (upstream: "ignored on iOS"). The Android behaviour of 1.7.0 is not yet checked on a
  device (the checks above were taken on 1.2.1).
- The SDK has no app-wide mute or volume: `setApplicationMuted` and `setApplicationVolume` resolve and do nothing on
  Android, as upstream does.

## iOS: before `initialize()`

The SDK itself loads ads without it, but upstream's `initialize` is also where the interstitial, rewarded and native ad
executors get their reference to the plugin (`executor.plugin = self`). Until then they have no events, no root view
controller and no WebView. Checked on the iOS 27 simulator (Issue #25): banner events arrive; `prepare*` and
`loadAppOpen` resolve with no `Loaded` event for interstitial or rewarded; `load_native_ad` rejects with `AdMob WebView is
unavailable`; showing a rewarded ad rejects with `No root view controller available`; `showInterstitial` and
`showAppOpen` never settle. With `initialize()` first, the events arrive and the ads show. Upstream's code assigns the
reference in the same place (read, not run), so nothing is changed here.

## iOS: the Google SDKs are binary frameworks

The Google Mobile Ads SDK and the User Messaging Platform are `xcframework` binary targets of Swift Package Manager.
The plugin's static library only names them, and an app links its Rust code as one static library (`libapp.a`) that
Xcode then links, so without help the final link fails with `Undefined symbols: _GADAdSizeBanner ...`. `build.rs`
(`link_ios_frameworks`) therefore takes each framework's static archive from SwiftPM's `artifacts/` folder, cuts it
to the target's architecture with `lipo -thin` and links it into the crate as a static library, which Cargo bundles
into the app's `staticlib` (and links into its `cdylib`). It also links the system frameworks the SDKs document. An
app needs no Xcode configuration. If a future SDK version adds a framework, it is picked up automatically.

## iOS: Xcode 27 or later

CI on Xcode 26.6 (GitHub's `macos-26` image) failed with `no such module 'GoogleMobileAds'`: swift-rs runs
`swift build --arch arm64 -Xswiftc -sdk ... -Xswiftc -target ...` there, which resolves the package's binary
dependencies for the macOS host, where the iOS-only xcframeworks have no slice. On Xcode 27 swift-rs passes
`--triple` instead and it works (the example runs on the iOS 27 simulator). Not tried: Xcode 26 with a different
build path (for example building the package with `xcodebuild`); a contribution here would widen the support.

## Pitfalls met

- iOS 15 deployment target: set `IPHONEOS_DEPLOYMENT_TARGET=15.0` when building the example outside Xcode.
- `swift-rs` prints the whole `swift-frontend` command on a Swift error; search the output for `error:`.
- Swift `@objc` methods cannot take `PluginCall` (a Swift class); only the entry points `(_ invoke: Invoke)` are
  `@objc`, the executors' methods are plain.
