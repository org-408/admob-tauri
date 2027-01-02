import { AppOpenAdPluginEvents } from './app-open/index.js';
import { BannerAdPluginEvents } from './banner/index.js';
import { AdmobConsentStatus } from './consent/index.js';
import { PrivacyOptionsRequirementStatus } from './consent/privacy-options-requirement-status.enum.js';
import { InterstitialAdPluginEvents } from './interstitial/index.js';
import { RewardAdPluginEvents } from './reward/index.js';
import { RewardInterstitialAdPluginEvents } from './reward-interstitial/index.js';
import { AdMobWeb } from './web.js';
import { WebPlugin } from './web-plugin.js';
const MESSAGE = 'Ads are only available on iOS and Android';
/** -1 is what upstream's native code sends for a failure that does not come from the SDK */
const ERROR = { code: -1, message: MESSAGE };
const NO_ADS = {
    status: AdmobConsentStatus.NOT_REQUIRED,
    isConsentFormAvailable: false,
    canRequestAds: false,
    privacyOptionsRequirementStatus: PrivacyOptionsRequirementStatus.NOT_REQUIRED,
};
export class AdMobDesktop extends AdMobWeb {
    async requestConsentInfo() {
        return { ...NO_ADS };
    }
    async showConsentForm() {
        return { ...NO_ADS };
    }
    /** Shows nothing and sends `FailedToLoad`. It resolves: a page without its banner is not an error of the caller */
    async showBanner(_options) {
        await this.sendFailure(BannerAdPluginEvents.FailedToLoad);
    }
    async prepareBanner(_options) {
        await this.sendFailure(BannerAdPluginEvents.FailedToLoad);
    }
    async prepareInterstitial(_options) {
        return this.fail(InterstitialAdPluginEvents.FailedToLoad);
    }
    async showInterstitial(_options) {
        return this.fail(InterstitialAdPluginEvents.FailedToShow);
    }
    async prepareRewardVideoAd(_options) {
        return this.fail(RewardAdPluginEvents.FailedToLoad);
    }
    async showRewardVideoAd(_options) {
        return this.fail(RewardAdPluginEvents.FailedToShow);
    }
    async prepareRewardInterstitialAd(_options) {
        return this.fail(RewardInterstitialAdPluginEvents.FailedToLoad);
    }
    async showRewardInterstitialAd(_options) {
        return this.fail(RewardInterstitialAdPluginEvents.FailedToShow);
    }
    async loadAppOpen(_options) {
        return this.fail(AppOpenAdPluginEvents.FailedToLoad);
    }
    async showAppOpen(_options) {
        return this.fail(AppOpenAdPluginEvents.FailedToShow);
    }
    /**
     * Registers the listener as Capacitor's `WebPlugin` does; web.ts drops it. Each registration is a function of its
     * own, removed only while it is registered: `WebPlugin` takes off another listener when asked to remove one twice.
     */
    async addListener(eventName, listenerFunc) {
        const registered = (...args) => listenerFunc(...args);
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
    notifyListeners(eventName, data) {
        for (const listener of [...(this.listeners[eventName] ?? [])]) {
            try {
                listener(data);
            }
            catch (error) {
                console.error(error);
            }
        }
    }
    /**
     * Sends the event after the call, as the native plugins do. A task of its own (not a microtask) keeps the page
     * responsive when the app loads again from its `FailedToLoad` listener.
     */
    async sendFailure(eventName) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        this.notifyListeners(eventName, { ...ERROR });
    }
    /** Sends the event, then rejects with the code `UNAVAILABLE` */
    async fail(eventName) {
        await this.sendFailure(eventName);
        throw this.unavailable(MESSAGE);
    }
}
