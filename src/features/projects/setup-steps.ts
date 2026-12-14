import type { components } from "@/api/schema";

type Endpoint = components["schemas"]["EndpointRead"];

export type StepId = "project" | "endpoint" | "destination" | "link";
export type StepState = "done" | "todo" | "unknown";

export interface SetupStep {
  id: StepId;
  state: StepState;
  current: boolean;
}

export const LINK_CHECK_LIMIT = 5;

const ORDER: readonly StepId[] = ["project", "endpoint", "destination", "link"];

/** The first step that isn't done is current, unless an earlier one is unknown. */
export function buildSetupSteps(states: Record<StepId, StepState>): SetupStep[] {
  const open = ORDER.find((id) => states[id] !== "done");
  return ORDER.map((id) => ({
    id,
    state: states[id],
    current: id === open && states[id] === "todo",
  }));
}

export function isSetupComplete(steps: readonly SetupStep[]): boolean {
  return steps.every((step) => step.state === "done");
}

/** A revoked endpoint can't receive, so it doesn't count. */
export function endpointState(endpoints: Endpoint[] | undefined, hasMore: boolean): StepState {
  if (!endpoints) return "unknown";
  if (endpoints.some((endpoint) => endpoint.status !== "revoked")) return "done";
  return hasMore ? "unknown" : "todo";
}

export function destinationState(
  destinations: readonly unknown[] | undefined,
  hasMore: boolean,
): StepState {
  if (!destinations) return "unknown";
  if (destinations.length > 0) return "done";
  return hasMore ? "unknown" : "todo";
}

/** The newest endpoints that can receive, whose links are worth asking for. */
export function linkCandidates(endpoints: readonly Endpoint[]): Endpoint[] {
  return endpoints.filter((endpoint) => endpoint.status !== "revoked").slice(0, LINK_CHECK_LIMIT);
}

export function linkState({
  endpoint,
  destination,
  linkedCounts,
  unchecked,
}: {
  endpoint: StepState;
  destination: StepState;
  /** Linked destinations of each checked endpoint; `undefined` while loading or failed. */
  linkedCounts: readonly (number | undefined)[];
  /** There are endpoints that weren't checked. */
  unchecked: boolean;
}): StepState {
  if (endpoint === "todo" || destination === "todo") return "todo";
  if (endpoint === "unknown" || destination === "unknown") return "unknown";
  if (linkedCounts.some((count) => count !== undefined && count > 0)) return "done";
  if (unchecked || linkedCounts.some((count) => count === undefined)) return "unknown";
  return "todo";
}
