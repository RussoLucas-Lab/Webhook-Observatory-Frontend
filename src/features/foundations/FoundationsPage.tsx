import { useState } from "react";
import { Info } from "lucide-react";
import { Banner } from "@/components/common/Banner";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Countdown } from "@/components/common/Countdown";
import { DeliveryRatio } from "@/components/common/DeliveryRatio";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorCodeChip } from "@/components/common/ErrorCodeChip";
import { ErrorState } from "@/components/common/ErrorState";
import { FilterBar } from "@/components/common/FilterBar";
import { FilterChip } from "@/components/common/FilterChip";
import { LoadMore } from "@/components/common/LoadMore";
import { HttpStatus } from "@/components/common/HttpStatus";
import { IdChip } from "@/components/common/IdChip";
import { JsonViewer } from "@/components/common/JsonViewer";
import { KeyValueTable } from "@/components/common/KeyValueTable";
import { MetaGrid } from "@/components/common/MetaGrid";
import { NotFoundState } from "@/components/common/NotFoundState";
import { RecoveredMarker } from "@/components/common/RecoveredMarker";
import { RedactedValue } from "@/components/common/RedactedValue";
import { ReplayTag } from "@/components/common/ReplayTag";
import { SectionCard } from "@/components/common/SectionCard";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { SkeletonCard, SkeletonLines, SkeletonTable } from "@/components/common/Skeletons";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TextViewer } from "@/components/common/TextViewer";
import { Timestamp } from "@/components/common/Timestamp";
import { Button } from "@/components/ui/button";
import { parseJsonTree } from "@/lib/json-tokens";
import {
  ATTEMPT_OUTCOMES,
  DELIVERY_STATUSES,
  DESTINATION_STATUSES,
  ENDPOINT_STATUSES,
  EVENT_STATUSES,
  type StatusKind,
} from "@/lib/status";

const TOKENS = [
  "bg",
  "surface",
  "surface-raised",
  "surface-hover",
  "surface-nav",
  "surface-selected",
  "border",
  "border-subtle",
  "border-control",
  "border-field",
  "border-strong",
  "text",
  "text-secondary",
  "text-muted",
  "text-faint",
  "text-fainter",
  "accent",
  "link",
  "link-hover",
  "status-succeeded",
  "status-dead",
  "status-retry",
  "status-processing",
  "status-pending",
  "status-paused",
  "status-neutral",
  "replay-border",
  "replay-fg",
  "syntax-key",
  "syntax-string",
  "syntax-number",
  "syntax-boolean",
  "syntax-null",
  "syntax-punctuation",
  "syntax-line-number",
];

const BADGES: { kind: StatusKind; values: readonly string[] }[] = [
  { kind: "delivery", values: [...DELIVERY_STATUSES, "paused", "unknown_value"] },
  { kind: "event", values: EVENT_STATUSES },
  { kind: "attempt", values: ATTEMPT_OUTCOMES },
  { kind: "endpoint", values: ENDPOINT_STATUSES },
  { kind: "destination", values: DESTINATION_STATUSES },
];

const SAMPLE_JSON =
  '{"id":"evt_1QF8aK2","livemode":false,"total":48250.75,"big":12345678901234567890,"customer":{"name":"Alex","address":{"city":"Córdoba"}},"items":[{"sku":"KB-75","tags":["hardware"]},{"sku":"CBL","tags":[]}],"coupon":null}';
const SAMPLE_TREE = parseJsonTree(SAMPLE_JSON);

const WINDOWS = ["1h", "24h", "7d"].map((value) => ({ value, label: value }));

const SAMPLE_ID = "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31";

const SAMPLE_SUMMARY = {
  total: 2,
  by_status: {
    pending: 0,
    processing: 0,
    retry_scheduled: 0,
    succeeded: 1,
    dead_letter: 1,
    cancelled: 0,
  },
  overall_status: "failed",
} as const;

