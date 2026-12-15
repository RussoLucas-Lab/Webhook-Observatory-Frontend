import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { markReachable, markUnreachable } from "@/api/connectivity";
import { projectsPage, sampleProjects } from "@/test/fixtures";
import { stubFetch, type StubResponse } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
import "@/features/projects/ProjectsPage";

describe("recovery after an outage", () => {
  it("requests a failed screen again once the API is reachable", async () => {
    let list: StubResponse = { networkError: true };
    const stub = stubFetch({
      "GET /health": { networkError: true },
      "GET /api/v1/projects": () => list,
    });
    seedSession();
    renderApp({ route: "/projects" });
    expect(await screen.findByText("Could not load projects")).toBeInTheDocument();

    list = { json: projectsPage(sampleProjects) };
    act(() => markUnreachable());
    act(() => markReachable());

    expect(await screen.findByRole("table")).toBeInTheDocument();
    expect(screen.queryByText("Could not load projects")).not.toBeInTheDocument();
    expect(stub.calls.filter((c) => c.path === "/api/v1/projects").length).toBeGreaterThan(1);
  });
});
