import { createBrowserRouter, type RouteObject } from "react-router";
import PlaceholderPage from "@/features/placeholder/PlaceholderPage";

const routes: RouteObject[] = [{ path: "/", element: <PlaceholderPage /> }];

// Dead code in production builds, so the page is not even emitted as a chunk.
if (import.meta.env.DEV) {
  routes.push({
    path: "/_foundations",
    hydrateFallbackElement: <></>,
    lazy: async () => ({
      Component: (await import("@/features/foundations/FoundationsPage")).default,
    }),
  });
}

export const router = createBrowserRouter(routes);
