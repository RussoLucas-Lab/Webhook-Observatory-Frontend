import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { problemBody, stubFetch } from "@/test/fetch";
import { renderWithProviders } from "@/test/render";
import { useHealth } from "./use-health";

function Probe() {
  return <p>state:{useHealth("http://api.test")}</p>;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function flush() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

describe("useHealth", () => {
  it("is ok on 200 and sends no Authorization", async () => {
    const stub = stubFetch({ "GET /health": { json: { status: "ok" } } });
    renderWithProviders(<Probe />);
    expect(screen.getByText("state:unknown")).toBeInTheDocument();
    await flush();
    expect(screen.getByText("state:ok")).toBeInTheDocument();
    expect(stub.calls[0]!.headers.has("Authorization")).toBe(false);
  });

  it("is degraded on 503", async () => {
    stubFetch({ "GET /health": { status: 503, problem: problemBody(503, "db down") } });
    renderWithProviders(<Probe />);
    await flush();
    expect(screen.getByText("state:degraded")).toBeInTheDocument();
  });

  it("is unreachable on a network error", async () => {
    stubFetch({ "GET /health": { networkError: true } });
    renderWithProviders(<Probe />);
    await flush();
    expect(screen.getByText("state:unreachable")).toBeInTheDocument();
  });

  it("polls every 20 seconds", async () => {
    const stub = stubFetch({ "GET /health": { json: { status: "ok" } } });
    renderWithProviders(<Probe />);
    await flush();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40_000);
    });
    expect(stub.fetch).toHaveBeenCalledTimes(3);
  });
});
