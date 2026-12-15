import { LiveToggle } from "@/features/live/LiveToggle";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Breadcrumbs } from "./Breadcrumbs";
import { HealthIndicator } from "./HealthIndicator";
import { ReadOnlyLabel } from "./ReadOnlyLabel";
import { SettingsMenu } from "./SettingsMenu";

export function TopBar() {
  return (
    <header className="flex h-11 flex-none items-center gap-3 border-b border-border bg-surface px-4">
      <SidebarTrigger aria-label="Toggle sidebar" />
      <Breadcrumbs />
      <div className="flex-1" />
      <ReadOnlyLabel />
      <HealthIndicator />
      <LiveToggle />
      <SettingsMenu />
    </header>
  );
}
