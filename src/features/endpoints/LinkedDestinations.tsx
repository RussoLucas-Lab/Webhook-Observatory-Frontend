import { useRef, useState } from "react";
import { X } from "lucide-react";
import { Link } from "react-router";
import { isApiError } from "@/api/errors";
import { useLinkDestination, useUnlinkDestination, type Endpoint } from "@/api/hooks/use-endpoints";
import { useLinkedDestinations } from "@/api/hooks/use-event-detail";
import { ErrorState } from "@/components/common/ErrorState";
import { SkeletonLines } from "@/components/common/Skeletons";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useReadOnly } from "@/features/session/session-store";
import { WriteButton } from "@/features/session/write-access";
import { DestinationCombobox } from "./DestinationCombobox";
import { EndpointCard } from "./EndpointCard";

export function LinkedDestinations({ endpoint }: { endpoint: Endpoint }) {
  const links = useLinkedDestinations(endpoint.id);
  const link = useLinkDestination(endpoint);
  const unlink = useUnlinkDestination(endpoint);
  const trigger = useRef<HTMLButtonElement>(null);
  // Per destination: one can't be linked or unlinked twice at the same time.
  const inFlight = useRef(new Set<string>());
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set<string>());
  const revoked = endpoint.status === "revoked";
  const readOnly = useReadOnly();

  /** `false` when that destination already has a request running. */
  async function send(id: string, request: (id: string) => Promise<unknown>) {
    if (inFlight.current.has(id)) return false;
    inFlight.current.add(id);
    setBusy(new Set(inFlight.current));
    try {
      await request(id);
    } catch {
      // The toast and the refetches of the hook say what happened.
    } finally {
      inFlight.current.delete(id);
      setBusy(new Set(inFlight.current));
    }
    return true;
  }

  async function remove(id: string) {
    if (await send(id, unlink.mutateAsync)) trigger.current?.focus();
  }

  function content() {
    const items = links.data;
    if (!items) {
      if (!links.isError) return <SkeletonLines lines={2} />;
      const error = isApiError(links.error) ? links.error : null;
      return (
        <ErrorState
          title="Could not load linked destinations"
          detail={error?.detail ?? links.error.message}
          requestId={error?.requestId ?? undefined}
          onRetry={() => void links.refetch()}
          className="py-3"
        />
      );
    }
    return (
      <>
        {items.length === 0 ? (
          <p className="text-fg-muted">
            No destinations linked: events are stored but not forwarded.
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          {items.length > 0 ? (
            <ul aria-label="Linked destinations" className="contents">
              {items.map((destination) => (
                <li
                  key={destination.id}
                  className="flex max-w-full items-center gap-1.5 rounded-full border border-border bg-surface-raised py-0.5 pr-1 pl-2.5"
                >
                  <Link
                    to={`/destinations/${destination.id}`}
                    title={destination.name}
                    className="min-w-0 truncate hover:underline"
                  >
                    {destination.name}
                  </Link>
                  {destination.status === "disabled" ? (
                    <StatusBadge kind="destination" value={destination.status} />
                  ) : null}
                  {revoked ? null : readOnly ? (
                    <WriteButton
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Unlink ${destination.name}`}
                      className="rounded-full text-fg-muted"
                    >
                      <X aria-hidden="true" className="size-3" />
                    </WriteButton>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Unlink ${destination.name}`}
                      disabled={busy.has(destination.id)}
                      onClick={() => void remove(destination.id)}
                      className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-fg-muted outline-none hover:bg-surface-selected hover:text-fg focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                    >
                      <X aria-hidden="true" className="size-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          {revoked ? null : (
            <DestinationCombobox
              ref={trigger}
              projectId={endpoint.project_id}
              excluded={new Set([...items.map((item) => item.id), ...busy])}
              onChoose={(id) => void send(id, link.mutateAsync)}
            />
          )}
        </div>
      </>
    );
  }

  return (
    <EndpointCard title="Linked destinations">
      {content()}
      <p className="text-xs text-fg-faint">Links affect only future events.</p>
    </EndpointCard>
  );
}
