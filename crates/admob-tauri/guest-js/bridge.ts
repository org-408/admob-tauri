// What stands in for Capacitor's bridge: which platform the page runs on, the call to the native plugin through
// Tauri, and the error a rejection becomes (Capacitor's CapacitorException).
import { invoke } from '@tauri-apps/api/core';

/** Capacitor's ExceptionCode */
export enum ExceptionCode {
  Unimplemented = 'UNIMPLEMENTED',
  Unavailable = 'UNAVAILABLE',
}

/** What a rejected call throws, as Capacitor's `CapacitorException`: an `Error` with the plugin's `code` and `data` */
export class AdmobTauriException extends Error {
  code?: string;
  data?: unknown;

  constructor(message: string, code?: string, data?: unknown) {
    super(message);
    this.message = message;
    this.code = code;
    this.data = data;
  }
}

/**
 * Where the page runs, in Capacitor's names: `ios` and `android` call the native plugin, anything else is `web`. That
 * includes a PC, because upstream's code only knows these three; `isDesktop` tells a PC from a browser
 */
export function getPlatform(): 'ios' | 'android' | 'web' {
  const platform = (globalThis as { __ADMOB_TAURI__?: { platform?: string } }).__ADMOB_TAURI__?.platform;
  return platform === 'ios' || platform === 'android' ? platform : 'web';
}

/** Whether the page runs in Tauri on a PC, where desktop.ts answers */
export function isDesktop(): boolean {
  return (globalThis as { __ADMOB_TAURI__?: { platform?: string } }).__ADMOB_TAURI__?.platform === 'desktop';
}

/** What Tauri rejects with (the Rust side's `{ code, message, data }`, or a message) as the exception */
export function toException(error: unknown): unknown {
  if (error instanceof Error) {
    return error;
  }
  if (typeof error === 'string') {
    return new AdmobTauriException(error);
  }
  if (typeof error === 'object' && error !== null) {
    const { code, message, data } = error as { code?: unknown; message?: unknown; data?: unknown };
    return new AdmobTauriException(
      typeof message === 'string' ? message : '',
      typeof code === 'string' ? code : undefined,
      data,
    );
  }
  return error;
}

/** Calls the plugin's command with the options as the page passes them */
export async function invokeCommand<T>(plugin: string, command: string, options?: unknown): Promise<T> {
  try {
    return await invoke<T>(`plugin:${plugin}|${command}`, (options ?? {}) as Record<string, unknown>);
  } catch (error) {
    throw toException(error);
  }
}
