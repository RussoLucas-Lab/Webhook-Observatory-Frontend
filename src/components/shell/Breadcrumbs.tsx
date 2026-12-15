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
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap gap-1.5 text-ui whitespace-nowrap max-md:block max-md:truncate sm:gap-1.5">
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${i}`}>
              {i > 0 ? (
                <BreadcrumbSeparator className="text-fg-fainter max-md:mx-1 max-md:inline-block" />
              ) : null}
              <BreadcrumbItem className={cn("max-md:inline", last && "min-w-0")}>
                {last ? (
                  <BreadcrumbPage
                    className={cn("max-w-64 truncate", crumb.mono && "font-mono text-xs")}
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
