import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { JsonNode } from "@/lib/json-tokens";
import { cn } from "@/lib/utils";

export const DEFAULT_CHILD_LIMIT = 200;
/** Children added by each activation of "Show more". */
export const CHILD_STEP = 1000;

interface JsonViewerProps {
  tree: JsonNode;
  /** Containers deeper than this many levels start collapsed (the root is level 1). */
  collapseDepth?: number;
  /** Children rendered per container before "Show N more". */
  childLimit?: number;
  className?: string;
}

/** Per-tree UI state. A new tree starts from scratch. */
interface ViewState {
  tree: JsonNode;
  toggled: ReadonlyMap<string, boolean>;
  /** Children added beyond `childLimit`, per container. */
  revealed: ReadonlyMap<string, number>;
}

interface Controller {
  collapseDepth: number;
  childLimit: number;
  state: ViewState;
  toggle: (path: string, expanded: boolean) => void;
  reveal: (path: string) => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Punct({ children }: { children: string }) {
  return <span className="text-syntax-punctuation">{children}</span>;
}

function Scalar({ node }: { node: Exclude<JsonNode, { kind: "object" | "array" }> }) {
  switch (node.kind) {
    case "string":
      return (
        <span className="break-words whitespace-pre-wrap text-syntax-string">
          {`"${node.value}"`}
        </span>
      );
    case "number":
      return <span className="text-syntax-number">{node.raw}</span>;
    case "boolean":
      return <span className="text-syntax-boolean">{String(node.value)}</span>;
    case "null":
      return <span className="text-syntax-null">null</span>;
  }
}

interface RowProps {
  node: JsonNode;
  path: string;
  /** Object key; null for the root and array items. */
  label: string | null;
  depth: number;
  last: boolean;
  ctl: Controller;
}

function Row({ node, path, label, depth, last, ctl }: RowProps) {
  const head = label !== null ? <KeyLabel name={label} /> : null;
  const comma = last ? null : <Punct>,</Punct>;

  if (node.kind !== "object" && node.kind !== "array") {
    return (
      <div className="flex gap-1">
        <span className="w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          {head}
          <Scalar node={node} />
          {comma}
        </span>
      </div>
    );
  }

  const isObject = node.kind === "object";
  const [open, close] = isObject ? ["{", "}"] : ["[", "]"];
  const size = isObject ? node.entries.length : node.items.length;

  if (size === 0) {
    return (
      <div className="flex gap-1">
        <span className="w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          {head}
          <Punct>{`${open}${close}`}</Punct>
          {comma}
        </span>
      </div>
    );
  }

  const expanded = ctl.state.toggled.get(path) ?? depth < ctl.collapseDepth;
  const summary = isObject
    ? `{ ${plural(size, "key", "keys")} }`
    : `[ ${plural(size, "item", "items")} ]`;
  const children: [string | null, JsonNode, string][] = isObject
    ? node.entries.map(([key, value], index) => [key, value, `${path}.${key}#${index}`])
    : node.items.map((value, index) => [null, value, `${path}[${index}]`]);
  const shown = ctl.childLimit + (ctl.state.revealed.get(path) ?? 0);
  const hidden = children.length - shown;
  const name = displayPath(path);

  return (
    <div>
      <div className="flex gap-1">
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`${expanded ? "Collapse" : "Expand"} ${name}`}
          onClick={() => ctl.toggle(path, !expanded)}
          className="inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-xs text-fg-faint outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
        >
          {expanded ? (
            <ChevronDown aria-hidden="true" className="size-3" />
          ) : (
            <ChevronRight aria-hidden="true" className="size-3" />
          )}
        </button>
        <span className="min-w-0">
          {head}
          {expanded ? (
            <Punct>{open}</Punct>
          ) : (
            <>
              <span className="text-fg-faint">{summary}</span>
              {comma}
            </>
          )}
        </span>
      </div>
      {expanded ? (
        <>
          <div className="ml-2 border-l border-border-subtle pl-3">
            {children.slice(0, shown).map(([key, value, childPath], index) => (
              <Row
                key={childPath}
                node={value}
                path={childPath}
                label={key}
                depth={depth + 1}
                last={index === children.length - 1}
                ctl={ctl}
              />
            ))}
            {hidden > 0 ? (
              <button
                type="button"
                onClick={() => ctl.reveal(path)}
                className="ml-5 cursor-pointer rounded-xs text-xs text-link outline-none hover:text-link-hover focus-visible:ring-2 focus-visible:ring-ring"
              >
                {hidden > CHILD_STEP
                  ? `Show ${CHILD_STEP} more (${hidden} left)`
                  : `Show ${hidden} more`}
              </button>
            ) : null}
          </div>
          <div className="flex gap-1">
            <span className="w-4 shrink-0" aria-hidden="true" />
            <span>
              <Punct>{close}</Punct>
              {comma}
            </span>
          </div>
        </>
      ) : null}
    </div>
  );
}

function KeyLabel({ name }: { name: string }) {
  return (
    <>
      <span className="break-all text-syntax-key">{`"${name}"`}</span>
      <Punct>{": "}</Punct>
    </>
  );
}

/** `$.data.order.items[0]#2` internals → `data.order.items[0]`. */
function displayPath(path: string): string {
  const readable = path.replace(/#\d+/g, "").replace(/^\$\.?/, "");
  return readable === "" ? "root" : readable;
}

/**
 * Collapsible tree of an already parsed JSON tree. Values are always text children, never
 * markup. Parsing (and the tokenizer's errors) belong to the caller.
 */
export function JsonViewer({
  tree,
  collapseDepth = Infinity,
  childLimit = DEFAULT_CHILD_LIMIT,
  className,
}: JsonViewerProps) {
  const [state, setState] = useState<ViewState>({
    tree,
    toggled: new Map(),
    revealed: new Map(),
  });
  // A different tree (another event, another body) drops the old expansion state.
  const current =
    state.tree === tree
      ? state
      : { tree, toggled: new Map<string, boolean>(), revealed: new Map<string, number>() };
  if (current !== state) setState(current);

  const ctl: Controller = {
    collapseDepth,
    childLimit,
    state: current,
    toggle: (path, expanded) =>
      setState((prev) => ({ ...prev, toggled: new Map(prev.toggled).set(path, expanded) })),
    reveal: (path) =>
      setState((prev) => ({
        ...prev,
        revealed: new Map(prev.revealed).set(path, (prev.revealed.get(path) ?? 0) + CHILD_STEP),
      })),
  };

  return (
    <div className={cn("font-mono text-xs leading-relaxed", className)}>
      <Row node={tree} path="$" label={null} depth={0} last ctl={ctl} />
    </div>
  );
}
