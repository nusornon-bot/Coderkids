import { describe, expect, it, vi } from 'vitest';
import {
  isDynamicImportFetchError,
  retryDynamicImport,
} from '../lazyImportWithRetry.ts';

describe('lazyImportWithRetry', () => {
  it('detects dynamic import fetch and chunk load errors across browsers', () => {
    expect(
      isDynamicImportFetchError(
        new TypeError(
          'Failed to fetch dynamically imported module: https://example.com/src/components/CoderKidsProject2570Modal.tsx'
        )
      )
    ).toBe(true);
    expect(
      isDynamicImportFetchError(new Error('Importing a module script failed.'))
    ).toBe(true);
    expect(
      isDynamicImportFetchError(new Error('ChunkLoadError: Loading chunk 42 failed'))
    ).toBe(true);
    expect(
      isDynamicImportFetchError(new Error('Cannot read properties of undefined'))
    ).toBe(false);
  });

  it('retries transient dynamic import failures and resolves when a retry succeeds', async () => {
    let attempts = 0;
    const factory = vi.fn(async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new TypeError('Failed to fetch dynamically imported module: /src/Modal.tsx');
      }
      return { CoderKidsProject2570Modal: 'OK' };
    });

    const result = await retryDynamicImport(factory, {
      retries: 3,
      baseDelayMs: 0,
      onUnrecoverableChunkError: () => false,
    });

    expect(attempts).toBe(3);
    expect(result).toEqual({ CoderKidsProject2570Modal: 'OK' });
  });

  it('does not retry non-fetch runtime errors', async () => {
    const factory = vi.fn(async () => {
      throw new ReferenceError('Some runtime bug inside module');
    });

    await expect(
      retryDynamicImport(factory, {
        retries: 3,
        baseDelayMs: 0,
        onUnrecoverableChunkError: () => false,
      })
    ).rejects.toThrow('Some runtime bug inside module');

    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('invokes recovery callback after exhausting retries and rethrows if reload is suppressed', async () => {
    const factory = vi.fn(async () => {
      throw new TypeError('Failed to fetch dynamically imported module: /src/Modal.tsx');
    });
    const onRecover = vi.fn(() => false);

    await expect(
      retryDynamicImport(factory, {
        retries: 2,
        baseDelayMs: 0,
        onUnrecoverableChunkError: onRecover,
      })
    ).rejects.toThrow('Failed to fetch dynamically imported module');

    expect(factory).toHaveBeenCalledTimes(3);
    expect(onRecover).toHaveBeenCalledTimes(1);
  });
});
