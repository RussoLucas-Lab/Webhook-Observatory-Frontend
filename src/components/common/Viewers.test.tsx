import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { parseJsonTree } from "@/lib/json-tokens";
import { SAMPLE_BODY } from "@/test/fixtures";
import { JsonViewer } from "./JsonViewer";
import { TextViewer } from "./TextViewer";

const tree = (text: string) => parseJsonTree(text);

describe("JsonViewer", () => {
  it("collapses and expands a container", async () => {
    const user = userEvent.setup();
    render(<JsonViewer tree={tree('{"user":{"a":1,"b":2,"c":3}}')} />);

    const toggle = screen.getByRole("button", { name: "Collapse user" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText('"b"')).toBeInTheDocument();

    await user.click(toggle);
    const collapsed = screen.getByRole("button", { name: "Expand user" });
    expect(collapsed).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("{ 3 keys }")).toBeInTheDocument();
    expect(screen.queryByText('"b"')).not.toBeInTheDocument();

    await user.click(collapsed);
    expect(screen.getByRole("button", { name: "Collapse user" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText('"b"')).toBeInTheDocument();
  });

  it("summarises the §12 customer object as { 4 keys }", async () => {
    const user = userEvent.setup();
    render(<JsonViewer tree={tree(SAMPLE_BODY)} />);
    await user.click(screen.getByRole("button", { name: "Collapse data.order.customer" }));
    expect(screen.getByText("{ 4 keys }")).toBeInTheDocument();
  });

  it("starts containers deeper than collapseDepth collapsed", () => {
    render(<JsonViewer tree={tree('{"l2":{"l3":{"l4":1}}}')} collapseDepth={2} />);
    expect(screen.getByRole("button", { name: "Collapse l2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Expand l2.l3" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByText('"l4"')).not.toBeInTheDocument();
    expect(screen.getByText("{ 1 key }")).toBeInTheDocument();
  });

  it("limits children and reveals the rest", async () => {
    const user = userEvent.setup();
    const items = Array.from({ length: 12 }, (_, i) => i).join(",");
    render(<JsonViewer tree={tree(`[${items}]`)} childLimit={5} />);
    expect(screen.queryByText("5")).not.toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show 7 more" }));
    expect(screen.getByText("11")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Show \d+ more/ })).not.toBeInTheDocument();
  });

  it("reveals a big container 1,000 children at a time", async () => {
    const user = userEvent.setup();
    const items = Array.from({ length: 1500 }, (_, i) => i).join(",");
    render(<JsonViewer tree={tree(`[${items}]`)} />);
    expect(screen.getByText("199")).toBeInTheDocument();
    expect(screen.queryByText("200")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show 1000 more (1300 left)" }));
    expect(screen.getByText("1199")).toBeInTheDocument();
    expect(screen.queryByText("1200")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show 300 more" }));
    expect(screen.getByText("1499")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Show \d+ more/ })).not.toBeInTheDocument();
  });

  it("shows numbers as received and strings as text, never markup", () => {
    render(
      <JsonViewer
        tree={tree('{"big":12345678901234567890,"one":1.0,"x":"<img src=x onerror=alert(1)>"}')}
      />,
    );
    expect(screen.getByText("12345678901234567890")).toBeInTheDocument();
    expect(screen.getByText("1.0")).toBeInTheDocument();
    expect(screen.getByText('"<img src=x onerror=alert(1)>"')).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });

  it("shows empty containers without a toggle", () => {
    render(<JsonViewer tree={tree('{"a":[],"b":{}}')} />);
    expect(screen.getByText("[]")).toBeInTheDocument();
    expect(screen.getByText("{}")).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("starts over when a different tree is passed", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<JsonViewer tree={tree('{"a":{"x":1}}')} />);
    await user.click(screen.getByRole("button", { name: "Collapse a" }));
    rerender(<JsonViewer tree={tree('{"a":{"x":1}}')} />);
    expect(screen.getByRole("button", { name: "Collapse a" })).toBeInTheDocument();
  });
});

describe("TextViewer", () => {
  it("renders the text verbatim on line 1", () => {
    render(<TextViewer text='{"a":1}' />);
    expect(screen.getByText('{"a":1}')).toBeInTheDocument();
    expect(document.querySelector("[data-line='1']")).not.toBeNull();
  });

  it("keeps line numbers out of the text content", () => {
    const { container } = render(<TextViewer text={"one\ntwo"} />);
    expect(container.textContent).toBe("onetwo");
  });

  it("limits lines and reveals the rest", async () => {
    const user = userEvent.setup();
    render(<TextViewer text={"l1\nl2\nl3\nl4\nl5"} lineLimit={3} />);
    expect(screen.queryByText("l4")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show all 5 lines" }));
    expect(screen.getByText("l4")).toBeInTheDocument();
    expect(screen.getByText("l5")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Show all/ })).not.toBeInTheDocument();
  });

  // Large DOMs: role queries and user-event are slow in jsdom, so these use plain queries.
  it("reveals long text 5,000 lines at a time", () => {
    const text = Array.from({ length: 7500 }, (_, i) => `l${i + 1}`).join("\n");
    const { container } = render(<TextViewer text={text} />);
    const button = () => container.querySelector("button");
    expect(container.querySelectorAll("pre")).toHaveLength(2000);

    expect(button()).toHaveTextContent("Show 5000 more lines (5500 left)");
    fireEvent.click(button()!);
    expect(container.querySelectorAll("pre")).toHaveLength(7000);

    expect(button()).toHaveTextContent("Show all 7500 lines");
    fireEvent.click(button()!);
    expect(container.querySelectorAll("pre")).toHaveLength(7500);
    expect(button()).toBeNull();
  }, 20_000);

  it("starts again with a different text", () => {
    const long = (prefix: string) =>
      Array.from({ length: 12_000 }, (_, i) => `${prefix}${i}`).join("\n");
    const { container, rerender } = render(<TextViewer text={long("a")} />);
    fireEvent.click(container.querySelector("button")!);
    expect(container.querySelectorAll("pre")).toHaveLength(7000);
    rerender(<TextViewer text={long("b")} />);
    expect(container.querySelectorAll("pre")).toHaveLength(2000);
  }, 20_000);

  it("preserves whitespace and blank lines", () => {
    const { container } = render(<TextViewer text={"  indented\n\nend"} />);
    expect(container.querySelectorAll("pre")).toHaveLength(3);
    expect(container.textContent).toBe("  indentedend");
  });
});
