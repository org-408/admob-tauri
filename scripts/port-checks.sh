#!/usr/bin/env bash
# The checks a port of an upstream release must pass (scripts/port-upstream.md): what .github/workflows/ci.yml checks
# (its rust, ts, ios and android jobs), run on one Mac, on the working tree as it is (uncommitted changes included).
#
#   bash scripts/port-checks.sh
#
# Needs, already installed: Node.js and npm; Rust with rustfmt, clippy and the targets aarch64-apple-ios-sim and
# aarch64-linux-android; Xcode 27 or later; Gradle 8.14.3 (`gradle` on PATH), JDK 21 and the Android SDK
# (ANDROID_HOME). Nothing is installed here: a step whose tool is missing fails.
#
# A failed step does not stop the ones after it. The last lines are one per step, the fields separated by tabs:
#   PORT_CHECK  <name>  <pass|fail>  <seconds>
# The exit status is 0 only when every step passed.
set -u

# Not the script's own path: a copy of this file can be run from elsewhere, inside the tree it checks
root="$(git rev-parse --show-toplevel)" || exit 1
cd "${root}" || exit 1

summary=""
failed=0

# step <name> <command> [argument...]
step() {
  local name="$1" start result
  shift
  printf '\n== %s: %s\n' "${name}" "$*"
  start=${SECONDS}
  if "$@" </dev/null; then
    result=pass
  else
    result=fail
    failed=1
  fi
  summary="${summary}$(printf 'PORT_CHECK\t%s\t%s\t%s' "${name}" "${result}" "$((SECONDS - start))")"$'\n'
}

step npm-ci npm ci
step npm-verify npm run verify
step cargo-fmt cargo fmt --all --check
step cargo-clippy cargo clippy --workspace --all-targets -- -D warnings
step cargo-test cargo test --workspace
# What is packaged builds on its own: the last check before the version is published without a person (release.yml does
# not build). --allow-dirty: a port is checked before it is committed
step cargo-package cargo publish --workspace --dry-run --locked --allow-dirty
# 15.0: what an app sets with bundle.iOS.minimumSystemVersion (README)
step swift-ios env IPHONEOS_DEPLOYMENT_TARGET=15.0 cargo check --workspace --target aarch64-apple-ios-sim
# Before gradle: the plugin's build script copies Tauri's Android library next to the plugin
step cargo-android cargo check --workspace --target aarch64-linux-android
step gradle gradle -p crates/admob-tauri/android testDebugUnitTest

printf '\n%s' "${summary}"
exit "${failed}"
