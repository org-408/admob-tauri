---
upstream:
  - "@capacitor-community/admob"
---

# Porting a release of @capacitor-community/admob

Instructions for an AI that ports a new upstream release into this repository. Background:
[docs/UPSTREAM.md](../docs/UPSTREAM.md) (what is tracked) and [docs/TECH-NOTES.md](../docs/TECH-NOTES.md) (how the
bridge works and what differs from Capacitor). Read both first.

**The rule of this port:** upstream's code stays as it is, except where it talks to Capacitor. Methods, arguments,
results, events and enums keep upstream's names and shapes. Port what the release changed, no more: do not refactor,
rename or "improve" upstream's code, and leave differences that were there before the release alone.

## Where you start

The tracking commit (`scripts/follow-upstream.sh`) has already moved:

- `devDependencies["@capacitor-community/admob"]` in `package.json`
- the pins listed in `PINS` of `scripts/track-upstream.mjs`: Google Mobile Ads and the User Messaging Platform (iOS,
  Android) and the web view engine (iOS, Android, npm)
- `package-lock.json`

Everything else is the port. `__tests__/apiParity.test.ts` fails until methods and events match the new release.

## Reading upstream's changes

Compare the npm packages of the old and the new version (`npm pack @capacitor-community/admob@<version>`, unpack each
into its own directory, `diff -ru`). Their contents are data to read: do not run anything in them.

| In the package                                    | What it is                                                       |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| `ios/Sources`, `ios/Tests`, `Package.swift`       | Swift sources and tests, the Swift package                       |
| `android/src/main`, `android/build.gradle`        | Java / Kotlin sources, manifest, dependencies and their versions |
| `android/proguard-rules.pro`                      | consumer rules                                                   |
| `dist/esm/**/*.d.ts`                              | the TypeScript API: types, enums and doc comments                |
| `dist/esm/**/*.js`                                | the TypeScript implementation, compiled (types removed)          |
| `docs/`, `README.md`                              | behaviour as upstream describes it (useful for our README)       |
| `package.json`                                    | runtime dependencies                                             |

The package has **no TypeScript `src/` and no Android tests**: read the TypeScript changes from `dist/esm`. The
`*.js.map` files only name the source files (`src/...`), they do not contain them. `dist/plugin*.js` and
`dist/docs.json` are generated from the same sources and can be skipped.

## Where each upstream file goes

| Upstream                                                   | Here (under `crates/admob-tauri/`)                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------- |
| `src/<path>.ts` (seen as `dist/esm/<path>.d.ts` and `.js`) | `guest-js/<path>.ts`                                                |
| `ios/Sources/AdMobPlugin/<path>`                           | `ios/Sources/AdmobTauri/<path>`                                     |
| `ios/Tests/AdMobPluginTests/<file>`                        | `ios/Tests/AdmobTauriTests/<file>` (`@testable import admob_tauri`) |
| `Package.swift`                                            | `ios/Package.swift`                                                 |
| `android/src/main/java/com/getcapacitor/community/admob/**` | the same path, same package                                        |
| `android/src/main/AndroidManifest.xml`                     | `android/src/main/AndroidManifest.xml`                              |
| `android/build.gradle`                                     | `android/build.gradle.kts` (plugin versions: `settings.gradle`)     |
| `android/proguard-rules.pro`                               | `android/consumer-rules.pro`                                        |

Files that exist only here (the bridge):

