import { useIsDemo } from "@/features/demo/config";
import { DemoMenu } from "@/features/demo/DemoMenu";
import { LiveToggle } from "@/features/live/LiveToggle";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Breadcrumbs } from "./Breadcrumbs";
import { HealthIndicator } from "./HealthIndicator";
import { ReadOnlyLabel } from "./ReadOnlyLabel";
import { SettingsMenu } from "./SettingsMenu";

export function TopBar() {
  const demo = useIsDemo();
  return (
    <header className="flex h-11 flex-none items-center gap-2 border-b border-border bg-surface px-2 md:gap-3 md:px-4">
      <SidebarTrigger aria-label="Toggle sidebar" />
      <Breadcrumbs />
      <div className="flex-1" />
      <ReadOnlyLabel />
      {demo ? <DemoMenu /> : null}
      <HealthIndicator />
      <LiveToggle />
      <SettingsMenu />
    </header>
  );
}
