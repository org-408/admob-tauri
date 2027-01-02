// What `AdMob` answers on a PC (guest-js/desktop.ts), and that iOS, Android and a plain browser are as before.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke, unregister, addPluginListener } = vi.hoisted(() => {
  const unregister = vi.fn(async () => undefined);
  return {
    invoke: vi.fn(async (..._args: unknown[]): Promise<unknown> => null),
    unregister,
    addPluginListener: vi.fn(async (..._args: unknown[]) => ({ unregister })),
  };
});
vi.mock('@tauri-apps/api/core', () => ({ invoke, addPluginListener }));

import {
  AdMob,
  AppOpenAdPluginEvents,
  BannerAdPluginEvents,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
  RewardInterstitialAdPluginEvents,
} from '../crates/admob-tauri/guest-js/index';

type Listen = (eventName: string, listener: (data?: unknown) => void) => Promise<{ remove: () => Promise<void> }>;
const listen = ((eventName, listener) => (AdMob.addListener as unknown as Listen)(eventName, listener)) as Listen;
const removeAllListeners = () => (AdMob as unknown as { removeAllListeners(): Promise<void> }).removeAllListeners();

const adId = 'ca-app-pub-3940256099942544/1033173712'; // Google's test unit
const error = { code: -1, message: 'Ads are only available on iOS and Android' };
const unavailable = { code: 'UNAVAILABLE', message: error.message };

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});
afterEach(async () => {
  vi.stubGlobal('__ADMOB_TAURI__', { platform: 'desktop' });
  await removeAllListeners();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  invoke.mockClear();
  addPluginListener.mockClear();
});

describe('on a PC', () => {
  beforeEach(() => vi.stubGlobal('__ADMOB_TAURI__', { platform: 'desktop' }));

  it('says that ads cannot be requested and no consent is needed', async () => {
    const info = {
      status: 'NOT_REQUIRED',
      isConsentFormAvailable: false,
      canRequestAds: false,
      privacyOptionsRequirementStatus: 'NOT_REQUIRED',
    };
    expect(await AdMob.requestConsentInfo()).toEqual(info);
    expect(await AdMob.showConsentForm()).toEqual(info);
  });

  it.each([
    ['prepareInterstitial', InterstitialAdPluginEvents.FailedToLoad],
    ['showInterstitial', InterstitialAdPluginEvents.FailedToShow],
    ['prepareRewardVideoAd', RewardAdPluginEvents.FailedToLoad],
    ['showRewardVideoAd', RewardAdPluginEvents.FailedToShow],
    ['prepareRewardInterstitialAd', RewardInterstitialAdPluginEvents.FailedToLoad],
    ['showRewardInterstitialAd', RewardInterstitialAdPluginEvents.FailedToShow],
    ['loadAppOpen', AppOpenAdPluginEvents.FailedToLoad],
    ['showAppOpen', AppOpenAdPluginEvents.FailedToShow],
  ] as const)('%s sends %s, then rejects as unavailable', async (method, event) => {
    const order: unknown[] = [];
    await listen(event, (data) => order.push(data));
    await AdMob[method]({ adId }).catch((e: unknown) => order.push(e));
    expect(order).toEqual([error, expect.objectContaining(unavailable)]);
    expect(order[1]).toBeInstanceOf(Error);
  });

  it.each(['showBanner', 'prepareBanner'] as const)('%s sends FailedToLoad and resolves', async (method) => {
    const failed = vi.fn();
    await listen(BannerAdPluginEvents.FailedToLoad, failed);
    await expect(AdMob[method]({ adId })).resolves.toBeUndefined();
    expect(failed.mock.calls).toEqual([[error]]);
  });

  it('leaves what does no harm as it is', async () => {
    await AdMob.initialize();
    await AdMob.hideBanner();
    await AdMob.resumeBanner();
    await AdMob.removeBanner();
    await AdMob.setApplicationMuted({ muted: true });
    expect(await AdMob.isAppOpenLoaded()).toEqual({ value: false });
    expect(await AdMob.getBannerSize()).toEqual({ width: 0, height: 0 });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('does not leave a page waiting for an interstitial to close', async () => {
    const closed = new Promise<string>((resolve) => {
      void AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => resolve('dismissed'));
      void AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => resolve('failed to load'));
      void AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => resolve('failed to show'));
    });
    AdMob.prepareInterstitial({ adId })
      .then(() => AdMob.showInterstitial())
      .catch(() => undefined);
    expect(await closed).toBe('failed to load');
  });

  it('reaches a listener added right after the call', async () => {
    const failed = vi.fn();
    const shown = AdMob.showBanner({ adId });
    void AdMob.addListener(BannerAdPluginEvents.FailedToLoad, failed);
    await shown;
    expect(failed).toHaveBeenCalledTimes(1);
  });

  it('removes only the listener of the handle, however often it is asked to', async () => {
    const event = BannerAdPluginEvents.FailedToLoad;
    const first = vi.fn();
    const second = vi.fn();
    const handle = await listen(event, first);
    await listen(event, second);
    await handle.remove();
    await handle.remove();
    await AdMob.showBanner({ adId });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);

    const old = await listen(event, first);
    await removeAllListeners();
    await listen(event, second);
    await old.remove();
    await AdMob.showBanner({ adId });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(2);
  });

  it('calls every listener when one throws or removes itself', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const event = InterstitialAdPluginEvents.FailedToLoad;
    const last = vi.fn();
    const handle = await listen(event, () => void handle.remove());
    await listen(event, () => {
      throw new Error('from the app');
    });
    await listen(event, last);
    await expect(AdMob.prepareInterstitial({ adId })).rejects.toMatchObject(unavailable);
    expect(last).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it('keeps the page running when the app loads again from FailedToLoad', async () => {
    let loads = 0;
    let stop = false;
    await listen(RewardAdPluginEvents.FailedToLoad, () => {
      loads += 1;
      if (!stop) AdMob.prepareRewardVideoAd({ adId }).catch(() => undefined);
    });
    AdMob.prepareRewardVideoAd({ adId }).catch(() => undefined);
    // A timer of the page still fires between the loads
    await new Promise((resolve) => setTimeout(resolve, 30));
    stop = true;
    expect(loads).toBeGreaterThan(1);
  });
});

describe.each(['ios', 'android'])('on %s', (platform) => {
  it('calls the native plugin', async () => {
    vi.stubGlobal('__ADMOB_TAURI__', { platform });
    invoke.mockResolvedValueOnce({ adUnitId: adId });
    expect(await AdMob.prepareInterstitial({ adId })).toEqual({ adUnitId: adId });
    expect(invoke).toHaveBeenCalledWith('plugin:admob-tauri|prepare_interstitial', { adId });
    const handle = await listen(InterstitialAdPluginEvents.Dismissed, () => undefined);
    expect(addPluginListener).toHaveBeenCalledWith('admob-tauri', 'interstitialAdDismissed', expect.any(Function));
    await handle.remove();
    expect(unregister).toHaveBeenCalled();
  });
});

describe('in a plain browser', () => {
  it("answers as upstream's web stand-in", async () => {
    vi.stubGlobal('__ADMOB_TAURI__', undefined);
    const failed = vi.fn();
    await listen(InterstitialAdPluginEvents.FailedToLoad, failed);
    expect(await AdMob.requestConsentInfo()).toMatchObject({ canRequestAds: true, status: 'REQUIRED' });
    expect(await AdMob.prepareInterstitial({ adId })).toEqual({ adUnitId: adId });
    expect(await AdMob.showRewardVideoAd()).toEqual({ type: '', amount: 0 });
    expect(failed).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });
});
