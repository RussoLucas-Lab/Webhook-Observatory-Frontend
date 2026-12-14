/**
 * State of the dialogs opened from a row. It lives on the page, not in the row: a poll can
 * remove the row while its dialog is open.
 */
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isApiError } from "@/api/errors";
import { useLoadEventForReplay } from "@/api/hooks/use-delivery-detail";
import type { EventDetail } from "@/api/hooks/use-event-detail";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import { toastApiError } from "@/api/toast";

type Delivery = components["schemas"]["DeliveryRead"];

export interface RowTarget {
  delivery: Delivery;
  /** The button that opened the dialog. */
  opener: HTMLElement;
}

export interface ReplayTarget extends RowTarget {
  event: EventDetail;
}

export function useRowActions(onAct: (deliveryId: string) => void) {
  const queryClient = useQueryClient();
  const loadEvent = useLoadEventForReplay();
  const [cancel, setCancel] = useState<(RowTarget & { open: boolean }) | null>(null);
  const [replay, setReplay] = useState<(ReplayTarget & { open: boolean }) | null>(null);
  // `isPending` only flips after a render.
  const loading = useRef(false);

  function startCancel(delivery: Delivery, opener: HTMLElement) {
    onAct(delivery.id);
    setCancel({ delivery, opener, open: true });
  }

  function startReplay(delivery: Delivery, opener: HTMLElement) {
    if (loading.current) return;
    loading.current = true;
    onAct(delivery.id);
    loadEvent.mutate(delivery, {
      onSuccess: (event) => setReplay({ delivery, opener, event, open: true }),
      onError: (error) => {
        // The hook leaves a 404 to the detail's retention state, which a list doesn't have.
        if (isApiError(error) && error.status === 404) {
          toastApiError(error);
          void queryClient.invalidateQueries({ queryKey: queryKeys.deliveries.lists() });
        }
      },
      onSettled: () => {
        loading.current = false;
      },
    });
  }

  return {
    cancel,
    replay,
    replayingId: loadEvent.isPending ? (loadEvent.variables?.id ?? null) : null,
    startCancel,
    startReplay,
    setCancelOpen: (open: boolean) => setCancel((current) => current && { ...current, open }),
    setReplayOpen: (open: boolean) => setReplay((current) => current && { ...current, open }),
  };
}
