import {
  queryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { request } from "@/api/client";
import { isApiError, isNetworkError } from "@/api/errors";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import type { ProjectPatch } from "@/features/projects/project-form";
import { isUuid } from "@/lib/utils";

type Schemas = components["schemas"];
type Project = Schemas["ProjectRead"];

export const PROJECTS_PAGE_SIZE = 50;

/** No polling: projects change only by hand. Opening the screen refetches. */
export function useProjectsInfinite() {
  return useInfiniteQuery({
    queryKey: queryKeys.projects.list({ limit: PROJECTS_PAGE_SIZE }),
    queryFn: ({ pageParam, signal }) =>
      request<Schemas["Page_ProjectRead_"]>("GET", "/api/v1/projects", {
        query: { limit: PROJECTS_PAGE_SIZE, cursor: pageParam },
        signal,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
}

export const projectDetailOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.projects.detail(id),
    queryFn: ({ signal }) => request<Project>("GET", `/api/v1/projects/${id}`, { signal }),
  });

/** An invalid id never sends a request. */
export function useProject(id: string) {
  return useQuery({ ...projectDetailOptions(id), enabled: isUuid(id) });
}

/** The name of a project that is already cached. Never requests it. */
export function useCachedProjectName(id: string | undefined): string | undefined {
  const { data, error } = useQuery({ ...projectDetailOptions(id ?? ""), enabled: false });
  return isApiError(error) && error.status === 404 ? undefined : data?.name;
}

/** Refreshes the projects list, the index's project names and the filter options. */
const invalidateLists = (queryClient: QueryClient) =>
  void queryClient.invalidateQueries({ queryKey: queryKeys.projects.lists() });

/** Not idempotent: every call creates a project. The dialog renders errors inline. */
export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["ProjectCreate"]) =>
      request<Project>("POST", "/api/v1/projects", { body }),
    meta: { errorToast: false },
    onSuccess: (project) => {
      queryClient.setQueryData(queryKeys.projects.detail(project.id), project);
      invalidateLists(queryClient);
    },
    onError: (error) => {
      // The project may exist: show what is really there.
      if (isNetworkError(error)) invalidateLists(queryClient);
    },
  });
}

export function useUpdateProject(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ProjectPatch) =>
      request<Project>("PATCH", `/api/v1/projects/${id}`, { body }),
    meta: { errorToast: false },
    onSuccess: async (project) => {
      // `exact`: the same prefix holds the project's endpoints and destinations.
      const detail = { queryKey: queryKeys.projects.detail(id), exact: true };
      // A read that started before the PATCH would bring the old values back.
      await queryClient.cancelQueries(detail);
      queryClient.setQueryData(detail.queryKey, project);
      invalidateLists(queryClient);
    },
  });
}
