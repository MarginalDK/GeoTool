/**
 * Concurrency limiter / semaphore for Browserless.io sessions.
 *
 * Browserless free tier allows 2 concurrent sessions.
 * This module ensures we never exceed that limit while queuing
 * up to MAX_QUEUE_SIZE additional requests gracefully.
 *
 * Users in the queue simply experience a longer spinner — the
 * 25-second minimum animation in the frontend acts as a natural buffer.
 */

const MAX_CONCURRENT = 2;   // Match Browserless free-tier concurrent session limit
const MAX_QUEUE_SIZE = 20;  // Max number of requests waiting in queue
const QUEUE_TIMEOUT_MS = 120_000; // 2 minutes max wait before giving up

let active = 0;
const waiters: Array<{
  resolve: () => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}> = [];

/**
 * Acquire a slot. Resolves immediately if a slot is free,
 * or waits in queue until one becomes available.
 * Rejects if the queue is full or the timeout is exceeded.
 */
export function acquireSlot(): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (active < MAX_CONCURRENT) {
      // Slot available — take it immediately
      active++;
      resolve();
      return;
    }

    if (waiters.length >= MAX_QUEUE_SIZE) {
      // Queue is full — reject immediately with a friendly message
      reject(
        new Error(
          "Der er i øjeblikket mange der tester deres hjemmeside. Prøv igen om et øjeblik."
        )
      );
      return;
    }

    // Add to queue with a timeout guard
    const timer = setTimeout(() => {
      const idx = waiters.findIndex((w) => w.timer === timer);
      if (idx !== -1) waiters.splice(idx, 1);
      reject(
        new Error(
          "Scanningen tog for lang tid i kø. Prøv igen — det er sandsynligvis roligere nu."
        )
      );
    }, QUEUE_TIMEOUT_MS);

    waiters.push({ resolve, reject, timer });
  });
}

/**
 * Release a slot. Must be called after every acquireSlot(),
 * whether the work succeeded or failed.
 */
export function releaseSlot(): void {
  if (waiters.length > 0) {
    // Hand the slot directly to the next waiter
    const next = waiters.shift()!;
    clearTimeout(next.timer);
    next.resolve();
    // active stays the same — we transferred the slot
  } else {
    active--;
  }
}

/**
 * Run a function with automatic slot acquisition and release.
 * This is the preferred way to use the queue.
 */
export async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  await acquireSlot();
  try {
    return await fn();
  } finally {
    releaseSlot();
  }
}

/**
 * Returns current queue stats for monitoring/debugging.
 */
export function getQueueStats(): { active: number; queued: number; maxConcurrent: number } {
  return { active, queued: waiters.length, maxConcurrent: MAX_CONCURRENT };
}
