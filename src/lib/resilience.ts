/**
 * Deadline and retry discipline for every outbound dependency.
 *
 * Rules of the road (see FAULT_TOLERANCE_PLAN.md §4):
 *  - Every outbound call has a deadline. A hung dependency costs one request
 *    its timeout budget, never a hung server.
 *  - Retries are exponential backoff with jitter and are ONLY safe for
 *    idempotent operations (reads, idempotent writes). Never wrap a
 *    non-idempotent insert in `withRetry` unless the database enforces
 *    uniqueness so a replay cannot double-apply.
 *  - Retry only transient failures: network errors, 429, and 5xx. A 4xx is an
 *    answer, not a failure — replaying it will not change the outcome.
 */

/** Thrown by `withTimeout` when the wrapped work exceeds its deadline. */
export class TimeoutError extends Error {
  constructor(label: string, readonly timeoutMs: number) {
    super(`${label} timed out after ${timeoutMs}ms`);
    this.name = 'TimeoutError';
  }
}

/**
 * Races `run` against a deadline. Use for work that cannot take an
 * `AbortSignal` (SDK calls, promise trees); prefer `fetchWithTimeout` or a
 * native `AbortSignal.timeout` for fetches so the underlying request actually
 * stops when the deadline passes.
 */
export async function withTimeout<T>(
  run: () => Promise<T>,
  timeoutMs: number,
  label = 'operation',
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(label, timeoutMs)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export type FetchWithTimeoutOptions = {
  /** Total deadline for the request, including body read. Default 5s. */
  timeoutMs?: number;
  /** Retries for transient failures (network error / 429 / 5xx). Default 0. */
  retries?: number;
  /** Base backoff delay; doubles per attempt with jitter. Default 200ms. */
  baseDelayMs?: number;
  /** Upper bound for a single backoff delay. Default 2000ms. */
  maxDelayMs?: number;
  /** Optional label used in error messages and logs. */
  label?: string;
};

function isTransientStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

function delayWithJitter(baseMs: number, attempt: number, maxMs: number): Promise<void> {
  const exponential = Math.min(baseMs * 2 ** attempt, maxMs);
  const jittered = exponential / 2 + Math.random() * (exponential / 2);
  return new Promise((resolve) => setTimeout(resolve, jittered));
}

/**
 * `fetch` with a hard deadline and bounded retries for transient failures.
 * Mirrors the global `fetch` signature so call sites keep their typing.
 */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  options: FetchWithTimeoutOptions = {},
): Promise<Response> {
  const {
    timeoutMs = 5_000,
    retries = 0,
    baseDelayMs = 200,
    maxDelayMs = 2_000,
    label = typeof input === 'string' ? input : 'request',
  } = options;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      await delayWithJitter(baseDelayMs, attempt - 1, maxDelayMs);
    }
    try {
      // Fresh signal per attempt so a retry gets a full deadline.
      const response = await fetch(input, {
        ...init,
        signal: init?.signal ?? AbortSignal.timeout(timeoutMs),
      });
      if (!isTransientStatus(response.status) || attempt === retries) {
        return response;
      }
      lastError = new Error(`${label} failed with transient status ${response.status}`);
    } catch (error) {
      // AbortSignal.timeout surfaces as TimeoutError DOMException; network
      // failures as TypeError. Both are transient — retry, then rethrow.
      lastError = error;
      if (init?.signal?.aborted) throw error; // caller cancelled: do not retry
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`${label} failed`);
}

export type RetryOptions = {
  /** Total attempts including the first. Default 3. */
  attempts?: number;
  /** Base backoff delay; doubles per attempt with jitter. Default 200ms. */
  baseDelayMs?: number;
  /** Upper bound for a single backoff delay. Default 2000ms. */
  maxDelayMs?: number;
  /** Optional label used in error messages and logs. */
  label?: string;
};

/**
 * Runs an async operation with bounded retries on any thrown error.
 * Callers must only pass idempotent work (see module docblock).
 */
export async function withRetry<T>(run: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const {
    attempts = 3,
    baseDelayMs = 200,
    maxDelayMs = 2_000,
    label = 'operation',
  } = options;

  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt > 0) {
      await delayWithJitter(baseDelayMs, attempt - 1, maxDelayMs);
    }
    try {
      return await run();
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError instanceof Error) {
    throw new Error(`${label} failed after ${attempts} attempts: ${lastError.message}`);
  }
  throw new Error(`${label} failed after ${attempts} attempts`);
}
