import type { ReactElement } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
import { createRoutes } from "@/routes/router";
import { createQueryClient } from "@/api/query-client";
import { TooltipProvider } from "@/components/ui/tooltip";

export function createTestQueryClient() {
  return createQueryClient({ retryDelay: 0 });
}

export function renderWithProviders(
  ui: ReactElement,
  {
    route = "/",
    queryClient = createTestQueryClient(),
  }: { route?: string; queryClient?: QueryClient } = {},
) {
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    ),
  };
}

/** Renders the real route table in a memory router, with the app's providers. */
export function renderApp({
  route = "/",
  queryClient = createTestQueryClient(),
}: { route?: string; queryClient?: QueryClient } = {}) {
  const router = createMemoryRouter(createRoutes(), { initialEntries: [route] });
  return {
    queryClient,
    router,
    ...render(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RouterProvider router={router} />
        </TooltipProvider>
      </QueryClientProvider>,
    ),
  };
}
