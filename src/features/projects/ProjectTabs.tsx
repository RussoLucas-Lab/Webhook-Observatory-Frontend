import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DestinationsTab } from "./DestinationsTab";
import { EndpointsTab } from "./EndpointsTab";
import { ProjectEventsTab } from "./ProjectEventsTab";

const TABS = ["endpoints", "destinations", "events"] as const;
type Tab = (typeof TABS)[number];

function parseTab(value: string | null): Tab {
  return TABS.find((tab) => tab === value) ?? "endpoints";
}

export function ProjectTabs({ projectId }: { projectId: string }) {
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get("tab"));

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
        <TabsList variant="line" className="h-9 gap-3 p-0">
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
        {tab === "events" ? (
          <Button asChild variant="outline" size="sm" className="mb-1">
            <Link to={`/events?project_id=${projectId}`}>Open in Events</Link>
          </Button>
        ) : null}
      </div>
      <TabsContent value="endpoints">
        <EndpointsTab projectId={projectId} />
      </TabsContent>
      <TabsContent value="destinations">
        <DestinationsTab projectId={projectId} />
      </TabsContent>
      <TabsContent value="events" className="flex flex-col gap-3">
        <ProjectEventsTab projectId={projectId} />
      </TabsContent>
    </Tabs>
  );
}
