import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sampleHeaders, sampleQueryParams } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { KeyValueTable } from "./KeyValueTable";

describe("KeyValueTable", () => {
  it("renders one row per array value and marks redacted values", () => {
    renderWithProviders(<KeyValueTable entries={sampleQueryParams} />);
    expect(screen.getAllByRole("rowheader", { name: "tag" })).toHaveLength(2);
    expect(screen.getByRole("row", { name: "tag a" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "tag b" })).toBeInTheDocument();
    expect(screen.getByText("[REDACTED]")).toHaveClass("italic");
  });

  it("renders string header values", () => {
    renderWithProviders(<KeyValueTable entries={sampleHeaders} />);
    expect(screen.getByRole("row", { name: "host hooks.example.org" })).toBeInTheDocument();
    expect(screen.getAllByText("[REDACTED]")).toHaveLength(2);
  });

  it("shows the empty label", () => {
    renderWithProviders(<KeyValueTable entries={{}} />);
    expect(screen.getByText("None")).toBeInTheDocument();
  });
});
