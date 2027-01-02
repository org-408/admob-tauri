// What the plugin answers on a PC (Tauri's desktop webview), where there is no Google Mobile Ads SDK: "no ads".
//
// web.ts is a copy of upstream's web stand-in, which answers as if ads worked (`canRequestAds: true`, `prepare*`
// resolves) but never sends an event. This layer sits on top of it and overrides only the methods whose answer has to
// differ on a PC; the rest is inherited. Keep web.ts as upstream has it and change the PC's answers here.
// __tests__/apiParity.test.ts lists which methods are overridden and which are inherited.
import type { AppOpenAdOptions } from './app-open/index.js';
import { AppOpenAdPluginEvents } from './app-open/index.js';
import { BannerAdPluginEvents } from './banner/index.js';
import type { PluginListenerHandle } from './capacitor.js';
import type { AdmobConsentInfo } from './consent/index.js';
import { AdmobConsentStatus } from './consent/index.js';
import { PrivacyOptionsRequirementStatus } from './consent/privacy-options-requirement-status.enum.js';
import { InterstitialAdPluginEvents } from './interstitial/index.js';
import type { AdMobRewardItem } from './reward/index.js';
import { RewardAdPluginEvents } from './reward/index.js';
import type { AdMobRewardInterstitialItem } from './reward-interstitial/index.js';
import { RewardInterstitialAdPluginEvents } from './reward-interstitial/index.js';
import type { AdLoadInfo, AdMobError, AdOptions, AdShowOptions } from './shared/index.js';
import { AdMobWeb } from './web.js';
import { WebPlugin } from './web-plugin.js';

/** The events whose data is an `AdMobError` */
type FailureEvent =
  | AppOpenAdPluginEvents.FailedToLoad
  | AppOpenAdPluginEvents.FailedToShow
  | BannerAdPluginEvents.FailedToLoad
  | InterstitialAdPluginEvents.FailedToLoad
  | InterstitialAdPluginEvents.FailedToShow
  | RewardAdPluginEvents.FailedToLoad
  | RewardAdPluginEvents.FailedToShow
  | RewardInterstitialAdPluginEvents.FailedToLoad
  | RewardInterstitialAdPluginEvents.FailedToShow;

const MESSAGE = 'Ads are only available on iOS and Android';

/** -1 is what upstream's native code sends for a failure that does not come from the SDK */
const ERROR: Readonly<AdMobError> = { code: -1, message: MESSAGE };

const NO_ADS: Readonly<AdmobConsentInfo> = {
  status: AdmobConsentStatus.NOT_REQUIRED,
  isConsentFormAvailable: false,
  canRequestAds: false,
  privacyOptionsRequirementStatus: PrivacyOptionsRequirementStatus.NOT_REQUIRED,
};

export class AdMobDesktop extends AdMobWeb {
  override async requestConsentInfo(): Promise<AdmobConsentInfo> {
    return { ...NO_ADS };
  }

  override async showConsentForm(): Promise<AdmobConsentInfo> {
    return { ...NO_ADS };
  }

  /** Shows nothing and sends `FailedToLoad`. It resolves: a page without its banner is not an error of the caller */
  override async showBanner(_options: AdOptions): Promise<void> {
    await this.sendFailure(BannerAdPluginEvents.FailedToLoad);
  }

  override async prepareBanner(_options: AdOptions): Promise<void> {
    await this.sendFailure(BannerAdPluginEvents.FailedToLoad);
  }

  override async prepareInterstitial(_options: AdOptions): Promise<AdLoadInfo> {
    return this.fail(InterstitialAdPluginEvents.FailedToLoad);
  }

  override async showInterstitial(_options?: AdShowOptions): Promise<void> {
    return this.fail(InterstitialAdPluginEvents.FailedToShow);
  }

  override async prepareRewardVideoAd(_options: AdOptions): Promise<AdLoadInfo> {
    return this.fail(RewardAdPluginEvents.FailedToLoad);
  }

  override async showRewardVideoAd(_options?: AdShowOptions): Promise<AdMobRewardItem> {
    return this.fail(RewardAdPluginEvents.FailedToShow);
  }

  override async prepareRewardInterstitialAd(_options: AdOptions): Promise<AdLoadInfo> {
    return this.fail(RewardInterstitialAdPluginEvents.FailedToLoad);
  }

  override async showRewardInterstitialAd(_options?: AdShowOptions): Promise<AdMobRewardInterstitialItem> {
    return this.fail(RewardInterstitialAdPluginEvents.FailedToShow);
  }

  override async loadAppOpen(_options: AppOpenAdOptions): Promise<AdLoadInfo> {
    return this.fail(AppOpenAdPluginEvents.FailedToLoad);
  }

  override async showAppOpen(_options?: AdShowOptions): Promise<void> {
    return this.fail(AppOpenAdPluginEvents.FailedToShow);
  }

  /**
   * Registers the listener as Capacitor's `WebPlugin` does; web.ts drops it. Each registration is a function of its
   * own, removed only while it is registered: `WebPlugin` takes off another listener when asked to remove one twice.
   */
  override async addListener(eventName: string, listenerFunc: (...args: any[]) => void): Promise<PluginListenerHandle> {
    const registered = (...args: any[]) => listenerFunc(...args);
    const handle = await WebPlugin.prototype.addListener.call(this, eventName, registered);
    return {
      remove: async () => {
        if (this.listeners[eventName]?.includes(registered)) {
          await handle.remove();
        }
      },
    };
  }

  /** A listener that throws, or removes itself, changes neither the other listeners nor the answer of the call */
  protected override notifyListeners(eventName: string, data: any): void {
    for (const listener of [...(this.listeners[eventName] ?? [])]) {
      try {
        listener(data);
      } catch (error) {
        console.error(error);
      }
    }
  }

  /**
   * Sends the event after the call, as the native plugins do. A task of its own (not a microtask) keeps the page
   * responsive when the app loads again from its `FailedToLoad` listener.
   */
  private async sendFailure(eventName: FailureEvent): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    this.notifyListeners(eventName, { ...ERROR });
  }

  /** Sends the event, then rejects with the code `UNAVAILABLE` */
  private async fail(eventName: FailureEvent): Promise<never> {
    await this.sendFailure(eventName);
    throw this.unavailable(MESSAGE);
  }
}
