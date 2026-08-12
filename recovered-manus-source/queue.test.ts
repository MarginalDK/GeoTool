import { describe, expect, it, beforeEach } from "vitest";

// We need to reset module state between tests, so we import the internals
// by re-importing after resetting. Instead, we test via the public API.
import { acquireSlot, releaseSlot, withSlot, getQueueStats } from "./queue";

// Helper: drain any leftover slots from a previous test
async function drainSlots() {
  const stats = getQueueStats();
  for (let i = 0; i < stats.active; i++) releaseSlot();
}

describe("Queue / Semaphore", () => {
  it("allows up to MAX_CONCURRENT (2) simultaneous slots", async () => {
    await drainSlots();

    await acquireSlot(); // slot 1
    await acquireSlot(); // slot 2

    const stats = getQueueStats();
    expect(stats.active).toBe(2);

    releaseSlot();
    releaseSlot();
    expect(getQueueStats().active).toBe(0);
  });

  it("queues a third request and resolves it when a slot is freed", async () => {
    await drainSlots();

    await acquireSlot(); // slot 1
    await acquireSlot(); // slot 2

    // Third acquire should queue — we don't await it yet
    let thirdResolved = false;
    const thirdPromise = acquireSlot().then(() => {
      thirdResolved = true;
    });

    // Still blocked
    expect(thirdResolved).toBe(false);
    expect(getQueueStats().queued).toBe(1);

    // Release one slot — third should now resolve
    releaseSlot();
    await thirdPromise;

    expect(thirdResolved).toBe(true);
    expect(getQueueStats().active).toBe(2); // slot 2 + transferred slot

    releaseSlot();
    releaseSlot();
    expect(getQueueStats().active).toBe(0);
  });

  it("withSlot runs the function and releases the slot on success", async () => {
    await drainSlots();

    let ran = false;
    const result = await withSlot(async () => {
      ran = true;
      return 42;
    });

    expect(ran).toBe(true);
    expect(result).toBe(42);
    expect(getQueueStats().active).toBe(0);
  });

  it("withSlot releases the slot even when the function throws", async () => {
    await drainSlots();

    await expect(
      withSlot(async () => {
        throw new Error("test error");
      })
    ).rejects.toThrow("test error");

    expect(getQueueStats().active).toBe(0);
  });

  it("rejects immediately when queue is full (MAX_QUEUE_SIZE = 20)", async () => {
    await drainSlots();

    // Fill both active slots
    await acquireSlot();
    await acquireSlot();

    // Fill the queue with 20 waiters (don't await them)
    const waiters: Promise<void>[] = [];
    for (let i = 0; i < 20; i++) {
      waiters.push(acquireSlot());
    }

    expect(getQueueStats().queued).toBe(20);

    // 23rd request should be rejected immediately
    await expect(acquireSlot()).rejects.toThrow("mange der tester");

    // Cleanup
    releaseSlot();
    releaseSlot();
    // Drain all queued waiters
    for (let i = 0; i < 20; i++) releaseSlot();
    await Promise.allSettled(waiters);
  });
});
