import type { PluginListenerHandle } from '../capacitor.js';
import type { NativeAdDefinitions } from './native-ad-definitions.interface.js';
import type { NativeAdEvent, NativeAdErrorEvent, NativeAdRevenueEvent } from './native-ad-event.interface.js';
import type { NativeAdFeedOptions } from './native-ad-options.interface.js';
import type { NativeAdPluginEvents } from './native-ad-plugin-events.enum.js';
/**
 * Manages native ad placement and lifecycle in a scrolling feed.
 *
 * A stable `slotKey`, rather than the element or array index, owns the native
 * ad lifecycle. Virtual-scroller compatibility has not yet been validated.
 */
export declare class NativeAdFeed {
    private readonly options;
    private readonly nativeScrollElement?;
    private readonly sessionId;
    private readonly slots;
    private readonly elementSlots;
    private readonly scrollRoots;
    private readonly intersectionObserver?;
    private readonly resizeObserver?;
    private destroyed;
    private nativeStarted;
    private paused;
    private layoutInvalidated;
    private placementFrame?;
    private lastPlacements?;
    private lastPlacementWasDirect;
    private placementAcknowledgementRequired;
    private settleTimer?;
    private placementUpdateTask?;
    private operationTask;
    private destroyTask?;
    private updateDirty;
    private placementSequence;
    private readonly listenerHandles;
    private constructor();
    static create(options: NativeAdFeedOptions): Promise<NativeAdFeed>;
    get feedId(): string;
    addListener(eventName: NativeAdPluginEvents.Loaded | NativeAdPluginEvents.Clicked | NativeAdPluginEvents.AdImpression | NativeAdPluginEvents.Opened | NativeAdPluginEvents.Closed, listener: (event: NativeAdEvent) => void): Promise<PluginListenerHandle>;
    addListener(eventName: NativeAdPluginEvents.FailedToLoad, listener: (event: NativeAdErrorEvent) => void): Promise<PluginListenerHandle>;
    addListener(eventName: NativeAdPluginEvents.AdPaid, listener: (event: NativeAdRevenueEvent) => void): Promise<PluginListenerHandle>;
    attach(slotKey: string, element: HTMLElement): void;
    detach(element: HTMLElement): void;
    reload(slotKey: string): Promise<void>;
    /**
     * Destroys the native ad of a slot that is no longer attached to an element
     * and forgets the slot, instead of keeping the ad loaded until its capacity
     * is needed. Does nothing for a slot that is attached or not registered.
     */
    release(slotKey: string): Promise<void>;
    /** Immediately hides this feed's overlays until {@link resume} is called. */
    pause(): Promise<void>;
    /** Re-evaluates slots and restores eligible overlays after the viewport settles. */
    resume(): void;
    /** Hides stale overlays and remeasures after an application-driven layout change. */
    invalidateLayout(): Promise<void>;
    destroy(): Promise<void>;
    private readonly handleViewportMotion;
    private schedulePlacementUpdate;
    private updateScrollRoots;
    private readonly handleVisibilityChange;
    private scheduleEvaluation;
    private evaluate;
    private loadState;
    private evictUnusedAds;
    private occupiesNativeAd;
    private getVisibleStates;
    private isSupportedSize;
    private removeStateAd;
    private runOperation;
    private destroyResources;
    private reuseProjectedPlacement;
    /** The app's visible area for ads, when it gives a usable one. */
    private visibleArea;
    private measurePlacement;
    private requestPlacementUpdate;
    private flushPlacementUpdates;
    private assertActive;
}
export declare const configureNativeAdBridge: (adMobBridge: NativeAdDefinitions) => void;
