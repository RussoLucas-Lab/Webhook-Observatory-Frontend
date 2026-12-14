import { Fragment } from "react";
import { Link, useMatches } from "react-router";
import { useCachedProjectName } from "@/api/hooks/use-projects";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { shortId } from "@/lib/format";
import { currentHandle, SECTION_PATHS } from "@/routes/handle";

interface Crumb {
  label: string;
  to?: string;
  mono?: boolean;
}

export function Breadcrumbs() {
  const current = currentHandle(useMatches());
  const projectName = useCachedProjectName(
    current?.handle.resource === "project" ? current.params.id : undefined,
  );
  if (!current) return null;
  const { handle, params } = current;

  const crumbs: Crumb[] =
    handle.detail && params.id
      ? [
          { label: handle.crumb, to: SECTION_PATHS[handle.section] },
          projectName ? { label: projectName } : { label: shortId(params.id), mono: true },
        ]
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
                  <Link to={crumb.to} className="text-fg-muted hover:text-fg">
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
