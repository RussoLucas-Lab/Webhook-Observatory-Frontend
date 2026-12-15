import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { AppShell } from "@/components/shell/AppShell";
import type { RouteHandle } from "./handle";
import { RedirectIfConnected, RequireSession } from "./RequireSession";
import { RouteError } from "./RouteError";

export function createRoutes(): RouteObject[] {
  const shellChildren: RouteObject[] = [
    { index: true, element: <Navigate to="/events" replace /> },
    {
      path: "events",
      handle: { section: "events", crumb: "Events" } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/events/EventsPage")).default,
      }),
    },
    {
      path: "events/:id",
      handle: { section: "events", crumb: "Events", detail: true } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/events/detail/EventDetailPage")).default,
      }),
    },
    {
      path: "deliveries",
      handle: { section: "deliveries", crumb: "Deliveries" } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/deliveries/DeliveriesPage")).default,
      }),
    },
    {
      path: "deliveries/:id",
      handle: { section: "deliveries", crumb: "Deliveries", detail: true } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/deliveries/detail/DeliveryDetailPage")).default,
      }),
    },
    {
      path: "dashboard",
      handle: { section: "dashboard", crumb: "Dashboard" } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/dashboard/DashboardPage")).default,
      }),
    },
    {
      path: "projects",
      handle: { section: "projects", crumb: "Projects" } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/projects/ProjectsPage")).default,
      }),
    },
    {
      path: "projects/:id",
      handle: {
        section: "projects",
        crumb: "Projects",
        detail: true,
        resource: "project",
      } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/projects/ProjectDetailPage")).default,
      }),
    },
    {
      path: "endpoints/:id",
      handle: {
        section: "projects",
        crumb: "Projects",
        detail: true,
        resource: "endpoint",
      } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/endpoints/EndpointDetailPage")).default,
      }),
    },
    {
      path: "destinations/:id",
      handle: {
        section: "projects",
        crumb: "Projects",
        detail: true,
        resource: "destination",
      } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/destinations/DestinationDetailPage")).default,
      }),
    },
  ];

  // Dead code in production builds, so the page is not even emitted as a chunk.
  if (import.meta.env.DEV) {
    shellChildren.push({
      path: "_foundations",
      handle: { section: "foundations", crumb: "Foundations" } satisfies RouteHandle,
      lazy: async () => ({
        Component: (await import("@/features/foundations/FoundationsPage")).default,
      }),
    });
  }

  shellChildren.push({
    path: "*",
    lazy: async () => ({
      Component: (await import("@/features/placeholder/PageNotFound")).default,
    }),
  });

  return [
    {
      element: <RedirectIfConnected />,
      errorElement: <RouteError />,
      children: [
        {
          path: "connect",
          hydrateFallbackElement: <></>,
          lazy: async () => ({
            Component: (await import("@/features/connect/ConnectPage")).default,
          }),
        },
      ],
    },
    {
      element: <RequireSession />,
      errorElement: <RouteError />,
      hydrateFallbackElement: <></>,
      children: [
        {
          path: "/",
          element: <AppShell />,
          errorElement: <RouteError />,
          // No path: a screen's error renders in the shell's outlet, so the shell stays usable.
          children: [{ errorElement: <RouteError />, children: shellChildren }],
        },
      ],
    },
  ];
}

export const router = createBrowserRouter(createRoutes());
