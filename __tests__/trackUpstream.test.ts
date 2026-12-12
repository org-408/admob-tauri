// The pins we hold are the ones upstream's release states, and scripts/track-upstream.mjs reads both the same way it
// will read a newer release.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// @ts-expect-error plain JavaScript helper
import { differences, ourPins, ourUpstreamVersion, pickReleases, pinsIn } from '../scripts/track-upstream.mjs';

const upstream = join(__dirname, '..', 'node_modules/@capacitor-community/admob');

describe('track-upstream', () => {
  it('tracks the upstream version the parity test reads', () => {
    expect(ourUpstreamVersion()).toBe(JSON.parse(readFileSync(join(upstream, 'package.json'), 'utf8')).version);
  });

  // Upstream 9.0.0 moved Android to the GMA Next-Gen SDK: its files are kept here as they were at the tag
  const fixture = (file: string) => readFileSync(join(__dirname, 'fixtures/upstream-9.0.0', file), 'utf8');

  it('holds the native SDK versions that release pins', async () => {
    const theirs = await pinsIn((file: string) => readFileSync(join(upstream, file), 'utf8'));
    // The port of 9.0.0 is in steps (#15): iOS is on 9.0.0's pins (#18) while the tracked release is still 8.5.1. Android
    // follows in #19; the tracked release moves to 9.0.0 in #20, and this override goes.
    const iosOf9 = await pinsIn(fixture);
    const ahead = { gmaIos: iosOf9.gmaIos, engineIos: iosOf9.engineIos };
    expect(differences(ourPins(), { ...theirs, ...ahead })).toEqual([]);
  });

  it('reads the pins of upstream 9.0.0', async () => {
    expect(await pinsIn(fixture)).toEqual({
      gmaIos: '13.13.0',
      umpIos: '3.1.0',
      gmaAndroid: 'ads-mobile-sdk 1.2.1',
      umpAndroid: '4.0.0',
      engineAndroid: '[1.2.0,2.0.0)',
      engineIos: '1.2.0',
      engineNpm: '^1.2.0',
    });
  });

  it('reports the Android artifact change of 9.0.0 as a difference', async () => {
    const ours = ourPins();
    const labels = (differences(ours, await pinsIn(fixture)) as string[][]).map(([label]) => label);
    expect(labels).toContain('Google Mobile Ads (Android)');
  });

  it('sees a moved pin', () => {
    const ours = ourPins();
    expect(differences(ours, { ...ours, gmaIos: '99.0.0' })).toEqual([
      ['Google Mobile Ads (iOS)', ours.gmaIos, '99.0.0'],
    ]);
  });

  it('follows our major and reports a newer one', () => {
    const versions = ['8.4.0', '8.5.0', '8.5.1', '8.5.2-beta.1', '8.10.0', '9.0.0-0', '9.0.0'];
    expect(pickReleases(versions, '8.5.0')).toEqual({ latest: '8.10.0', newerMajor: '9.0.0' });
    expect(pickReleases(versions, '9.0.0')).toEqual({ latest: '9.0.0', newerMajor: undefined });
  });
});
