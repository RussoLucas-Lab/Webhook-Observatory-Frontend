import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNow } from "./use-now";

const START = Date.parse("2026-12-10T14:10:00Z");

beforeEach(() => {
  vi.useFakeTimers({ now: START });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useNow", () => {
  it("shares one timer per interval and clears it on the last unmount", () => {
    const first = renderHook(() => useNow(1000));
    const second = renderHook(() => useNow(1000));
    expect(vi.getTimerCount()).toBe(1);

    act(() => vi.advanceTimersByTime(2000));
    expect(first.result.current).toBe(START + 2000);
    expect(second.result.current).toBe(START + 2000);

    first.unmount();
    expect(vi.getTimerCount()).toBe(1);
    second.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("uses a separate timer for a different interval", () => {
    const fast = renderHook(() => useNow(1000));
    const slow = renderHook(() => useNow(15000));
    expect(vi.getTimerCount()).toBe(2);
    fast.unmount();
    slow.unmount();
  });

  it("gives a late subscriber the current time, not the last tick", () => {
    const first = renderHook(() => useNow(15000));
    act(() => vi.advanceTimersByTime(10000));
    const late = renderHook(() => useNow(15000));
    expect(late.result.current).toBe(START + 10000);
    first.unmount();
    late.unmount();
  });
});
