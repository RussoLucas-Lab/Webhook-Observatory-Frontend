import type { CSSProperties } from "react";
import { Outlet } from "react-router";
import { useConnectivity } from "@/api/connectivity";
import { Banner } from "@/components/common/Banner";
import { SidebarProvider } from "@/components/ui/sidebar";
import { LiveProvider } from "@/features/live/live-context";
import { TriangleAlert } from "lucide-react";
import { AppSidebar } from "./AppSidebar";
import { TopBar } from "./TopBar";

function readSidebarOpen(): boolean {
  return !/(?:^|;\s*)sidebar_state=false/.test(document.cookie);
}

function UnreachableBanner() {
  const { unreachable } = useConnectivity();
  if (!unreachable) return null;
  return (
    <Banner variant="warning" icon={TriangleAlert} title="API unreachable" className="m-3 mb-0">
      It may be down, blocked by CORS, or failing with a server error.
    </Banner>
  );
}

export function AppShell() {
  return (
    <LiveProvider>
      <SidebarProvider
        defaultOpen={readSidebarOpen()}
        style={{ "--sidebar-width": "196px", "--sidebar-width-icon": "48px" } as CSSProperties}
        className="h-svh min-h-0"
      >
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="flex-1 overflow-auto">
            <UnreachableBanner />
            <Outlet />
          </main>
        </div>
      </SidebarProvider>
    </LiveProvider>
  );
}
