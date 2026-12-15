import { Fragment } from "react";
import { Link, useMatches } from "react-router";
import { useCachedDestination } from "@/api/hooks/use-destinations";
import { useCachedEndpoint } from "@/api/hooks/use-endpoints";
import { useCachedProjectName } from "@/api/hooks/use-projects";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { shortId } from "@/lib/format";
import { cn } from "@/lib/utils";
import { currentHandle, SECTION_PATHS } from "@/routes/handle";

interface Crumb {
  label: string;
  to?: string;
  mono?: boolean;
}

export function Breadcrumbs() {
  const current = currentHandle(useMatches());
  const resource = current?.handle.resource;
  const endpoint = useCachedEndpoint(resource === "endpoint" ? current?.params.id : undefined);
  const destination = useCachedDestination(
    resource === "destination" ? current?.params.id : undefined,
  );
  const projectName = useCachedProjectName(
    resource === "project" ? current?.params.id : (endpoint?.project_id ?? destination?.project_id),
  );
  if (!current) return null;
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

  return (
    <Breadcrumb>
      <BreadcrumbList className="gap-1.5 text-ui sm:gap-1.5">
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${i}`}>
              {i > 0 ? <BreadcrumbSeparator className="text-fg-fainter" /> : null}
              <BreadcrumbItem>
                {last ? (
                  <BreadcrumbPage
                    className={crumb.mono ? "font-mono text-xs" : "max-w-64 truncate"}
                  >
                    {crumb.label}
                  </BreadcrumbPage>
                ) : crumb.to ? (
                  <Link
                    to={crumb.to}
                    className={cn(
                      "max-w-64 truncate text-fg-muted hover:text-fg",
                      crumb.mono && "font-mono text-xs",
                    )}
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-fg-muted">{crumb.label}</span>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
