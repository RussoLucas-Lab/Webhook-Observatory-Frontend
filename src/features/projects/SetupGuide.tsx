import type { ReactNode } from "react";
import { Check, Circle, CircleDashed } from "lucide-react";
import { CopyButton } from "@/components/common/CopyButton";
import { cn } from "@/lib/utils";
import type { SetupStep, StepId, StepState } from "./setup-steps";

const STEPS: Record<StepId, { title: string; text: string }> = {
  project: {
    title: "Create a project",
    text: "It groups endpoints and the destinations they feed.",
  },
  endpoint: {
    title: "Create an endpoint",
    text: "Its ingest URL is where the provider sends webhooks.",
  },
  destination: {
    title: "Create a destination",
    text: "The HTTP URL that events are forwarded to.",
  },
  link: {
    title: "Link them",
    text: "An endpoint forwards new events to the destinations linked to it.",
  },
};

const STATES: Record<StepState, { label: string; icon: typeof Check }> = {
  done: { label: "Done", icon: Check },
  todo: { label: "To do", icon: Circle },
  unknown: { label: "Not checked", icon: CircleDashed },
};

interface ApiRequest {
  line: string;
  note: string;
}

/** Until the app can create these itself, the guide says how the API does. */
function apiRequest(step: StepId, projectId: string): ApiRequest | null {
  switch (step) {
    case "endpoint":
      return {
        line: `POST /api/v1/projects/${projectId}/endpoints`,
        note: "Send a name. The response shows the ingest URL only once, so save it.",
      };
    case "destination":
      return {
        line: `POST /api/v1/projects/${projectId}/destinations`,
        note: "Send a name and a url.",
      };
    case "link":
      return {
        line: "PUT /api/v1/endpoints/{endpoint_id}/destinations/{destination_id}",
        note: "Events received before the link are not forwarded.",
      };
    case "project":
      return null;
  }
}

function RequestLine({ request }: { request: ApiRequest }) {
  return (
    <div className="mt-1.5 flex flex-col gap-1">
      <p className="text-xs text-fg-muted">This is done through the API, with your admin key:</p>
      <p className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1">
        <code className="min-w-0 flex-1 font-mono text-xs break-all">{request.line}</code>
        <CopyButton value={request.line} label="Copy API request" />
      </p>
      <p className="text-xs text-fg-muted">{request.note}</p>
    </div>
  );
}

interface SetupGuideProps {
  steps: readonly SetupStep[];
  /** Fills the API requests; without it none is shown. */
  projectId?: string;
  /** The control of a step, shown while it is the current one. */
  actions?: Partial<Record<StepId, ReactNode>>;
}

export function SetupGuide({ steps, projectId, actions }: SetupGuideProps) {
  return (
    <ol aria-label="Setup steps" className="mt-2 flex w-full max-w-xl flex-col gap-2 text-left">
      {steps.map((step) => {
        const { title, text } = STEPS[step.id];
        const { label, icon: Icon } = STATES[step.state];
        const request = step.current && projectId ? apiRequest(step.id, projectId) : null;
        return (
          <li
            key={step.id}
            aria-current={step.current ? "step" : undefined}
            className={cn(
              "flex gap-2.5 rounded-md border border-border-subtle px-3 py-2",
              step.current && "border-ring bg-surface-raised",
            )}
          >
            <Icon
              aria-hidden="true"
              className={cn(
                "mt-0.5 size-3.5 shrink-0 text-fg-faint",
                step.state === "done" && "text-status-succeeded",
              )}
            />
            <div className="min-w-0 flex-1">
              <p className={cn("font-semibold", step.state === "done" && "text-fg-muted")}>
                {title} <span className="sr-only">({label})</span>
              </p>
              <p className="text-xs text-fg-muted">{text}</p>
              {request ? <RequestLine request={request} /> : null}
              {step.current && actions?.[step.id] ? (
                <div className="mt-1.5">{actions[step.id]}</div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
