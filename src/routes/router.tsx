import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { AppShell } from "@/components/shell/AppShell";
import type { RouteHandle } from "./handle";
import { RedirectIfConnected, RequireSession } from "./RequireSession";

type ScreenName = "DestinationDetailScreen";

const screen = (name: ScreenName) => async () => ({
  Component: (await import("@/features/placeholder/screens"))[name],
});

const page = (path: string, handle: RouteHandle, name: ScreenName): RouteObject => ({
  path,
  handle,
  lazy: screen(name),
});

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
    page(
      "destinations/:id",
      { section: "projects", crumb: "Projects", detail: true },
      "DestinationDetailScreen",
    ),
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
      hydrateFallbackElement: <></>,
      children: [{ path: "/", element: <AppShell />, children: shellChildren }],
    },
  ];
}

export const router = createBrowserRouter(createRoutes());
