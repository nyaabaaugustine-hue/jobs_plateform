import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  TimeoutError,
  fetchWithTimeout,
  withRetry,
  withTimeout,
} from '../resilience';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('withTimeout', () => {
  it('resolves when the work finishes inside the deadline', async () => {
    await expect(withTimeout(() => Promise.resolve('ok'), 1_000, 'test')).resolves.toBe('ok');
  });

  it('rejects with a TimeoutError when the work exceeds the deadline', async () => {
    const error = await withTimeout(
      () => new Promise((resolve) => setTimeout(resolve, 50)),
      5,
      'slow-thing',
    ).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TimeoutError);
    expect((error as TimeoutError).message).toContain('slow-thing');
    expect((error as TimeoutError).message).toContain('5ms');
  });
});

describe('withRetry', () => {
  it('returns the first successful result without retrying', async () => {
    const run = vi.fn(() => Promise.resolve(42));
    await expect(withRetry(run, { attempts: 3, baseDelayMs: 1 })).resolves.toBe(42);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('retries transient failures and then succeeds', async () => {
    let calls = 0;
    const run = vi.fn(() => {
      calls++;
      if (calls < 3) return Promise.reject(new Error('transient'));
      return Promise.resolve('recovered');
    });

    await expect(withRetry(run, { attempts: 3, baseDelayMs: 1 })).resolves.toBe('recovered');
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('throws a labelled error after exhausting attempts', async () => {
    const run = vi.fn(() => Promise.reject(new Error('always fails')));

    await expect(
      withRetry(run, { attempts: 2, baseDelayMs: 1, label: 'my-op' }),
    ).rejects.toThrow(/my-op failed after 2 attempts: always fails/);
    expect(run).toHaveBeenCalledTimes(2);
  });
});

describe('fetchWithTimeout', () => {
  it('does not retry a 4xx answer', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('nope', { status: 400 })));
    vi.stubGlobal('fetch', fetchMock);

    const response = await fetchWithTimeout('https://example.test/x', undefined, {
      timeoutMs: 1_000,
      retries: 3,
    });

    expect(response.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries transient 5xx responses and returns the eventual success', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('boom', { status: 503 }))
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const response = await fetchWithTimeout('https://example.test/x', undefined, {
      timeoutMs: 1_000,
      retries: 2,
      baseDelayMs: 1,
    });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries network failures and throws the last error after exhausting retries', async () => {
    const fetchMock = vi.fn(() => Promise.reject(new TypeError('fetch failed')));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchWithTimeout('https://example.test/x', undefined, {
        timeoutMs: 1_000,
        retries: 1,
        baseDelayMs: 1,
      }),
    ).rejects.toThrow('fetch failed');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