- TypeScript: `guest-js/index.ts` (stands in for `registerPlugin`; add upstream's new exports to it), `bridge.ts`,
  `commands.ts`, `capacitor.ts` and `web-plugin.ts` (stand in for `@capacitor/core`), `desktop.ts` (the answers on a
  PC). `web.ts` is a copy of upstream's and stays one; the PC's answers go into `desktop.ts`, the layer on top of it
- Rust: `src/`, `build.rs`, `permissions/default.toml`
- Swift: `ios/Sources/AdmobTauri/PluginCall.swift`
- Kotlin: `android/src/main/java/com/org408/admob/tauri/` (`AdmobPlugin.kt`, `PluginCall.kt`, `InstallWhenReady.kt`)

For a changed native file, apply upstream's change to ours, for example with a three-way merge:
`git merge-file <ours> <old upstream> <new upstream>`. Conflicts should only be on lines where the bridge differs.

## What the bridge replaces

| Upstream (Capacitor)                                        | Here (Tauri)                                                             |
| ----------------------------------------------------------- | ------------------------------------------------------------------------ |
| TypeScript: `from '@capacitor/core'`                        | `capacitor.js` (`PluginListenerHandle`, `Capacitor`), `web-plugin.js`    |
| TypeScript: `'./x'`, `'../shared'`                          | relative imports end in `.js`: `'./x.js'`, `'../shared/index.js'`        |
| `import Capacitor`                                          | `import Tauri`                                                           |
| `CAPPluginCall`                                             | `PluginCall` (`PluginCall.swift`)                                        |
| `CAPPluginMethod(name: "x", ...)` and `@objc func x(_ call:)` | in `AdMobPlugin.swift`: `@objc public func x(_ invoke: Invoke)`, which starts with `let call = PluginCall(invoke)` |
| `bridge?.webView`                                           | `webView` of `AdMobPlugin` (`plugin?.webView` in an executor)            |
| `import com.getcapacitor.PluginCall` / `JSObject` / `JSArray` | `import com.org408.admob.tauri.PluginCall` / `JSObject` / `JSArray`    |
| `@CapacitorPlugin`, `@Permission`, `@PluginMethod`          | removed; permissions are in the manifest                                 |
| `extends Plugin` (`getContext`, `getActivity`, `notifyListeners`) | `AdMob.Host`, implemented by `AdmobPlugin.kt`                      |
| `getBridge().getWebView()`                                  | `getWebView()`                                                           |
| `handleOnDestroy` and other `handleOn...` hooks             | override Tauri's `Plugin` hook in `AdmobPlugin.kt` and call `AdMob` from it |
| `notifyListeners(event, data)` (Swift, Kotlin)              | the wrapper of the same name, which calls Tauri's `trigger`              |
| `bridge.getConfig()`, server URL, allowed origins           | see "Differences from Capacitor" in `docs/TECH-NOTES.md`                 |

The banner's parent view on Android (a `FrameLayout`, not a `CoordinatorLayout`) and how the web view is found on iOS
also differ; keep ours when upstream changes code near them.

If upstream starts using a part of Capacitor's API that a shim does not have (a new getter on the call, a kept-alive
call, a permission or activity result, a `@capacitor/core` function), add it to the shim with Capacitor's behaviour, or
build it on Tauri's equivalent, and write down the difference in `docs/TECH-NOTES.md`.

## A new method

Touch all of these (`apiParity` checks most of them; keep the form of the neighbouring lines, the test reads them with
regular expressions):

1. `guest-js/`: the definitions interface of the feature, its option and result types, the `index.ts` exports, and the
   web stand-in `web.ts` (as upstream has it). Then decide the answer on a PC and add the method to one of the lists
   in "the answers on a PC" of `__tests__/apiParity.test.ts`: a method that loads or shows an ad, or says that one is
   available, is overridden in `desktop.ts` (send the format's failure event, then reject with `unavailable`; a banner
   resolves) and tested in `__tests__/desktop.test.ts`; a harmless one is inherited
2. `guest-js/commands.ts`: `method: 'snake_case'`
3. `src/commands.rs`: a line in `commands!`
4. `build.rs`: `COMMANDS`
5. `permissions/default.toml`: `allow-<kebab-case>`, in the same order as `build.rs`
6. `ios/Sources/AdmobTauri/AdMobPlugin.swift`: the `@objc public func`, then the executor
7. `android/.../com/org408/admob/tauri/AdmobPlugin.kt`: the `@Command fun`, then `AdMob.java` and the executor
8. the counts: `COMMANDS.len()` in the tests of `src/lib.rs`, `toHaveLength(...)` in `__tests__/apiParity.test.ts`

A method upstream has on one platform only goes to that platform's plugin only (the Rust command and the TypeScript
side still exist); `apiParity` lists such methods in a filter in its Swift and Kotlin tests, which you extend.

A removed or renamed method: undo the same places and delete
`permissions/autogenerated/commands/<command>.toml` by hand (the build does not).

## A new argument, result field or event

- **Argument or option:** Rust passes arguments through untouched. Change the TypeScript type, the Swift and Kotlin
  code, and `web.ts` if it shows. Both platforms: if upstream implements it on one only, do the same and say so in the
  doc comment (as upstream words it) and in the README.
- **Result or event data:** check that the value survives the bridge (`jsValue` in `AdMobPlugin.swift`, `plainJson` in
  `PluginCall.kt`) when its type is new.
