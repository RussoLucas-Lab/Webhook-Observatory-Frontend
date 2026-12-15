import { useMatches } from "react-router";
import { useCachedDestination } from "@/api/hooks/use-destinations";
import { useCachedEndpoint } from "@/api/hooks/use-endpoints";
import { useCachedProjectName } from "@/api/hooks/use-projects";
import { shortId } from "@/lib/format";
import { currentHandle, SECTION_PATHS } from "@/routes/handle";

export const APP_TITLE = "Webhook Observatory";

export interface Crumb {
  label: string;
  to?: string;
  mono?: boolean;
}

export interface Crumbs {
  crumbs: Crumb[];
  /** The document title for the screen, or `undefined` when the matched route says nothing. */
  title: string | undefined;
}

/**
 * The breadcrumb trail of the current screen and the document title that goes with it. It reads
 * only what is already cached: it never sends a request.
 */
export function useCrumbs(): Crumbs {
  const matches = useMatches();
  const current = currentHandle(matches);
  const resource = current?.handle.resource;
  const endpoint = useCachedEndpoint(resource === "endpoint" ? current?.params.id : undefined);
  const destination = useCachedDestination(
    resource === "destination" ? current?.params.id : undefined,
  );
  const projectName = useCachedProjectName(
    resource === "project" ? current?.params.id : (endpoint?.project_id ?? destination?.project_id),
  );
  if (!current) {
    // The catch-all route has no handle.
    const notFound = matches.some((m) => "*" in m.params);
    return { crumbs: [], title: notFound ? `Page not found · ${APP_TITLE}` : undefined };
  }
  const { handle, params } = current;

  /** A project's crumb: its name when it is cached, its short id until then. */
  const project = (id: string): Crumb =>
    projectName ? { label: projectName } : { label: shortId(id), mono: true };

  function detailCrumbs(id: string): Crumb[] {
    if (endpoint) {
      return [
        { ...project(endpoint.project_id), to: `/projects/${endpoint.project_id}` },
        { label: endpoint.name },
      ];
    }
    if (destination) {
      // The tab the destination is listed in.
      const to = `/projects/${destination.project_id}?tab=destinations`;
      return [{ ...project(destination.project_id), to }, { label: destination.name }];
    }
    const section = { label: handle.crumb, to: SECTION_PATHS[handle.section] };
    return [section, resource === "project" ? project(id) : { label: shortId(id), mono: true }];
  }

  const crumbs: Crumb[] =
    handle.detail && params.id
      ? detailCrumbs(params.id)
      : [{ label: "Observatory" }, { label: handle.crumb }];

  const last = crumbs[crumbs.length - 1]!;
  // A name stands alone; a short id needs its section to mean anything.
  const title =
    handle.detail && last.mono
      ? `${last.label} · ${handle.crumb} · ${APP_TITLE}`
      : `${last.label} · ${APP_TITLE}`;
  return { crumbs, title };
}
