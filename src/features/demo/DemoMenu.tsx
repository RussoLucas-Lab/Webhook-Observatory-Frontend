import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { request } from "@/api/client";
import { isApiError } from "@/api/errors";
import type { components } from "@/api/schema";
import { toastApiError } from "@/api/toast";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLive } from "@/features/live/live-context";

type Scenario = components["schemas"]["DemoScenario"];

const SCENARIOS: { scenario: Scenario; title: string; description: string }[] = [
  { scenario: "success", title: "Delivered at once", description: "The destination answers 200." },
  {
    scenario: "recovers",
    title: "Fails, then recovers",
    description: "Two 503s, then a 200. About 15 s.",
  },
  { scenario: "dead_letter", title: "Ends as dead letter", description: "Three 503s. About 15 s." },
];

function formatWait(seconds: number): string {
  return seconds < 60 ? `${seconds} s` : `${Math.ceil(seconds / 60)} min`;
}

function toastFailure(error: unknown) {
  if (!isApiError(error) || error.status !== 429) return toastApiError(error);
  toast.error(
    error.retryAfter === null
      ? error.detail
      : `Too many demo webhooks. Try again in ${formatWait(error.retryAfter)}.`,
  );
}

/** The one write a read-only session can do, so it isn't a `WriteButton`. */
export function DemoMenu() {
  const navigate = useNavigate();
  const { setLive } = useLive();
  const [open, setOpen] = useState(false);
  const sending = useRef(false);

  const send = useMutation({
    mutationFn: (scenario: Scenario) =>
      request<components["schemas"]["DemoWebhookAccepted"]>("POST", "/demo/webhooks", {
        body: { scenario } satisfies components["schemas"]["DemoWebhookCreate"],
      }),
    meta: { errorToast: false },
    onSuccess: ({ event_id }) => {
      // The event screen only follows the retries while Live is on.
      setLive(true);
      void navigate(`/events/${event_id}`);
    },
    onError: toastFailure,
    onSettled: () => {
      sending.current = false;
    },
  });

  return (
    <DropdownMenu open={open} onOpenChange={(next) => setOpen(next && !sending.current)}>
      <DropdownMenuTrigger asChild>
        <Button size="xs" aria-disabled={send.isPending} className="aria-disabled:opacity-50">
          <Send aria-hidden="true" />
          <span className="max-md:sr-only">Send demo webhook</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {SCENARIOS.map(({ scenario, title, description }) => (
          <DropdownMenuItem
            key={scenario}
            className="flex-col items-start gap-0.5"
            onSelect={() => {
              if (sending.current) return;
              sending.current = true;
              send.mutate(scenario);
            }}
          >
            <span>{title}</span>
            <span className="text-xs text-fg-muted">{description}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
