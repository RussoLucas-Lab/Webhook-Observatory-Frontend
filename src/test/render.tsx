import type { ReactElement, ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { render, renderHook } from "@testing-library/react";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
import { createRoutes } from "@/routes/router";
import { createQueryClient } from "@/api/query-client";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LiveProvider } from "@/features/live/live-context";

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
          <LiveProvider>
            <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
          </LiveProvider>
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

/** `renderHook` inside the app's providers (query client, tooltips, Live, router). */
export function renderHookWithProviders<T>(
  hook: () => T,
  { queryClient = createTestQueryClient() }: { queryClient?: QueryClient } = {},
) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <LiveProvider>
          <MemoryRouter>{children}</MemoryRouter>
        </LiveProvider>
      </QueryClientProvider>
    );
  }
  return { queryClient, ...renderHook(hook, { wrapper: Wrapper }) };
}
