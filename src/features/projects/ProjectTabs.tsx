import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NewDestinationDialog } from "@/features/destinations/NewDestinationDialog";
import { NewEndpoint } from "@/features/endpoints/NewEndpoint";
import { WriteButton } from "@/features/session/write-access";
import { DestinationsTab } from "./DestinationsTab";
import { EndpointsTab } from "./EndpointsTab";
import { ProjectEventsTab } from "./ProjectEventsTab";
import type { OnCreate } from "./ProjectSetupGuide";

const TABS = ["endpoints", "destinations", "events"] as const;
type Tab = (typeof TABS)[number];

function parseTab(value: string | null): Tab {
  return TABS.find((tab) => tab === value) ?? "endpoints";
}

export function ProjectTabs({ projectId }: { projectId: string }) {
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get("tab"));
  const [creating, setCreating] = useState<Parameters<OnCreate>[0] | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const tabList = useRef<HTMLDivElement>(null);

  const create: OnCreate = (resource, from) => {
    opener.current = from;
    setCreating(resource);
  };

  /** The guide, and its button with it, can be gone by the time the dialogs close. */
  function restoreFocus() {
    if (opener.current?.isConnected) opener.current.focus();
    else tabList.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  }

  function select(next: string) {
    // `replace`: Back leaves the project, not through every visited tab.
    setParams(
      (prev) => {
        const updated = new URLSearchParams(prev);
        if (parseTab(next) === "endpoints") updated.delete("tab");
        else updated.set("tab", next);
        return updated;
      },
      { replace: true },
    );
  }

  return (
    // Manual: arrowing over a tab must not send its requests.
    <Tabs value={tab} onValueChange={select} activationMode="manual" className="min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border">
        <TabsList ref={tabList} variant="line" className="h-9 gap-3 p-0">
          <TabsTrigger value="endpoints" className="px-1">
            Endpoints
          </TabsTrigger>
          <TabsTrigger value="destinations" className="px-1">
            Destinations
          </TabsTrigger>
          <TabsTrigger value="events" className="px-1">
            Events
          </TabsTrigger>
        </TabsList>
        {tab === "endpoints" ? (
          <WriteButton
            size="sm"
            className="mb-1"
            onClick={(event) => create("endpoint", event.currentTarget)}
          >
            <Plus aria-hidden="true" />
            New endpoint
          </WriteButton>
        ) : null}
        {tab === "destinations" ? (
          <WriteButton
            size="sm"
            className="mb-1"
            onClick={(event) => create("destination", event.currentTarget)}
          >
            <Plus aria-hidden="true" />
            New destination
          </WriteButton>
        ) : null}
        {tab === "events" ? (
          <Button asChild variant="outline" size="sm" className="mb-1">
            <Link to={`/events?project_id=${projectId}`}>Open in Events</Link>
          </Button>
        ) : null}
      </div>
      <TabsContent value="endpoints">
        <EndpointsTab projectId={projectId} onCreate={create} />
      </TabsContent>
      <TabsContent value="destinations">
        <DestinationsTab projectId={projectId} onCreate={create} />
      </TabsContent>
      <TabsContent value="events" className="flex flex-col gap-3">
        <ProjectEventsTab projectId={projectId} onCreate={create} />
      </TabsContent>
      {/* Outside the panels: the first resource replaces the guide that opened its form. */}
      <NewEndpoint
        projectId={projectId}
        open={creating === "endpoint"}
        onClose={() => setCreating(null)}
        onRestoreFocus={restoreFocus}
      />
      <NewDestinationDialog
        projectId={projectId}
        open={creating === "destination"}
        onClose={() => setCreating(null)}
        onRestoreFocus={restoreFocus}
      />
    </Tabs>
  );
}
