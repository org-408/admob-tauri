// Follows @capacitor-community/admob: its version and the native SDKs it pins.
//
//   node scripts/track-upstream.mjs                  show where we are against the latest upstream release
//   node scripts/track-upstream.mjs --version 8.4.2  ... against that release
//   node scripts/track-upstream.mjs --apply          move our pins to the release (files below), print a summary
//
// What moves (docs/UPSTREAM.md): the devDependency the API-parity test reads, and the pins of the Google Mobile Ads
// SDK and the User Messaging Platform in the Swift package and the Gradle build, which are upstream's. The Swift,
// Kotlin and TypeScript sources are NOT touched: when upstream's API or native code changed, the parity test fails
// on the PR and the port is done by hand.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_JSON = 'package.json';
const PACKAGE_SWIFT = 'crates/admob-tauri/ios/Package.swift';
const BUILD_GRADLE = 'crates/admob-tauri/android/build.gradle.kts';
const NPM_PACKAGE = 'crates/admob-tauri/package.json';

const read = (path) => readFileSync(join(root, path), 'utf8');
const write = (path, text) => writeFileSync(join(root, path), text);

/** Each pin: where upstream states it (file at its tag) and ours (file, pattern with the version as group 2) */
export const PINS = {
  gmaIos: {
    label: 'Google Mobile Ads (iOS)',
    upstream: ['Package.swift', /swift-package-manager-google-mobile-ads\.git", (?:exact: |from: )"([\d.]+)"/],
    ours: [PACKAGE_SWIFT, /(swift-package-manager-google-mobile-ads\.git", exact: ")([\d.]+)(")/],
  },
  umpIos: {
    label: 'User Messaging Platform (iOS)',
    upstream: ['Package.swift', /google-user-messaging-platform\.git", [^"]*"([\d.]+)"/],
    ours: [PACKAGE_SWIFT, /(google-user-messaging-platform\.git", \.upToNextMinor\(from: ")([\d.]+)(")/],
  },
  // The Android SDK changed artifact in upstream 9.0.0 (play-services-ads -> GMA Next-Gen). The pin is "<artifact> <version>";
  // `variants` lists how each artifact is stated upstream and by us. A new artifact is a port by hand: it is reported,
  // and `--apply` leaves our dependency alone (see `apply`).
  gmaAndroid: {
    label: 'Google Mobile Ads (Android)',
    variants: [
      {
        artifact: 'play-services-ads',
        upstream: ['android/build.gradle', /playServicesAdsVersion = [^\n]*: '([^']+)'/],
        ours: [BUILD_GRADLE, /(com\.google\.android\.gms:play-services-ads:)([^"]+)(")/],
      },
      {
        artifact: 'ads-mobile-sdk',
        upstream: ['android/build.gradle', /mobileAdsNextGenVersion = [^\n]*: '([^']+)'/],
        ours: [BUILD_GRADLE, /(com\.google\.android\.libraries\.ads\.mobile\.sdk:ads-mobile-sdk:)([^"]+)(")/],
      },
    ],
  },
  umpAndroid: {
    label: 'user-messaging-platform (Android)',
    upstream: ['android/build.gradle', /userMessagingPlatformVersion = [^\n]*: '([^']+)'/],
    ours: [BUILD_GRADLE, /(com\.google\.android\.ump:user-messaging-platform:)([^"]+)(")/],
  },
  engineAndroid: {
    label: 'webview-native-ui engine (Android)',
    upstream: ['android/build.gradle', /io\.github\.webview-native-ui:engine:\$\{[^}]*\?: '([^']+)'\}/],
    ours: [BUILD_GRADLE, /(io\.github\.webview-native-ui:engine:)([^"]+)(")/],
  },
  engineIos: {
    label: 'webview-native-ui engine (iOS)',
    upstream: ['Package.swift', /webview-native-ui\/engine\.git", from: "([\d.]+)"/],
    ours: [PACKAGE_SWIFT, /(webview-native-ui\/engine\.git", from: ")([\d.]+)(")/],
  },
  engineNpm: {
    label: '@webview-native-ui/engine (npm)',
    upstream: ['package.json', /"@webview-native-ui\/engine": "([^"]+)"/],
    ours: [NPM_PACKAGE, /("@webview-native-ui\/engine": ")([^"]+)(")/],
  },
};

async function get(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
}

/** Numeric order of two `x.y.z` releases */
const compare = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

/**
 * From all published versions: the latest release of the major we port, and the latest release of a newer major if
 * there is one (a new major is ported by hand, so it must not stop the patches of ours from being followed).
 */
export function pickReleases(versions, ours) {
  const major = (v) => Number(v.split('.')[0]);
  const releases = versions.filter((v) => /^\d+\.\d+\.\d+$/.test(v)).sort(compare);
  const latest = releases.filter((v) => major(v) === major(ours)).at(-1) ?? ours;
  const newest = releases.at(-1);
  return { latest, newerMajor: newest && major(newest) > major(ours) ? newest : undefined };
}

export async function upstreamReleases(ours) {
  const meta = await (await get('https://registry.npmjs.org/@capacitor-community/admob')).json();
  return pickReleases(Object.keys(meta.versions), ours);
}

/** The pins stated in upstream's files; `readFile(path)` returns a file's text (at a release tag, or a fixture) */
export async function pinsIn(readFile) {
  const files = {};
  const pins = {};
  for (const [key, pin] of Object.entries(PINS)) {
    let found;
    for (const variant of pin.variants ?? [{ ...pin }]) {
      const [file, pattern] = variant.upstream;
      files[file] ??= await readFile(file);
      const match = pattern.exec(files[file]);
      if (match) {
        found = pin.variants ? `${variant.artifact} ${match[1]}` : match[1];
        break;
      }
    }
    if (!found) throw new Error(`${pin.label}: not found in upstream's files`);
    pins[key] = found;
  }
  return pins;
}

/** The versions upstream pins at `version`'s tag */
export const upstreamPins = (version) =>
  pinsIn(async (file) =>
    (await get(`https://raw.githubusercontent.com/capacitor-community/admob/v${version}/${file}`)).text(),
  );

export function ourPins() {
  const pins = {};
  for (const [key, pin] of Object.entries(PINS)) {
    let found;
    for (const variant of pin.variants ?? [{ ...pin }]) {
      const [file, pattern] = variant.ours;
      const match = pattern.exec(read(file));
      if (match) {
        found = pin.variants ? `${variant.artifact} ${match[2]}` : match[2];
        break;
      }
    }
    if (!found) throw new Error(`${pin.label}: not found in our files`);
    pins[key] = found;
  }
  return pins;
}

export const ourUpstreamVersion = () => JSON.parse(read(PACKAGE_JSON)).devDependencies['@capacitor-community/admob'];

/** What differs: [label, ours, upstream] */
export function differences(ours, upstream) {
  return Object.entries(PINS)
    .filter(([key]) => !sameVersion(ours[key], upstream[key]))
    .map(([key, pin]) => [pin.label, ours[key], upstream[key]]);
}

// Gradle's "25.4.+" and "25.4.0" name the same line: only a different major.minor counts
const sameVersion = (a, b) => a === b || a.replace(/\.[+\d]+$/, '') === b.replace(/\.[+\d]+$/, '');

/** "<artifact> <version>" (a pin with `variants`) or a bare version */
const splitPin = (value) => (value.includes(' ') ? value.split(' ') : [undefined, value]);

function apply(version, pins) {
  const edits = {};
  const ours = ourPins();
  for (const [key, pin] of Object.entries(PINS)) {
    const [ourArtifact, ourVersion] = splitPin(ours[key]);
    const [artifact, wanted] = splitPin(pins[key]);
    // upstream changed the artifact (a port by hand): leave our dependency as it is, the difference stays reported
    if (ourArtifact !== artifact) continue;
    const [file, pattern] = (pin.variants?.find((v) => v.artifact === artifact) ?? pin).ours;
    edits[file] ??= read(file);
    // keep Gradle's `.+` form where we had it
    const value = /\.\+$/.test(ourVersion) && !/\.\+$/.test(wanted) ? wanted.replace(/\.\d+$/, '.+') : wanted;
    edits[file] = edits[file].replace(pattern, `$1${value}$3`);
  }
  for (const [file, text] of Object.entries(edits)) write(file, text);
  const manifest = JSON.parse(read(PACKAGE_JSON));
  manifest.devDependencies['@capacitor-community/admob'] = version;
  write(PACKAGE_JSON, `${JSON.stringify(manifest, null, 2)}\n`);
}

async function main() {
  const args = process.argv.slice(2);
  const given = args.includes('--version') ? args[args.indexOf('--version') + 1] : undefined;
  const current = ourUpstreamVersion();
  const releases = given ? { latest: given } : await upstreamReleases(current);
  const version = releases.latest;
  const pins = await upstreamPins(version);
  const diff = differences(ourPins(), pins);
  console.log(`upstream: ${current} (ours) -> ${version}`);
  for (const [label, ours, theirs] of diff) console.log(`  ${label}: ${ours} -> ${theirs}`);
  if (current === version && diff.length === 0) console.log('up to date');
  // `::warning::` shows on the workflow run
  if (releases.newerMajor) console.log(`::warning::upstream ${releases.newerMajor} is a new major: port it by hand`);
  if (args.includes('--apply') && (current !== version || diff.length > 0)) apply(version, pins);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
