import { useDeferredValue, useMemo } from "react";
import { Download, FileQuestion } from "lucide-react";
import { useDownloadEventBody } from "@/api/hooks/use-event-detail";
import type { components } from "@/api/schema";
import { Banner } from "@/components/common/Banner";
import { CopyButton } from "@/components/common/CopyButton";
import { EmptyState } from "@/components/common/EmptyState";
import { JsonViewer } from "@/components/common/JsonViewer";
import { SkeletonLines } from "@/components/common/Skeletons";
import { TextViewer } from "@/components/common/TextViewer";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { parseJsonTree, type JsonNode } from "@/lib/json-tokens";
import { formatBytes } from "@/lib/format";
import { classifyBody, LARGE_BODY_BYTES, type BodyKind } from "./body";

type EventDetail = components["schemas"]["EventDetail"];

const BOX = "max-h-[32rem] overflow-auto rounded-md border border-border bg-surface-raised p-3";

type ParseState = { status: "pending" } | { status: "ok"; tree: JsonNode } | { status: "invalid" };

/**
 * Parses only while the Body tab is mounted and the tree is on screen. A large body is
 * parsed in a deferred render, so the page paints first. React keeps the string reference
 * across polls, so an unchanged body is not parsed again.
 */
function useJsonTree(body: string, enabled: boolean, large: boolean): ParseState {
  const deferred = useDeferredValue(body, large ? "" : body);
  return useMemo<ParseState>(() => {
    if (!enabled || deferred !== body) return { status: "pending" };
    try {
      return { status: "ok", tree: parseJsonTree(deferred) };
    } catch {
      return { status: "invalid" };
    }
  }, [deferred, body, enabled]);
}

function JsonBody({ body, large, raw }: { body: string; large: boolean; raw: boolean }) {
  const parsed = useJsonTree(body, !raw, large);

  if (raw) return <TextViewer text={body} label="Raw body" />;
  if (parsed.status === "pending") return <SkeletonLines lines={8} />;
  if (parsed.status === "invalid") {
    return (
      <div className="flex flex-col gap-2">
        <Banner variant="info">Not valid JSON, shown as text.</Banner>
        <TextViewer text={body} label="Body" />
      </div>
    );
  }
  return (
    <div role="region" aria-label="JSON body" tabIndex={0} className={BOX}>
      <JsonViewer tree={parsed.tree} collapseDepth={large ? 2 : Infinity} />
    </div>
  );
}

interface BodyPanelProps {
  event: EventDetail;
  raw: boolean;
}

export function BodyPanel({ event, raw }: BodyPanelProps) {
  const kind = classifyBody(event);

  switch (kind) {
    case "empty":
      return <EmptyState title="Empty body (0 bytes)" className="py-8" />;
    case "binary":
      return (
        <EmptyState
          icon={FileQuestion}
          title={`Binary content (${formatBytes(event.body_size)})`}
          description={
            <>
              {event.content_type ? (
                <p className="font-mono text-xs">{event.content_type}</p>
              ) : null}
              <p>It can't be shown as text. Download the raw bytes instead.</p>
            </>
          }
          className="py-8"
        />
      );
    case "json":
      return (
        <JsonBody body={event.body ?? ""} large={event.body_size > LARGE_BODY_BYTES} raw={raw} />
      );
    case "text":
      return <TextViewer text={event.body ?? ""} label="Body" />;
  }
}

interface BodyToolbarProps {
  event: EventDetail;
  raw: boolean;
  onRawChange: (raw: boolean) => void;
}

/** Raw, Copy and Download. Rendered by the tab bar, only while the Body tab is active. */
export function BodyToolbar({ event, raw, onRawChange }: BodyToolbarProps) {
  const kind: BodyKind = classifyBody(event);
  const download = useDownloadEventBody(event.id);
  const empty = kind === "empty";

  return (
    <div className="flex items-center gap-1.5">
      {kind === "json" ? (
        <Toggle
          size="sm"
          variant="outline"
          pressed={raw}
          onPressedChange={onRawChange}
          className="h-7 text-xs"
        >
          Raw
        </Toggle>
      ) : null}
      {kind === "json" || kind === "text" || empty ? (
        <CopyButton value={event.body ?? ""} label="Copy body" disabled={empty} />
      ) : null}
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs"
        disabled={empty || download.isPending}
        aria-busy={download.isPending}
        onClick={() => download.mutate({ contentType: event.content_type })}
      >
        <Download aria-hidden="true" />
        {download.isPending ? "Downloading…" : "Download"}
      </Button>
    </div>
  );
}
