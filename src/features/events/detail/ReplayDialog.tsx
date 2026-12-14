import { useMemo, useRef, useState, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { isApiError, isNetworkError, type ApiError } from "@/api/errors";
import { useLinkedDestinations, useReplayEvent } from "@/api/hooks/use-event-detail";
import { useProjectDestinations } from "@/api/hooks/use-resource-index";
import { toFormErrors } from "@/api/problem";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import { toastApiError } from "@/api/toast";
import { Banner } from "@/components/common/Banner";
import { EmptyState } from "@/components/common/EmptyState";
import { RequestId } from "@/components/common/RequestId";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { shortId } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  buildReplayOptions,
  preselect,
  preselectDestination,
  type ReplayOption,
} from "./replay-options";

/** What the dialog needs of an event. */
type EventDetail = Pick<
  components["schemas"]["EventDetail"],
  "id" | "project_id" | "endpoint_id" | "deliveries"
>;

/** Set when the dialog is opened from a delivery instead of from its event. */
interface FromDelivery {
  id: string;
  destinationId: string;
}

type Outcome =
  | { kind: "rejected"; error: ApiError }
  | { kind: "unknown" }
  | { kind: "failed"; error: ApiError | Error };

function OutcomeBanner({ outcome }: { outcome: Outcome }) {
  if (outcome.kind === "unknown") {
    return (
      <Banner variant="warning" title="The API did not answer">
        The replay may or may not have been created. Check the event&apos;s deliveries before trying
        again.
      </Banner>
    );
  }
  const { error } = outcome;
  // A 422 about the destination carries its own field message.
  const field =
    outcome.kind === "rejected" && isApiError(error)
      ? toFormErrors(error, ["destination_id"]).fields.destination_id
      : undefined;
  return (
    <Banner variant="danger">
      {field ?? (isApiError(error) ? error.detail : error.message)}
      <RequestId error={error} />
    </Banner>
  );
}

interface DestinationListProps {
  event: EventDetail;
  selected: string | null;
  onSelect: (id: string) => void;
  options: ReplayOption[];
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}

