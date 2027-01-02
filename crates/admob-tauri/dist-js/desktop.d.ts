import type { AppOpenAdOptions } from './app-open/index.js';
import type { PluginListenerHandle } from './capacitor.js';
import type { AdmobConsentInfo } from './consent/index.js';
import type { AdMobRewardItem } from './reward/index.js';
import type { AdMobRewardInterstitialItem } from './reward-interstitial/index.js';
import type { AdLoadInfo, AdOptions, AdShowOptions } from './shared/index.js';
import { AdMobWeb } from './web.js';
export declare class AdMobDesktop extends AdMobWeb {
    requestConsentInfo(): Promise<AdmobConsentInfo>;
    showConsentForm(): Promise<AdmobConsentInfo>;
    /** Shows nothing and sends `FailedToLoad`. It resolves: a page without its banner is not an error of the caller */
    showBanner(_options: AdOptions): Promise<void>;
    prepareBanner(_options: AdOptions): Promise<void>;
    prepareInterstitial(_options: AdOptions): Promise<AdLoadInfo>;
    showInterstitial(_options?: AdShowOptions): Promise<void>;
    prepareRewardVideoAd(_options: AdOptions): Promise<AdLoadInfo>;
    showRewardVideoAd(_options?: AdShowOptions): Promise<AdMobRewardItem>;
    prepareRewardInterstitialAd(_options: AdOptions): Promise<AdLoadInfo>;
    showRewardInterstitialAd(_options?: AdShowOptions): Promise<AdMobRewardInterstitialItem>;
    loadAppOpen(_options: AppOpenAdOptions): Promise<AdLoadInfo>;
    showAppOpen(_options?: AdShowOptions): Promise<void>;
    /**
     * Registers the listener as Capacitor's `WebPlugin` does; web.ts drops it. Each registration is a function of its
     * own, removed only while it is registered: `WebPlugin` takes off another listener when asked to remove one twice.
     */
    addListener(eventName: string, listenerFunc: (...args: any[]) => void): Promise<PluginListenerHandle>;
    /** A listener that throws, or removes itself, changes neither the other listeners nor the answer of the call */
    protected notifyListeners(eventName: string, data: any): void;
    /**
     * Sends the event after the call, as the native plugins do. A task of its own (not a microtask) keeps the page
     * responsive when the app loads again from its `FailedToLoad` listener.
     */
    private sendFailure;
    /** Sends the event, then rejects with the code `UNAVAILABLE` */
    private fail;
}
