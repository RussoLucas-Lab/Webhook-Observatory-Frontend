import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/render";
import PlaceholderPage from "./PlaceholderPage";

describe("PlaceholderPage", () => {
  it("renders the product heading", () => {
    renderWithProviders(<PlaceholderPage />);
    expect(screen.getByRole("heading", { name: "Webhook Observatory" })).toBeInTheDocument();
  });
});
