import { ArrowLeftRight, FolderKanban, LayoutDashboard, List, Palette, Radar } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, useMatches } from "react-router";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { currentHandle, SECTION_PATHS, type Section } from "@/routes/handle";

const NAV: { section: Section; label: string; icon: LucideIcon }[] = [
  { section: "events", label: "Events", icon: List },
  { section: "deliveries", label: "Deliveries", icon: ArrowLeftRight },
  { section: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { section: "projects", label: "Projects", icon: FolderKanban },
];

function NavItem({
  section,
  label,
  icon: Icon,
  active,
}: {
  section: Section;
  label: string;
  icon: LucideIcon;
  active: boolean;
}) {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={label}>
        <Link
          to={SECTION_PATHS[section]}
          aria-current={active ? "page" : undefined}
          // Below 768 px the sidebar is a sheet over the content: choosing a screen closes it.
          onClick={() => setOpenMobile(false)}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const activeSection = currentHandle(useMatches())?.handle.section;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1">
          <span
            aria-hidden="true"
            className="grid size-5 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground"
          >
            <Radar className="size-3" />
          </span>
          <span className="font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
            Observatory
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <nav aria-label="Main">
            <SidebarMenu>
              {NAV.map((item) => (
                <NavItem key={item.section} {...item} active={activeSection === item.section} />
              ))}
            </SidebarMenu>
          </nav>
        </SidebarGroup>
      </SidebarContent>
      {import.meta.env.DEV ? (
        <SidebarFooter>
          <nav aria-label="Development">
            <SidebarMenu>
              <NavItem
                section="foundations"
                label="Foundations"
                icon={Palette}
                active={activeSection === "foundations"}
              />
            </SidebarMenu>
          </nav>
        </SidebarFooter>
      ) : null}
      <SidebarRail />
    </Sidebar>
  );
}
