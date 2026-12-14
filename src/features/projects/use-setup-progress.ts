import { useQueries } from "@tanstack/react-query";
import { linkedDestinationsOptions } from "@/api/hooks/use-event-detail";
import type { components } from "@/api/schema";
import {
  useProjectDestinationsInfinite,
  useProjectEndpointsInfinite,
} from "@/api/hooks/use-project-resources";
import {
  buildSetupSteps,
  destinationState,
  endpointState,
  linkCandidates,
  linkState,
  LINK_CHECK_LIMIT,
  type SetupStep,
} from "./setup-steps";

/** What a tab has just loaded is not requested a second time by its guide. */
const JUST_LOADED_MS = 1000;

export interface SetupProgress {
  steps: SetupStep[];
  pending: boolean;
  /** The endpoint the link step sends to: the newest active one that was checked. */
  linkTarget: components["schemas"]["EndpointRead"] | undefined;
}

/** The setup steps of an existing project, checked against the API. */
export function useSetupProgress(projectId: string): SetupProgress {
  const endpoints = useProjectEndpointsInfinite(projectId, { staleTime: JUST_LOADED_MS });
  const destinations = useProjectDestinationsInfinite(projectId, { staleTime: JUST_LOADED_MS });

  const loadedEndpoints = endpoints.data?.pages.flatMap((page) => page.items);
  const endpoint = endpointState(loadedEndpoints, endpoints.hasNextPage);
  const destination = destinationState(
    destinations.data?.pages.flatMap((page) => page.items),
    destinations.hasNextPage,
  );

  const candidates = linkCandidates(loadedEndpoints ?? []);
  const checkLinks = endpoint === "done" && destination === "done";
  const links = useQueries({
    queries: checkLinks ? candidates.map(({ id }) => linkedDestinationsOptions(id)) : [],
  });

  const usable = loadedEndpoints?.filter((item) => item.status !== "revoked").length ?? 0;
  const link = linkState({
    endpoint,
    destination,
    linkedCounts: links.map((query) => query.data?.length),
    unchecked: usable > LINK_CHECK_LIMIT || endpoints.hasNextPage,
  });

  return {
    linkTarget: candidates.find((item) => item.status === "active") ?? candidates[0],
    steps: buildSetupSteps({ project: "done", endpoint, destination, link }),
    pending:
      endpoints.isPending ||
      destinations.isPending ||
      (link !== "done" && links.some((query) => query.isPending)),
  };
}
