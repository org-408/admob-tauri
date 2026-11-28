import type { NativeAdPlacementBatch, NativeAdRect } from './native-ad-placement.interface.js';
export interface MeasuredNativeAdSlot {
    rect: NativeAdRect;
    clipRect: NativeAdRect;
}
export declare const intersectRects: (left: NativeAdRect, right: NativeAdRect) => NativeAdRect;
export declare function nativeAdAncestors(element: HTMLElement): Generator<HTMLElement>;
export declare const measureNativeAdSlot: (element: HTMLElement, scrollElement?: HTMLElement) => MeasuredNativeAdSlot | undefined;
export declare const measureNativeAdScrollContainer: (element: HTMLElement) => NativeAdPlacementBatch["scrollContainer"];