/** Development-only reference for tokens and atoms. */
export default function FoundationsPage() {
  const [timeWindow, setTimeWindow] = useState("24h");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [opened] = useState(() => ({
    past: new Date(Date.now() - 120_000).toISOString(),
    future: new Date(Date.now() + 90_000).toISOString(),
  }));

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 px-5 py-4">
      <h1 className="text-title font-semibold">Foundations</h1>

      <SectionCard title="Tokens">
        <ul className="grid grid-cols-6 gap-3">
          {TOKENS.map((token) => (
            <li key={token}>
              <div
                className="h-8 rounded-md border border-border-strong"
                style={{ background: `var(--wo-${token})` }}
              />
              <span className="font-mono text-label text-fg-muted">{token}</span>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Status badges">
        <div className="flex flex-col gap-3">
          {BADGES.map(({ kind, values }) => (
            <div key={kind} className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-label text-fg-muted uppercase">{kind}</span>
              {values.map((value) => (
                <StatusBadge key={value} kind={kind} value={value} />
              ))}
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Inline atoms"
        actions={
          <SegmentedControl
            aria-label="Window"
            value={timeWindow}
            options={WINDOWS}
            onValueChange={setTimeWindow}
          />
        }
      >
        <div className="flex flex-wrap items-center gap-4">
          <IdChip id={SAMPLE_ID} />
          <Timestamp value={opened.past} />
          <Countdown target={opened.future} prefix="retry in" />
          <Timestamp value={opened.past} display="clock" />
          {[200, 302, 429, 503, null].map((code) => (
            <HttpStatus key={String(code)} code={code} />
          ))}
          <ErrorCodeChip code="max_attempts_exhausted" />
          <RedactedValue />
          <ReplayTag />
          <DeliveryRatio summary={SAMPLE_SUMMARY} />
          <RecoveredMarker summary={SAMPLE_SUMMARY} />
          <Button size="sm">Primary</Button>
          <Button size="sm" variant="outline">
            Outline
          </Button>
          <Button size="sm" variant="destructive" onClick={() => setConfirmOpen(true)}>
            Confirm dialog
          </Button>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Delete this sample?"
            description="Nothing is deleted: this only shows the dialog."
            confirmLabel="Delete sample"
            dismissLabel="Keep sample"
            onConfirm={() => setConfirmOpen(false)}
          />
        </div>
      </SectionCard>

      <MetaGrid
        columns={3}
        items={[
          { label: "Method", value: "POST" },
          { label: "Content type", value: "application/json" },
          { label: "Source IP", value: "203.0.113.24" },
          { label: "Received", value: <Timestamp value={opened.past} /> },
        ]}
      />

      <SectionCard title="Filters and pagination">
        <FilterBar onClearAll={() => {}}>
          <FilterChip label="status" value="failed" onRemove={() => {}} />
          <FilterChip label="endpoint" value="1c8f4b2e" mono onRemove={() => {}} />
        </FilterBar>
        <LoadMore hasMore onLoadMore={() => {}} />
        <LoadMore hasMore loading onLoadMore={() => {}} />
        <LoadMore hasMore error="The API answered 500." onLoadMore={() => {}} />
      </SectionCard>

      <SectionCard title="Body viewers">
        <div className="grid grid-cols-2 gap-4">
          <JsonViewer tree={SAMPLE_TREE} />
          <TextViewer text={SAMPLE_JSON} />
        </div>
      </SectionCard>

      <SectionCard title="Headers">
        <KeyValueTable
          entries={{ host: "hooks.example.org", authorization: "[REDACTED]", tag: ["a", "b"] }}
        />
      </SectionCard>

      <Banner variant="danger" title="API key rejected">
        Connect again with a valid key.
      </Banner>
      <Banner variant="warning" title="API unreachable">
        Check the URL and CORS settings.
      </Banner>
      <Banner variant="paused">Deliveries are paused while the destination is disabled.</Banner>
      <Banner variant="info" icon={Info}>
        Data older than 7 days is deleted.
      </Banner>

      <div className="grid grid-cols-3 gap-3">
        <EmptyState title="No events yet" description="Send a webhook to an endpoint." />
        <ErrorState detail="The API answered 500." requestId="req-123" onRetry={() => {}} />
        <NotFoundState resource="event" />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <SkeletonLines />
        <SkeletonTable rows={3} />
        <SkeletonCard />
      </div>
    </main>
  );
}
