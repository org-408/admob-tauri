/** Capacitor's ExceptionCode */
export declare enum ExceptionCode {
    Unimplemented = "UNIMPLEMENTED",
    Unavailable = "UNAVAILABLE"
}
/** What a rejected call throws, as Capacitor's `CapacitorException`: an `Error` with the plugin's `code` and `data` */
export declare class AdmobTauriException extends Error {
    code?: string;
    data?: unknown;
    constructor(message: string, code?: string, data?: unknown);
}
/**
 * Where the page runs, in Capacitor's names: `ios` and `android` call the native plugin, anything else is `web`. That
 * includes a PC, because upstream's code only knows these three; `isDesktop` tells a PC from a browser
 */
export declare function getPlatform(): 'ios' | 'android' | 'web';
/** Whether the page runs in Tauri on a PC, where desktop.ts answers */
export declare function isDesktop(): boolean;
/** What Tauri rejects with (the Rust side's `{ code, message, data }`, or a message) as the exception */
export declare function toException(error: unknown): unknown;
/** Calls the plugin's command with the options as the page passes them */
export declare function invokeCommand<T>(plugin: string, command: string, options?: unknown): Promise<T>;