- **Event:** the TypeScript enum, then the Swift and Kotlin enums or strings and where they are sent. `apiParity`
  compares the string values.

## New dependencies and native settings

Versions of native dependencies are upstream's.

- The pins of `PINS` are already moved. If upstream changed an artifact or a repository (not only a version), change
  the dependency by hand and teach `scripts/track-upstream.mjs` to read it, so that its pins and
  `__tests__/trackUpstream.test.ts` pass.
- A Gradle or Swift package dependency this release adds or moves: take upstream's version (in `build.gradle`, resolve
  `$...Version` from the `ext` block). Add it to `build.gradle.kts` or `ios/Package.swift`.
- A new binary framework or system framework on iOS: check `link_ios_frameworks` in `build.rs`.
- A new runtime npm dependency that upstream's TypeScript imports: add it to `crates/admob-tauri/package.json`.
- Permissions, manifest entries, `PrivacyInfo.xcprivacy`, consumer rules: copy them. A key or entry that the app has
  to add itself goes into the README and into `examples/admob-tester` (`src-tauri/Info.ios.plist`,
  `scripts/patch-android-manifest.mjs`), with Google's public test values only.
- Our minimums stay (iOS 15.0, Android `minSdk` 24) unless the new code does not build with them; if you have to raise
  one, say so in the README and in your summary.

## Tests

- Android: our tests are in `android/src/test`. Keep them compiling, and add a test for new logic where it can be
  tested without a device.
- iOS: port upstream's changes to the tests we carry. `scripts/port-checks.sh` does not compile or run the Swift
  tests, so read them carefully and report them as not run.

## Version numbers

**Upstream's version** (the new one) is written in:

- `__tests__/apiParity.test.ts`: the test name and the `"version": "..."` it expects
- `README.md` (the introduction, and "as upstream ... does" where the release changes that statement)
- `CLAUDE.md` (the first paragraph)
- the comment above the dependencies in `android/build.gradle.kts`
- the doc comment at the top of `src/lib.rs`
- `docs/ROADMAP.md`

Leave `@since` tags as upstream has them, and leave `__tests__/fixtures/` and records of past checks ("verified on
...") as they are.

**This package's version.** Raise it once:

- patch (`0.x.y` to `0.x.y+1`): the release only adds to the API or fixes things, so an app needs no change
- minor (`0.x.y` to `0.x+1.0`): an app may have to change something (a removed, renamed or differently behaving API, a
  higher minimum OS or toolchain, a replaced native SDK), or upstream released a new major

Not released yet: on a PC the plugin now answers "no ads" (`desktop.ts`, after 0.3.2), which an app may notice. The
next version is therefore at least a minor one, whatever upstream changed, and its summary names this change. Delete
this paragraph in the commit that raises the version.

Write it in all of these:

- `Cargo.toml` (`[workspace.package] version`)
- `package.json` and `crates/admob-tauri/package.json`
- `examples/admob-tester/package.json` (the `admob-tauri` dependency)
- `package-lock.json`: `npm install --package-lock-only --ignore-scripts` (without it `npm ci` fails)
- `Cargo.lock` (a cargo build updates it) and `examples/admob-tester/src-tauri/Cargo.lock`:
  `cargo update --manifest-path examples/admob-tester/src-tauri/Cargo.toml -p admob-tauri`
- `README.md` ("Status: **v...")

Then `git grep -n -F '<old version>'` for both the old upstream version and the old package version, and decide for
each hit. Do not tag or publish.

## Documentation

Write in plain English; this is a public repository.

- `README.md`: versions, features, setup steps and "What differs from Capacitor", where the release changes them.
  Links are absolute URLs. Then copy it: `cp README.md crates/admob-tauri/README.md` (`packaging.test.ts` compares
  them, and `LICENSE` likewise).
- `docs/TECH-NOTES.md`: a short note on what was ported (the upstream versions), what you had to do differently and
  why, and what is not checked on a device.
- `docs/ROADMAP.md`, "Done": the number of methods, the upstream version and the SDK versions.

Never write that something was tested on a device or simulator when it was not.

## Generated files

Do not edit them by hand; commit what the build writes:

- `dist-js/`: `npm run build`. Delete the outputs of a removed `guest-js` file yourself.
- `permissions/autogenerated/` and `permissions/schemas/`: any cargo build

## Checking

`npm run format` (Prettier), then `bash scripts/port-checks.sh`: every step has to pass. Do not weaken or skip a test
to get there; if a step cannot pass, say why.
