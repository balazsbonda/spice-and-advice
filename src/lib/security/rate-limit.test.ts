import { describe, expect, it, vi } from "vitest";
import { applyRateLimit } from "./rate-limit";

describe("applyRateLimit", () => {
  it("allows requests under the threshold and blocks after limit", () => {
    const scope = `test-${Date.now()}`;
    const id = "user-1";
    const a = applyRateLimit({
      scope,
      identifier: id,
      limit: 2,
      windowMs: 10_000,
    });
    const b = applyRateLimit({
      scope,
      identifier: id,
      limit: 2,
      windowMs: 10_000,
    });
    const c = applyRateLimit({
      scope,
      identifier: id,
      limit: 2,
      windowMs: 10_000,
    });

    expect(a.allowed).toBe(true);
    expect(b.allowed).toBe(true);
    expect(c.allowed).toBe(false);
  });

  it("resets the bucket after window", () => {
    const now = Date.now();
    vi.useFakeTimers();
    vi.setSystemTime(now);

    const scope = `reset-${now}`;
    const id = "user-2";
    applyRateLimit({ scope, identifier: id, limit: 1, windowMs: 1000 });
    const blocked = applyRateLimit({ scope, identifier: id, limit: 1, windowMs: 1000 });
    expect(blocked.allowed).toBe(false);

    vi.setSystemTime(now + 1500);
    const allowedAgain = applyRateLimit({
      scope,
      identifier: id,
      limit: 1,
      windowMs: 1000,
    });
    expect(allowedAgain.allowed).toBe(true);

    vi.useRealTimers();
  });
});
