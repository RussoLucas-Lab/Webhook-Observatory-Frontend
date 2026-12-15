import type { UIMatch } from "react-router";

export type Section = "events" | "deliveries" | "dashboard" | "projects" | "foundations";

export interface RouteHandle {
  /** Nav item that owns this route (detail routes belong to their list's section). */
  section: Section;
  /** Label of the section, used for the breadcrumb. */
  crumb: string;
  /** Detail routes show "<Section> / <short id>" and read `params.id`. */
  detail?: boolean;
  /** What `params.id` names, when the breadcrumb can show its cached name instead. */
  resource?: "project" | "endpoint" | "destination";
}

export function isRouteHandle(value: unknown): value is RouteHandle {
  return typeof value === "object" && value !== null && "section" in value && "crumb" in value;
}

/** Deepest matched route that declares a handle. */
export function currentHandle(matches: readonly UIMatch[]): {
  handle: RouteHandle;
  params: UIMatch["params"];
} | null {
  for (let i = matches.length - 1; i >= 0; i--) {
    const match = matches[i]!;
    if (isRouteHandle(match.handle)) return { handle: match.handle, params: match.params };
  }
  return null;
}

export const SECTION_PATHS: Record<Section, string> = {
  events: "/events",
  deliveries: "/deliveries",
  dashboard: "/dashboard",
  projects: "/projects",
  foundations: "/_foundations",
};
