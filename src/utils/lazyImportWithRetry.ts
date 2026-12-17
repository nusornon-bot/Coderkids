import React, { lazy } from 'react';

const CHUNK_RELOAD_STORAGE_KEY = 'coderkids_chunk_reload_at_ms';
const DEFAULT_RELOAD_COOLDOWN_MS = 15_000;

/**
 * Returns true when an error represents a transient network failure or stale
 * module/chunk fetch error during a dynamic `import()` (e.g. after a Vite dev
 * server restart, dependency re-optimization, or new deployment).
 */
export function isDynamicImportFetchError(error: unknown): boolean {
  if (!error) return false;
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
      ? `${error.name} ${error.message}`
      : String(error);

  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('unable to preload css') ||
    lower.includes('chunkloaderror') ||
    lower.includes('loading chunk')
  );
}

/**
 * Reloads the page at most once within `cooldownMs` so stale Vite chunks recover
 * automatically without ever causing an infinite reload loop.
 */
export function triggerGuardedChunkReload(
  cooldownMs: number = DEFAULT_RELOAD_COOLDOWN_MS
): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const now = Date.now();
    const lastRaw = window.sessionStorage?.getItem(CHUNK_RELOAD_STORAGE_KEY);
    const lastMs = lastRaw ? Number(lastRaw) : 0;
    if (Number.isFinite(lastMs) && lastMs > 0 && now - lastMs < cooldownMs) {
      return false;
    }
    window.sessionStorage?.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export interface RetryDynamicImportOptions {
  retries?: number;
  baseDelayMs?: number;
  onUnrecoverableChunkError?: () => boolean | void;
}

/**
 * Retries a dynamic `import()` factory with short exponential backoff when a
 * transient module fetch error occurs. Non-fetch errors fail immediately.
 */
export async function retryDynamicImport<T>(
  factory: () => Promise<T>,
  options: RetryDynamicImportOptions = {}
): Promise<T> {
  const maxRetries = Math.max(0, options.retries ?? 3);
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 300);

  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      return await factory();
    } catch (err) {
      if (!isDynamicImportFetchError(err)) {
        throw err;
      }

      if (attempt < maxRetries) {
        const delayMs = baseDelayMs * Math.pow(2, attempt);
        attempt += 1;
        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
        continue;
      }

      const recoveryHandler = options.onUnrecoverableChunkError ?? triggerGuardedChunkReload;
      const didTriggerReload = recoveryHandler();
      if (didTriggerReload) {
        // Keep Suspense fallback visible while the browser completes its reload
        return new Promise<T>(() => {});
      }

      throw err;
    }
  }
}

/**
 * Code-split helper for named React component exports with automatic retry and
 * guarded recovery from stale Vite dynamic import chunks.
 */
export function lazyNamedWithRetry<
  TModule extends Record<string, any>,
  TKey extends keyof TModule
>(
  factory: () => Promise<TModule>,
  exportName: TKey
): React.LazyExoticComponent<TModule[TKey]> {
  return lazy(() =>
    retryDynamicImport(factory).then((mod) => ({
      default: mod[exportName],
    }))
  );
}

/**
 * Registers Vite's official `vite:preloadError` listener so stale chunks after
 * a server restart or deployment reload cleanly without crashing the app.
 */
export function registerVitePreloadRecovery(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    triggerGuardedChunkReload();
  });
}
