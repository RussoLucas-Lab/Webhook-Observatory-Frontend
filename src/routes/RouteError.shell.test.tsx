import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { stubFetch } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";

vi.mock("@/components/shell/AppShell", () => ({
  AppShell: () => {
    throw new Error("Shell exploded");
  },
}));

describe("route error screen, shell", () => {
  it("shows the same content alone when the shell throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch({ "GET /health": { json: { status: "ok" } } });
    seedSession();
    renderApp({ route: "/events" });

    expect(
      await screen.findByRole("heading", { name: "This screen couldn't be shown" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Shell exploded")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
  });
});
