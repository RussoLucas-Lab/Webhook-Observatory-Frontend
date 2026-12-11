import { useMutation, useQuery } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isUnreachable } from "@/api/connectivity";
import { getClearReason, getSession } from "@/features/session/session-store";
import { problemBody, stubFetch } from "@/test/fetch";
import { createTestQueryClient } from "@/test/render";
import { seedSession } from "@/test/session";
import { request } from "./client";
import { NetworkError } from "./errors";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

beforeEach(() => {
  vi.mocked(toast.error).mockClear();
  seedSession();
});

function Probe({ path, meta }: { path: string; meta?: { skipAuthRedirect?: boolean } }) {
  const q = useQuery({ queryKey: ["probe", path], queryFn: () => request("GET", path), meta });
  return <p>{q.isError ? "error" : q.isSuccess ? "ok" : "loading"}</p>;
}

function renderProbe(ui: React.ReactElement) {
  const client = createTestQueryClient();
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return client;
}

describe("retry policy", () => {
  it("does not retry a 404", async () => {
    const stub = stubFetch({ "GET /api/v1/x": { status: 404, problem: problemBody(404, "no") } });
    renderProbe(<Probe path="/api/v1/x" />);
    await screen.findByText("error");
    expect(stub.fetch).toHaveBeenCalledTimes(1);
  });

  it("retries a 503 twice", async () => {
    const stub = stubFetch({ "GET /api/v1/x": { status: 503, problem: problemBody(503, "down") } });
    renderProbe(<Probe path="/api/v1/x" />);
    await screen.findByText("error");
    expect(stub.fetch).toHaveBeenCalledTimes(3);
  });

  it("retries a network error twice", async () => {
    const stub = stubFetch({ "GET /api/v1/x": { networkError: true } });
    renderProbe(<Probe path="/api/v1/x" />);
    await screen.findByText("error");
    expect(stub.fetch).toHaveBeenCalledTimes(3);
  });

  it("never retries a mutation", async () => {
    const fn = vi.fn().mockRejectedValue(new NetworkError());
    const client = createTestQueryClient();
    const mutation = client.getMutationCache().build(client, { mutationFn: fn });
    await mutation.execute(undefined).catch(() => {});
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("global 401", () => {
  it("clears the session and the cache", async () => {
    stubFetch({ "GET /api/v1/x": { status: 401, problem: problemBody(401, "bad key") } });
    const client = renderProbe(<Probe path="/api/v1/x" />);
    client.setQueryData(["other"], 1);
    await waitFor(() => expect(getSession()).toBeNull());
    expect(getClearReason()).toBe("rejected");
    expect(client.getQueryData(["other"])).toBeUndefined();
  });

  it("respects skipAuthRedirect", async () => {
    stubFetch({ "GET /api/v1/x": { status: 401, problem: problemBody(401, "bad key") } });
    renderProbe(<Probe path="/api/v1/x" meta={{ skipAuthRedirect: true }} />);
    await screen.findByText("error");
    expect(getSession()).not.toBeNull();
  });
});

describe("connectivity", () => {
  it("sets the flag on a network error and clears it on success", async () => {
    stubFetch({
      "GET /api/v1/bad": { networkError: true },
      "GET /api/v1/good": { json: {} },
    });
    const client = renderProbe(<></>);
    await client
      .fetchQuery({ queryKey: ["bad"], queryFn: () => request("GET", "/api/v1/bad"), retry: false })
      .catch(() => {});
    expect(isUnreachable()).toBe(true);
    await client.fetchQuery({ queryKey: ["good"], queryFn: () => request("GET", "/api/v1/good") });
    expect(isUnreachable()).toBe(false);
  });
});

function Mutator({ path, meta }: { path: string; meta?: { errorToast?: boolean } }) {
  const m = useMutation({ mutationFn: () => request("POST", path), meta });
  return <button onClick={() => m.mutate()}>go</button>;
}

describe("mutation toasts", () => {
  it("toasts the detail with the request id", async () => {
    stubFetch({
      "POST /api/v1/x": {
        status: 409,
        problem: problemBody(409, "Delivery cannot be cancelled."),
        headers: { "X-Request-ID": "req-9" },
      },
    });
    renderProbe(<Mutator path="/api/v1/x" />);
    await act(async () => screen.getByText("go").click());
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    const [message, opts] = vi.mocked(toast.error).mock.calls[0]!;
    expect(message).toBe("Delivery cannot be cancelled.");
    render(<>{(opts as { description: React.ReactNode }).description}</>);
    expect(screen.getByText(/req-9/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy request id" })).toBeInTheDocument();
  });

  it("does not toast when opted out", async () => {
    stubFetch({ "POST /api/v1/x": { status: 422, problem: problemBody(422, "bad") } });
    renderProbe(<Mutator path="/api/v1/x" meta={{ errorToast: false }} />);
    await act(async () => screen.getByText("go").click());
    await new Promise((r) => setTimeout(r, 20));
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("does not toast on 401", async () => {
    stubFetch({ "POST /api/v1/x": { status: 401, problem: problemBody(401, "key") } });
    renderProbe(<Mutator path="/api/v1/x" />);
    await act(async () => screen.getByText("go").click());
    await waitFor(() => expect(getSession()).toBeNull());
    expect(toast.error).not.toHaveBeenCalled();
  });
});