function DestinationList({
  event,
  selected,
  onSelect,
  options,
  loading,
  error,
  onRetry,
}: DestinationListProps) {
  if (loading) {
    return (
      <div role="status" className="flex flex-col gap-2">
        <span className="sr-only">Loading destinations</span>
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-10 bg-surface-selected" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <Banner
        variant="danger"
        title="Could not load destinations"
        action={
          <Button variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        }
      >
        {isApiError(error) ? error.detail : error.message}
        <RequestId error={error} />
      </Banner>
    );
  }
  if (options.length === 0) {
    return (
      <EmptyState
        title="This project has no destinations"
        className="py-6"
        action={
          <Button asChild variant="outline" size="sm">
            <Link to={`/projects/${event.project_id}`}>Open project</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <RadioGroup
        aria-label="Destination"
        value={selected ?? ""}
        onValueChange={onSelect}
        className="gap-1.5"
      >
        {options.map((option) => {
          const id = `replay-destination-${option.id}`;
          return (
            <label
              key={option.id}
              htmlFor={id}
              className={cn(
                "flex items-center gap-3 rounded-md border border-border px-3 py-2",
                option.selectable
                  ? "cursor-pointer hover:bg-surface-hover has-[[data-state=checked]]:border-ring"
                  : "cursor-not-allowed opacity-50",
              )}
            >
              <RadioGroupItem id={id} value={option.id} disabled={!option.selectable} />
              <span className="min-w-0 flex-1 truncate font-semibold">{option.name}</span>
              {option.linked ? <span className="text-xs text-fg-muted">linked</span> : null}
              {!option.selectable ? <span className="text-xs text-fg-muted">disabled</span> : null}
            </label>
          );
        })}
      </RadioGroup>
      {options.every((option) => !option.selectable) ? (
        <p className="text-xs text-fg-muted">
          Every destination is disabled. Enable one first to replay this event.
        </p>
      ) : null}
    </>
  );
}

/** Loads the destinations only while mounted, that is, while the dialog is open. */
function ReplayForm({
  event,
  fromDelivery,
  pending,
  outcome,
  onCancel,
  onSubmit,
}: {
  event: EventDetail;
  fromDelivery?: FromDelivery;
  pending: boolean;
  outcome: Outcome | null;
  onCancel: () => void;
  onSubmit: (option: ReplayOption) => void;
}) {
  const destinations = useProjectDestinations(event.project_id, { fresh: true });
  const linked = useLinkedDestinations(event.endpoint_id);
  const [choice, setChoice] = useState<string | null>(null);

  const options = useMemo(
    () =>
      buildReplayOptions(destinations.data ?? [], new Set((linked.data ?? []).map((d) => d.id))),
    [destinations.data, linked.data],
  );
  // The user's choice, if still selectable (a refresh may have disabled it); else the default.
  const chosen = options.find((option) => option.id === choice && option.selectable);
  const fallback = fromDelivery
    ? preselectDestination(options, fromDelivery.destinationId)
    : preselect(options, event.deliveries);
  const selected = choice === null ? fallback : (chosen?.id ?? null);
  const selectedOption = options.find((option) => option.id === selected);

  return (
    <>
      <DestinationList
        event={event}
        selected={selected}
        onSelect={setChoice}
        options={options}
        loading={destinations.isPending || linked.isPending}
        error={destinations.isError ? destinations.error : null}
        onRetry={() => void destinations.refetch()}
      />
      {outcome ? <OutcomeBanner outcome={outcome} /> : null}
      <DialogFooter>
        <Button variant="outline" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          disabled={!selectedOption || pending}
          onClick={() => selectedOption && onSubmit(selectedOption)}
        >
          {pending ? "Replaying…" : "Replay"}
        </Button>
      </DialogFooter>
    </>
  );
}

interface ReplayDialogProps {
  event: EventDetail;
  fromDelivery?: FromDelivery;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Radix only restores focus to a `DialogTrigger`; this dialog has none. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** For callers whose target may be gone by the time the dialog closes. */
  onRestoreFocus?: () => void;
}

export function ReplayDialog({
  event,
  fromDelivery,
  open,
  onOpenChange,
  returnFocusRef,
  onRestoreFocus,
}: ReplayDialogProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const replay = useReplayEvent(event.id);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // `isPending` only flips after a render: a double click would send two replays.
  const inFlight = useRef(false);

  const refreshEvent = () =>
    void queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(event.id) });

  function close() {
    setOutcome(null);
    onOpenChange(false);
  }

  function submit(option: ReplayOption) {
    if (inFlight.current) return;
    inFlight.current = true;
    setOutcome(null);
    replay.mutate(
      { destinationId: option.id },
      {
        onSuccess: (delivery) => {
          close();
          const message = `Replay queued to ${option.name} · ${shortId(delivery.id)}`;
          if (!fromDelivery) {
            toast.success(message);
            return;
          }
          toast.success(message, {
            action: {
              label: "View delivery",
              onClick: () => void navigate(`/deliveries/${delivery.id}`),
            },
          });
        },
        onError: (error) => {
          if (isApiError(error) && error.status === 404) {
            close();
            toastApiError(error);
            refreshEvent();
            if (fromDelivery) {
              void queryClient.invalidateQueries({
                queryKey: queryKeys.deliveries.detail(fromDelivery.id),
              });
            }
          } else if (isApiError(error) && (error.status === 409 || error.status === 422)) {
            setOutcome({ kind: "rejected", error });
            // The destination changed under us: reload the list.
            void queryClient.invalidateQueries({
              queryKey: queryKeys.projects.destinations(event.project_id, { all: true }),
            });
          } else if (!isApiError(error) && isNetworkError(error)) {
            setOutcome({ kind: "unknown" });
            refreshEvent();
          } else {
            setOutcome({ kind: "failed", error });
          }
        },
        onSettled: () => {
          inFlight.current = false;
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Escape, outside clicks and the X must not abandon a request in flight.
        if (replay.isPending || inFlight.current) return;
        if (next) onOpenChange(true);
        else close();
      }}
    >
      <DialogContent
        className="sm:max-w-lg"
        showCloseButton={!replay.isPending}
        onCloseAutoFocus={(focusEvent) => {
          focusEvent.preventDefault();
          if (onRestoreFocus) onRestoreFocus();
          else returnFocusRef?.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Replay event {shortId(event.id)}</DialogTitle>
          <DialogDescription>
            Creates a new delivery to the chosen destination. Existing deliveries are untouched.
          </DialogDescription>
        </DialogHeader>
        <ReplayForm
          event={event}
          fromDelivery={fromDelivery}
          pending={replay.isPending}
          outcome={outcome}
          onCancel={close}
          onSubmit={submit}
        />
      </DialogContent>
    </Dialog>
  );
}
