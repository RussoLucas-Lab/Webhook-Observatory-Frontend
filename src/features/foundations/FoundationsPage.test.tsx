import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DELIVERY_STATUSES, getStatusMeta } from "@/lib/status";
import { renderWithProviders } from "@/test/render";
import FoundationsPage from "./FoundationsPage";

describe("FoundationsPage", () => {
  it("renders every delivery status", () => {
    renderWithProviders(<FoundationsPage />);
    for (const status of [...DELIVERY_STATUSES, "paused"]) {
      const { label } = getStatusMeta("delivery", status);
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });
});
