import { useRef, type CSSProperties } from "react";
import { Outlet } from "react-router";
import { useConnectivity } from "@/api/connectivity";
import { Banner } from "@/components/common/Banner";
import { SidebarProvider } from "@/components/ui/sidebar";
import { useIsDemo } from "@/features/demo/config";
import { LiveProvider } from "@/features/live/live-context";
import { TriangleAlert } from "lucide-react";
import { AppSidebar } from "./AppSidebar";
import { TopBar } from "./TopBar";
import { useRecovery } from "./use-recovery";
import { useCrumbs } from "./use-crumbs";
import { useDocumentTitle } from "./use-document-title";
import { useMainNavigation } from "./use-main-navigation";

function readSidebarOpen(): boolean {
  return !/(?:^|;\s*)sidebar_state=false/.test(document.cookie);
}

function UnreachableBanner() {
  const { unreachable } = useConnectivity();
  const demo = useIsDemo();
  if (!unreachable) return null;
  return (
    <Banner
      variant="warning"
      icon={TriangleAlert}
      title={demo ? "The demo server is waking up" : "API unreachable"}
      className="m-3 mb-0"
    >
      {demo
        ? "It takes about a minute. The screens recover by themselves."
        : "It may be down, blocked by CORS, or failing with a server error."}
    </Banner>
  );
}

export function AppShell() {
  const main = useRef<HTMLElement>(null);
  const { title } = useCrumbs();
  useDocumentTitle(title);
  useMainNavigation(main);
  useRecovery();
  // The first part of the title names the screen for a screen reader.
  const label = title?.split(" · ")[0];

  return (
    <LiveProvider>
      <SidebarProvider
        defaultOpen={readSidebarOpen()}
        style={{ "--sidebar-width": "196px", "--sidebar-width-icon": "48px" } as CSSProperties}
        className="h-svh min-h-0"
      >
        <a
          href="#main-content"
          onClick={(event) => {
            event.preventDefault();
            main.current?.focus();
          }}
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:border focus:border-border focus:bg-surface-raised focus:px-3 focus:py-1.5 focus:text-fg"
        >
          Skip to content
        </a>
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main
            ref={main}
            id="main-content"
            tabIndex={-1}
            aria-label={label}
            className="flex-1 overflow-auto outline-none"
          >
            <UnreachableBanner />
            <Outlet />
          </main>
        </div>
      </SidebarProvider>
    </LiveProvider>
  );
}
