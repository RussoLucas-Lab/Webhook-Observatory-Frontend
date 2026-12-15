import { Fragment } from "react";
import { Link } from "react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";
import { useCrumbs } from "./use-crumbs";

export function Breadcrumbs() {
  const { crumbs } = useCrumbs();
  if (crumbs.length === 0) return null;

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
