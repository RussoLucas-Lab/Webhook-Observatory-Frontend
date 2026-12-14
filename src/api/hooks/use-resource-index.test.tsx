import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { activeDestination } from "@/test/fixtures";
import { problemBody, stubFetch } from "@/test/fetch";
import { renderWithProviders } from "@/test/render";
import { seedSession } from "@/test/session";
import {
  useDestinationName,
  useDestinationOptions,
  useEndpointName,
  useEndpointOptions,
  useProjectName,
  useProjectOptions,
} from "./use-resource-index";

const project = (id: string, name: string) => ({
  id,
  name,
  description: null,
  created_at: "2026-12-09T10:00:00Z",
  updated_at: "2026-12-09T10:00:00Z",
});
const endpoint = (id: string, name: string, projectId: string) => ({
  id,
  name,
  project_id: projectId,
  status: "active",
});

const P1 = "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31";
const P2 = "2c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c32";
const EP = "e1000000-0000-4000-8000-000000000001";
const UNKNOWN = "99999999-0000-4000-8000-000000000009";

beforeEach(() => seedSession());

function Names() {
  const ep = useEndpointName(EP);
  const dest = useDestinationName(activeDestination.id);
  const unknown = useDestinationName(UNKNOWN);
  const again = useEndpointName(EP);
  return (
    <ul>
      <li>
        ep:{ep.label}:{String(ep.resolved)}
      </li>
      <li>
        dest:{dest.label}:{String(dest.resolved)}
      </li>
      <li>
        unknown:{unknown.label}:{String(unknown.resolved)}
      </li>
      <li>again:{again.label}</li>
    </ul>
  );
}

function Options() {
  const project = useProjectName(P1);
  const unknown = useProjectName(UNKNOWN);
  const projects = useProjectOptions();
  const endpoints = useEndpointOptions(P1);
  return (
    <ul>
      <li>
        project:{project.label}:{String(project.resolved)}
      </li>
      <li>
        unknown:{unknown.label}:{String(unknown.resolved)}
      </li>
      <li>projects:{projects.map((p) => p.name).join(",")}</li>
      <li>endpoints:{endpoints.map((e) => `${e.name}(${e.status})`).join(",")}</li>
    </ul>
  );
}

function Destinations() {
  const destinations = useDestinationOptions();
  return <p>destinations:{destinations.map((d) => `${d.name}(${d.status})`).join(",")}</p>;
}

describe("name resolution", () => {
  it("lists every project's destinations by name, disabled ones included", async () => {
    const destination = (id: string, name: string, projectId: string, status: string) => ({
      ...endpoint(id, name, projectId),
      status,
    });
    const stub = stubFetch({
      "GET /api/v1/projects": {
        json: { items: [project(P1, "alpha"), project(P2, "zeta")], next_cursor: null },
      },
      [`GET /api/v1/projects/${P1}/endpoints`]: { json: { items: [], next_cursor: null } },
      [`GET /api/v1/projects/${P2}/endpoints`]: { json: { items: [], next_cursor: null } },
      [`GET /api/v1/projects/${P1}/destinations`]: {
        json: { items: [destination("d1", "warehouse", P1, "disabled")], next_cursor: null },
      },
      [`GET /api/v1/projects/${P2}/destinations`]: {
        json: { items: [destination("d2", "billing", P2, "active")], next_cursor: null },
      },
    });
    renderWithProviders(<Destinations />);

    expect(
      await screen.findByText("destinations:billing(active),warehouse(disabled)"),
    ).toBeInTheDocument();
    expect(stub.calls).toHaveLength(5);
  });

  it("lists sorted options for pickers, with endpoints restricted to a project", async () => {
    const stub = stubFetch({
      "GET /api/v1/projects": {
        json: { items: [project(P2, "zeta"), project(P1, "alpha")], next_cursor: null },
      },
      [`GET /api/v1/projects/${P1}/endpoints`]: {
        json: {
          items: [
            endpoint(EP, "orders", P1),
            { ...endpoint(UNKNOWN, "legacy", P1), status: "revoked" },
          ],
          next_cursor: null,
        },
      },
      [`GET /api/v1/projects/${P2}/endpoints`]: {
        json: { items: [endpoint("x", "other", P2)], next_cursor: null },
      },
      [`GET /api/v1/projects/${P1}/destinations`]: { json: { items: [], next_cursor: null } },
      [`GET /api/v1/projects/${P2}/destinations`]: { json: { items: [], next_cursor: null } },
    });
    renderWithProviders(<Options />);

    expect(await screen.findByText("endpoints:legacy(revoked),orders(active)")).toBeInTheDocument();
    expect(screen.getByText("project:alpha:true")).toBeInTheDocument();
    expect(screen.getByText(`unknown:${UNKNOWN.slice(0, 8)}:false`)).toBeInTheDocument();
    expect(screen.getByText("projects:alpha,zeta")).toBeInTheDocument();
    expect(stub.calls).toHaveLength(5);
  });

  it("follows cursors, resolves known ids, falls back to short ids, one request per list", async () => {
    const stub = stubFetch({
      "GET /api/v1/projects": (call) =>
        new URLSearchParams(call.search).get("cursor")
          ? { json: { items: [project(P2, "second")], next_cursor: null } }
          : { json: { items: [project(P1, "first")], next_cursor: "c2" } },
      [`GET /api/v1/projects/${P1}/endpoints`]: {
        json: { items: [endpoint(EP, "shopify-orders", P1)], next_cursor: null },
      },
      [`GET /api/v1/projects/${P2}/endpoints`]: { json: { items: [], next_cursor: null } },
      [`GET /api/v1/projects/${P1}/destinations`]: {
        json: { items: [activeDestination], next_cursor: null },
      },
      [`GET /api/v1/projects/${P2}/destinations`]: { json: { items: [], next_cursor: null } },
    });
    renderWithProviders(<Names />);

    // Loading: fallback first.
    expect(screen.getByText(`ep:${EP.slice(0, 8)}:false`)).toBeInTheDocument();
    expect(await screen.findByText("ep:shopify-orders:true")).toBeInTheDocument();
    expect(screen.getByText("dest:Billing:true")).toBeInTheDocument();
    expect(screen.getByText(`unknown:${UNKNOWN.slice(0, 8)}:false`)).toBeInTheDocument();
    expect(screen.getByText("again:shopify-orders")).toBeInTheDocument();

    const urls = stub.calls.map((c) => `${c.path}${c.search.includes("cursor") ? "?c" : ""}`);
    // Two project pages, then each project's two lists, each requested once.
    expect(urls.filter((u) => u === "/api/v1/projects")).toHaveLength(1);
    expect(urls.filter((u) => u === "/api/v1/projects?c")).toHaveLength(1);
    expect(urls.filter((u) => u.endsWith("/endpoints"))).toHaveLength(2);
    expect(urls.filter((u) => u.endsWith("/destinations"))).toHaveLength(2);
  });

  it("falls back to the short id when the index fails", async () => {
    const stub = stubFetch({
      "GET /api/v1/projects": { status: 500, problem: problemBody(500, "boom") },
    });
    renderWithProviders(<Names />);
    await screen.findByText(`ep:${EP.slice(0, 8)}:false`);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByText(`dest:${activeDestination.id.slice(0, 8)}:false`)).toBeInTheDocument();
    expect(stub.fetch).toHaveBeenCalled();
  });
});
